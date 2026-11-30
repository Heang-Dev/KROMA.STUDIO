import { writeFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS } from "@shared/types";

// Fake ffmpeg (writes an empty audio file) and a fake Whisper that, like the real one under music, leaves a stretch
// out on the first listen and hears it when that stretch is sent on its own.
vi.mock("./tools", () => ({
	requireTool: () => "ffmpeg",
	mapLimit: async <T, R>(items: T[], _n: number, fn: (item: T, i: number) => Promise<R>) => Promise.all(items.map(fn)),
	run: async (_cmd: string, args: string[]) => {
		writeFileSync(args[args.length - 1], "");
		return "";
	},
}));
vi.mock("./gemini", () => ({ geminiWithFallback: async () => ({ segments: [] }) }));
const { transcribe, transcribeGaps, isSilence, clean } = await import("./transcribe");

const calls: { length: number }[] = [];
function fakeWhisper(answer: (call: number) => object[]) {
	vi.stubGlobal("fetch", async (_url: string, init: { body: FormData }) => {
		const n = calls.push({ length: 0 }) - 1;
		void init;
		return new Response(JSON.stringify({ segments: answer(n) }), { status: 200 });
	});
}
afterEach(() => {
	calls.length = 0;
	vi.unstubAllGlobals();
});
const settings = { ...DEFAULT_SETTINGS, asrProvider: "whisper", asrKey: "k", concurrency: 2 } as typeof DEFAULT_SETTINGS;

describe("speech that Whisper misses", () => {
	it("keeps real dialogue under music (Whisper's own rule)", () => {
		expect(isSilence({ no_speech_prob: 0.95, avg_logprob: -0.3 })).toBe(false); // sure of the words: speech
		expect(isSilence({ no_speech_prob: 0.95, avg_logprob: -1.4 })).toBe(true); // made up over music
		expect(isSilence({ no_speech_prob: 0.7 })).toBe(false);
		expect(isSilence({ no_speech_prob: 0.95 })).toBe(true);
		expect(clean([{ start: 0, end: 2, text: "快跑", no_speech_prob: 0.92, avg_logprob: -0.4 }])).toEqual([{ start: 0, end: 2, text: "快跑" }]);
	});

	it("listens again to the stretches with no lines and slots in what it hears", async () => {
		fakeWhisper((call) =>
			call === 0
				? [
						{ start: 0, end: 3, text: "你好", no_speech_prob: 0.1, avg_logprob: -0.2 },
						{ start: 40, end: 43, text: "再见", no_speech_prob: 0.1, avg_logprob: -0.2 },
					]
				: // The gap 3–40 s is sent on its own (from 2.5 s): it hears a line 10–12 s into that piece.
					[{ start: 10, end: 12, text: "等一下", no_speech_prob: 0.2, avg_logprob: -0.3 }],
		);
		const { cues } = await transcribe("/video.mp4", 45, "zh", settings, () => undefined);
		expect(cues.map((c) => c.text)).toEqual(["你好", "等一下", "再见"]);
		expect(cues[1].start).toBeCloseTo(12.5);
		expect(calls.length).toBe(2); // one 45 s piece, then the one gap (37 s, under a minute)
	});

	it("fills only the gaps of a video that already has lines", async () => {
		fakeWhisper(() => [{ start: 1, end: 3, text: "补上", no_speech_prob: 0, avg_logprob: -0.1 }]);
		const found = await transcribeGaps("/video.mp4", 100, [{ start: 20, end: 30 }], "zh", settings, () => undefined);
		expect(found).toEqual([{ start: 20.5, end: 22.5, text: "补上" }]);
	});
});
