import { describe, expect, it } from "vitest";
import { applyLook, byEpisodeName, hasLook, lookOf } from "./look";
import { DEFAULT_STYLE, type Project } from "./types";

const episode = (name: string, extra: Partial<Project> = {}): Project => ({
	version: 1,
	name,
	aspect: "16:9",
	fit: "blur",
	media: [{ id: "m1", path: `/v/${name}.mp4`, name, duration: 60, width: 1920, height: 1080, hasAudio: true }],
	clips: [{ id: "c1", mediaId: "m1", in: 0, out: 60 }],
	cues: [{ id: "q1", start: 1, end: 2, source: "你好", text: `line of ${name}` }],
	style: DEFAULT_STYLE,
	context: `notes for ${name}`,
	...extra,
});

const styled = episode("EP1", {
	aspect: "9:16",
	fit: "fill",
	language: "th",
	style: { ...DEFAULT_STYLE, color: "#ffe14d", font: "koulen", animation: "pop", size: 0.07 },
	objects: [
		{ id: "blur1", kind: "blur", name: "Hide original subtitles", x: 0.1, y: 0.8, w: 0.8, h: 0.1, opacity: 1, blur: 20 },
		{ id: "logo", kind: "image", name: "Logo", x: 0.85, y: 0.02, w: 0.1, h: 0.1, opacity: 0.8, path: "/logo.png" },
		{ id: "intro", kind: "text", name: "Intro", x: 0.2, y: 0.4, w: 0.6, h: 0.1, opacity: 1, text: "EP1 only", start: 0, end: 3 },
	],
	cover: { template: "banner", label: "ep", color: "#7f22fe", episode: 1, time: 12, title: "Episode one" },
	voice: {
		enabled: true,
		voice: "kvs-design:Narrator (deep male)",
		rate: 5,
		originalVolume: 0.05,
		removeVoices: true,
		separation: "best",
		backgroundVolume: 0.7,
		lines: { q1: { path: "/v/ep1-q1.mp3", duration: 1, text: "line of EP1" } },
		backgrounds: { m1: "/v/ep1-bg.m4a" },
		cast: [{ name: "Hero", voice: "km-KH-PisethNeural" }],
	},
});

describe("the look of a series", () => {
	it("takes what every episode shares, not the episode's own content", () => {
		const look = lookOf(styled);
		expect(look.style.font).toBe("koulen");
		expect(look.objects.map((o) => o.id)).toEqual(["blur1", "logo"]);
		expect(look.cover).toEqual({ template: "banner", label: "ep", color: "#7f22fe" });
		expect(look).toMatchObject({ aspect: "9:16", fit: "fill", language: "th" });
		expect(look.voice).toEqual({ enabled: true, voice: "kvs-design:Narrator (deep male)", rate: 5, originalVolume: 0.05, removeVoices: true, separation: "best", backgroundVolume: 0.7 });
	});

	it("gives another episode the look and keeps its own subtitles, timed objects, cover number and voice lines", () => {
		const ep2 = episode("EP2", {
			objects: [
				{ id: "old", kind: "text", name: "Old watermark", x: 0, y: 0, w: 0.2, h: 0.1, opacity: 1, text: "old" },
				{ id: "logo", kind: "text", name: "Cliffhanger", x: 0.2, y: 0.5, w: 0.6, h: 0.1, opacity: 1, text: "Next time…", start: 50, end: 55 },
			],
			cover: { template: "badge", label: "khmer", color: "#e11d48", episode: 2, title: "Episode two" },
			voice: { enabled: false, voice: "km-KH-SreymomNeural", rate: 10, originalVolume: 0.15, separation: "fast", lines: { q1: { path: "/v/ep2-q1.mp3", duration: 1, text: "line of EP2" } }, backgrounds: { m1: "/v/ep2-bg.m4a" }, cast: [{ name: "Villain", voice: "km-KH-PisethNeural" }] },
		});
		const out = applyLook(ep2, lookOf(styled));
		expect(out.cues).toEqual(ep2.cues);
		expect(out.context).toBe("notes for EP2");
		expect(out.media).toEqual(ep2.media);
		expect(out.style).toEqual(styled.style);
		expect(out).toMatchObject({ aspect: "9:16", fit: "fill", language: "th" });
		// The old whole-video object is replaced; the timed one stays, and the look's logo gets a new id beside it.
		expect(out.objects?.map((o) => o.name)).toEqual(["Hide original subtitles", "Logo", "Cliffhanger"]);
		expect(new Set(out.objects?.map((o) => o.id)).size).toBe(3);
		expect(out.objects?.find((o) => o.name === "Logo")?.id).toBe("logo-2");
		expect(out.cover).toEqual({ template: "banner", label: "ep", color: "#7f22fe", episode: 2, title: "Episode two" });
		expect(out.voice).toEqual({
			enabled: true,
			voice: "kvs-design:Narrator (deep male)",
			rate: 5,
			originalVolume: 0.05,
			removeVoices: true,
			separation: "best",
			backgroundVolume: 0.7,
			lines: ep2.voice!.lines,
			backgrounds: ep2.voice!.backgrounds,
			cast: ep2.voice!.cast,
		});
		expect(hasLook(out, lookOf(styled))).toBe(true);
		expect(hasLook(ep2, lookOf(styled))).toBe(false);
	});

	it("gives Kroma's defaults where the styled episode has no cover or voice-over", () => {
		const plain = episode("EP1");
		const ep2 = episode("EP2", { language: "vi", cover: { template: "minimal", label: "part", color: "#000000", episode: 2, time: 4 }, voice: { enabled: true, voice: "km-KH-PisethNeural", rate: 0, originalVolume: 0.3, removeVoices: false, lines: {} } });
		const out = applyLook(ep2, lookOf(plain));
		expect(out.language).toBe("km");
		expect(out.cover).toEqual({ template: "badge", label: "khmer", color: "#e11d48", episode: 2, time: 4 });
		expect(out.voice).toEqual({ enabled: false, voice: "km-KH-SreymomNeural", rate: 10, originalVolume: 0.15, lines: {} });
		expect(hasLook(out, lookOf(plain))).toBe(true);
		// A project without a cover or voice-over already has the default look.
		expect(hasLook(episode("EP3"), lookOf(plain))).toBe(true);
	});

	it("compares looks without caring about object ids or missing fields", () => {
		const copy = applyLook(episode("EP2"), lookOf(styled));
		const renamed = { ...copy, objects: copy.objects?.map((o) => ({ ...o, id: `x-${o.id}` })) };
		expect(hasLook(renamed, lookOf(styled))).toBe(true);
		expect(hasLook({ ...copy, style: { ...copy.style, color: "#ffffff" } }, lookOf(styled))).toBe(false);
	});

	it("doesn't change the projects it reads", () => {
		const before = JSON.stringify(styled);
		const target = episode("EP2");
		const targetBefore = JSON.stringify(target);
		applyLook(target, lookOf(styled));
		expect(JSON.stringify(styled)).toBe(before);
		expect(JSON.stringify(target)).toBe(targetBefore);
	});

	it("sorts episode files by their number", () => {
		const names = ["10 - Ten", "2 - Two", "1 - One"].map((name) => ({ name }));
		expect(names.sort(byEpisodeName).map((n) => n.name)).toEqual(["1 - One", "2 - Two", "10 - Ten"]);
	});
});
