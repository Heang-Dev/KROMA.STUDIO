import { mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { downloadErrorMessage, normalizeLink } from "@shared/links";
import type { DownloadResult } from "@shared/types";
import { probe } from "./media";
import { findTool, requireTool, run } from "./tools";
import { t } from "@shared/i18n";
import { isDouyinVideo } from "@shared/douyin";
import { readDouyinVideo } from "./douyinPage";
import { LIBRARY } from "./library";

/**
 * Kroma's library (downloads, exports, the Batch list, stories, voices): Google Drive, another cloud, this computer
 * or any folder (see ./library). KROMA_LIBRARY_DIR points test runs at a temporary folder, so they never touch the
 * real library (like KROMA_USER_DATA for the settings).
 */
export const LIBRARY_DIR = LIBRARY.dir;

// Chinese first (Bilibili's AI subtitles are "ai-zh"), then English as a fallback source.
const SUB_LANGS = "zh-Hans,zh-Hant,zh,zh-CN,zh-TW,ai-zh,en";
export const SUB_ARGS = ["--write-subs", "--write-auto-subs", "--sub-langs", SUB_LANGS, "--convert-subs", "srt"];

/** Best video up to this height, as MP4 when the site has it (so it plays everywhere without converting). */
export const formatFor = (height: "1080" | "720" | "480") => `bv*[height<=${height}][ext=mp4]+ba[ext=m4a]/bv*[height<=${height}]+ba/b[height<=${height}]/bv*+ba/b`;

/** Progress, title and the final file, in lines Kroma reads (see readProgress). */
export const PROGRESS_ARGS = [
	// --print makes yt-dlp quiet, which hides the progress lines too unless asked for.
	"--progress",
	"--newline",
	"--no-simulate",
	"--merge-output-format",
	"mp4",
	"--progress-template",
	"download:KROMA_PROGRESS %(progress._percent_str)s|%(progress._speed_str)s|%(progress._eta_str)s|%(progress.speed)s|%(progress.eta)s",
	"--print",
	"before_dl:KROMA_TITLE %(title)s",
	"--print",
	"before_dl:KROMA_FORMAT %(format_id)s",
	"--print",
	"after_move:KROMA_FILE %(filepath)s",
];

/**
 * What every yt-dlp run needs: Kroma's ffmpeg (bundled on Windows and Linux), your browser's logins when chosen, and
 * a JavaScript runtime for YouTube. YouTube's pages need JavaScript solved (without it some formats go missing);
 * Kroma's own Electron runs as Node for that (ELECTRON_RUN_AS_NODE), so nothing else has to be installed.
 */
export function ytdlpCommon(cookiesBrowser: string): { args: string[]; env: Record<string, string> } {
	const ffmpeg = findTool("ffmpeg");
	return {
		args: [
			...(ffmpeg ? ["--ffmpeg-location", ffmpeg] : []),
			// Only this one: yt-dlp would otherwise pick Deno when it happens to be installed.
			"--no-js-runtimes",
			"--js-runtimes",
			`node:${process.execPath}`,
			// Your browser's logins unlock 1080p on Bilibili and videos that need an account.
			...(cookiesBrowser ? ["--cookies-from-browser", cookiesBrowser] : []),
		],
		env: { ELECTRON_RUN_AS_NODE: "1" },
	};
}

export const defaultDownloadDir = () => join(LIBRARY_DIR, "downloads");

export async function downloadLink(
	pasted: string,
	cookiesBrowser: string,
	downloadDir: string,
	onProgress: (progress: number, message: string) => void,
	signal?: AbortSignal,
): Promise<DownloadResult> {
	const ytdlp = requireTool("yt-dlp");
	const url = normalizeLink(pasted);
	const dir = join(downloadDir || defaultDownloadDir(), String(Date.now()));
	mkdirSync(dir, { recursive: true });

	const { args, env } = ytdlpCommon(cookiesBrowser);
	const baseArgs = [
		...args,
		"--no-playlist",
		"-f",
		formatFor("1080"),
		"-o",
		join(dir, "%(id)s.%(ext)s"),
		...PROGRESS_ARGS,
	];
	let subArgs = SUB_ARGS;
	let pageTitle = "";

	let title = "";
	let file = "";
	const onLine = (line: string) => {
		if (line.startsWith("KROMA_TITLE ")) title = line.slice(12).trim();
		else if (line.startsWith("KROMA_FILE ")) file = line.slice(11).trim();
		else if (line.startsWith("KROMA_PROGRESS ")) {
			const [pct, speed, eta] = line.slice(15).split("|").map((s) => s.trim());
			const value = Number.parseFloat(pct) / 100;
			if (Number.isFinite(value)) onProgress(Math.min(0.99, value), t("Downloading {percent} · {speed} · {eta} left", { percent: pct, speed, eta }));
		} else if (line.includes("Merging formats")) onProgress(0.99, t("Joining video and audio…"));
		else if (line.includes("Writing video subtitles")) onProgress(-1, t("Getting the site's subtitles…"));
	};

	onProgress(-1, t("Reading the link…"));
	// Douyin: the file's address comes from the video page (main/douyinPage); yt-dlp then downloads the file.
	let target = url;
	if (isDouyinVideo(url)) {
		onProgress(-1, t("Opening the Douyin page…"));
		const video = await readDouyinVideo(url, 1080, signal);
		target = video.url;
		baseArgs.push("--referer", "https://www.douyin.com/", "-o", join(dir, `${video.id}.%(ext)s`));
		subArgs = [];
		pageTitle = video.title;
	}
	try {
		try {
			await run(ytdlp, [...baseArgs, ...subArgs, target], { onLine, signal, env });
		} catch (err) {
			if (signal?.aborted) throw err;
			const message = err instanceof Error ? err.message : String(err);
			// Subtitle requests sometimes get rate limited; the video matters more, so retry without them.
			// A link yt-dlp can't read at all fails the same way twice, so don't retry those.
			if (file || /unsupported url|generic information extractor|drm|private|sign in/i.test(message)) throw err;
			onProgress(-1, t("Retrying without the site's subtitles…"));
			await run(ytdlp, [...baseArgs, target], { onLine, signal, env });
		}
	} catch (err) {
		if (signal?.aborted) throw err;
		throw new Error(downloadErrorMessage(err instanceof Error ? err.message : String(err), url));
	}
	if (!file) throw new Error(t("The download finished but no video file was found."));

	const media = await probe(file);
	const siteSubtitles: Record<string, string> = {};
	for (const name of readdirSync(dir)) {
		const match = name.match(/\.([A-Za-z-]+)\.srt$/);
		if (match) siteSubtitles[match[1]] = join(dir, name);
	}
	title = pageTitle || title;
	media.name = title || media.name;
	media.sourceUrl = url;
	media.siteSubtitles = siteSubtitles;
	// Kept next to the video, so it's listed with its title in Media's "Your downloads" later.
	try {
		writeFileSync(`${file}.kroma.json`, JSON.stringify({ title: media.name, sourceUrl: url }, null, "\t"));
	} catch {
		// Only the listing's title is lost.
	}
	return { media, title: title || media.name };
}
