import { describe, expect, it } from "vitest";
import { brandParts, brandSeconds, exportPlan, exportedLength, newCard, quietMoment } from "./brand";
import { applyLook, lookOf } from "./look";
import { DEFAULT_STYLE, type Project } from "./types";

const intro = { kind: "video" as const, path: "/lib/brand/intro.mp4", name: "intro.mp4", duration: 4.5, hasAudio: true };
const project = (extra: Partial<Project> = {}): Project => ({ version: 1, name: "EP1", aspect: "16:9", fit: "blur", media: [], clips: [], cues: [], style: DEFAULT_STYLE, context: "", ...extra });

describe("intro and outro", () => {
	it("adds their length to the exported video", () => {
		expect(exportedLength(60, { intro, outro: newCard("My channel") })).toBe(60 + 4.5 + 3);
		expect(exportedLength(60, undefined)).toBe(60);
	});

	it("adds nothing when turned off for this video", () => {
		expect(brandParts({ intro, off: true })).toEqual({ sponsors: [] });
		expect(exportedLength(60, { intro, off: true })).toBe(60);
	});

	it("keeps a title card between 2 and 8 seconds", () => {
		expect(brandSeconds({ ...newCard(), seconds: 30 } as never)).toBe(8);
		expect(brandSeconds({ ...newCard(), seconds: 0 } as never)).toBe(2);
	});

	it("travels with the look, while on or off stays each video's own", () => {
		const look = lookOf(project({ brand: { intro, outro: newCard("Kroma") } }));
		const other = applyLook(project({ name: "EP2", brand: { off: true } }), look);
		expect(other.brand?.intro).toEqual(intro);
		expect(other.brand?.outro?.kind).toBe("card");
		expect(other.brand?.off).toBe(true);
	});

	it("carries the fade setting with the look", () => {
		const look = lookOf(project({ brand: { intro, fade: false } }));
		expect(applyLook(project({ name: "EP2" }), look).brand?.fade).toBe(false);
	});

	it("leaves a video's intro alone when the look was saved before intros existed", () => {
		const { brand: _b, ...older } = lookOf(project());
		const kept = applyLook(project({ brand: { intro } }), older);
		expect(kept.brand?.intro).toEqual(intro);
	});
});

describe("sponsor clips", () => {
	const ad = { kind: "video" as const, path: "/lib/brand/ad.mp4", name: "ad.mp4", duration: 15, hasAudio: true };
	const cues = [
		{ start: 10, end: 14 },
		{ start: 14.5, end: 20 },
		{ start: 26, end: 30 },
	];

	it("moves a middle sponsor to the nearest gap between lines", () => {
		expect(quietMoment(cues, 17, 60)).toBe(14.25); // inside a line → the small gap next to it
		expect(quietMoment(cues, 22, 60)).toBe(22); // already between lines
		expect(quietMoment(cues, 0.2, 60)).toBe(1.3); // never in the first second
		expect(quietMoment([], 30, 60)).toBe(30);
	});

	it("plays every part in order: intro, start sponsors, content split at middle sponsors, end sponsors, outro", () => {
		const plan = exportPlan({ intro, outro: newCard("Kroma"), sponsors: [{ id: "a", clip: ad, place: "middle", at: 22 }, { id: "b", clip: ad, place: "start" }, { id: "c", clip: ad, place: "end" }] }, 60, cues);
		expect(plan.map((p) => ("clip" in p ? (p.clip.kind === "card" ? "outro" : p.clip.name) : `${p.from}-${p.to}`))).toEqual(["intro.mp4", "ad.mp4", "0-22", "ad.mp4", "22-60", "ad.mp4", "outro"]);
	});

	it("counts sponsors in the exported length, and drops them all when turned off", () => {
		const brand = { sponsors: [{ id: "a", clip: ad, place: "middle" as const }] };
		expect(exportedLength(60, brand)).toBe(75);
		expect(exportPlan({ ...brand, off: true }, 60, cues)).toEqual([{ from: 0, to: 60 }]);
	});
});

describe("pixelated blur boxes", () => {
	it("makes squares that grow with the strength and the frame", async () => {
		const { pixelSize } = await import("./objects");
		expect(pixelSize(20, 1920)).toBe(40);
		expect(pixelSize(20, 1080)).toBe(23);
		expect(pixelSize(2, 640)).toBe(4);
	});
});
