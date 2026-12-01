# Site analytics, Discord pings and live counts Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Count site visits and download clicks (GoatCounter), post download news to Discord hourly/daily/at milestones, and show live counts on the site.

**Architecture:** The site (this repo, `website/`) loads GoatCounter and tags download links; it reads a public `stats.json`. A scheduled GitHub Action in `Heang-Dev/kroma` (`../KROMA.WEBSITE`) reads GitHub release counts and the GoatCounter API, keeps running totals in `stats.json` on an unprotected `stats` branch, and posts to a Discord webhook.

**Tech Stack:** Next.js static export, TypeScript, vitest (site); Node 20+ ESM with `node --test`, no dependencies (stats job); GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-01-site-analytics-design.md`

## Global Constraints

- No cookies, no personal data; secrets (`GOATCOUNTER_TOKEN`, `DISCORD_STATS_WEBHOOK`) only in `Heang-Dev/kroma` repo secrets, never in site code or `stats.json`.
- Every site string in both `website/lib/i18n/en.ts` and `km.ts`.
- Public counter uses GitHub installer total (`.dmg` `.exe` `.AppImage` `.deb`); hidden under 100 or on any fetch/parse failure; display rounds down to 2 significant digits + "+" (274 → "270+", 2140 → "2,100+").
- Discord: hourly post only when there are new downloads (GitHub installers or site clicks); daily summary once per day after 09:00 UTC+7; milestones 100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000, each once.
- Running totals in `stats.json` never decrease.
- `stats.json` URL: `https://raw.githubusercontent.com/Heang-Dev/kroma/stats/stats.json`.

## Review Focus

- First run with no previous `stats.json`: must not post a flood ("274 new downloads") or fire past milestones — seed state silently.
- A failed GitHub or GoatCounter call: no Discord post, previous `stats.json` kept (job exits non-zero only on GitHub failure).
- A missed hour or day: the window is from `last.runAt` to now, so nothing is lost or double-counted.
- GoatCounter `/stats/hits` returns ≤100 paths per page: the download events must be found even with many pages (use `include_paths` / filter `event: true`).
- Site counter with `stats.json` missing fields or `NaN`: hidden, no layout shift.

---

### Task 1: Site tracking (GoatCounter script, SPA page views, download events)

**Files:** Modify `website/lib/site.ts`, `website/app/layout.tsx`, `website/components/site/downloads.tsx`; Create `website/components/site/analytics.tsx`.

**Interfaces — Produces:** `ANALYTICS: { goatcounter: string; publicStats: string }`, `STATS_JSON_URL: string` in `site.ts`; `downloadEvent(platform: "mac"|"windows"|"appimage"|"deb", version?: string): Record<string,string>` returning `data-goatcounter-click`, `data-goatcounter-title`, `data-goatcounter-no-session`.

- [ ] Script in `<head>` only when `ANALYTICS.goatcounter` is set; it loads `https://gc.zgo.at/count.js` with `data-goatcounter=https://CODE.goatcounter.com/count` only when `location.hostname === "heang-dev.github.io"`.
- [ ] `analytics.tsx`: client component; on pathname change after the first render calls `window.goatcounter?.count({ path })`.
- [ ] All six download links get `downloadEvent(...)`.
- [ ] `bun run typecheck`, `bun run build`; built HTML contains `data-goatcounter-click="download-mac"`. Commit.

### Task 2: Live counter

**Files:** Create `website/lib/stats.ts`, `website/lib/stats.test.ts`, `website/components/site/live-counts.tsx`; Modify `components/pages/home.tsx`, `components/pages/download.tsx`, `lib/i18n/en.ts`, `km.ts`.

**Interfaces — Produces:** `displayCount(n: number): string`; `publicCounts(raw: unknown): { downloads: string; countries: number } | null`.

- [ ] Tests: `displayCount(274)==="270+"`, `displayCount(2140)==="2,100+"`, `displayCount(100)==="100+"`, `displayCount(99999)==="99,000+"`; `publicCounts({downloads:{total:99}})===null`; `publicCounts(null)===null`; `publicCounts({downloads:{total:"x"}})===null`; `publicCounts({downloads:{total:274},countries:3})` → `{downloads:"270+",countries:3}`; countries `0`/missing → `countries: 0` (line then omits the countries part).
- [ ] Implement; `LiveCounts` fetches `STATS_JSON_URL` once, renders nothing until valid, fades in, fixed min-height slot. Placed under `<HeroDownload>` and after the release pill on the Download page.
- [ ] i18n `stats: { downloads: "{n} downloads", countries: "people in {n} countries" }` (km translated). Tests, typecheck, build. Commit.

### Task 3: Privacy note, public stats link, docs

**Files:** Modify `components/site/chrome-bars.tsx` (footer Community column: "Kroma in numbers" when `ANALYTICS.publicStats`), `components/pages/download.tsx` (Privacy paragraph), `lib/i18n/en.ts`/`km.ts`, `CLAUDE.md`.

- [ ] Privacy copy: anonymous visits and download clicks via GoatCounter, no cookies, nothing from inside the app.
- [ ] CLAUDE.md: the `stats` branch, workflow and secrets; `publish.sh` doesn't touch them.
- [ ] Typecheck, build, check Download page at 375px light/dark. Commit, PR, merge.

### Task 4: Stats core (pure) in `Heang-Dev/kroma`

**Files:** Create `../KROMA.WEBSITE/scripts/stats-core.mjs`, `../KROMA.WEBSITE/scripts/stats-core.test.mjs`.

**Interfaces — Produces:**
- `installerTotals(releases) -> { total, mac, windows, linux, updateChecks }`
- `siteClicks(hits) -> { mac, windows, appimage, deb }` (paths `download-*`, `event: true`)
- `advance(prev, sample, nowIso) -> state` (cumulative; `sample = { github, clicks, visitors, countries: string[] }`; seeds when `prev` empty)
- `newMilestones(prevTotal, total, done) -> number[]`
- `hourlyMessage(prev, next, sample) -> string | null`
- `dailyDue(nowIso, lastDailyDate) -> boolean` and `dailyMessage(state, day) -> string`

- [ ] Tests for each, including the Review Focus cases (seed run posts nothing; milestones crossed once; null message when nothing new). `node --test scripts/`. Commit.

### Task 5: Stats job (IO + workflow)

**Files:** Create `../KROMA.WEBSITE/scripts/stats.mjs`, `../KROMA.WEBSITE/.github/workflows/stats.yml`.

- [ ] `stats.mjs`: env `GITHUB_TOKEN`, `GOATCOUNTER_CODE`, `GOATCOUNTER_TOKEN`, `DISCORD_STATS_WEBHOOK`, `PREV` (path), `OUT` (path), `DRY_RUN`. Reads all releases (paginated), GoatCounter `/stats/total`, `/stats/hits`, `/stats/locations` for `[last.runAt, now]` rounded to the hour; skips GoatCounter parts when its env is missing.
- [ ] Workflow: hourly `cron: "7 * * * *"` + `workflow_dispatch`, `permissions: contents: write`; fetch `origin/stats:stats.json` as `PREV`; run; force-push `stats.json` as a single commit to branch `stats`.
- [ ] `DRY_RUN=1 node scripts/stats.mjs` locally prints JSON and messages. Commit, push to `main`.

### Task 6: Live setup (owner + verification)

- [ ] Owner: GoatCounter account + public dashboard + token; Discord `#site-stats` webhook; `gh secret set` the three secrets; set `NEXT_PUBLIC_GOATCOUNTER`/`publicStats` defaults in `site.ts`; republish site.
- [ ] Run the workflow by hand; check `stats` branch, Discord, live counter in EN/KM.
