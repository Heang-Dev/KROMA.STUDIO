import { describe, expect, it } from "vitest";
import { brandParts, brandSeconds, exportedLength, newCard } from "./brand";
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
		expect(brandParts({ intro, off: true })).toEqual({});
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

	it("leaves a video's intro alone when the look was saved before intros existed", () => {
		const { brand: _b, ...older } = lookOf(project());
		const kept = applyLook(project({ brand: { intro } }), older);
		expect(kept.brand?.intro).toEqual(intro);
	});
});
