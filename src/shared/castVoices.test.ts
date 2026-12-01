import { describe, expect, it } from "vitest";
import { mergeSeriesCast, nameKey, pickVoice, startingCast, traitsOf } from "./castVoices";

const voices = [
	{ id: "grandpa", label: "Storyteller (warm grandfather)", description: "An elderly grandfather, an old man with a low, warm male storytelling voice" },
	{ id: "grandma", label: "Storyteller (kind grandmother)", description: "An elderly grandmother, an old woman with a soft female voice" },
	{ id: "narr-m", label: "Narrator (deep male)", description: "A middle-aged man with a deep male narrator voice" },
	{ id: "narr-f", label: "Narrator (clear female)", description: "A young woman with a clear female narrator voice" },
	{ id: "boy", label: "Little boy", description: "A young boy, a child's bright male voice" },
	{ id: "hero", label: "Young hero", description: "A young man with a strong male voice" },
];

describe("voices for found characters", () => {
	it("reads gender and age from a description", () => {
		expect(traitsOf("old woman, the grandmother")).toEqual({ gender: "female", age: "old" });
		expect(traitsOf("young man, the hero")).toEqual({ gender: "male", age: "young" });
		expect(traitsOf("little girl, his daughter")).toEqual({ gender: "female", age: "child" });
	});

	it("matches gender and age, and never a child's voice for an adult", () => {
		const none = new Set<string>();
		expect(pickVoice({ name: "Grandmother", description: "old woman" }, voices, none)).toBe("grandma");
		expect(pickVoice({ name: "Wei", description: "young man, the hero" }, voices, none)).toBe("hero");
		expect(pickVoice({ name: "Xiao Ming", description: "boy, about 8, the son" }, voices, none)).toBe("boy");
		expect(pickVoice({ name: "Narrator", description: "male voice telling the story" }, voices, none)).toBe("narr-m");
	});

	it("gives the same character the same voice every time, and another character a different one", () => {
		const first = pickVoice({ name: "Wei", description: "young man" }, voices, new Set());
		expect(pickVoice({ name: "Wei", description: "young man" }, voices, new Set())).toBe(first);
		expect(pickVoice({ name: "Li", description: "young man" }, voices, new Set([first]))).not.toBe(first);
	});

	it("keeps a series' cast across episodes", () => {
		const series = [{ name: "Wei", description: "young man", voice: "hero" }];
		expect(startingCast([], series)).toEqual(series);
		expect(startingCast([{ name: "wei", description: "young man", voice: "narr-m" }], series).map((c) => c.voice)).toEqual(["narr-m"]);
		expect(mergeSeriesCast(series, [{ name: "Grandma", description: "old woman", voice: "grandma" }]).map((c) => c.name)).toEqual(["Wei", "Grandma"]);
		expect(nameKey(" Old  Man ")).toBe(nameKey("old man"));
	});
});
