import { describe, expect, it, vi } from "vitest";

vi.mock("electron", () => ({ app: { getPath: () => "/tmp/kroma-test" } }));

import { segmentsFrom } from "./localWhisper";

describe("local speech to text", () => {
	it("keeps the lines, trimmed, and drops empty ones", () => {
		expect(segmentsFrom([{ start: 0, end: 1, text: " 你好 " }, { start: 1, end: 2, text: "  " }])).toEqual([{ start: 0, end: 1, text: "你好" }]);
	});

	it("drops a line Whisper made up over silence (no speech, and unsure of its words)", () => {
		const made = { start: 5, end: 8, text: "谢谢观看", no_speech_prob: 0.9, avg_logprob: -1.4 };
		expect(segmentsFrom([made])).toEqual([]);
	});

	it("keeps a line that sounded quiet but whose words it was sure of", () => {
		const real = { start: 0, end: 3.2, text: "男人正在吃饭", no_speech_prob: 0.79, avg_logprob: -0.09 };
		expect(segmentsFrom([real])).toHaveLength(1);
	});
});
