import { existsSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import type { CoverSettings } from "@shared/cover";
import { isSeriesFolder } from "@shared/cover";

// One cover for a whole series: the design (template, label, colour, title) and one picture, kept in the series' folder
// next to characters.json. Every episode in the folder uses them, with its own episode number.

const FILE = "series-cover.json";
const PICTURE = "series-cover.jpg";

export interface SeriesCover {
	/** The design every episode uses (its number stays its own). */
	design: Partial<CoverSettings>;
	/** The picture every episode uses instead of a frame of its own video (a path on this computer). */
	picture?: string;
}

const folderOf = (projectPath: string | null | undefined) => (projectPath && projectPath.toLowerCase().endsWith(".kroma") && isSeriesFolder(projectPath) ? dirname(projectPath) : null);

export function loadSeriesCover(projectPath: string | null | undefined): SeriesCover | null {
	const dir = folderOf(projectPath);
	if (!dir || !existsSync(join(dir, FILE))) return null;
	try {
		const data = JSON.parse(readFileSync(join(dir, FILE), "utf8")) as { design?: Partial<CoverSettings>; picture?: string };
		const picture = data.picture && existsSync(join(dir, data.picture)) ? join(dir, data.picture) : undefined;
		return { design: data.design ?? {}, ...(picture ? { picture } : {}) };
	} catch {
		return null;
	}
}

/** Makes this design (and picture, a JPEG) the series' cover. False when the project isn't in a series folder. */
export function saveSeriesCover(projectPath: string, design: Partial<CoverSettings>, jpg?: Uint8Array): boolean {
	const dir = folderOf(projectPath);
	if (!dir) return false;
	if (jpg) {
		writeFileSync(join(dir, `${PICTURE}.part`), jpg);
		renameSync(join(dir, `${PICTURE}.part`), join(dir, PICTURE));
	}
	const { time: _time, episode: _episode, ...shared } = design;
	writeFileSync(join(dir, FILE), JSON.stringify({ series: basename(dir), design: shared, ...(jpg || existsSync(join(dir, PICTURE)) ? { picture: PICTURE } : {}) }, null, "\t"));
	return true;
}

/** Back to each episode's own cover. */
export function clearSeriesCover(projectPath: string): void {
	const dir = folderOf(projectPath);
	if (!dir) return;
	rmSync(join(dir, FILE), { force: true });
	rmSync(join(dir, PICTURE), { force: true });
}

/** The other episodes in the series (their project files). */
export function seriesProjects(projectPath: string): string[] {
	const dir = folderOf(projectPath);
	if (!dir) return [];
	return readdirSync(dir)
		.filter((n) => n.toLowerCase().endsWith(".kroma"))
		.map((n) => join(dir, n))
		.filter((p) => p !== projectPath)
		.sort();
}
