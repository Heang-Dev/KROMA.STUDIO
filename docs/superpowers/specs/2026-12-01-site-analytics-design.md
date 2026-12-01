# Site analytics, Discord pings and live counts — design

Date: 2026-12-01 · Status: approved approach (Umami + GitHub Action), awaiting approval of this document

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
- Secrets (Umami API key, Discord webhook) in the site's code or in a public file.
- Counts on the site that look broken: zero, "NaN", or a flash of wrong numbers.
- The hourly job spamming Discord when nothing changed.

## Constraints

- The site is a Next.js static export on GitHub Pages (`Heang-Dev/kroma`, `gh-pages`). `publish.sh` force-replaces `gh-pages` on every publish, so nothing else may live there.
- Rulesets: `main` and `gh-pages` of `Heang-Dev/kroma` accept only the admin; other branches are unprotected. The default `GITHUB_TOKEN` is read-only unless a workflow asks for more.
- Kroma's auto-updater downloads the same release files, so GitHub's download counts mix new installs with updates. Site download clicks are the clean "new download from the site" number.
- Both languages: every new site string goes in `website/lib/i18n/en.ts` and `km.ts` (shared type; typecheck fails on a missing Khmer string).

## Approaches considered

1. **Umami Cloud + GitHub Action (picked).** Cookie-less analytics (no banner), free up to 100k events/month, custom events for download clicks, an API for the Action, and its own dashboard. Needs a free Umami account and an API key from the owner.
2. Google Analytics 4 + the same Action. Free and powerful, but cookies mean a consent banner, a heavier script and fiddlier setup.
3. GitHub counts only. No new account, but no visitors, countries or referrers, and counts mix installs with updates.

The owner picked **1**.

## Design

### 1. Tracking on the site (Umami)

- Load Umami's script in `website/app/layout.tsx` (`https://cloud.umami.is/script.js`, `defer`, `data-website-id` from `NEXT_PUBLIC_UMAMI_WEBSITE_ID`). Like the community links in `website/lib/site.ts`, it's only added when the id is set, so local builds and forks send nothing. Set the id as the default in `site.ts`, the same way the Discord link is.
- Restrict it to the real site: `data-domains="heang-dev.github.io"`, so local `bun run dev` and previews aren't counted.
- Every download link in `website/components/site/downloads.tsx` (the main button and the Mac, Windows, AppImage and .deb links) gets `data-umami-event="download"` and `data-umami-event-platform="mac|windows|appimage|deb"`. Clicks are recorded even though the link leaves the site.
- Page views (pages, countries, devices, referrers, language: `/km/` paths show Khmer visitors) come from Umami's default tracking.

**Dashboard:** Umami Cloud's own dashboard (the owner logs in), plus a share link they can keep private.

### 2. The stats job (GitHub Action in `Heang-Dev/kroma`)

A workflow `.github/workflows/stats.yml` in the public repo `Heang-Dev/kroma`, on its `main` branch (the admin commits it):

- **Runs** every hour (`cron: "7 * * * *"`) and by hand (`workflow_dispatch`). `permissions: contents: write`.
- **Secrets** (repo secrets in `Heang-Dev/kroma`): `UMAMI_API_KEY`, `UMAMI_WEBSITE_ID`, `DISCORD_STATS_WEBHOOK`.
- **Reads:**
  - GitHub: every release's assets via the API, summing `download_count` for the installers only (`.dmg`, `.exe`, `.AppImage`, `.deb`), split by platform. `latest*.yml` and `.blockmap` are update checks and don't count.
  - Umami API: all-time and last-hour/last-day visitors and page views, the `download` event count by `platform`, and the number of distinct countries.
- **State:** the previous run's numbers, read from the `stats` branch (below).
- **Writes** `stats.json` to an unprotected branch `stats` of `Heang-Dev/kroma` (one file, committed by the Action), served publicly at `https://raw.githubusercontent.com/Heang-Dev/kroma/stats/stats.json`. Contents (all aggregate):
  ```json
  { "updated": "2026-12-01T10:07:00Z",
    "downloads": { "total": 274, "mac": 0, "windows": 0, "linux": 0 },
    "siteDownloads": { "total": 0, "mac": 0, "windows": 0, "appimage": 0, "deb": 0 },
    "visitors": 0, "countries": 0, "countriesSeen": ["KH", "TH"],
    "last": { "dailyPostDate": "2026-12-01", "milestones": [100, 250] } }
  ```
- **Which number is "downloads"** (owner's decision): the public counter and the milestones use **GitHub's installer total** (`downloads.total`, all `.dmg`/`.exe`/`.AppImage`/`.deb` downloads, updates included), the same kind of number the README badge already shows. Site download clicks (`siteDownloads`) appear in the Discord posts and the dashboard, labelled as clicks on the site.
- **Running totals, never re-read as all-time** (builder's call): Umami's free plan keeps data for a limited time, so the script adds each run's *new* site clicks and visitors to totals kept in `stats.json`, and keeps the set of country codes seen so far (`countriesSeen`, aggregate only), so public numbers never go down when old Umami data expires. Each run asks Umami only for the window since the previous run.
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

### 4. Docs and policy

- Add a short **Privacy** note to the site (footer link or a section on the Download page, both languages): what's counted (anonymous visits and download clicks, via Umami, no cookies), what isn't (no personal data, nothing from inside the app).
- `CLAUDE.md`: a line under "Where things live" about the `stats` branch, the workflow and its secrets, and that `publish.sh` doesn't touch them.

## What the owner does by hand

1. Create a free Umami Cloud account, add the website `heang-dev.github.io`, and give me the **website id** (public) and an **API key** (secret). Put the API key straight into the repo secret, not in chat.
2. In Discord, create a private `#site-stats` channel (Team only) and a webhook in it; paste its URL into the repo secret `DISCORD_STATS_WEBHOOK`.
   (I can do either step with them, or set the secrets with `gh secret set` if they paste values into the terminal prompt.)

## Left to the builder

- Exact Umami API endpoints and parameters (check Umami Cloud's current API docs; the free plan must allow API keys — confirm before building, else fall back to GitHub-only pings and say so).
- Message wording and formatting in Discord (embeds vs plain text).
- The counter's exact styling, within the site's existing hero and Download page styles.
- The `stats.json` field for the window start (e.g. `last.runAt`) and how a missed run is covered (ask Umami for the whole gap).
- How the script handles API failures (skip the run, no Discord post, keep the old `stats.json`).

## Testing

- `scripts/stats.mjs` runs locally against the real APIs with a test webhook (`DRY_RUN=1` prints the messages and the JSON instead of posting/committing).
- Unit-test the pure parts (summing assets by platform, the diff between two snapshots, milestone crossing, the display rounding).
- Site: `bun run typecheck` and `bun run build`; check the counter in both languages, light and dark, at 375px, with stats present, missing and below the threshold.
- After merging: run the workflow by hand once, check `stats.json` on the `stats` branch, the Discord post, and the live site.
