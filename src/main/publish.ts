import { existsSync, openAsBlob } from "node:fs";
import { basename } from "node:path";
import { uploadGroups } from "@shared/batch";
import type { PostAccount, PostProfile, PublishPlatform, PublishRequest, PublishResult } from "@shared/types";
import { t } from "@shared/i18n";

// One-click posting through Upload-Post (upload-post.com): your YouTube, Facebook and TikTok accounts are connected
// once on their site; Kroma uploads the video once with each platform's own title and text, then follows the result.
// Docs: https://docs.upload-post.com/api/upload-video · status · user-profiles · current-user

const BASE = () => (process.env.KROMA_POST_API || "https://api.upload-post.com").replace(/\/$/, "");

async function call<T>(key: string, path: string, init: RequestInit = {}, timeoutMs = 30_000): Promise<T> {
	if (!key) throw new Error(t("Add your Upload-Post API key in Settings → Posting first."));
	let response: Response;
	try {
		response = await fetch(`${BASE()}${path}`, { ...init, headers: { Authorization: `Apikey ${key}`, ...(init.headers as Record<string, string>) }, signal: init.signal ?? AbortSignal.timeout(timeoutMs) });
	} catch (err) {
		if ((err as Error).name === "AbortError" || (err as Error).name === "TimeoutError") throw new Error(t("Upload-Post didn't answer in time. Check your internet and try again."));
		throw new Error(t("Can't reach Upload-Post. Check your internet connection."));
	}
	const body = (await response.json().catch(() => ({}))) as Record<string, unknown>;
	if (response.status === 401) throw new Error(t("Upload-Post refused the API key. Copy it again from app.upload-post.com → API Keys into Settings → Posting."));
	if (!response.ok || body.success === false) throw new Error(postError(String(body.error_code ?? body.code ?? ""), String(body.message ?? body.error ?? ""), response.status));
	return body as T;
}

/**
 * A people-friendly reason for what Upload-Post refused: its monthly allowance, a platform's daily cap, a platform the
 * plan doesn't include (TikTok on the free plan). Anything else keeps Upload-Post's own words.
 */
export function postError(code: string, message: string, status = 0): string {
	const text = `${code} ${message}`.toLowerCase();
	if (/monthly_limit_reached|monthly (upload )?(limit|allowance)|uploads? (are )?used up/.test(text))
		return t("This month's Upload-Post uploads are used up (the free plan has 10: one per platform per video). Upgrade the plan or wait until they reset.");
	if (/daily_cap_reached|daily posting cap/.test(text)) return message ? `${message} ${t("Try again later.")}` : t("That platform's posts for today are used up. Try again later.");
	if (/profile_blocked|not (available|allowed) on (your|the) (current )?plan|blocked_by_plan/.test(text))
		return t("Upload-Post's free plan doesn't include TikTok. Posting to TikTok needs a paid plan (from Basic).");
	if (status === 429) return message || t("Upload-Post says to slow down. Wait a little and try again.");
	return message || t("Upload-Post error {status}", { status });
}

interface RawUsage {
	used?: number | null;
	limit?: number | null;
	remaining?: number | null;
	unlimited?: boolean;
	resets_at?: string | null;
}

/** Checks the key and says whose account and plan it is, with this month's uploads (nothing is used by asking). */
export async function postAccount(key: string): Promise<PostAccount> {
	const me = await call<{ email?: string; plan?: string; api_usage?: RawUsage }>(key, "/api/uploadposts/me", {}, 15_000);
	return { email: me.email ?? "", plan: me.plan ?? "", ...(me.api_usage ? { usage: usageOf(me.api_usage) } : {}) };
}

export function usageOf(raw: RawUsage): NonNullable<PostAccount["usage"]> {
	if (raw.unlimited) return { unlimited: true, used: raw.used ?? 0, limit: 0, remaining: 0 };
	const limit = raw.limit ?? 10;
	const used = raw.used ?? 0;
	return { unlimited: false, used, limit, remaining: Math.max(0, raw.remaining ?? limit - used), ...(raw.resets_at ? { resetsAt: raw.resets_at } : {}) };
}

interface RawAccount {
	handle?: string;
	display_name?: string;
	username?: string;
	reauth_required?: boolean;
}

/** The profiles on the account and which social accounts each has connected. */
export async function postProfiles(key: string): Promise<PostProfile[]> {
	const res = await call<{ profiles?: { username: string; display_name?: string; social_accounts?: Record<string, RawAccount | string | null> }[] }>(key, "/api/uploadposts/users");
	return (res.profiles ?? []).map((p) => {
		const accounts: PostProfile["accounts"] = {};
		for (const platform of ["youtube", "facebook", "tiktok"] as PublishPlatform[]) {
			const a = p.social_accounts?.[platform];
			if (a && typeof a === "object") accounts[platform] = { name: a.display_name || a.handle || a.username || platform, handle: a.handle, needsReconnect: Boolean(a.reauth_required) };
		}
		return { username: p.username, displayName: p.display_name || p.username, accounts };
	});
}

/** A profile for Kroma's posts, made on first use (the free plan allows 2). */
export async function ensureProfile(key: string, wanted: string): Promise<string> {
	const profiles = await postProfiles(key);
	if (wanted && profiles.some((p) => p.username === wanted)) return wanted;
	if (profiles.length) return profiles[0].username;
	await call(key, "/api/uploadposts/users", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username: "kroma", display_name: "Kroma Studio" }) });
	return "kroma";
}

/** A one-time page (valid 48 h) where you sign in to YouTube, Facebook and TikTok to connect them to the profile. */
export async function connectLink(key: string, profile: string): Promise<string> {
	const res = await call<{ access_url: string }>(key, "/api/uploadposts/users/generate-jwt", {
		method: "POST",
		headers: { "Content-Type": "application/json" },
		body: JSON.stringify({ username: profile, platforms: ["youtube", "facebook", "tiktok"], connect_title: "Connect your accounts to Kroma Studio" }),
	});
	return res.access_url;
}

export async function facebookPages(key: string, profile: string): Promise<{ id: string; name: string }[]> {
	const res = await call<{ pages?: { id?: string; name?: string; page_id?: string; page_name?: string }[] }>(key, `/api/uploadposts/facebook/pages?profile=${encodeURIComponent(profile)}`);
	return facebookPageList(res.pages);
}

/** Upload-Post names a Page `id`/`name` (older answers said `page_id`/`page_name`). Pages without an id are left out. */
export function facebookPageList(pages: { id?: string; name?: string; page_id?: string; page_name?: string }[] | undefined): { id: string; name: string }[] {
	return (pages ?? []).flatMap((p) => {
		const id = p.id ?? p.page_id;
		return id ? [{ id: String(id), name: p.name ?? p.page_name ?? String(id) }] : [];
	});
}

// Platform limits for the text (YouTube title 100, description 5000, tags 500 in all; TikTok caption 2200).
const clip = (text: string, max: number) => (text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text);
const withTags = (text: string, tags: string[]) => [text.trim(), tags.map((t) => `#${t.replace(/^#/, "").replace(/\s+/g, "")}`).join(" ")].filter(Boolean).join("\n\n");

function youtubeTags(tags: string[]): string[] {
	const out: string[] = [];
	let total = 0;
	for (const t of tags.map((x) => x.replace(/^#/, "").trim()).filter(Boolean)) {
		if (total + t.length + 1 > 480) break;
		out.push(t);
		total += t.length + 1;
	}
	return out;
}

/** The multipart fields for one upload (without the file), in Upload-Post's names. */
export function uploadFields(req: PublishRequest): [string, string][] {
	const f: [string, string][] = [["user", req.profile], ["async_upload", "true"]];
	for (const p of req.platforms) f.push(["platform[]", p]);
	// `title` is required, and every platform falls back to it.
	f.push(["title", clip(req.youtube?.title || req.facebook?.title || req.tiktok?.caption || "Video", 100)]);
	if (req.platforms.includes("youtube") && req.youtube) {
		f.push(["youtube_title", clip(req.youtube.title, 100)], ["youtube_description", clip(withTags(req.youtube.description, req.youtube.tags), 5000)], ["privacyStatus", req.youtube.privacy]);
		for (const t of youtubeTags(req.youtube.tags)) f.push(["tags[]", t]);
	}
	if (req.platforms.includes("facebook") && req.facebook) {
		f.push(["facebook_title", clip(req.facebook.title, 255)], ["facebook_description", withTags(req.facebook.description, req.facebook.tags)], ["facebook_media_type", req.facebook.mediaType]);
		if (req.facebook.pageId) f.push(["facebook_page_id", req.facebook.pageId]);
	}
	if (req.platforms.includes("tiktok") && req.tiktok) {
		f.push(["tiktok_title", clip(withTags(req.tiktok.caption, req.tiktok.tags), 2200)]);
		if (req.tiktok.mode === "draft") f.push(["post_mode", "MEDIA_UPLOAD"]);
	}
	return f;
}

interface StatusResult {
	platform?: string;
	success?: boolean;
	status?: string;
	message?: string;
	error?: string;
	error_message?: string | null;
	url?: string;
	post_url?: string | null;
}

/** A platform's own status while Upload-Post works on it; only `completed`, `skipped` and `failed` are final. */
const FINAL_DONE = new Set(["completed", "skipped"]);
/** What Upload-Post says while a platform is still queued or uploading, even when `success` is already set. */
const STILL_WORKING = /^(queued|pending|processing|in[ _]progress|uploading|retryable)/i;

/**
 * Upload-Post answers with results keyed by platform (sync) or as a list (async status): one shape for Kroma.
 * While a post is still going, a platform's entry can carry `success: false` (or `true` with "Queued") before it has
 * finished, so a failure counts only with a `failed` status or an error message, and a success only once it says so.
 */
export function normaliseResults(results: unknown): PublishResult[] {
	const list: (StatusResult & { platform: string })[] = Array.isArray(results)
		? (results as StatusResult[]).filter((r) => r.platform).map((r) => ({ ...r, platform: r.platform! }))
		: Object.entries((results ?? {}) as Record<string, StatusResult>).map(([platform, r]) => ({ ...r, platform }));
	return list.map((r) => {
		const error = r.error_message || r.error || undefined;
		const url = r.post_url || r.url || undefined;
		const status = r.status?.toLowerCase();
		let state: PublishResult["state"];
		if (status) state = status === "failed" ? "failed" : FINAL_DONE.has(status) ? "done" : "working";
		else if (r.success === false) state = error ? "failed" : "working";
		else if (r.success === true) state = url || !STILL_WORKING.test(r.message ?? "") ? "done" : "working";
		else state = "working";
		const said = error || r.message || undefined;
		const code = (r as { error_code?: string }).error_code ?? "";
		return { platform: r.platform as PublishPlatform, state, url, message: state === "failed" && (said || code) ? postError(code, said ?? "") : said };
	});
}

/**
 * Posts to every chosen platform, each with the file of its own format (16:9 for YouTube, 9:16 for TikTok, …): one
 * upload per file, one after another, then the results together.
 */
export async function publish(key: string, req: PublishRequest, onProgress: (p: number, m: string) => void, signal?: AbortSignal): Promise<PublishResult[]> {
	const groups = uploadGroups(req);
	if (groups.length === 1) return publishOne(key, { ...req, video: groups[0].video }, onProgress, signal);
	const results: PublishResult[] = [];
	for (const [i, group] of groups.entries()) {
		const part = (p: number, m: string) => onProgress(p < 0 ? -1 : (i + p) / groups.length, t("Upload {n}/{total} · {message}", { n: i + 1, total: groups.length, message: m }));
		// Each upload has its own key (the same one on a retry), so neither posts twice.
		results.push(...(await publishOne(key, { ...req, video: group.video, platforms: group.platforms, idempotencyKey: `${req.idempotencyKey}-${i + 1}` }, part, signal)));
	}
	return req.platforms.map((p) => results.find((r) => r.platform === p) ?? { platform: p, state: "failed", message: t("No answer for this platform.") });
}

/** Upload-Post's field for a custom thumbnail, per platform (docs: upload-video). */
const COVER_FIELD: Record<PublishPlatform, string> = { youtube: "thumbnail", facebook: "facebook_thumbnail", tiktok: "tiktok_cover_image" };
const imageType = (file: string) => (/\.png$/i.test(file) ? "image/png" : /\.webp$/i.test(file) ? "image/webp" : "image/jpeg");

/**
 * Uploads the video once to every platform of the request and follows it until each platform is done.
 * The idempotency key stops a retried request from posting twice.
 */
async function publishOne(key: string, req: PublishRequest, onProgress: (p: number, m: string) => void, signal?: AbortSignal): Promise<PublishResult[]> {
	const form = new FormData();
	for (const [name, value] of uploadFields(req)) form.append(name, value);
	form.append("video", await openAsBlob(req.video, { type: "video/mp4" }), basename(req.video));
	// The episode's cover as each platform's thumbnail (a platform that can't take it still gets the video).
	for (const platform of req.platforms) {
		const cover = req.covers?.[platform];
		if (cover && existsSync(cover)) form.append(COVER_FIELD[platform], await openAsBlob(cover, { type: imageType(cover) }), basename(cover));
	}
	onProgress(-1, req.platforms.length === 1 ? t("Uploading the video to 1 platform…") : t("Uploading the video to {n} platforms…", { n: req.platforms.length }));
	const started = await call<{ request_id?: string; results?: unknown }>(key, "/api/upload", { method: "POST", body: form, headers: { "Idempotency-Key": req.idempotencyKey }, signal }, 60 * 60_000);
	// Without a request id the answer is final: nothing is still going.
	if (!started.request_id) return normaliseResults(started.results).map((r) => (r.state === "working" ? { ...r, state: "failed" } : r));

	// Videos take a while on each platform: Upload-Post suggests checking every 10–15 s.
	const deadline = Date.now() + 30 * 60_000;
	let last: PublishResult[] = req.platforms.map((platform) => ({ platform, state: "working" }));
	await new Promise((r) => setTimeout(r, 5000));
	while (Date.now() < deadline) {
		if (signal?.aborted) throw new Error(t("Stopped following the post. It may still finish on the platforms."));
		const status = await call<{ status?: string; message?: string; completed?: number; total?: number; results?: unknown }>(key, `/api/uploadposts/status?request_id=${encodeURIComponent(started.request_id)}`).catch(() => null);
		if (status) {
			const now = normaliseResults(status.results);
			// Once the whole post is finished, a platform still marked as working has finished the same way.
			const settled = status.status === "completed" ? "done" : status.status === "failed" ? "failed" : null;
			last = req.platforms.map((p) => {
				const r: PublishResult = now.find((x) => x.platform === p) ?? { platform: p, state: "working" };
				return settled && r.state === "working" ? { ...r, state: settled, message: settled === "failed" ? r.message || status.message : r.message } : r;
			});
			const done = last.filter((r) => r.state !== "working").length;
			onProgress(done / req.platforms.length, t("Posting · {done}/{total} platforms done", { done, total: req.platforms.length }));
			if (done === req.platforms.length || status.status === "completed" || status.status === "failed") return last;
		}
		await new Promise((r) => setTimeout(r, 12_000));
	}
	return last.map((r) => (r.state === "working" ? { ...r, message: t("Still processing on the platform. Check it there in a few minutes.") } : r));
}

/** A post that already went out: the platform, its link and when. */
export interface PostedBefore {
	platform: PublishPlatform;
	url?: string;
	at?: string;
}

interface HistoryEntry {
	platform?: string;
	success?: boolean;
	post_title?: string | null;
	post_url?: string | null;
	upload_timestamp?: string;
	profile_username?: string;
}

/** Titles compare the way people read them: same words, whatever the spacing or case. */
const sameTitle = (a: string, b: string) => {
	const norm = (x: string) => x.normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase();
	return norm(a) !== "" && norm(a) === norm(b);
};

/** The longest title each platform keeps (as uploadFields clips it), so a long title still matches what was sent. */
const TITLE_LIMIT: Record<PublishPlatform, number> = { youtube: 100, facebook: 255, tiktok: 2200 };

/** Which of the wanted posts (platform + title) the history shows as already posted, newest first. */
export function findPosted(history: HistoryEntry[], wanted: { platform: PublishPlatform; title: string }[], profile: string): PostedBefore[] {
	const out: PostedBefore[] = [];
	for (const w of wanted) {
		const title = clip(w.title, TITLE_LIMIT[w.platform]);
		const hit = history
			.filter((h) => h.success === true && h.platform === w.platform && (!profile || !h.profile_username || h.profile_username === profile) && sameTitle(h.post_title ?? "", title))
			.sort((a, b) => (b.upload_timestamp ?? "").localeCompare(a.upload_timestamp ?? ""))[0];
		if (hit) out.push({ platform: w.platform, url: hit.post_url || undefined, at: hit.upload_timestamp });
	}
	return out;
}

/** The posts that already went out with the same title on the same platform (Upload-Post's last 100 uploads). */
export async function postedBefore(key: string, profile: string, wanted: { platform: PublishPlatform; title: string }[]): Promise<PostedBefore[]> {
	if (!wanted.length) return [];
	const res = await call<{ history?: HistoryEntry[] }>(key, "/api/uploadposts/history?page=1&limit=100", {}, 15_000);
	return findPosted(res.history ?? [], wanted, profile);
}
