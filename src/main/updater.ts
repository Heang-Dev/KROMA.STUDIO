import { createHash } from "node:crypto";
import { spawn } from "node:child_process";
import { accessSync, constants, createReadStream, createWriteStream, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { BrowserWindow, app, shell } from "electron";
import type { UpdateState } from "@shared/types";
import { notifyFromMain } from "./notify";
import { run } from "./tools";
import { t } from "@shared/i18n";

// Keeps Kroma up to date from its GitHub Releases (Heang-Dev/kroma), like Orca and Trae: it checks on start and every
// few hours, downloads a new version in the background, and a card in the bottom-right corner offers "Restart to update".
// - Windows (installer) and Linux AppImage: electron-updater (latest.yml / latest-linux.yml in each release).
// - macOS: the app isn't signed with an Apple certificate, which Apple's updater requires, so Kroma downloads the new
//   .dmg itself, copies the app out of it, and on restart swaps it into place and opens it.
// - Linux .deb: installing needs the admin password, so Kroma downloads the new .deb and opens it in the installer.

const FEED_REPO = "Heang-Dev/kroma";
const CHECK_EVERY = 4 * 60 * 60 * 1000;

type Method = "auto" | "mac" | "deb";

let state: UpdateState = { status: "idle", current: app.getVersion() };
// Known from the start, so a check from the button works even before the timed checks begin (and in dev builds).
const method: Method = process.platform === "darwin" ? "mac" : process.platform === "linux" && !process.env.APPIMAGE ? "deb" : "auto";
let macStaged: string | null = null;
let debFile: string | null = null;
let autoUpdaterRef: typeof import("electron-updater").autoUpdater | null = null;

function publish(next: Partial<UpdateState>): void {
	const wasReady = state.status === "ready";
	state = { ...state, ...next };
	// Once per downloaded version: it's ready while you may be working in another app.
	if (state.status === "ready" && !wasReady) notifyFromMain({ tone: "success", kind: "updates", title: state.version ? t("Kroma {version} is ready", { version: state.version }) : t("An update is ready"), detail: t("Restart Kroma to update."), action: { kind: "installUpdate" } });
	for (const w of BrowserWindow.getAllWindows()) w.webContents.send("update:state", state);
}

export const updateState = (): UpdateState => state;

/** "0.1.10" > "0.1.9"; pre-release suffixes are ignored. */
export function isNewer(latest: string, current: string): boolean {
	const parts = (v: string) => v.replace(/^v/, "").split("-")[0].split(".").map((n) => Number.parseInt(n, 10) || 0);
	const a = parts(latest);
	const b = parts(current);
	for (let i = 0; i < Math.max(a.length, b.length); i++) {
		if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) > (b[i] ?? 0);
	}
	return false;
}

/** Starts the checks. `enabled` follows Settings → About → "Update automatically". */
export function startUpdater(downloadAutomatically: () => boolean): void {
	const testRun = process.env.KROMA_SMOKE === "1" || process.env.KROMA_E2E === "1";
	if ((!app.isPackaged || testRun) && process.env.KROMA_UPDATE_TEST !== "1") return;
	if (method === "mac") restoreMacUpdate();
	const check = () => void checkForUpdates(downloadAutomatically()).catch(() => undefined);
	setTimeout(check, 8000);
	setInterval(check, CHECK_EVERY);
}

let inflight: Promise<UpdateState> | null = null;

/**
 * Looks for a newer release; downloads it when `download` (automatic updates) is on. One at a time: a second check
 * while one runs (the timed check and a click on Check for updates) waits for the first instead of downloading the
 * same file again into the same place.
 */
export function checkForUpdates(download = true): Promise<UpdateState> {
	inflight ??= runCheck(download).finally(() => {
		inflight = null;
	});
	return inflight;
}

async function runCheck(download: boolean): Promise<UpdateState> {
	if (state.status === "downloading" || state.status === "ready") return state;
	// An update already on the card stays on it while Kroma checks again (pressing Download, or the timed check):
	// "checking" would hide the card for a moment and make it flicker.
	if (state.status !== "available") publish({ status: "checking", error: undefined });
	try {
		if (method === "auto") await checkWithElectronUpdater(download);
		else await checkWithGitHub(download);
	} catch (err) {
		publish({ status: "error", error: friendly(err) });
	}
	return state;
}

/** Downloads the update now (when automatic downloads are off). */
export async function downloadUpdate(): Promise<void> {
	if (state.status !== "available") return;
	if (method === "auto") {
		// Show it downloading at once (electron-updater's first progress report can take a moment).
		publish({ status: "downloading", progress: undefined, speed: undefined, secondsLeft: undefined });
		await autoUpdaterRef?.downloadUpdate();
	}
	else await checkForUpdates(true);
}

// ── Windows installer and AppImage: electron-updater ──

async function checkWithElectronUpdater(download: boolean): Promise<void> {
	if (!autoUpdaterRef) {
		// electron-updater is a CommonJS package: loaded from the bundled main process it can arrive as `default`.
		const mod = (await import("electron-updater")) as typeof import("electron-updater") & { default?: typeof import("electron-updater") };
		const autoUpdater = mod.autoUpdater ?? mod.default?.autoUpdater;
		if (!autoUpdater) throw new Error(t("The updater couldn't start."));
		autoUpdaterRef = autoUpdater;
		autoUpdater.autoInstallOnAppQuit = true;
		autoUpdater.logger = null;
		autoUpdater.on("update-available", (info) => publish({ status: "available", version: info.version, notes: notesOf(info.releaseNotes) }));
		autoUpdater.on("update-not-available", () => publish({ status: "none" }));
		autoUpdater.on("download-progress", (p) =>
			publish({ status: "downloading", progress: p.percent / 100, speed: p.bytesPerSecond, secondsLeft: p.bytesPerSecond > 0 ? (p.total - p.transferred) / p.bytesPerSecond : undefined }),
		);
		autoUpdater.on("update-downloaded", (info) => publish({ status: "ready", version: info.version, progress: 1, speed: undefined, secondsLeft: undefined }));
		autoUpdater.on("error", (err) => publish({ status: "error", error: friendly(err) }));
	}
	autoUpdaterRef.autoDownload = download;
	const result = await autoUpdaterRef.checkForUpdates();
	// electron-updater skips the check without any event outside an installed app; don't stay on "checking".
	if (!result && state.status === "checking") publish({ status: "none" });
}

function notesOf(notes: unknown): string | undefined {
	if (typeof notes === "string") return notes.replace(/<[^>]+>/g, "").trim();
	if (Array.isArray(notes)) return notes.map((n: { note?: string }) => n.note ?? "").join("\n").replace(/<[^>]+>/g, "").trim();
	return undefined;
}

// ── macOS and .deb: Kroma's own download from the latest GitHub release ──

interface GitHubRelease {
	tag_name: string;
	body: string | null;
	html_url: string;
	assets: { name: string; browser_download_url: string; size: number; digest?: string | null }[];
}

async function checkWithGitHub(download: boolean): Promise<void> {
	const res = await fetch(`https://api.github.com/repos/${FEED_REPO}/releases/latest`, { headers: { Accept: "application/vnd.github+json" }, signal: AbortSignal.timeout(20_000) });
	if (!res.ok) throw new Error(t("GitHub answered {status}", { status: res.status }));
	const release = (await res.json()) as GitHubRelease;
	const version = release.tag_name.replace(/^v/, "");
	if (!isNewer(version, app.getVersion())) return publish({ status: "none" });

	const wanted = method === "mac" ? new RegExp(`${process.arch === "arm64" ? "arm64" : "x64"}\\.dmg$`, "i") : /amd64\.deb$|\.deb$/i;
	const asset = release.assets.find((a) => wanted.test(a.name)) ?? (method === "mac" ? release.assets.find((a) => /\.dmg$/i.test(a.name)) : undefined);
	// Already downloaded and unpacked (before a restart): ready straight away, nothing to download again.
	if (method === "mac" && macStaged && stagedVersion(macStaged) === version) return publish({ status: "ready", version, progress: 1, notes: release.body ?? undefined, url: release.html_url });
	// Downloading now: straight to "downloading" (one card, no "available" in between); otherwise it's available.
	const willDownload = Boolean(asset && download);
	publish({ status: willDownload ? "downloading" : "available", version, notes: release.body ?? undefined, url: release.html_url, ...(willDownload ? { progress: undefined, speed: undefined, secondsLeft: undefined } : {}) });
	if (!asset || !download) return;

	const dir = join(app.getPath("userData"), "updates");
	const file = join(dir, asset.name);
	// Keep a half-finished download of this same file (it resumes); everything else in the folder is from before.
	mkdirSync(dir, { recursive: true });
	for (const name of readdirSync(dir)) if (name !== `${asset.name}.part`) rmSync(join(dir, name), { recursive: true, force: true });
	await downloadFile(asset.browser_download_url, file, asset.size, (progress, speed, secondsLeft) => publish({ status: "downloading", progress, speed, secondsLeft }));
	publish({ speed: undefined, secondsLeft: undefined });
	// GitHub publishes each file's SHA-256: a damaged download is thrown away here, not installed.
	const expected = asset.digest?.startsWith("sha256:") ? asset.digest.slice(7) : null;
	if (expected && (await sha256(file)) !== expected) {
		rmSync(file, { force: true });
		throw new Error(t("The download was damaged. It will download again on the next check."));
	}

	if (method === "deb") {
		debFile = file;
		return publish({ status: "ready", progress: 1 });
	}
	// Copy the app out of the .dmg now, so the restart only has to swap it in.
	publish({ status: "downloading", progress: 1 });
	const mount = join(dir, "mount");
	mkdirSync(mount, { recursive: true });
	await run("/usr/bin/hdiutil", ["attach", file, "-nobrowse", "-readonly", "-mountpoint", mount]);
	try {
		const staged = join(dir, "Kroma Studio.app");
		await run("/usr/bin/ditto", [join(mount, "Kroma Studio.app"), staged]);
		await run("/usr/bin/xattr", ["-cr", staged]).catch(() => "");
		macStaged = staged;
		writeFileSync(join(dir, "staged.json"), JSON.stringify({ version }));
	} finally {
		await run("/usr/bin/hdiutil", ["detach", mount, "-force"]).catch(() => "");
		rmSync(file, { force: true });
	}
	publish({ status: "ready", progress: 1 });
}

async function sha256(file: string): Promise<string> {
	const hash = createHash("sha256");
	await pipeline(createReadStream(file), hash);
	return hash.digest("hex");
}

/** The version of an unpacked app, from its Info.plist. */
function stagedVersion(app: string): string | null {
	try {
		const plist = readFileSync(join(app, "Contents", "Info.plist"), "utf8");
		return plist.match(/<key>CFBundleShortVersionString<\/key>\s*<string>([^<]+)<\/string>/)?.[1] ?? null;
	} catch {
		return null;
	}
}

const updatesDir = () => join(app.getPath("userData"), "updates");

/**
 * On start (Mac): an update downloaded before a restart is ready again at once, instead of downloading it again;
 * and if the last "Restart to update" couldn't replace the app, say why.
 */
function restoreMacUpdate(): void {
	const dir = updatesDir();
	const result = join(dir, "install-result.json");
	if (existsSync(result)) {
		try {
			const { ok, error } = JSON.parse(readFileSync(result, "utf8")) as { ok: boolean; error?: string };
			if (!ok) {
				const reason = error?.trim().split(": ").pop();
				const message = `${reason ? t("macOS didn't let Kroma replace itself ({reason}).", { reason }) : t("macOS didn't let Kroma replace itself.")} ${t("Allow Kroma Studio in System Settings → Privacy & Security → App Management, then update again, or drag the new Kroma Studio from the Finder window into Applications.")}`;
				setTimeout(() => notifyFromMain({ tone: "error", kind: "updates", title: t("The update couldn't be installed"), detail: message }), 3000);
				publish({
					status: "error",
					error: message,
				});
				const staged = join(dir, "Kroma Studio.app");
				if (existsSync(staged)) shell.showItemInFolder(staged);
			}
		} catch {
			/* unreadable: ignore */
		}
		rmSync(result, { force: true });
	}
	const staged = join(dir, "Kroma Studio.app");
	const version = existsSync(staged) ? stagedVersion(staged) : null;
	if (version && isNewer(version, app.getVersion())) {
		macStaged = staged;
		if (state.status !== "error") publish({ status: "ready", version, progress: 1 });
	} else if (existsSync(staged)) rmSync(staged, { recursive: true, force: true });
}

/** Smoothed download speed: each new reading moves the average a quarter of the way, so the time left doesn't jump. */
export function smoothSpeed(previous: number | undefined, sample: number): number {
	return previous === undefined ? sample : previous * 0.75 + sample * 0.25;
}

const RETRIES = 6;

/**
 * Downloads `url` to `to` through `<to>.part`. A connection that drops is picked up where it stopped (an HTTP Range
 * request), up to 6 times with a growing wait; a `.part` left by an earlier run (Kroma quit mid-download) resumes too.
 * `onProgress(fraction 0–0.99, bytes a second, seconds left)` about twice a second.
 */
export async function downloadFile(
	url: string,
	to: string,
	size: number,
	onProgress: (progress: number | undefined, speed: number | undefined, secondsLeft: number | undefined) => void,
	wait: (ms: number) => Promise<void> = (ms) => new Promise((r) => setTimeout(r, ms)),
): Promise<void> {
	const part = `${to}.part`;
	let speed: number | undefined;
	for (let attempt = 0; ; attempt++) {
		let have = existsSync(part) ? statSync(part).size : 0;
		if (size && have > size) {
			rmSync(part, { force: true });
			have = 0;
		}
		if (!size || have < size) {
			try {
				const res = await fetch(url, { headers: have ? { Range: `bytes=${have}-` } : {} });
				// 416: the server has nothing past what we have (it's complete); 200 to a Range request: start over.
				if (res.status !== 416) {
					if (!res.ok || !res.body) throw new Error(t("Download failed ({status})", { status: res.status }));
					if (have && res.status !== 206) have = 0;
					let done = have;
					let mark = { at: Date.now(), bytes: have };
					const body = Readable.fromWeb(res.body as import("node:stream/web").ReadableStream);
					body.on("data", (chunk: Buffer) => {
						done += chunk.length;
						const now = Date.now();
						if (now - mark.at >= 500) {
							speed = smoothSpeed(speed, ((done - mark.bytes) * 1000) / (now - mark.at));
							mark = { at: now, bytes: done };
							onProgress(size ? Math.min(0.99, done / size) : undefined, speed, size && speed ? (size - done) / speed : undefined);
						}
					});
					await pipeline(body, createWriteStream(part, { flags: have ? "a" : "w" }));
				}
			} catch (err) {
				if (attempt >= RETRIES) throw err;
				onProgress(size ? Math.min(0.99, (existsSync(part) ? statSync(part).size : 0) / size) : undefined, undefined, undefined);
				await wait(Math.min(30_000, 2000 * 2 ** attempt));
				continue;
			}
		}
		const got = existsSync(part) ? statSync(part).size : 0;
		if (size && got !== size) {
			// Shorter than GitHub says: the connection ended early, so carry on from there.
			if (got < size && attempt < RETRIES) continue;
			rmSync(part, { force: true });
			throw new Error(t("The download was incomplete ({got} of {size} bytes). It will try again.", { got, size }));
		}
		renameSync(part, to);
		return;
	}
}

// ── Installing ──

/** Restarts into the new version (or opens the downloaded .deb). */
export async function installUpdate(): Promise<void> {
	if (state.status !== "ready") return;
	if (method === "auto") {
		autoUpdaterRef?.quitAndInstall(false, true);
		return;
	}
	if (method === "deb") {
		if (debFile) await shell.openPath(debFile);
		return;
	}
	if (!macStaged || !existsSync(macStaged)) throw new Error(t("The downloaded update is missing. Check for updates again."));
	// The running app: …/Kroma Studio.app/Contents/MacOS/Kroma Studio
	const target = resolve(app.getPath("exe"), "../../..");
	if (!target.endsWith(".app")) throw new Error(t("Kroma isn't running from an installed app."));
	try {
		accessSync(dirname(target), constants.W_OK);
	} catch {
		// Not allowed to replace it in place (e.g. run from the disk image): show the new app instead.
		shell.showItemInFolder(macStaged);
		throw new Error(t("Kroma can't replace itself in {folder}. Drag the new Kroma Studio from the window that opened into Applications.", { folder: dirname(target) }));
	}
	// After Kroma quits: swap the new app in (keeping the old one until the copy succeeds), then open it.
	const script = join(app.getPath("userData"), "updates", "install.sh");
	writeFileSync(
		script,
		`#!/bin/bash
while kill -0 ${process.pid} 2>/dev/null; do sleep 0.3; done
OLD="$TARGET.old-$$"
RESULT="$UPDATES/install-result.json"
if ERR=$( { mv "$TARGET" "$OLD" && /usr/bin/ditto "$STAGED" "$TARGET"; } 2>&1 ); then
  echo '{"ok":true}' > "$RESULT"
  /usr/bin/xattr -cr "$TARGET" 2>/dev/null
  rm -rf "$OLD" "$STAGED"
  # Tell Finder and the Dock the app changed, so they show the new version's icon rather than a cached one.
  /usr/bin/touch "$TARGET"
  /System/Library/Frameworks/CoreServices.framework/Frameworks/LaunchServices.framework/Support/lsregister -f "$TARGET" 2>/dev/null
else
  # Put the old app back (if it was moved), and leave the reason for the next start to show.
  [ -d "$OLD" ] && { rm -rf "$TARGET"; mv "$OLD" "$TARGET"; }
  ESC=$(printf '%s' "$ERR" | tail -c 300 | tr '\\n\\r\\t' '   ' | sed 's/\\\\/\\\\\\\\/g; s/"/\\\\"/g')
  printf '{"ok":false,"error":"%s"}\\n' "$ESC" > "$RESULT\"
fi
/usr/bin/open "$TARGET"
`,
	);
	spawn("/bin/bash", [script], { detached: true, stdio: "ignore", env: { ...process.env, TARGET: target, STAGED: macStaged, UPDATES: updatesDir() } }).unref();
	app.quit();
}

function friendly(err: unknown): string {
	const msg = err instanceof Error ? err.message : String(err);
	if (/ENOTFOUND|ECONNREFUSED|ETIMEDOUT|fetch failed|network|TimeoutError|aborted/i.test(msg)) return t("Couldn't reach GitHub to check for updates.");
	if (/404/.test(msg)) return t("No releases found yet.");
	return msg.split("\n")[0].slice(0, 200);
}
