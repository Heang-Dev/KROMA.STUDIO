import { describe, expect, it } from "vitest";
import type { Cue } from "@shared/types";
import { addCueAt, cueIssues, cueRows, duplicateCue, mergeWithNext, nextAfter, snapTime, splitCue } from "./cueEdit";

const cue = (id: string, start: number, end: number, text = "ក", source = "a"): Cue => ({ id, start, end, text, source });

describe("timeline subtitle edits", () => {
	it("stacks overlapping lines on rows so none covers another", () => {
		const { row, rows } = cueRows([cue("a", 0, 2), cue("b", 1, 3), cue("c", 2, 4), cue("d", 1.5, 2.5)]);
		expect(rows).toBe(3);
		expect(row.get("a")).toBe(0);
		expect(row.get("b")).toBe(1);
		expect(row.get("d")).toBe(2);
		expect(row.get("c")).toBe(0); // a has ended by 2
		expect(cueRows([]).rows).toBe(1);
	});

	it("snaps to the nearest edge within reach", () => {
		expect(snapTime(1.03, [1, 2], 0.05)).toBe(1);
		expect(snapTime(1.2, [1, 2], 0.05)).toBe(1.2);
		expect(snapTime(1.96, [1, 1.95, 2], 0.05)).toBe(1.95);
	});

	it("adds a line at the playhead without running into the next one or past the end", () => {
		const { cues, cue: added } = addCueAt([cue("a", 0, 1), cue("b", 3, 4)], 2, 10);
		expect(added).toMatchObject({ start: 2, end: 3, text: "" });
		expect(cues.map((c) => c.id)).toEqual(["a", added.id, "b"]);
		expect(addCueAt([], 9.5, 10).cue).toMatchObject({ start: 9.5, end: 10 });
		expect(addCueAt([], 10, 10).cue.end).toBeLessThanOrEqual(10);
	});

	it("splits, merges and duplicates", () => {
		const split = splitCue([cue("a", 0, 2, "ខ្ញុំ")], "a", 1);
		expect(split.map((c) => [c.start, c.end, c.text])).toEqual([
			[0, 1, "ខ្ញុំ"],
			[1, 2, ""],
		]);
		expect(splitCue([cue("a", 0, 2)], "a", 0.1)).toHaveLength(1);
		const merged = mergeWithNext([cue("a", 0, 1, "x", "1"), cue("b", 1.2, 2, "y", "2")], "a");
		expect(merged).toEqual([{ id: "a", start: 0, end: 2, text: "x y", source: "1 2" }]);
		const dup = duplicateCue([cue("a", 0, 1.5)], "a");
		expect(dup.cue).toMatchObject({ start: 1.5, end: 3, text: "ក" });
		expect(dup.cues).toHaveLength(2);
	});

	it("lists what's missing, in order, and steps through it", () => {
		const cues = [cue("b", 2, 3, ""), cue("a", 0, 1), cue("c", 4, 5)];
		const issues = cueIssues(cues, true, (c) => c.id === "a");
		expect(issues).toEqual([
			{ id: "b", start: 2, issue: "untranslated" },
			{ id: "c", start: 4, issue: "no-voice" },
		]);
		expect(cueIssues(cues, false, () => false).map((i) => i.id)).toEqual(["b"]);
		expect(nextAfter(issues, 2)?.id).toBe("c");
		expect(nextAfter(issues, 4)?.id).toBe("b");
		expect(nextAfter(issues, 4, true)?.id).toBe("b");
		expect(nextAfter(issues, 1, true)?.id).toBe("c");
	});
});
