import { describe, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS } from "@shared/types";

// The AI suggests a different voice every run (and spells names differently): Kroma's own choice must not follow it.
let run = 0;
vi.mock("./gemini", () => ({
	geminiWithFallback: async () => {
		run += 1;
		return {
			characters: [
				{ name: run === 1 ? "Grandma" : "grandma", description: "old woman, the grandmother", voice: run === 1 ? "boy" : "hero" },
				{ name: "Wei", description: "young man, the hero", voice: run === 1 ? "grandma" : "boy" },
			],
			lines: [
				{ n: 1, speaker: run === 1 ? "Grandma" : "GRANDMA" },
				{ n: 2, speaker: "Wei" },
			],
		};
	},
}));
const { findCharacters } = await import("./characters");

const voices = [
	{ id: "grandma", label: "Storyteller (kind grandmother)", description: "an old woman with a soft female voice" },
	{ id: "boy", label: "Little boy", description: "a young boy, a child's male voice" },
	{ id: "hero", label: "Young hero", description: "a young man with a strong male voice" },
];
const lines = [
	{ id: "a", text: "孩子，吃饭了", start: 0 },
	{ id: "b", text: "来了，奶奶", start: 2 },
];
const settings = { ...DEFAULT_SETTINGS, translateProvider: "gemini" as const, geminiKey: "k" };

describe("voices for found characters", () => {
	it("gives each character the same, fitting voice on every run, whatever the AI suggests", async () => {
		const first = await findCharacters(lines, voices, "", settings, () => undefined);
		const second = await findCharacters(lines, voices, "", settings, () => undefined);
		const voicesOf = (r: typeof first) => Object.fromEntries(r.characters.map((c) => [c.name.toLowerCase(), c.voice]));
		expect(voicesOf(first)).toEqual({ grandma: "grandma", wei: "hero" });
		expect(voicesOf(second)).toEqual(voicesOf(first));
	});

	it("keeps a known character's name and voice when the AI spells the name differently", async () => {
		const result = await findCharacters(lines, voices, "", settings, () => undefined, undefined, [{ name: "Grandma", description: "old woman", voice: "grandma" }]);
		expect(result.speakers.a).toBe("Grandma");
		expect(result.characters.find((c) => c.name === "Grandma")?.voice).toBe("grandma");
	});
});
