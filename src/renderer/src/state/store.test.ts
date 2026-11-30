import { beforeEach, describe, expect, it } from "vitest";
import { useEditor } from "./store";

const cue = (id: string, start: number, text = "") => ({ id, start, end: start + 1, source: id, text });
const s = () => useEditor.getState();

describe("undo history", () => {
	beforeEach(() => {
		s().load({ ...s().project, cues: [cue("b", 5), cue("a", 1)] }, null);
	});

	it("loads lines in time order", () => {
		expect(s().project.cues.map((c) => c.id)).toEqual(["a", "b"]);
	});

	it("clicking into a line without typing adds no step and keeps redo", () => {
		s().update((p) => ({ ...p, cues: p.cues.map((c) => ({ ...c, text: "x" })) }));
		s().undo();
		expect(s().future).toHaveLength(1);
		s().checkpoint(); // focus a line…
		s().checkpoint(); // …and another
		expect(s().past).toHaveLength(0);
		expect(s().future).toHaveLength(1); // redo still works
		s().redo();
		expect(s().project.cues[0].text).toBe("x");
	});

	it("a whole drag or typing run is one undo step", () => {
		s().checkpoint();
		s().update((p) => ({ ...p, cues: p.cues.map((c) => (c.id === "a" ? { ...c, text: "ស" } : c)) }), false);
		s().update((p) => ({ ...p, cues: p.cues.map((c) => (c.id === "a" ? { ...c, text: "សួ" } : c)) }), false);
		expect(s().past).toHaveLength(1);
		s().undo();
		expect(s().project.cues[0].text).toBe("");
	});

	it("an edit that changes nothing leaves no step", () => {
		s().update((p) => ({ ...p, cues: [...p.cues] }));
		s().update((p) => ({ ...p }));
		expect(s().past).toHaveLength(0);
	});
});
