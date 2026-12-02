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

	it("drops the filler Whisper writes over music", () => {
		const music = { start: 0, end: 24, text: "歡迎收看 歡迎訂閱 按讚 分享 分享 分享 分享 分享 分享 分享", no_speech_prob: 0.91, avg_logprob: -0.12 };
		expect(segmentsFrom([music])).toEqual([]);
		expect(segmentsFrom([{ start: 0, end: 2, text: "谢谢观看", no_speech_prob: 0.7, avg_logprob: -0.3 }])).toEqual([]);
	});

	it("keeps real lines, even repeated ones or quiet ones, when Whisper heard speech", () => {
		expect(segmentsFrom([{ start: 0, end: 2, text: "奶龙！奶龙！奶龙！奶龙！", no_speech_prob: 0.1, avg_logprob: -0.2 }])).toHaveLength(1);
		expect(segmentsFrom([{ start: 0, end: 2, text: "欢迎来到我家", no_speech_prob: 0.79, avg_logprob: -0.09 }])).toHaveLength(1);
	});
});
