import { describe, expect, it } from "vitest";
import type { Clip, Cue } from "@shared/types";
import { clipAt, cueAt, deleteClip, moveClip, placeSourceCues, rippleRemove, splitAt, totalDuration, trimClip } from "./timeline";

const clip = (id: string, inn: number, out: number, mediaId = "m"): Clip => ({ id, mediaId, in: inn, out });
const cue = (id: string, start: number, end: number): Cue => ({ id, start, end, source: id, text: "" });

describe("clips", () => {
	it("finds the clip under a time", () => {
		const clips = [clip("a", 0, 10), clip("b", 20, 25)];
		expect(clipAt(clips, 12)?.id).toBe("b");
		expect(clipAt(clips, 12)?.start).toBe(10);
		expect(totalDuration(clips)).toBe(15);
	});

	it("splits a clip at the playhead", () => {
		const out = splitAt([clip("a", 5, 15)], 4);
		expect(out.map((c) => [c.in, c.out])).toEqual([
			[5, 9],
			[9, 15],
		]);
	});

	it("deleting a clip removes and shifts the subtitles", () => {
		const res = deleteClip([clip("a", 0, 10), clip("b", 0, 10)], [cue("1", 2, 4), cue("2", 12, 14)], "a");
		expect(res.clips.map((c) => c.id)).toEqual(["b"]);
		expect(res.cues).toEqual([cue("2", 2, 4)]);
	});

	it("moving a clip carries its subtitles", () => {
		const res = moveClip([clip("a", 0, 10), clip("b", 0, 5)], [cue("1", 2, 3), cue("2", 11, 12)], "b", 0);
		expect(res.clips.map((c) => c.id)).toEqual(["b", "a"]);
		expect(res.cues).toEqual([cue("2", 1, 2), cue("1", 7, 8)]);
	});

	it("trimming the start ripples later cues", () => {
		const res = trimClip([clip("a", 0, 10)], [cue("1", 1, 2), cue("2", 5, 6)], "a", "in", 3, 10);
		expect(res.clips[0].in).toBe(3);
		expect(res.cues).toEqual([cue("2", 2, 3)]);
	});
});

describe("cues", () => {
	it("keeps the outside part of a cue that overlaps a cut", () => {
		expect(rippleRemove([cue("1", 1, 5)], 3, 10)).toEqual([cue("1", 1, 3)]);
	});

	it("places source cues on each clip of that media", () => {
		const clips = [clip("x", 0, 5, "other"), clip("a", 10, 20)];
		const placed = placeSourceCues([{ start: 12, end: 14, text: "你好" }], "m", clips);
		expect(placed).toHaveLength(1);
		expect(placed[0]).toMatchObject({ start: 7, end: 9, source: "你好", text: "" });
	});

	it("finds the cue at a time", () => {
		const cues = [cue("1", 0, 1), cue("2", 2, 3), cue("3", 3, 4)];
		expect(cueAt(cues, 2.5)).toBe(1);
		expect(cueAt(cues, 1.5)).toBe(-1);
		expect(cueAt(cues, 3)).toBe(2);
	});
});

describe("typing a time", async () => {
	const { parseTime } = await import("./timeline");
	it("reads seconds, minutes and hours", () => {
		expect(parseTime("90")).toBe(90);
		expect(parseTime("1:30")).toBe(90);
		expect(parseTime(" 12:30.5 ")).toBe(750.5);
		expect(parseTime("1:02:03")).toBe(3723);
		expect(parseTime("12:30,25")).toBe(750.25);
		expect(parseTime("1:75")).toBeNull();
		expect(parseTime("abc")).toBeNull();
		expect(parseTime("")).toBeNull();
	});
});

describe("the ruler", async () => {
	const { rulerScale, rulerLabel } = await import("./timeline");
	it("labels at a step that leaves room, with smaller marks between", () => {
		expect(rulerScale(80)).toEqual({ step: 1, minor: 10 }); // a label a second, a mark every 0.1 s
		expect(rulerScale(40)).toEqual({ step: 2, minor: 4 });
		expect(rulerScale(1)).toEqual({ step: 120, minor: 4 }); // a 30-minute video fitted on screen
		expect(rulerScale(1000).step).toBe(0.1);
		expect(rulerScale(0.01).step).toBe(3600);
	});
	it("writes times the way the zoom needs", () => {
		expect(rulerLabel(65, 5, false)).toBe("01:05");
		expect(rulerLabel(12.5, 0.5, false)).toBe("00:12.5");
		expect(rulerLabel(3725, 60, true)).toBe("1:02:05");
		expect(rulerLabel(4000, 60, false)).toBe("66:40");
		expect(rulerLabel(2.9999, 0.1, false)).toBe("00:03.0");
	});
});

describe("the line on screen", () => {
	it("finds a long line under several short ones that start inside it", () => {
		const lines = [
			{ id: "long", start: 0, end: 20, source: "", text: "" },
			...Array.from({ length: 6 }, (_, i) => ({ id: `s${i}`, start: 1 + i, end: 1.5 + i, source: "", text: "" })),
		];
		expect(cueAt(lines, 10)).toBe(0); // past the short ones: the long line
		expect(cueAt(lines, 3.2)).toBe(3); // inside a short one: the newest
		expect(cueAt(lines, 25)).toBe(-1);
	});
});

describe("clip speed", () => {
	it("makes the clip shorter or longer, stretching its lines and moving the ones after it", async () => {
		const { setClipSpeed, placeClips, totalDuration } = await import("./timeline");
		const clips = [
			{ id: "a", mediaId: "m", in: 0, out: 10 },
			{ id: "b", mediaId: "m", in: 10, out: 20 },
		];
		const cues = [
			{ id: "1", start: 2, end: 4, source: "", text: "" },
			{ id: "2", start: 12, end: 14, source: "", text: "" },
		];
		const fast = setClipSpeed(clips, cues, "a", 2);
		expect(totalDuration(fast.clips)).toBe(15);
		expect(fast.cues.map((c) => [c.start, c.end])).toEqual([
			[1, 2],
			[7, 9],
		]);
		expect(placeClips(fast.clips)[1].start).toBe(5);
		const back = setClipSpeed(fast.clips, fast.cues, "a", 1);
		expect(back.cues.map((c) => [c.start, c.end])).toEqual([
			[2, 4],
			[12, 14],
		]);
		expect(back.clips[0].speed).toBeUndefined();
	});
});
