import { describe, expect, it } from "vitest";
import { DEFAULT_STYLE, type Project } from "@shared/types";
import { recapRequest, withRecap } from "./recap";

const project = (): Project => ({
	version: 1,
	name: "EP1",
	aspect: "16:9",
	fit: "blur",
	media: [
		{ id: "a", path: "/a.mp4", name: "a", duration: 100, width: 1920, height: 1080, hasAudio: true },
		{ id: "b", path: "/b.mp4", name: "b", duration: 50, width: 1920, height: 1080, hasAudio: true },
	],
	clips: [
		{ id: "c1", mediaId: "a", in: 10, out: 40 },
		{ id: "c2", mediaId: "b", in: 0, out: 20 },
	],
	cues: [
		{ id: "x", start: 1, end: 2, source: "你好", text: "សួស្តី", speaker: "Hero" },
		{ id: "y", start: 3, end: 4, source: " ", text: "" },
	],
	style: DEFAULT_STYLE,
	context: "notes",
	voice: { enabled: false, voice: "km-KH-SreymomNeural", rate: 10, originalVolume: 0.5, lines: { x: { path: "/x.mp3", duration: 1, text: "សួស្តី" } }, backgrounds: { a: "/a-bg.wav" } },
});

describe("recap in the editor", () => {
	it("sends the subtitles, where each part of the timeline comes from, and the notes", () => {
		const req = recapRequest(project(), "/s/EP1.kroma", { tone: "calm", nonstop: true, frameEvery: 10, language: "km" });
		expect(req.cues).toEqual([{ start: 1, end: 2, source: "你好", text: "សួស្តី" }]);
		expect(req.clips).toEqual([
			{ start: 0, end: 30, path: "/a.mp4", in: 10 },
			{ start: 30, end: 50, path: "/b.mp4", in: 0 },
		]);
		expect(req.duration).toBe(50);
		expect(req).toMatchObject({ notes: "notes", projectPath: "/s/EP1.kroma" });
	});

	it("replaces the subtitles with the narration and sets up one narrator", () => {
		const out = withRecap(project(), [{ start: 0.5, end: 3, text: "ថ្ងៃមួយ" }], { narrator: "kvs-design:Narrator (deep male)", originalVolume: 0.15, removeVoices: true });
		expect(out.cues).toHaveLength(1);
		expect(out.cues[0]).toMatchObject({ start: 0.5, end: 3, source: "", text: "ថ្ងៃមួយ" });
		expect(out.cues[0].speaker).toBeUndefined();
		// Video b has no voice-free sound yet: the voice-over makes it (removeVoices left to "automatic").
		expect(out.voice).toMatchObject({ enabled: true, voice: "kvs-design:Narrator (deep male)", originalVolume: 0.15, removeVoices: undefined });
		expect(withRecap(project(), [], { narrator: "v", originalVolume: 0.6, removeVoices: false }).voice?.removeVoices).toBe(false);
	});
});
