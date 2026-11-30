import { describe, expect, it, vi } from "vitest";
import type { RecapRequest } from "@shared/recap";
import { type RecapDeps, writeRecap } from "./recap";

vi.mock("./gemini", () => ({ geminiWithFallback: vi.fn() }));
vi.mock("./cover", () => ({ ffmpegOut: vi.fn() }));

const request = (over: Partial<RecapRequest["options"]> = {}, duration = 500): RecapRequest => ({
	options: { tone: "dramatic", nonstop: true, frameEvery: 10, language: "km", ...over },
	cues: [
		{ start: 20, end: 22, source: "林风来了", text: "" },
		{ start: 300, end: 303, source: "快跑", text: "រត់ទៅ" },
	],
	clips: [{ start: 0, end: duration, path: "/v.mp4", in: 0 }],
	duration,
	notes: "Palace drama",
});

describe("writeRecap", () => {
	it("narrates part by part with frames, passing the story so far on", async () => {
		const prompts: string[] = [];
		const frameCounts: number[] = [];
		const deps: RecapDeps = {
			frame: async (_path, at) => new Uint8Array([at > 0 ? 1 : 0, 2]),
			ask: async ({ prompt, frames }) => {
				prompts.push(prompt);
				frameCounts.push(frames.length);
				const start = frames[0].time;
				return [{ start, end: start + 3, text: `ផ្នែក${prompts.length}` }];
			},
			shorten: async () => [],
		};
		const progress = vi.fn();
		const result = await writeRecap(request(), [{ source: "林风", target: "លីនហ្វេង" }], deps, progress);
		expect(prompts).toHaveLength(2);
		expect(frameCounts).toEqual([25, 25]);
		expect(prompts[0]).toContain("林风 → លីនហ្វេង");
		expect(prompts[1]).toContain("ផ្នែក1");
		expect(result).toEqual({ lines: [{ start: 5, end: 8, text: "ផ្នែក1" }, { start: 255, end: 258, text: "ផ្នែក2" }], failed: 0, error: undefined });
		expect(progress).toHaveBeenCalled();
	});

	it("skips parts without free time in gap mode, shortens lines that don't fit, and keeps going when a part fails", async () => {
		let calls = 0;
		const deps: RecapDeps = {
			frame: async () => new Uint8Array([1]),
			ask: async () => {
				calls += 1;
				if (calls === 2) throw new Error("busy");
				return [{ start: 30, end: 31, text: "សួស្តី ខ្ញុំរីករាយណាស់ដែលបានជួបអ្នកនៅថ្ងៃនេះ" }];
			},
			shorten: async ({ count }) => Array.from({ length: count }, () => "សួស្តី"),
		};
		const req = request({ nonstop: false }, 500);
		// Dialogue right after the line: it can't grow into free time.
		req.cues.push({ start: 31.2, end: 40, source: "等等", text: "" });
		const result = await writeRecap(req, [], deps, () => undefined);
		expect(calls).toBe(2);
		expect(result.failed).toBe(1);
		expect(result.error).toBe("busy");
		expect(result.lines).toEqual([{ start: 30, end: 31.2, text: "សួស្តី" }]);
	});

	it("fails when no part could be narrated", async () => {
		const deps: RecapDeps = { frame: async () => new Uint8Array([1]), ask: async () => Promise.reject(new Error("no key")), shorten: async () => [] };
		await expect(writeRecap(request({}, 60), [], deps, () => undefined)).rejects.toThrow("no key");
	});
});
