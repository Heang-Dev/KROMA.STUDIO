import { createHash } from "node:crypto";
import { existsSync, mkdirSync, renameSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { app } from "electron";
import { findTool, run } from "./tools";

// Small pictures for the Downloads page: a site's picture for a listed video (fetched once; the page itself only shows
// files from this computer), and a frame of each downloaded file. Kept on this computer, in Kroma's own cache.

const dir = () => join(app.getPath("userData"), "cache", "thumbs");
const key = (text: string) => createHash("sha1").update(text).digest("hex").slice(0, 16);
const inFlight = new Map<string, Promise<string | null>>();

const TYPES: Record<string, string> = { "image/jpeg": ".jpg", "image/jpg": ".jpg", "image/png": ".png", "image/webp": ".webp", "image/gif": ".gif" };
const EXTENSIONS = [".jpg", ".png", ".webp", ".gif"];

/** Sites that only show their pictures to their own pages. */
function referer(url: string): string | undefined {
	const host = new URL(url).hostname;
	if (/douyin|douyinpic|byteimg|zjcdn/.test(host)) return "https://www.douyin.com/";
	if (/hdslb|bilibili/.test(host)) return "https://www.bilibili.com/";
	return undefined;
}

/** A site's picture, saved on this computer (null when it can't be had). */
export function siteThumbnail(url: string): Promise<string | null> {
	if (!/^https:\/\//.test(url)) return Promise.resolve(null);
	const base = join(dir(), key(url));
	const known = EXTENSIONS.map((ext) => `${base}${ext}`).find((f) => existsSync(f));
	if (known) return Promise.resolve(known);
	return once(base, async () => {
		const from = referer(url);
		const response = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36", ...(from ? { Referer: from } : {}) }, signal: AbortSignal.timeout(15_000) });
		const type = response.headers.get("content-type") ?? "";
		const ext = TYPES[type.split(";")[0].trim()];
		if (!response.ok || !ext) return null;
		const out = `${base}${ext}`;
		const bytes = Buffer.from(await response.arrayBuffer());
		if (bytes.length > 5_000_000) return null;
		mkdirSync(dir(), { recursive: true });
		writeFileSync(`${out}.part`, bytes);
		renameSync(`${out}.part`, out);
		return out;
	});
}

/**
 * A frame from a video file on this computer, `at` seconds in (3 by default: the very start is often black; an
 * episode of a series is better a little further in, past its opening titles).
 */
export function fileThumbnail(file: string, at = 3): Promise<string | null> {
	let stat: ReturnType<typeof statSync>;
	try {
		stat = statSync(file);
	} catch {
		return Promise.resolve(null);
	}
	const seconds = Math.max(0, Math.round(Number.isFinite(at) ? at : 3));
	const out = join(dir(), `${key(`${file}|${stat.size}|${stat.mtimeMs}|${seconds === 3 ? "" : seconds}`)}.jpg`);
	if (existsSync(out)) return Promise.resolve(out);
	const ffmpeg = findTool("ffmpeg");
	if (!ffmpeg) return Promise.resolve(null);
	return once(out, async () => {
		mkdirSync(dir(), { recursive: true });
		const part = `${out}.part.jpg`;
		// That far in, or the first frame of a shorter video.
		for (const from of [String(seconds), "0"]) {
			await run(ffmpeg, ["-y", "-v", "error", "-ss", from, "-i", file, "-frames:v", "1", "-vf", "scale=480:-2", "-q:v", "5", part]).catch(() => "");
			if (existsSync(part) && statSync(part).size > 0) {
				renameSync(part, out);
				return out;
			}
		}
		return null;
	});
}

/** One job per picture, however many rows ask for it at once; a failure is just no picture. */
function once(out: string, make: () => Promise<string | null>): Promise<string | null> {
	const running = inFlight.get(out);
	if (running) return running;
	const job = make()
		.catch(() => null)
		.finally(() => inFlight.delete(out));
	inFlight.set(out, job);
	return job;
}
