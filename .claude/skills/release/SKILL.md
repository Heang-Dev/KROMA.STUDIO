---
name: release
description: Release a new Kroma Studio version end to end — gather every change since the last published release, pick the version, write the changelog (English and Khmer), update the docs and site for a minor or major, tag, build Mac/Windows/Linux, publish the GitHub release, republish the website and sync Heang-Dev/kroma. Use only when the user asks to release, ship or publish a version (e.g. "/release", "/release minor", "/release 0.9.0").
argument-hint: "[patch|minor|major|X.Y.Z]"
disable-model-invocation: true
---

# Release Kroma Studio

Run the whole release from one request. `CLAUDE.md` is the source of truth for the rules; this skill is the order of work, the checks, and how to resume. If the two ever disagree, follow `CLAUDE.md` and say so.

Changes land on `main` between releases without being released. A release bundles everything since the last **published** release, so nothing is released by accident and nothing is left out.

Argument (`$ARGUMENTS`): `patch`, `minor`, `major`, an exact `X.Y.Z`, or empty (you propose the level).

## Rules that never bend

- **Changelog first.** The version's section in `CHANGELOG.md` and `CHANGELOG.km.md` is written before the version bump and the tag.
- **Notes are the changelog, word for word.** GitHub release notes come from `CHANGELOG.md` via `awk`, never written by hand.
- **Patches never touch `website/content/docs/`.** Minors and majors get a new docs version.
- **Publish the site only from an up-to-date `main`.** `publish.sh` refuses otherwise; never pass `PUBLISH_ANYWAY=1`.
- **Never edit `gh-pages` by hand.** Never loosen repo rules or add collaborators.
- **One checkpoint with the user** (step 3) before anything public happens. After their go-ahead, finish without asking again unless something fails.

## 0. Where are we? (always first — this also resumes an interrupted release)

```bash
git fetch -q --tags origin
git switch main && git pull -q
LAST=$(gh release view -R Heang-Dev/kroma --json tagName -q .tagName)   # last PUBLISHED release, e.g. v0.8.0
CUR=$(node -p "require('./package.json').version")
git tag --sort=-v:refname | head -3
gh release list -R Heang-Dev/KROMA.STUDIO -L 3                           # drafts from CI
```

- Work tree must be clean (ignore `.claude/worktrees/`), and `../KROMA.WEBSITE` must exist, be on `main`, and be clean. `gh auth status` must work. Stop and say what's wrong otherwise.
- **Unfinished release:** if `package.json` is already above `$LAST` (its changelog section exists but it isn't on Heang-Dev/kroma), that version was started and not published.
  - If commits touching `src/` landed after its `chore: release` commit, the release is being **extended**: keep the same version (or raise the level if the new changes call for it), add the new changes to its existing changelog section, and if its tag already exists, delete the old tag and its draft before re-tagging (`git push origin :refs/tags/vX.Y.Z`, `git tag -d vX.Y.Z`, `gh release delete vX.Y.Z -R Heang-Dev/KROMA.STUDIO --yes`). Tell the user.
  - If nothing changed since, **resume** from the first step whose result is missing: tag → CI draft → Mac dmg → public release → site → KROMA.WEBSITE sync.

## 1. Gather every change since `$LAST`

```bash
git log --no-merges --format='%h %s%n%b' $LAST..origin/main -- src/
git log --no-merges --oneline $LAST..origin/main -- . ':!src'   # site/docs/CI: usually not in the changelog
gh pr list --state merged --search "merged:>=$(git log -1 --format=%cs $LAST)" --json number,title
```

Read the bodies, not just the subjects. Open the diff of anything the message doesn't explain. If nothing under `src/` changed, stop: there's nothing to release.

## 2. Pick the version

- `X.Y.Z` given → use it (it must be above `$LAST`).
- `patch|minor|major` given → bump `$LAST` by that.
- Empty → propose: **patch** when it's fixes and small improvements; **minor** when there's a new feature, a new page/panel/setting group, or changed defaults people must learn; **major** only if the user asks.

## 3. Write the changelog, then the one checkpoint

Write the section at the top of `CHANGELOG.md` (above the previous version), following `CLAUDE.md` step 0 exactly:

- `## X.Y.Z — YYYY-MM-DD` (today), one line on what the release is about, then one bullet per user-visible change. For X.Y.0 that line becomes the home page's "New in X.Y" pill in both languages, so keep it under 120 characters.
- For the people who use Kroma: what they can do now, where to find it (real labels from the code, in **bold**), what was fixed. No tests, CI or website-only changes.
- Then the same section in Khmer at the top of `CHANGELOG.km.md`, same heading, translated for meaning in the Khmer docs' style, the app's labels kept in English and **bold**.

Run `bunx vitest run src/shared/changelog.test.ts` after bumping `package.json` locally.

**Checkpoint — show the user and wait:** the version and why that level, the English section, and the list of commits it covers (plus anything you left out and why). Proceed only on their go-ahead. If they edit wording, apply it to both languages.

## 4. Minor or major only: docs and the whole site

Follow `CLAUDE.md` → "Minor or major release", all six steps: read every changelog section and the `src/` log since the last minor; copy `website/content/docs/<old>/` to `<new>/` and add it first in `versions.json`; update every changed page in **both** `en/` and `km/` (facts from the code), `upgrade.md`, `release-notes.md` (keep `{{releases}}`); run the link check; update `website/lib/i18n/en.ts` and `km.ts`, the voice list/samples if presets changed, screenshots if the UI they show changed; update the three READMEs' docs links to the new version. This is the big part — split it across subagents by page group if it helps, then review their output yourself.

## 5. Check

```bash
bun run typecheck && bunx vitest run
(cd website && bun run typecheck && bun run build)    # always for minor/major; for a patch only if website/ changed
```

For minor/major also look at a few changed pages in both languages, light and dark, at 375px width.

## 6. Commit, merge, tag

```bash
git switch -c release/X.Y.Z
# bump "version" in package.json
git add CHANGELOG.md CHANGELOG.km.md package.json website/ README.md docs/   # whatever changed
git commit -m "chore: release X.Y.Z"
git push -u origin release/X.Y.Z
gh pr create -B main --title "Release X.Y.Z" --body "<the changelog section>"
gh pr merge --merge --admin
git switch main && git pull -q
git tag vX.Y.Z && git push origin vX.Y.Z
```

## 7. Build all platforms (run in parallel, in the background)

- CI: `gh run list -L 1` then `gh run watch <id> --exit-status` — builds Windows and Linux, runs tests and a smoke test, puts files on a **draft** release in this repo. If it fails, read the log, fix on a branch, and go back to step 6 (re-tag after deleting the bad tag and draft).
- Mac: `bunx electron-vite build && bunx electron-builder --mac dmg --publish never`, then `mv "dist/Kroma Studio-X.Y.Z-arm64.dmg" dist/Kroma-Studio-X.Y.Z-arm64.dmg`.

## 8. Publish the release

```bash
W=$(mktemp -d)
gh release download vX.Y.Z -R Heang-Dev/KROMA.STUDIO -D "$W"     # not `gh run download` (crawls at ~50 KB/s)
awk '/^## X\.Y\.Z /{f=1;next} /^## /{f=0} f' CHANGELOG.md > "$W/notes.md"
gh release create vX.Y.Z -R Heang-Dev/kroma --latest --title "Kroma Studio X.Y.Z" --notes-file "$W/notes.md" \
  dist/Kroma-Studio-X.Y.Z-arm64.dmg "$W/Kroma-Studio-Setup-X.Y.Z.exe" "$W/Kroma-Studio-Setup-X.Y.Z.exe.blockmap" \
  "$W/latest.yml" "$W"/*.AppImage "$W"/*.deb "$W/latest-linux.yml"
curl -sL https://github.com/Heang-Dev/kroma/releases/latest/download/latest.yml | head -1   # must show X.Y.Z
```

All seven files, exactly. Check the names in `$W` first; stop if any is missing.

## 9. Website and the public repo

```bash
bash website/scripts/publish.sh
curl -sL https://heang-dev.github.io/kroma/changelog/ | grep -c X.Y.Z        # > 0 (wait a minute if 0)
curl -sL https://heang-dev.github.io/kroma/km/changelog/ | grep -c X.Y.Z     # > 0, and the notes are Khmer
cp CHANGELOG.md CHANGELOG.km.md ../KROMA.WEBSITE/
(cd ../KROMA.WEBSITE && git add CHANGELOG.md CHANGELOG.km.md && git commit -m "Kroma Studio X.Y.Z" && git push)
```

For minor/major, also commit the updated `README.md` in `../KROMA.WEBSITE`.

## 10. Report

Tell the user, briefly: the version, the release link (`https://github.com/Heang-Dev/kroma/releases/tag/vX.Y.Z`), that the site shows it (EN and KM), and anything skipped or that failed, with the output. Installed apps pick it up through auto-update.
