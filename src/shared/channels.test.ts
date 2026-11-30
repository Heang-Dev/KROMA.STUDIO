import { describe, expect, it } from "vitest";
import { DEFAULT_BATCH_OPTIONS, planSteps } from "./batch";
import { type ChannelPreset, cleanPresets, optionsFromPreset, presetIdOf, presetSource, stepsOf } from "./channels";
import { lookOf } from "./look";
import { DEFAULT_STYLE, type Project } from "./types";

const project: Project = { version: 1, name: "EP1", aspect: "9:16", fit: "blur", media: [], clips: [], cues: [], style: { ...DEFAULT_STYLE, color: "#ffe14d" }, context: "" };
const preset = (extra: Partial<ChannelPreset> = {}): ChannelPreset => ({ id: "p1", name: "Drama Khmer", look: lookOf(project), steps: stepsOf({ ...DEFAULT_BATCH_OPTIONS, voice: "one", formats: ["9:16"] }), saved: "2026-11-30T00:00:00.000Z", ...extra });

describe("channel presets", () => {
	it("keeps the steps without where the look comes from", () => {
		const steps = stepsOf({ ...DEFAULT_BATCH_OPTIONS, look: true, lookFrom: "/a/EP1.kroma" });
		expect(steps).not.toHaveProperty("look");
		expect(steps).not.toHaveProperty("lookFrom");
		expect(steps.formats).toEqual(DEFAULT_BATCH_OPTIONS.formats);
	});

	it("turns a preset into batch options that copy its look first", () => {
		const options = optionsFromPreset(preset());
		expect(options.look).toBe(true);
		expect(presetIdOf(options.lookFrom)).toBe("p1");
		expect(options.voice).toBe("one");
		expect(options.formats).toEqual(["9:16"]);
		expect(planSteps(options)[0]).toBe("look");
	});

	it("fills steps added after the preset was saved with Kroma's defaults", () => {
		const { covers: _c, hideSubtitles: _h, ...older } = preset().steps;
		const options = optionsFromPreset(preset({ steps: older as ChannelPreset["steps"] }));
		expect(options.covers).toBe(false);
		expect(options.hideSubtitles).toBe(false);
	});

	it("tells a preset from a project path", () => {
		expect(presetIdOf(presetSource("abc"))).toBe("abc");
		expect(presetIdOf("/Movies/Kroma Studio/EP1.kroma")).toBeNull();
		expect(presetIdOf(undefined)).toBeNull();
	});

	it("saves only well-formed presets, with unique trimmed names", () => {
		const list = cleanPresets([preset(), preset({ id: "p2", name: "  drama khmer " }), { id: "bad" }, null, preset({ id: "p3", name: "", thumb: "javascript:alert(1)" })]);
		expect(list.map((p) => p.name)).toEqual(["Drama Khmer", "drama khmer 2", "Preset"]);
		expect(list[2].thumb).toBeUndefined();
		expect(cleanPresets("nonsense")).toEqual([]);
	});
});
