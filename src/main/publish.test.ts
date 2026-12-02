import { describe, expect, it } from "vitest";
import type { PublishRequest } from "@shared/types";
import { facebookPageList, findPosted, normaliseResults, uploadFields } from "./publish";

const req: PublishRequest = {
	video: "/tmp/v.mp4",
	profile: "kroma",
	platforms: ["youtube", "facebook", "tiktok"],
	youtube: { title: "តើហាំប៊ឺហ្គឺជាអាហារឥតប្រយោជន៍មែនទេ?", description: "ពន្យល់អំពីហាំប៊ឺហ្គឺ", tags: ["ហាំប៊ឺហ្គឺ", "#food", "health tips"], privacy: "public" },
	facebook: { title: "FB title", description: "FB text", tags: ["food"], pageId: "123", mediaType: "REELS" },
	tiktok: { caption: "TikTok hook", tags: ["fyp", "food"], mode: "draft" },
	idempotencyKey: "abc",
};
const get = (f: [string, string][], name: string) => f.filter(([n]) => n === name).map(([, v]) => v);

describe("upload fields", () => {
	const f = uploadFields(req);
	it("names the profile, every platform and asks for async", () => {
		expect(get(f, "user")).toEqual(["kroma"]);
		expect(get(f, "platform[]")).toEqual(["youtube", "facebook", "tiktok"]);
		expect(get(f, "async_upload")).toEqual(["true"]);
	});
	it("gives each platform its own text, with hashtags", () => {
		expect(get(f, "youtube_title")[0]).toBe(req.youtube!.title);
		expect(get(f, "youtube_description")[0]).toBe("ពន្យល់អំពីហាំប៊ឺហ្គឺ\n\n#ហាំប៊ឺហ្គឺ #food #healthtips");
		expect(get(f, "tags[]")).toEqual(["ហាំប៊ឺហ្គឺ", "food", "health tips"]);
		expect(get(f, "facebook_description")[0]).toBe("FB text\n\n#food");
		expect(get(f, "facebook_page_id")).toEqual(["123"]);
		expect(get(f, "tiktok_title")[0]).toBe("TikTok hook\n\n#fyp #food");
		expect(get(f, "post_mode")).toEqual(["MEDIA_UPLOAD"]);
	});
	it("only sends the chosen platforms' fields", () => {
		const only = uploadFields({ ...req, platforms: ["youtube"] });
		expect(get(only, "tiktok_title")).toEqual([]);
		expect(get(only, "facebook_media_type")).toEqual([]);
	});
	it("keeps YouTube titles within 100 characters", () => {
		const long = uploadFields({ ...req, youtube: { ...req.youtube!, title: "x".repeat(150) } });
		expect(get(long, "youtube_title")[0].length).toBe(100);
	});
});

describe("results", () => {
	it("reads the keyed (sync) shape", () => {
		expect(normaliseResults({ youtube: { success: true, url: "https://youtu.be/x" }, tiktok: { success: false, error: "privacy" } })).toEqual([
			{ platform: "youtube", state: "done", url: "https://youtu.be/x", message: undefined },
			{ platform: "tiktok", state: "failed", url: undefined, message: "privacy" },
		]);
	});
	it("reads the list (async status) shape", () => {
		expect(normaliseResults([{ platform: "facebook", status: "processing" }, { platform: "tiktok", success: true, post_url: "https://tiktok.com/@a/1" }])).toEqual([
			{ platform: "facebook", state: "working", url: undefined, message: undefined },
			{ platform: "tiktok", state: "done", url: "https://tiktok.com/@a/1", message: undefined },
		]);
	});
	it("doesn't call a platform failed while it's still going", () => {
		expect(normaliseResults([{ platform: "youtube", success: false }])[0].state).toBe("working");
		expect(normaliseResults([{ platform: "youtube", success: false, status: "processing" }])[0].state).toBe("working");
		expect(normaliseResults([{ platform: "youtube", success: true, message: "Queued" }])[0].state).toBe("working");
		expect(normaliseResults([{ platform: "youtube", success: false, status: "retryable", error_message: "timeout" }])[0].state).toBe("working");
	});
	it("reads the reason from error_message", () => {
		expect(normaliseResults([{ platform: "facebook", success: false, error_message: "Page not allowed" }])[0]).toEqual({ platform: "facebook", state: "failed", url: undefined, message: "Page not allowed" });
		expect(normaliseResults([{ platform: "facebook", status: "failed", error_message: null, message: "Rejected" }])[0]).toMatchObject({ state: "failed", message: "Rejected" });
	});
	it("counts a finished post as done", () => {
		expect(normaliseResults([{ platform: "youtube", success: true, post_url: "https://www.youtube.com/watch?v=x", error_message: null }])[0]).toMatchObject({ state: "done", url: "https://www.youtube.com/watch?v=x" });
		expect(normaliseResults([{ platform: "facebook", status: "completed" }])[0].state).toBe("done");
	});
});

describe("facebook pages", () => {
	it("reads Upload-Post's id and name", () => {
		expect(facebookPageList([{ id: "152", name: "KROMA Studio" }, { id: "151", name: "Other" }])).toEqual([
			{ id: "152", name: "KROMA Studio" },
			{ id: "151", name: "Other" },
		]);
	});
	it("still reads the older page_id and page_name, and skips pages without an id", () => {
		expect(facebookPageList([{ page_id: "9", page_name: "Old" }, { name: "No id" }])).toEqual([{ id: "9", name: "Old" }]);
		expect(facebookPageList(undefined)).toEqual([]);
	});
});

describe("already posted", () => {
	const history = [
		{ platform: "youtube", success: true, post_title: "រឿងប្រផេះ  ភាគបញ្ចប់", post_url: "https://www.youtube.com/watch?v=old", upload_timestamp: "2026-11-30T10:00:00Z", profile_username: "default" },
		{ platform: "youtube", success: true, post_title: "រឿងប្រផេះ ភាគបញ្ចប់", post_url: "https://www.youtube.com/watch?v=new", upload_timestamp: "2026-12-01T07:20:48Z", profile_username: "default" },
		{ platform: "facebook", success: false, post_title: "FB title", post_url: null, upload_timestamp: "2026-12-01T07:00:00Z", profile_username: "default" },
		{ platform: "tiktok", success: true, post_title: "Other video", post_url: "https://tiktok.com/x", upload_timestamp: "2026-12-01T07:00:00Z", profile_username: "default" },
	];
	it("finds the same title on the same platform, newest first, whatever the spacing", () => {
		expect(findPosted(history, [{ platform: "youtube", title: " រឿងប្រផេះ ភាគបញ្ចប់ " }], "default")).toEqual([{ platform: "youtube", url: "https://www.youtube.com/watch?v=new", at: "2026-12-01T07:20:48Z" }]);
	});
	it("ignores failed posts, other titles and other profiles", () => {
		expect(findPosted(history, [{ platform: "facebook", title: "FB title" }, { platform: "tiktok", title: "This video" }], "default")).toEqual([]);
		expect(findPosted(history, [{ platform: "youtube", title: "រឿងប្រផេះ ភាគបញ្ចប់" }], "other")).toEqual([]);
	});
	it("matches a long title the way it was clipped for the upload", () => {
		const long = "x".repeat(150);
		const sent = uploadFields({ ...req, platforms: ["youtube"], youtube: { ...req.youtube!, title: long } });
		const title = sent.find(([n]) => n === "youtube_title")![1];
		expect(findPosted([{ platform: "youtube", success: true, post_title: title, post_url: "u" }], [{ platform: "youtube", title: long }], "")).toHaveLength(1);
	});
});

describe("Upload-Post's plan and its limits", async () => {
	const { postError, usageOf, normaliseResults } = await import("./publish");
	it("reads the month's uploads, free or unlimited", () => {
		expect(usageOf({ used: 4, limit: 10, remaining: 6, unlimited: false, resets_at: "2026-12-17T08:15:00Z" })).toEqual({ unlimited: false, used: 4, limit: 10, remaining: 6, resetsAt: "2026-12-17T08:15:00Z" });
		expect(usageOf({ used: null, limit: null, remaining: null, unlimited: true })).toEqual({ unlimited: true, used: 0, limit: 0, remaining: 0 });
		expect(usageOf({ used: 12, limit: 10 }).remaining).toBe(0);
	});

	it("explains the monthly limit, TikTok on the free plan and a daily cap", () => {
		expect(postError("monthly_limit_reached", "")).toMatch(/used up/);
		expect(postError("PROFILE_BLOCKED", "Not allowed by the platform or the plan.", 403)).toMatch(/TikTok needs a paid plan|free plan doesn't include TikTok/);
		expect(postError("daily_cap_reached", "You have reached the daily posting cap on instagram. Used 50/50 in the last 24 hours.", 429)).toMatch(/^You have reached the daily posting cap on instagram.*Try again later\.$/);
		expect(postError("", "Something else broke", 500)).toBe("Something else broke");
	});

	it("puts the reason on a platform that failed for its plan", () => {
		const [r] = normaliseResults({ tiktok: { success: false, status: "failed", error_code: "profile_blocked_by_plan", error_message: "blocked" } });
		expect(r.state).toBe("failed");
		expect(r.message).toMatch(/TikTok/);
	});
});
