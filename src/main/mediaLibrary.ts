import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import type { MediaItem } from "@shared/types";
import { LIBRARY_DIR } from "./download";
import { readStored } from "./library";
import { loadSettings } from "./settings";
import { probe } from "./media";

// The videos you've downloaded (in <library>/downloads), for Media's "Your downloads": every one stays available
// after a new project, not only the ones in the open project. Each download keeps its title, its translation and
// its link in a small "<video>.kroma.json" next to it (the files themselves are named by the site's id, like
// BV1PWYE6LEsN.mp4); the Download Center's own list has the titles of what it downloaded.

const VIDEO = /\.(mp4|mkv|webm|mov|m4v)$/i;
const INFO = "kroma.json";
/** yt-dlp's unfinished pieces: a download in progress (.part), one format before joining (.f137.mp4), the join (.temp.mp4). */
const PARTIAL = /\.part($|-)|\.f\d+\.\w+$|\.temp\.\w+$/i;

export interface DownloadedVideo {
	path: string;
	/** Its title (the file name when Kroma doesn't know it). */
	name: string;
	titleTranslated?: string;
	sourceUrl?: string;
	size: number;
	/** When it was downloaded (ms). */
	added: number;
}

interface Info {
	title?: string;
	titleTranslated?: string;
	sourceUrl?: string;
}

/** One file per video, so a folder holding a whole series keeps each episode's own title. */
const infoFile = (video: string) => `${video}.${INFO}`;

function readJson(path: string): Info | null {
	try {
		return JSON.parse(readFileSync(path, "utf8")) as Info;
	} catch {
		return null;
	}
}

/** What Kroma knows about a video: its own file, else the folder's kroma.json from 0.10.0 (one video per folder). */
function readInfo(video: string): Info {
	const own = readJson(infoFile(video));
	if (own) return own;
	const folder = readJson(join(dirname(video), INFO));
	if (!folder) return {};
	const videos = (() => {
		try {
			return readdirSync(dirname(video)).filter((n) => VIDEO.test(n));
		} catch {
			return [];
		}
	})();
	return videos.length === 1 ? folder : {};
}

/** The Download Center's titles, by video file. */
function centerTitles(): Map<string, Info> {
	const titles = new Map<string, Info>();
	try {
		const center = readStored<{ items?: { mediaPath?: string; title?: string; titleTranslated?: string; url?: string; untitled?: boolean }[] }>(join(LIBRARY_DIR, "downloads", "center.json"));
		for (const i of center.items ?? []) if (i.mediaPath && i.title && !i.untitled) titles.set(i.mediaPath, { title: i.title, titleTranslated: i.titleTranslated, sourceUrl: i.url?.startsWith("http") ? i.url : undefined });
	} catch {
		// No Download Center list yet.
	}
	return titles;
}

/** Where downloads go: the library's downloads folder, and the folder chosen in Settings → Folders, if another. */
function downloadFolders(): string[] {
	const own = loadSettings().downloadDir;
	const library = join(LIBRARY_DIR, "downloads");
	return own && own !== library ? [library, own] : [library];
}

/** Keeps what Kroma knows about a downloaded video (title, translated title, link) next to it. */
export function rememberDownload(video: string, info: Info): void {
	if (!downloadFolders().some((dir) => video.startsWith(dir))) return;
	const merged = { ...readInfo(video), ...Object.fromEntries(Object.entries(info).filter(([, v]) => v)) };
	try {
		writeFileSync(infoFile(video), JSON.stringify(merged, null, "\t"));
	} catch {
		// The folder is gone or read-only: nothing to keep.
	}
}

/** Every downloaded video, newest first. */
export function listDownloads(): DownloadedVideo[] {
	const out: DownloadedVideo[] = [];
	const seen = new Set<string>();
	const center = centerTitles();
	const walk = (dir: string, depth: number) => {
		let names: string[];
		try {
			names = readdirSync(dir);
		} catch {
			return;
		}
		for (const name of names) {
			if (name.startsWith(".")) continue;
			const path = join(dir, name);
			let s: ReturnType<typeof statSync>;
			try {
				s = statSync(path);
			} catch {
				continue;
			}
			if (s.isDirectory()) {
				if (depth > 0) walk(path, depth - 1);
			} else if (VIDEO.test(name) && !PARTIAL.test(name) && !seen.has(path)) {
				seen.add(path);
				const info = { ...center.get(path), ...readInfo(path) };
				out.push({ path, name: info.title || basename(name).replace(VIDEO, ""), titleTranslated: info.titleTranslated, sourceUrl: info.sourceUrl, size: s.size, added: s.mtimeMs });
			}
		}
	};
	for (const root of downloadFolders()) walk(root, 2);
	return out.sort((a, b) => b.added - a.added);
}

/** A downloaded video ready for a project: probed, with its title, link and the site's subtitles next to it. */
export async function downloadAsMedia(video: string): Promise<MediaItem> {
	if (!existsSync(video)) throw new Error("The video was moved or deleted.");
	const media = await probe(video);
	const info = { ...centerTitles().get(video), ...readInfo(video) };
	const siteSubtitles: Record<string, string> = {};
	const stem = basename(video).replace(VIDEO, "");
	for (const name of readdirSync(dirname(video))) {
		const match = name.startsWith(`${stem}.`) && name.match(/\.([A-Za-z-]+)\.srt$/);
		if (match) siteSubtitles[match[1]] = join(dirname(video), name);
	}
	return {
		...media,
		name: info.title || media.name,
		...(info.sourceUrl ? { sourceUrl: info.sourceUrl } : {}),
		...(info.titleTranslated ? { titleTranslated: info.titleTranslated } : {}),
		...(Object.keys(siteSubtitles).length ? { siteSubtitles } : {}),
	};
}
