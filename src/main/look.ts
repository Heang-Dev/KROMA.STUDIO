import { readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { type BrowserWindow, dialog } from "electron";
import { type Look, type LookResult, type SeriesEpisode, applyLook, byEpisodeName, hasLook } from "@shared/look";
import type { Project } from "@shared/types";
import { t } from "@shared/i18n";
import { LIBRARY_DIR } from "./download";

// Style → "Use this look for other episodes…": the other projects in the open project's folder (its series), and
// giving them the look by rewriting their files. The open project itself is never written here (the editor saves it).

const isProject = (name: string) => name.toLowerCase().endsWith(".kroma") && !name.startsWith(".");
const same = (a: string, b: string) => resolve(a) === resolve(b);

function readProject(path: string): Project {
	const project = JSON.parse(readFileSync(path, "utf8")) as Project;
	if (!project || typeof project !== "object" || !project.style || !Array.isArray(project.cues)) throw new Error(t("Not a Kroma project"));
	return project;
}

/** The other projects next to this one, by episode number, and whether each already has the look. */
export function listSeries(projectPath: string, look: Look): SeriesEpisode[] {
	const dir = dirname(projectPath);
	return readdirSync(dir)
		.filter(isProject)
		.map((name) => join(dir, name))
		.filter((path) => !same(path, projectPath))
		.map((path): SeriesEpisode => {
			const name = basename(path).replace(/\.kroma$/i, "");
			try {
				return { path, name, same: hasLook(readProject(path), look) };
			} catch {
				return { path, name, same: false, error: t("Couldn't read this project") };
			}
		})
		.sort(byEpisodeName);
}

/** Written to a temporary file next to it first, so a crash never leaves half a project. */
function writeAtomically(path: string, project: Project): void {
	const tmp = join(dirname(path), `.${basename(path)}.${process.pid}.tmp`);
	try {
		writeFileSync(tmp, JSON.stringify(project, null, "\t"));
		renameSync(tmp, path);
	} catch (err) {
		rmSync(tmp, { force: true });
		throw err;
	}
}

/** Gives these projects the look. Files that can't be read or written are skipped and listed; `openPath` is never touched. */
export function applyLookToFiles(paths: string[], look: Look, openPath: string | null): LookResult {
	const result: LookResult = { done: [], failed: [] };
	for (const path of [...new Set(paths)]) {
		if (openPath && same(path, openPath)) continue;
		let project: Project;
		try {
			project = readProject(path);
		} catch {
			result.failed.push({ path, reason: t("Couldn't read this project") });
			continue;
		}
		try {
			writeAtomically(path, applyLook(project, look));
			result.done.push(path);
		} catch (err) {
			result.failed.push({ path, reason: err instanceof Error ? err.message : String(err) });
		}
	}
	return result;
}

/** Asks for the project whose look Batch copies. */
export async function pickLookProject(window: BrowserWindow, current?: string): Promise<string | null> {
	const res = await dialog.showOpenDialog(window, { properties: ["openFile"], defaultPath: current ? dirname(current) : join(LIBRARY_DIR, "projects"), filters: [{ name: t("Kroma project"), extensions: ["kroma"] }] });
	return res.canceled ? null : res.filePaths[0];
}
