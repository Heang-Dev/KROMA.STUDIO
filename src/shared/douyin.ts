// Douyin videos. Douyin's web page asks for a video's details with signatures its own scripts work out, so tools
// that ask directly (yt-dlp) get "403 Forbidden" with or without cookies. Kroma opens the page in a hidden window of
// its own instead (main/douyinPage), reads the details the page receives, and downloads the file they point to.
// No account is used; it's the same video anyone sees on the page.

/**
 * A single Douyin video's link: a share link (v.douyin.com/…), a video page, or a video opened over a feed or search
 * (…?modal_id=…). Not a profile.
 */
export const isDouyinVideo = (url: string): boolean =>
	/^https?:\/\/v\.douyin\.com\/[\w-]+/i.test(url) || /^https?:\/\/(www\.)?(douyin|iesdouyin)\.com\/(video|note|share\/video)\/\d+/i.test(url) || /^https?:\/\/(www\.)?douyin\.com\/.*[?&]modal_id=\d+/i.test(url);

/** The video's number in a link, when the link has it (a share link only has it after it opens). */
export const douyinVideoId = (url: string): string | undefined => url.match(/(?:\/video\/|\/note\/|\/share\/video\/|[?&]modal_id=)(\d+)/)?.[1];

/**
 * The page to open for a link: the video's own page, which loads its details for anyone. (A feed with the video
 * opened over it, ?modal_id=…, loads them differently.)
 */
export function douyinPageUrl(url: string): string {
	const id = douyinVideoId(url);
	return id ? `https://www.douyin.com/video/${id}` : url;
}

interface Address {
	url_list?: string[];
	width?: number;
	height?: number;
}

export interface DouyinDetail {
	aweme_detail?: {
		aweme_id?: string;
		desc?: string;
		duration?: number;
		video?: {
			play_addr?: Address;
			bit_rate?: { bit_rate?: number; is_h265?: number; format?: string; play_addr?: Address }[];
		};
	} | null;
}

export interface DouyinFile {
	id: string;
	title: string;
	/** Seconds. */
	duration?: number;
	/** The video file (with its sound), straight from Douyin's servers. */
	url: string;
	height?: number;
}

/**
 * The file to download from a video's details: the best single file (picture and sound together, H.264 so every
 * computer plays it) no taller than `maxHeight`; else the smallest one; else the page's own player address.
 */
export function bestDouyinFile(detail: DouyinDetail, maxHeight = 1080): DouyinFile | null {
	const aweme = detail.aweme_detail;
	if (!aweme?.aweme_id) return null;
	const files = (aweme.video?.bit_rate ?? [])
		.filter((b) => b.format === "mp4" && !b.is_h265 && b.play_addr?.url_list?.length)
		.map((b) => ({ url: b.play_addr!.url_list![0], height: Math.min(b.play_addr!.width ?? 0, b.play_addr!.height ?? 0), rate: b.bit_rate ?? 0 }));
	const fits = files.filter((f) => f.height <= maxHeight).sort((a, b) => b.height - a.height || b.rate - a.rate);
	const smallest = [...files].sort((a, b) => a.height - b.height || b.rate - a.rate);
	const pick = fits[0] ?? smallest[0];
	const fallback = aweme.video?.play_addr?.url_list?.[0];
	const url = pick?.url ?? fallback;
	if (!url) return null;
	const title = (aweme.desc ?? "").replace(/\s+/g, " ").trim() || `Douyin ${aweme.aweme_id}`;
	return { id: aweme.aweme_id, title, url, ...(aweme.duration ? { duration: aweme.duration / 1000 } : {}), ...(pick?.height ? { height: pick.height } : {}) };
}
