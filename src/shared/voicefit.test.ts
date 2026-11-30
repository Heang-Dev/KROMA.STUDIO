import { describe, expect, it } from "vitest";
import { MAX_TEMPO } from "./voice";
import { acceptEmotions, acceptShortened, cleanStyle, emotionStyle, estimateSeconds, linesToShorten, normalizeEmotion, planSpeeds, shortenPrompt, speedLevel, storyScript, targetLength } from "./voicefit";

describe("emotions", () => {
	it("stores known emotions by id, neutral and blank as nothing, anything else as cleaned text", () => {
		expect(normalizeEmotion("happy")).toBe("happy");
		expect(normalizeEmotion("Whisper")).toBe("whisper");
		expect(normalizeEmotion("neutral")).toBeUndefined();
		expect(normalizeEmotion("  ")).toBeUndefined();
		expect(normalizeEmotion(undefined)).toBeUndefined();
		expect(normalizeEmotion("sarcastic (a bit): tired")).toBe("sarcastic a bit tired");
	});

	it("tells the engine a style for each emotion", () => {
		expect(emotionStyle(undefined)).toBe("");
		expect(emotionStyle("whisper")).toBe("whispering");
		expect(emotionStyle("ខឹងខ្លាំង")).toBe("ខឹងខ្លាំង");
	});

	it("keeps a style that the story script can carry (no brackets or colons, one line, 40 characters)", () => {
		expect(cleanStyle("a (b)\nc: d៖e")).toBe("a b c d e");
		expect(cleanStyle("x".repeat(60))).toHaveLength(40);
	});

	it("writes one script line per line, with the style in brackets", () => {
		expect(storyScript([{ text: "សួស្តី" }, { text: "ឈប់!\nឥឡូវ", style: "shouting loudly" }, { text: "x", style: "(a:b)" }])).toBe("V: សួស្តី\nV (shouting loudly): ឈប់! ឥឡូវ\nV (a b): x");
	});

	it("reads the AI's emotions: known ones only, neutral left out", () => {
		expect(acceptEmotions(["a", "b", "c", "d"], [{ n: 1, emotion: "Angry" }, { n: 2, emotion: "neutral" }, { n: 3, emotion: "grumpy" }, { n: 9, emotion: "sad" }, { n: 4, emotion: "crying" }])).toEqual({ a: "angry", d: "crying" });
	});
});

describe("speed", () => {
	it("is ok up to 1.25×, fast above, at the limit from 1.6×", () => {
		expect(speedLevel(1)).toBe("ok");
		expect(speedLevel(1.25)).toBe("ok");
		expect(speedLevel(1.3)).toBe("fast");
		expect(speedLevel(MAX_TEMPO)).toBe("limit");
		expect(speedLevel(1.9)).toBe("limit");
	});

	it("estimates a line's length from its text, faster with a faster instant voice", () => {
		expect(estimateSeconds("ab cd", "en")).toBeCloseTo(4 / 14);
		expect(estimateSeconds("x".repeat(30), "km", 50)).toBeCloseTo(30 / 15 / 1.5);
	});

	it("plans voiced lines from their recordings and the others from an estimate", () => {
		const speeds = planSpeeds(
			[
				{ id: "b", start: 2, text: "xxxxxxxxxx" },
				{ id: "a", start: 0, text: "…", duration: 3 },
			],
			4,
			(text) => text.length / 5,
		);
		expect(speeds.a.tempo).toBeCloseTo(1.5);
		expect(speeds.a.estimated).toBe(false);
		expect(speeds.b.estimated).toBe(true);
		expect(speeds.b.tempo).toBeCloseTo(2 / 1.95); // 2 s of speech, starting just after line a (2 s + a 50 ms gap)
	});

	it("picks the lines above 1.25×", () => {
		expect(linesToShorten([{ tempo: 1.2 }, { tempo: 1.4 }, { tempo: 1.25 }, { tempo: 2 }]).map((l) => l.tempo)).toEqual([1.4, 2]);
	});
});

describe("shortening", () => {
	const lines = [
		{ id: "a", text: "ខ្ញុំមិនដឹងថាត្រូវធ្វើយ៉ាងម៉េចទេ", source: "我不知道该怎么办", seconds: 1.2, tempo: 1.5 },
		{ id: "b", text: "long line here", source: "", seconds: 2, tempo: 1.3 },
	];

	it("asks for a length that would be spoken at about 1.1×", () => {
		expect(targetLength("x".repeat(30), 1.5)).toBe(22);
		expect(targetLength("x".repeat(10), 1)).toBe(9);
		expect(targetLength("xx", 2)).toBe(4);
	});

	it("gives the AI each line's time, speed, length limit and original", () => {
		const prompt = shortenPrompt(lines, "A palace drama.");
		expect(prompt).toContain("Notes about this video:\nA palace drama.");
		expect(prompt).toContain("1. [1.2s, now sped up 1.50×, at most 23 characters] (original: 我不知道该怎么办) ខ្ញុំមិនដឹងថាត្រូវធ្វើយ៉ាងម៉េចទេ");
		expect(prompt).toContain("2. [2.0s, now sped up 1.30×, at most 11 characters] long line here");
	});

	it("keeps only answers that are shorter, not empty, in the right script", () => {
		const answer = [
			{ n: 1, text: "“ខ្ញុំមិនដឹងធ្វើម៉េចទេ”" },
			{ n: 2, text: "a much longer line than before" },
			{ n: 3, text: "nobody" },
		];
		expect(acceptShortened(lines, answer)).toEqual({ a: "ខ្ញុំមិនដឹងធ្វើម៉េចទេ" });
		expect(acceptShortened(lines, [{ n: 2, text: "short" }], (text) => text === "short")).toEqual({});
		expect(acceptShortened(lines, [{ n: 2, text: "  " }])).toEqual({});
	});
});
