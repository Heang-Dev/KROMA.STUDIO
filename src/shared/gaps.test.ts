import { describe, expect, it } from "vitest";
import { findGaps, guessSpokenLanguage, keepInGaps, listenWindow } from "./gaps";

describe("speech that speech-to-text missed", () => {
	it("finds the stretches with no lines, long enough to listen to again", () => {
		const lines = [
			{ start: 0, end: 4 },
			{ start: 5, end: 8 }, // 1 s apart: not a gap
			{ start: 20, end: 22 }, // 12 s gap before
		];
		expect(findGaps(lines, 40)).toEqual([
			{ start: 8, end: 20 },
			{ start: 22, end: 40 },
		]);
		expect(findGaps([], 10)).toEqual([{ start: 0, end: 10 }]);
		expect(findGaps([{ start: 0, end: 10 }], 10)).toEqual([]);
	});

	it("splits a long gap into short pieces", () => {
		const pieces = findGaps([{ start: 0, end: 1 }], 151, 5, 60);
		expect(pieces).toHaveLength(3);
		expect(pieces[0].start).toBe(1);
		expect(pieces[2].end).toBe(151);
		for (const p of pieces) expect(p.end - p.start).toBeLessThanOrEqual(60);
	});

	it("listens a little past each edge, inside the video", () => {
		expect(listenWindow({ start: 0, end: 10 }, 9)).toEqual({ start: 0, end: 9 });
		expect(listenWindow({ start: 5, end: 10 }, 20)).toEqual({ start: 4.5, end: 10.5 });
	});

	it("keeps found lines that belong in a gap, trimmed to it", () => {
		const gaps = [{ start: 10, end: 20 }];
		const found = [
			{ start: 9.6, end: 12, text: "a" }, // starts just before the gap: trimmed
			{ start: 15, end: 17, text: "b" },
			{ start: 19, end: 23, text: "c" }, // its middle is past the gap
			{ start: 30, end: 31, text: "d" },
		];
		expect(keepInGaps(found, gaps)).toEqual([
			{ start: 10, end: 12, text: "a" },
			{ start: 15, end: 17, text: "b" },
		]);
	});

	it("tells Chinese lines from others", () => {
		expect(guessSpokenLanguage(["当喜羊羊和哈里波特", "你好 1"])).toBe("zh");
		expect(guessSpokenLanguage(["Hello there", "my friend"])).toBe("auto");
		expect(guessSpokenLanguage([])).toBe("auto");
	});
});
