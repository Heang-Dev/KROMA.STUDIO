import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import type { MediaItem } from "@shared/types";
import { LIBRARY_DIR } from "./download";
import { probe } from "./media";

// The videos you've downloaded (in <library>/downloads), for Media's "Your downloads": every one stays available
// after a new project, not only the ones in the open project. Each download keeps its title, its translation and
// its link in a small kroma.json next to it (the files themselves are named by the site's id, like BV1PWYE6LEsN.mp4).

const VIDEO = /\.(mp4|mkv|webm|mov|m4v)$/i;
const INFO = "kroma.json";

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

const infoFile = (video: string) => join(dirname(video), INFO);

function readInfo(video: string): Info {
	try {
		return JSON.parse(readFileSync(infoFile(video), "utf8")) as Info;
	} catch {
		return {};
	}
}

/** Keeps what Kroma knows about a downloaded video (title, translated title, link) next to it. */
export function rememberDownload(video: string, info: Info): void {
	if (!video.startsWith(join(LIBRARY_DIR, "downloads"))) return;
	const merged = { ...readInfo(video), ...Object.fromEntries(Object.entries(info).filter(([, v]) => v)) };
	try {
		writeFileSync(infoFile(video), JSON.stringify(merged, null, "\t"));
	} catch {
		// The folder is gone or read-only: nothing to keep.
	}
}

/** Every downloaded video, newest first. */
export function listDownloads(): DownloadedVideo[] {
	const root = join(LIBRARY_DIR, "downloads");
	const out: DownloadedVideo[] = [];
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
			} else if (VIDEO.test(name) && !name.includes(".part")) {
				const info = readInfo(path);
				out.push({ path, name: info.title || basename(name).replace(VIDEO, ""), titleTranslated: info.titleTranslated, sourceUrl: info.sourceUrl, size: s.size, added: s.mtimeMs });
			}
		}
	};
	walk(root, 2);
	return out.sort((a, b) => b.added - a.added);
}

/** A downloaded video ready for a project: probed, with its title, link and the site's subtitles next to it. */
export async function downloadAsMedia(video: string): Promise<MediaItem> {
	if (!existsSync(video)) throw new Error("The video was moved or deleted.");
	const media = await probe(video);
	const info = readInfo(video);
	const siteSubtitles: Record<string, string> = {};
	const stem = basename(video).replace(VIDEO, "");
	for (const name of readdirSync(dirname(video))) {
		const match = name.startsWith(stem) && name.match(/\.([A-Za-z-]+)\.srt$/);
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
