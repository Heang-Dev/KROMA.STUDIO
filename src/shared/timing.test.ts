import { describe, expect, it } from "vitest";
import { fittedEnd, isTooLong, speakingSeconds } from "./timing";

const line = (start: number, end: number, source: string) => ({ start, end, source, text: "" });

describe("lines with bad timing", () => {
	it("knows how long words take to say", () => {
		expect(speakingSeconds("这个咒语太像魔咒了")).toBeCloseTo(2, 0); // 9 characters
		expect(speakingSeconds("Hello there my good friend")).toBeCloseTo(2.6, 1);
		expect(speakingSeconds("")).toBe(0);
	});

	it("flags a short line that lasts 24 seconds, not a normal one", () => {
		expect(isTooLong(line(108.58, 132.18, "这个咒语太像魔咒了。"))).toBe(true);
		expect(isTooLong(line(0, 3, "这个咒语太像魔咒了。"))).toBe(false);
		expect(isTooLong(line(0, 8, "神韵人来自呼拉拉训练营，他刚刚使用的是提取法，只要用乐器念出呼拉拉口诀"))).toBe(false); // long sentence
	});

	it("fits the end to the speech heard again", () => {
		const cue = line(108.58, 132.18, "这个咒语太像魔咒了。");
		expect(fittedEnd(cue, [{ start: 108.7, end: 111.2 }])).toBeCloseTo(111.5);
		// Speech much later (the next scene) isn't this line's.
		expect(fittedEnd(cue, [{ start: 108.7, end: 111.2 }, { start: 125, end: 127 }])).toBeCloseTo(111.5);
		// Nothing heard: an estimate from its words.
		expect(fittedEnd(cue, [])).toBeCloseTo(108.58 + 2.2 * 1.5 + 0.8, 0);
	});
});
