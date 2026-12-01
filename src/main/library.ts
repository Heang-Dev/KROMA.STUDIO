import { copyFile, mkdir, readdir, stat } from "node:fs/promises";
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, isAbsolute, join, relative } from "node:path";
import { app } from "electron";
import { CLOUDS, type CloudInfo, LIBRARY_NAME, type LibraryInfo, type LibraryOption, type LibraryPlace, type LibraryState, findClouds, fromLibraryPaths, toLibraryPaths } from "@shared/cloud";
import { t } from "@shared/i18n";

// Kroma's library: where your work lives (projects, downloads, voices, exports, Batch, stories). By default a
// "Kroma Studio" folder in Google Drive when its app is on the computer, so the work is kept in the cloud and opens on
// any computer; otherwise on this computer (Movies / Videos). Settings → Folders moves it (shared/cloud).
//
// Paths inside the library are written as "@library/…" in Kroma's files (projects, Batch, the Download Center,
// stories), so the same files work wherever another computer keeps the library.

/** Test runs never use (or change) the real library choice. */
const testRun = () => Boolean(process.env.VITEST || process.env.KROMA_SMOKE === "1" || process.env.KROMA_USER_DATA || process.env.KROMA_E2E === "1");

function videosDir(): string {
	try {
		return app.getPath("videos");
	} catch {
		return join(homedir(), process.platform === "darwin" ? "Movies" : "Videos");
	}
}

/** The library on this computer: Movies/Kroma Studio on a Mac, Videos/Kroma Studio elsewhere. */
export const computerLibrary = () => join(videosDir(), LIBRARY_NAME);

/** The choice, kept with the settings (not in the library: it says where the library is). */
const choiceFile = () => join(app.getPath("userData"), "library.json");

interface Choice {
	place: LibraryPlace;
	dir: string;
}

function readChoice(): Choice | null {
	try {
		const c = JSON.parse(readFileSync(choiceFile(), "utf8")) as Choice;
		return c && typeof c.dir === "string" && c.dir ? c : null;
	} catch {
		return null;
	}
}

function writeChoice(choice: Choice): void {
	mkdirSync(dirname(choiceFile()), { recursive: true });
	writeFileSync(choiceFile(), JSON.stringify(choice, null, "\t"));
}

/** The clouds whose app is on this computer, by id: the folder each one syncs. */
export function cloudsHere(): Partial<Record<CloudInfo["id"], string>> {
	return findClouds({
		platform: process.platform,
		home: homedir(),
		env: process.env,
		join,
		isDir: (p) => {
			try {
				return statSync(p).isDirectory();
			} catch {
				return false;
			}
		},
		list: (dir) => {
			try {
				return readdirSync(dir);
			} catch {
				return [];
			}
		},
	});
}

const hasWork = (dir: string) => {
	try {
		return readdirSync(dir).some((n) => !n.startsWith("."));
	} catch {
		return false;
	}
};


function decide(): LibraryState {
	if (process.env.KROMA_LIBRARY_DIR) return { dir: process.env.KROMA_LIBRARY_DIR, place: "custom" };
	if (testRun()) return { dir: computerLibrary(), place: "local" };
	const choice = readChoice();
	if (choice) {
		// The cloud's folder must be there (its app running and signed in); the library itself is made when needed.
		if (existsSync(dirname(choice.dir))) return { dir: choice.dir, place: choice.place };
		return { dir: computerLibrary(), place: "local", missing: choice.dir };
	}
	// First start: Google Drive when it's on the computer and there's no work here yet. Someone who already has work
	// on this computer is offered the move instead (Settings → Folders), nothing moves on its own.
	const gdrive = cloudsHere().gdrive;
	if (gdrive && !hasWork(computerLibrary())) {
		const dir = join(gdrive, LIBRARY_NAME);
		try {
			writeChoice({ place: "gdrive", dir });
		} catch {
			// Asked again next time.
		}
		return { dir, place: "gdrive" };
	}
	return { dir: computerLibrary(), place: "local" };
}

/** Decided once at launch: everything in Kroma uses this folder until it restarts. */
export const LIBRARY: LibraryState = decide();

/** Kroma's files as written: paths inside the library relative to it. */
export const toStored = <T>(value: T): T => toLibraryPaths(value, LIBRARY.dir);
/** Kroma's files as used: "@library/…" made full paths in this computer's library. */
export const fromStored = <T>(value: T): T => fromLibraryPaths(value, LIBRARY.dir, join);

/** Reads one of Kroma's JSON files (a project, Batch's list…), with its library paths made full. */
export function readStored<T>(path: string): T {
	return fromStored(JSON.parse(readFileSync(path, "utf8")) as T);
}

/** Writes one of Kroma's JSON files with library paths relative, through a temporary file (never half-written). */
export function writeStored(path: string, value: unknown): void {
	mkdirSync(dirname(path), { recursive: true });
	const tmp = join(dirname(path), `.${path.split(/[\\/]/).pop()}.${process.pid}.tmp`);
	try {
		writeFileSync(tmp, JSON.stringify(toStored(value), null, "\t"));
		renameSync(tmp, path);
	} catch (err) {
		rmSync(tmp, { force: true });
		throw err;
	}
}

// ── Settings → Folders ──



export function libraryInfo(): LibraryInfo {
	const clouds = cloudsHere();
	const options: LibraryOption[] = CLOUDS.filter((c) => c.platforms.includes(process.platform) || clouds[c.id]).map((c) => {
		const dir = clouds[c.id] ? join(clouds[c.id]!, LIBRARY_NAME) : undefined;
		return { place: c.id, dir, current: LIBRARY.place === c.id && Boolean(dir) && dir === LIBRARY.dir, hasLibrary: Boolean(dir) && dir !== LIBRARY.dir && isLibrary(dir!) };
	});
	options.push({ place: "local", dir: computerLibrary(), current: LIBRARY.dir === computerLibrary(), hasLibrary: LIBRARY.dir !== computerLibrary() && isLibrary(computerLibrary()) });
	if (LIBRARY.place === "custom" && LIBRARY.dir !== computerLibrary()) options.push({ place: "custom", dir: LIBRARY.dir, current: true });
	return { current: LIBRARY, options, computerHasWork: LIBRARY.dir !== computerLibrary() && hasWork(computerLibrary()) };
}

/** Folders that are only speed-ups, made again when needed: not copied (the voice models alone are gigabytes). */
const SKIP = new Set([join("cache", "visuals"), join("cache", "separator-models")]);

/** Kroma's own JSON files whose paths are rewritten after a move, by where they are in the library. */
const isKromaFile = (rel: string) => rel.endsWith(".kroma") || rel === "batch.json" || rel === join("downloads", "center.json") || /^stories[\\/][^\\/]+[\\/]story\.json$/.test(rel);

async function listFiles(root: string, rel = ""): Promise<{ rel: string; size: number }[]> {
	if (SKIP.has(rel)) return [];
	let names: string[];
	try {
		names = await readdir(join(root, rel));
	} catch {
		return [];
	}
	const out: { rel: string; size: number }[] = [];
	for (const name of names) {
		if (name === ".DS_Store" || name.endsWith(".copying")) continue;
		const r = rel ? join(rel, name) : name;
		const s = await stat(join(root, r)).catch(() => null);
		if (!s) continue;
		if (s.isDirectory()) out.push(...(await listFiles(root, r)));
		else if (s.isFile()) out.push({ rel: r, size: s.size });
	}
	return out;
}

/** How big the library is (what a move copies). */
export async function librarySize(): Promise<number> {
	return (await listFiles(LIBRARY.dir)).reduce((sum, f) => sum + f.size, 0);
}

/**
 * Copies the library to `place` (its <cloud>/Kroma Studio, or `dir` for another folder) and makes it Kroma's
 * library from the next start. Nothing is deleted: the old folder stays until you remove it. A file already there
 * with the same size is kept (a move that stopped halfway carries on). Kroma's own files get their paths rewritten
 * so they point into the new library.
 */
export async function moveLibrary(place: LibraryPlace, customDir: string | undefined, progress: (fraction: number, message: string) => void, signal: AbortSignal): Promise<string> {
	const target = place === "local" ? computerLibrary() : place === "custom" ? join(customDir ?? "", LIBRARY_NAME) : (() => {
		const root = cloudsHere()[place];
		if (!root) throw new Error(t("{name} isn't on this computer. Install its app and sign in first.", { name: CLOUDS.find((c) => c.id === place)?.name ?? place }));
		return join(root, LIBRARY_NAME);
	})();
	if (place === "custom" && !customDir) throw new Error(t("Choose a folder first."));
	const from = LIBRARY.dir;
	if (relative(from, target) === "") {
		writeChoice({ place, dir: target });
		return target;
	}
	const inside = relative(from, target);
	if (!inside.startsWith("..") && !isAbsolute(inside)) throw new Error(t("The new place can't be inside the library itself."));

	progress(-1, t("Looking at the library…"));
	const files = await listFiles(from);
	const total = files.reduce((sum, f) => sum + f.size, 0) || 1;
	let done = 0;
	// A file already in the new place is kept when it's as new as this one or newer (another computer's work, or a
	// move that stopped halfway); an older copy there (say, the library you moved away from weeks ago) is replaced.
	for (const [i, f] of files.entries()) {
		if (signal.aborted) throw new Error("Cancelled");
		const dest = join(target, f.rel);
		const there = await stat(dest).catch(() => null);
		const mine = await stat(join(from, f.rel)).catch(() => null);
		if (!there || (mine && mine.mtimeMs > there.mtimeMs + 1000)) {
			await mkdir(dirname(dest), { recursive: true });
			await copyWhole(join(from, f.rel), dest);
		}
		done += f.size;
		if (i % 5 === 0 || f.size > 20_000_000) progress(done / total, t("Copying {done} of {total} files…", { done: i + 1, total: files.length }));
	}
	// Every Kroma file in the new place (copied now or before, even by a move that stopped halfway): paths into the
	// old library become "@library/…", which opens in the new one. Channel presets (kept with the settings) too.
	progress(0.99, t("Updating projects…"));
	const kromaFiles = [...(await listFiles(target)).map((f) => join(target, f.rel)).filter((path) => isKromaFile(relative(target, path))), join(app.getPath("userData"), "channels.json")];
	for (const dest of kromaFiles) {
		try {
			const json = JSON.parse(readFileSync(dest, "utf8"));
			writeFileSync(dest, JSON.stringify(toLibraryPaths(json, from), null, "\t"));
		} catch {
			// Not there, or not readable as JSON: left as it is.
		}
	}
	mkdirSync(target, { recursive: true });
	writeChoice({ place, dir: target });
	return target;
}

/** Copies through a temporary name, so a copy that stops halfway never looks like the whole file. */
async function copyWhole(from: string, to: string): Promise<void> {
	const tmp = join(dirname(to), `.${to.split(/[\\/]/).pop()}.copying`);
	try {
		await copyFile(from, tmp);
		renameSync(tmp, to);
	} catch (err) {
		rmSync(tmp, { force: true });
		throw err;
	}
}

/** Whether a folder already holds a Kroma library (kept there by another computer). */
export const isLibrary = (dir: string) => ["projects", "batch.json", "downloads", "voice-cache"].some((n) => existsSync(join(dir, n)));

/** Restarts Kroma (after a move, so everything uses the new library). */
export function restartForLibrary(): void {
	app.relaunch();
	app.exit(0);
}

/**
 * A file you add from outside the library (a video on the Desktop, a logo), when the library is in a cloud or another
 * chosen folder: copied into <library>/media, so the project keeps working on any computer. On this computer's
 * library it's used where it is. The same file added again isn't copied twice.
 */
export async function intoLibrary(path: string): Promise<string> {
	if (LIBRARY.place === "local" || LIBRARY.missing) return path;
	const inside = relative(LIBRARY.dir, path);
	if (!inside.startsWith("..") && !isAbsolute(inside)) return path;
	const dir = join(LIBRARY.dir, "media");
	await mkdir(dir, { recursive: true });
	const size = (await stat(path)).size;
	const name = path.split(/[\\/]/).pop() ?? "file";
	const dot = name.lastIndexOf(".");
	const [stem, ext] = dot > 0 ? [name.slice(0, dot), name.slice(dot)] : [name, ""];
	for (let n = 1; ; n++) {
		const dest = join(dir, n === 1 ? name : `${stem} (${n})${ext}`);
		const there = await stat(dest).catch(() => null);
		if (there?.size === size) return dest;
		if (!there) {
			await copyWhole(path, dest);
			return dest;
		}
	}
}
