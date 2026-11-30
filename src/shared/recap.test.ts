import { describe, expect, it } from "vitest";
import { cleanRecapLines, defaultNarrator, frameTimes, khmerSyllables, recapPrompt, recapSystem, recapWindows, shortenPrompt, sourceAt, speakingTime, speechGaps, tooLong, type RecapOptions, type RecapWindow } from "./recap";

const opts: RecapOptions = { tone: "dramatic", nonstop: true, frameEvery: 10, language: "km" };

describe("recap narration", () => {
	it("counts Khmer syllables", () => {
		expect(khmerSyllables("សួស្តី ខ្ញុំរីករាយណាស់ដែលបានជួបអ្នកនៅថ្ងៃនេះ")).toBe(13);
		expect(khmerSyllables("ខ្មែរ")).toBe(1);
		expect(khmerSyllables("កម្ពុជា")).toBe(3);
		expect(khmerSyllables("hello")).toBe(0);
		// 13 syllables at 5 a second
		expect(speakingTime("សួស្តី ខ្ញុំរីករាយណាស់ដែលបានជួបអ្នកនៅថ្ងៃនេះ", "km")).toBeCloseTo(2.6);
		expect(speakingTime("one two three four five six", "en")).toBe(2);
	});

	it("places frames and finds the video time under a timeline time", () => {
		expect(frameTimes(0, 30, 10)).toEqual([5, 15, 25]);
		expect(frameTimes(0, 3, 10)).toEqual([1.5]);
		const clips = [
			{ start: 0, end: 10, path: "a.mp4", in: 5 },
			{ start: 10, end: 20, path: "b.mp4", in: 0 },
		];
		expect(sourceAt(clips, 3)).toEqual({ path: "a.mp4", at: 8 });
		expect(sourceAt(clips, 12)).toEqual({ path: "b.mp4", at: 2 });
		expect(sourceAt(clips, 20)).toEqual({ path: "b.mp4", at: 10 });
		expect(sourceAt(clips, 25)).toBeNull();
	});

	it("finds the stretches without dialogue", () => {
		const cues = [
			{ start: 3, end: 5, source: "a", text: "" },
			{ start: 4, end: 6, source: "b", text: "" },
			{ start: 7, end: 8, source: "c", text: "" },
		];
		expect(speechGaps(cues, 0, 12)).toEqual([
			[0, 3],
			[8, 12],
		]);
	});

	it("splits long videos into windows with their frames and lines", () => {
		const cues = [{ start: 100, end: 102, source: "你好", text: "" }, { start: 500, end: 502, source: "再见", text: "" }];
		const windows = recapWindows(cues, 600, { frameEvery: 30, nonstop: true });
		// About 4 minutes each: 600 s makes three parts of 200 s.
		expect(windows.map((w) => [w.start, w.end])).toEqual([
			[0, 200],
			[200, 400],
			[400, 600],
		]);
		expect(windows[0].frames).toHaveLength(7);
		expect(windows[0].cues.map((c) => c.source)).toEqual(["你好"]);
		expect(windows[1].cues).toEqual([]);
		expect(windows[2].cues.map((c) => c.source)).toEqual(["再见"]);
		expect(recapWindows([], 30, { frameEvery: 10, nonstop: false })[0]).toMatchObject({ start: 0, end: 30, gaps: [[0, 30]] });
	});

	it("writes the prompt with notes, glossary, the story so far and the subtitles", () => {
		const window: RecapWindow = { start: 240, end: 480, frames: [245], cues: [{ start: 250, end: 252.5, source: "林风来了", text: "លីនហ្វេងមកហើយ" }], gaps: [[300, 310]] };
		const prompt = recapPrompt(window, { ...opts, nonstop: false }, { notes: "Palace drama", glossary: [{ source: "林风", target: "លីនហ្វេង" }, { source: "王", target: "វ៉ាង" }], previous: [{ start: 230, end: 235, text: "គាត់រត់ចេញ" }], part: 2, parts: 3 });
		expect(prompt).toContain("part 2 of 3");
		expect(prompt).toContain("Palace drama");
		expect(prompt).toContain("林风 → លីនហ្វេង");
		expect(prompt).not.toContain("វ៉ាង");
		expect(prompt).toContain("[3:50.0] គាត់រត់ចេញ");
		expect(prompt).toContain("[4:10.0–4:12.5] 林风来了 / លីនហ្វេងមកហើយ");
		expect(prompt).toContain("300.0–310.0");
		expect(recapSystem(opts)).toContain("Khmer");
		expect(recapSystem({ ...opts, tone: "funny" })).toContain("funny");
	});

	it("cleans the answer: in order, inside the part, no overlaps, long lines grow into free time", () => {
		const window: RecapWindow = { start: 0, end: 30, frames: [], cues: [], gaps: [] };
		const lines = cleanRecapLines(
			[
				{ start: 10, end: 12, text: "បន្ទាប់មក" },
				{ start: -2, end: 3, text: "  ថ្ងៃមួយ  " },
				{ start: 2, end: 6, text: "ស្រាប់តែ" },
				{ start: 20, end: 21, text: "" },
				// 13 syllables in 1 s: grows to about 2.6 s
				{ start: 25, end: 26, text: "សួស្តី ខ្ញុំរីករាយណាស់ដែលបានជួបអ្នកនៅថ្ងៃនេះ" },
				{ start: 29.8, end: 35, text: "ចប់" },
			],
			window,
			opts,
		);
		expect(lines.map((l) => l.text)).toEqual(["ថ្ងៃមួយ", "ស្រាប់តែ", "បន្ទាប់មក", "សួស្តី ខ្ញុំរីករាយណាស់ដែលបានជួបអ្នកនៅថ្ងៃនេះ"]);
		expect(lines[0]).toMatchObject({ start: 0, end: 1.9 });
		expect(lines[3].end).toBeCloseTo(27.6);
		for (let i = 1; i < lines.length; i++) expect(lines[i].start).toBeGreaterThanOrEqual(lines[i - 1].end);
	});

	it("keeps gap-mode lines inside the free stretches", () => {
		const window: RecapWindow = { start: 0, end: 30, frames: [], cues: [], gaps: [[5, 10]] };
		const lines = cleanRecapLines(
			[
				{ start: 4, end: 9, text: "ក" },
				{ start: 15, end: 18, text: "ខ" },
			],
			window,
			{ ...opts, nonstop: false },
		);
		expect(lines).toEqual([{ start: 5, end: 9, text: "ក" }]);
	});

	it("finds lines that still don't fit and asks for shorter ones", () => {
		const lines = [
			{ start: 0, end: 1, text: "សួស្តី ខ្ញុំរីករាយណាស់ដែលបានជួបអ្នកនៅថ្ងៃនេះ" },
			{ start: 2, end: 5, text: "ថ្ងៃមួយ" },
		];
		expect(tooLong(lines, "km")).toEqual([0]);
		expect(shortenPrompt([lines[0]], "km")).toContain("1. [1.0 s, at most 5 syllables]");
	});

	it("offers the deep male narrator for Khmer", () => {
		expect(defaultNarrator("km", [{ name: "Narrator (deep male)" }])).toBe("kvs-design:Narrator (deep male)");
		expect(defaultNarrator("km", [])).toBe("km-KH-PisethNeural");
		expect(defaultNarrator("th", [{ name: "Narrator (deep male)" }])).toBe("th-TH-NiwatNeural");
	});
});
