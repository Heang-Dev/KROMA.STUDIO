import { describe, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS } from "@shared/types";

const asked: { prompt: string; temperature?: number }[] = [];
vi.mock("./gemini", () => ({
	geminiWithFallback: async (_s: unknown, req: { prompt: string; temperature?: number }) => {
		asked.push(req);
		// It calls everyone "Host" (a new name) except what the prompt tells it.
		return { characters: [{ name: "Host", description: "man", voice: "v1" }], lines: [1, 2, 3].map((n) => ({ n, speaker: "Host" })) };
	},
}));
const { findCharacters } = await import("./characters");

describe("finding characters", () => {
	it("asks for the same answer every time, reuses your characters and keeps your hand-picked lines", async () => {
		const result = await findCharacters(
			[
				{ id: "a", text: "你好", start: 0 },
				{ id: "b", text: "我是狼", start: 2 },
				{ id: "c", text: "再见", start: 4 },
			],
			[
				{ id: "v1", label: "Man", description: "adult man" },
				{ id: "v2", label: "Boy", description: "boy" },
			],
			"",
			{ ...DEFAULT_SETTINGS, translateProvider: "gemini", geminiKey: "k" },
			() => undefined,
			undefined,
			[{ name: "Narrator", description: "the commentator", voice: "v1" }],
			{ b: "Wolf" },
		);
		expect(asked[0].temperature).toBe(0);
		expect(asked[0].prompt).toContain("- Narrator: the commentator (voice v1)");
		expect(asked[0].prompt).toContain("我是狼 (said by Wolf)");
		expect(result.speakers).toEqual({ a: "Host", b: "Wolf", c: "Host" });
	});
});
