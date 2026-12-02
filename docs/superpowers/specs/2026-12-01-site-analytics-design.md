# Site analytics, Discord pings and live counts — design

Date: 2026-12-01 · Status: approved. Revised the same day: Umami → GoatCounter (Umami's free plan has no API; the owner chose GoatCounter)

## Why

The owner can't see how many people visit https://heang-dev.github.io/kroma/ or download Kroma, or when. They want three things, all of them:

1. **A dashboard** to look at the numbers when they like.
2. **Discord pings** when people download, plus a daily summary and milestones.
3. **Live counts on the site** (e.g. "2,000+ downloads · 15 countries") to promote Kroma.

## Goals

- Count site visits (pages, countries, devices, referrers) and every **download click** on the site, by platform (Mac, Windows, AppImage, .deb).
- Report total installer downloads from GitHub Releases.
- Post changes to a private Discord channel, hourly at most, only when something changed; a daily summary; a post when a milestone is crossed.
- Show a small live counter on the home page and the Download page (English and Khmer), updated without republishing the site.

## Non-goals

- No tracking inside the Kroma app (no telemetry).
- No personal data: no accounts, emails, IPs or names stored or shown. "Show users as clients" means aggregate numbers only; featuring a named person or channel is done by asking them (e.g. in `#showcase`), not from this data.
- No real-time per-click ping (it would put a Discord webhook in public site code).

## Anti-goals (would make this a failure even if it works)

- A cookie banner, or anything that slows the site down noticeably.
- Secrets (GoatCounter API key, Discord webhook) in the site's code or in a public file.
- Counts on the site that look broken: zero, "NaN", or a flash of wrong numbers.
- The hourly job spamming Discord when nothing changed.

## Constraints

- The site is a Next.js static export on GitHub Pages (`Heang-Dev/kroma`, `gh-pages`). `publish.sh` force-replaces `gh-pages` on every publish, so nothing else may live there.
- Rulesets: `main` and `gh-pages` of `Heang-Dev/kroma` accept only the admin; other branches are unprotected. The default `GITHUB_TOKEN` is read-only unless a workflow asks for more.
- Kroma's auto-updater downloads the same release files, so GitHub's download counts mix new installs with updates. Site download clicks are the clean "new download from the site" number.
- Both languages: every new site string goes in `website/lib/i18n/en.ts` and `km.ts` (shared type; typecheck fails on a missing Khmer string).

## Approaches considered

1. **Umami Cloud + GitHub Action (first pick).** Cookie-less analytics (no banner), free up to 100k events/month, custom events for download clicks, its own dashboard.
2. Google Analytics 4 + the same Action. Free and powerful, but cookies mean a consent banner, a heavier script and fiddlier setup.
3. GitHub counts only. No new account, but no visitors, countries or referrers, and counts mix installs with updates.

The owner picked **1**. **Revision:** Umami's pricing lists "API access: No" on the free Hobby plan, which the hourly job needs. The owner switched to **GoatCounter** (goatcounter.com): free for reasonable public use, no cookies, API on the free plan (`https://CODE.goatcounter.com/api/v0`, `Authorization: Bearer`, 4 requests/second, hourly granularity), click events via `data-goatcounter-click`, ignores localhost by default. Below, "the analytics service" means GoatCounter.

## Design

### 1. Tracking on the site (GoatCounter)

- Load GoatCounter's script in `website/app/layout.tsx`: `<script data-goatcounter="https://CODE.goatcounter.com/count" async src="//gc.zgo.at/count.js">`, with `CODE` from `NEXT_PUBLIC_GOATCOUNTER` (default set in `website/lib/site.ts`, like the Discord link). Only added when the code is set, so forks send nothing. Only counts on the real site: skip loading unless `location.hostname === "heang-dev.github.io"` (GoatCounter already ignores localhost).
- Every download link in `website/components/site/downloads.tsx` (the main button and the Mac, Windows, AppImage and .deb links) gets `data-goatcounter-click="download-<platform>"` (`download-mac`, `download-windows`, `download-appimage`, `download-deb`), `data-goatcounter-title` with the version, and `data-goatcounter-no-session="1"` so every click counts.
- Page views (pages, countries, devices, referrers; `/km/` paths show Khmer visitors) come from GoatCounter's default tracking.

**Dashboard:** GoatCounter's own dashboard at `https://CODE.goatcounter.com` (the owner logs in); it can be made public later if wanted.

### 2. The stats job (GitHub Action in `Heang-Dev/kroma`)

A workflow `.github/workflows/stats.yml` in the public repo `Heang-Dev/kroma`, on its `main` branch (the admin commits it):

- **Runs** every hour (`cron: "7 * * * *"`) and by hand (`workflow_dispatch`). `permissions: contents: write`.
- **Secrets** (repo secrets in `Heang-Dev/kroma`): `GOATCOUNTER_TOKEN`, `GOATCOUNTER_CODE`, `DISCORD_STATS_WEBHOOK`.
- **Reads:**
  - GitHub: every release's assets via the API, summing `download_count` for the installers only (`.dmg`, `.exe`, `.AppImage`, `.deb`), split by platform. `latest*.yml` and `.blockmap` are update checks and don't count.
  - GoatCounter API, for the window since the previous run (rounded to the hour): `/stats/total` (visitors), `/stats/hits` (the `download-*` events, `event: true`, by path), `/stats/locations` (countries).
- **State:** the previous run's numbers, read from the `stats` branch (below).
- **Writes** `stats.json` to an unprotected branch `stats` of `Heang-Dev/kroma` (one file, committed by the Action), served publicly at `https://raw.githubusercontent.com/Heang-Dev/kroma/stats/stats.json`. Contents (all aggregate):
  ```json
  { "updated": "2026-12-01T10:07:00Z",
    "downloads": { "total": 274, "mac": 0, "windows": 0, "linux": 0 },
    "siteDownloads": { "total": 0, "mac": 0, "windows": 0, "appimage": 0, "deb": 0 },
    "visitors": 0, "countries": 0, "countriesSeen": ["KH", "TH"],
    "last": { "dailyPostDate": "2026-12-01", "milestones": [100, 250] } }
  ```
- **Revised 2026-12-02 (owner's decision):** GitHub's total turned out to be mostly bots (one download of every file of every release) and installed apps updating themselves, so the public counter and the milestones use **site download clicks** (`siteDownloads.total`); GitHub's count is context only, labelled "GitHub downloads (incl. bots and updates)", and no longer triggers hourly posts. Superseded:
- **Which number is "downloads"** (owner's earlier decision): the public counter and the milestones use **GitHub's installer total** (`downloads.total`, all `.dmg`/`.exe`/`.AppImage`/`.deb` downloads, updates included), the same kind of number the README badge already shows. Site download clicks (`siteDownloads`) appear in the Discord posts and the dashboard, labelled as clicks on the site.
- **Running totals, never re-read as all-time** (builder's call): So public numbers never depend on how long the analytics service keeps data, the script adds each run's *new* site clicks and visitors to totals kept in `stats.json`, and keeps the set of country codes seen so far (`countriesSeen`, aggregate only), so public numbers never go down when old data expires. Each run asks the analytics service only for the window since the previous run.
- **Posts to Discord** (one webhook, to a private channel, e.g. a new `#site-stats` visible to Team only):
  - **Hourly, only when there are new downloads** (new GitHub installer downloads or new site download clicks); visitors that hour are included as context but never trigger a post on their own (builder's call, to avoid hourly noise): "📥 3 new downloads (Windows 2, Mac 1) · 2 clicks on the site · 41 visitors this hour".
  - **Daily summary** once a day (first run after 09:00 Cambodia time, UTC+7): yesterday's visitors, downloads by platform, top countries and top referrers, plus totals.
  - **Milestones** when total downloads cross 100, 250, 500, 1,000, 2,500, 5,000, 10,000… (each posted once, remembered in `stats.json`).
- Implemented as one small Node script (`scripts/stats.mjs` in `Heang-Dev/kroma`, no dependencies, Node 20's `fetch`) so it can be run locally with the same env vars for testing.

### 3. Live counts on the site

- A small client component reads `stats.json` from the `stats` branch when the page loads and shows: "**{downloads}+ downloads** · people in **{countries} countries**" (Khmer in `km.ts`). Placement: under the hero's download button on the home page, and on the Download page.
- Rounded down for display (e.g. 274 → "270+", 2,140 → "2,100+") so it reads as a promotion, not a meter.
- Hidden until the numbers load, and hidden if the fetch fails or `downloads.total` is under a threshold (100), so the site never shows zero or an empty counter. No layout jump: the line reserves its height or fades in where nothing moves below it.
- The site's build is unchanged otherwise; the counter updates hourly without republishing.

### 3b. Additions from looking at other projects (owner approved)

- **Update checks as an "apps in use" signal.** Kroma's updater fetches `latest.yml` (Windows) and `latest-linux.yml` (Linux) from the latest release; GitHub counts those downloads. The job sums them across releases as `updateChecks` and reports the change in the daily summary as "update checks (≈ apps in use, Windows + Linux)". The Mac build has no update manifest, so Mac isn't in it. A rough signal, not unique users; no app change.
- **Public stats page.** The owner turns on GoatCounter's public dashboard (Settings → "Allow public access"). The site's footer gets a "Kroma in numbers" link to it (Community column, both languages), shown only when `PUBLIC_STATS_URL` is set in `website/lib/site.ts`.

### 4. Docs and policy

- Add a short **Privacy** note to the site (footer link or a section on the Download page, both languages): what's counted (anonymous visits and download clicks, via GoatCounter, no cookies), what isn't (no personal data, nothing from inside the app).
- `CLAUDE.md`: a line under "Where things live" about the `stats` branch, the workflow and its secrets, and that `publish.sh` doesn't touch them.

## What the owner does by hand

1. Create a free GoatCounter account (site code, e.g. `kroma`), and an API token with read-statistics permission (user menu → API). Give me the **code** (public); put the token straight into the repo secret `GOATCOUNTER_TOKEN`, not in chat.
2. In Discord, create a private `#site-stats` channel (Team only) and a webhook in it; paste its URL into the repo secret `DISCORD_STATS_WEBHOOK`.
   (I can do either step with them, or set the secrets with `gh secret set` if they paste values into the terminal prompt.)

## Left to the builder

- Exact GoatCounter response fields (check `https://www.goatcounter.com/api.html`; e.g. whether `/stats/locations` gives country codes or names).
- Message wording and formatting in Discord (embeds vs plain text).
- The counter's exact styling, within the site's existing hero and Download page styles.
- The `stats.json` field for the window start (e.g. `last.runAt`) and how a missed run is covered (ask for the whole gap).
- How the script handles API failures (skip the run, no Discord post, keep the old `stats.json`).

## Testing

- `scripts/stats.mjs` runs locally against the real APIs with a test webhook (`DRY_RUN=1` prints the messages and the JSON instead of posting/committing).
- Unit-test the pure parts (summing assets by platform, the diff between two snapshots, milestone crossing, the display rounding).
- Site: `bun run typecheck` and `bun run build`; check the counter in both languages, light and dark, at 375px, with stats present, missing and below the threshold.
- After merging: run the workflow by hand once, check `stats.json` on the `stats` branch, the Discord post, and the live site.
