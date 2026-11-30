import { describe, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS } from "@shared/types";

// Gemini that keeps answering in a mixed script (a name left in Chinese, Thai letters in Khmer), and a Google
// Translate that answers in clean Khmer: the last resort must fix what Gemini couldn't.
const geminiCalls: string[] = [];
vi.mock("./gemini", () => ({
	geminiWithFallback: async (_s: unknown, { prompt }: { prompt: string }) => {
		geminiCalls.push(prompt);
		const n = (prompt.match(/^\d+\. /gm) ?? []).length;
		const lines = [
			{ n: 1, km: "តើនឹងមានអ្វីកើតឡើងបើ 喜羊羊 មកដល់?" },
			{ n: 2, km: "ខ្ញុំไม่ដឹងទេ" },
			{ n: 3, km: "អរគុណច្រើន" },
		].slice(0, n);
		return { lines };
	},
}));
const googleCalls: string[][] = [];
vi.mock("./google-translate", () => ({
	googleTranslate: async (lines: { id: string; text: string }[], onBatch: (d: number, t: number, r: Record<string, string>) => void) => {
		googleCalls.push(lines.map((l) => l.text));
		const out = Object.fromEntries(lines.map((l) => [l.id, l.text === "喜羊羊" ? "ស៊ីយ៉ាងយ៉ាង" : "ខ្ញុំមិនដឹងទេ"]));
		onBatch(1, 1, out);
		return out;
	},
}));
vi.mock("./settings", () => ({ saveSettings: () => undefined }));
const { translateToKhmer } = await import("./ai");

describe("lines mixed with another script", () => {
	it("are fixed by Google Translate when the translator keeps mixing them", async () => {
		const seen: Record<string, string> = {};
		const result = await translateToKhmer(
			[
				{ id: "a", text: "当喜羊羊来了会怎样?" },
				{ id: "b", text: "我不知道" },
				{ id: "c", text: "谢谢" },
			],
			"",
			{ ...DEFAULT_SETTINGS, translateProvider: "gemini", geminiKey: "test" },
			() => undefined,
			undefined,
			"km",
			false,
			[],
			(lines) => Object.assign(seen, lines),
		);
		// The name alone was swapped; the rest of Gemini's line stays.
		expect(result.a).toBe("តើនឹងមានអ្វីកើតឡើងបើ ស៊ីយ៉ាងយ៉ាង មកដល់?");
		// Thai letters inside: the whole line from Google Translate.
		expect(result.b).toBe("ខ្ញុំមិនដឹងទេ");
		expect(result.c).toBe("អរគុណច្រើន");
		// The editor heard the fixes too (it shows lines as they come).
		expect(seen.a).toBe(result.a);
		expect(seen.b).toBe(result.b);
		// Gemini had its two tries (the first answer, then the mixed lines again) before Google Translate's last resort.
		expect(geminiCalls.length).toBe(2);
		expect(googleCalls).toEqual([["喜羊羊"], ["我不知道"]]);
	});
});
