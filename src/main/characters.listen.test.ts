import { writeFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS } from "@shared/types";

const asked: { prompt: string; audio?: unknown; temperature?: number }[] = [];
vi.mock("./tools", () => ({
	requireTool: () => "ffmpeg",
	run: async (_c: string, args: string[]) => {
		writeFileSync(args[args.length - 1], "fake audio");
		return "";
	},
}));
vi.mock("./gemini", () => ({
	geminiWithFallback: async (_s: unknown, req: { prompt: string; audio?: unknown; temperature?: number }) => {
		asked.push(req);
		const n = (req.prompt.match(/^\d+\. /gm) ?? []).length;
		// The first piece hears a man and a boy; the second hears the man again.
		return asked.length === 1
			? { characters: [{ name: "Wolf", description: "adult man", voice: "v1" }, { name: "Goat", description: "boy", voice: "v2" }], lines: Array.from({ length: n }, (_, k) => ({ n: k + 1, speaker: k % 2 ? "Goat" : "Wolf" })) }
			: { characters: [], lines: Array.from({ length: n }, (_, k) => ({ n: k + 1, speaker: "Wolf" })) };
	},
}));
const { findCharactersByListening } = await import("./characters");

describe("finding characters by listening", () => {
	it("sends the sound with the lines and their times, a piece at a time, keeping names across pieces", async () => {
		const result = await findCharactersByListening(
			"/video.mp4",
			[
				{ id: "a", text: "我是灰太狼", start: 10, end: 12 },
				{ id: "b", text: "我是喜羊羊", start: 13, end: 15 },
				{ id: "c", text: "我又回来了", start: 200, end: 202 },
			],
			[
				{ id: "v1", label: "Man", description: "adult man" },
				{ id: "v2", label: "Boy", description: "boy" },
			],
			"",
			{ ...DEFAULT_SETTINGS, geminiKey: "k" },
			() => undefined,
		);
		expect(asked).toHaveLength(2); // 10–15 s and 200 s are two pieces
		expect(asked[0].audio).toBeTruthy();
		expect(asked[0].temperature).toBe(0);
		expect(asked[0].prompt).toContain("1. [0.5–2.5] 我是灰太狼");
		expect(asked[1].prompt).toContain("- Wolf: adult man"); // known from the first piece
		expect(result.speakers).toEqual({ a: "Wolf", b: "Goat", c: "Wolf" });
		expect(result.characters.map((c) => c.name)).toEqual(["Wolf", "Goat"]);
	});
});
