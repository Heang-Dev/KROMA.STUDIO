import { describe, expect, it } from "vitest";
import { useEditor } from "@/state/store";
import { shownCues, voiceKey } from "./actions";

describe("subtitles that follow the voice", () => {
	const base = () => {
		const p = {
			...useEditor.getState().project,
			clips: [{ id: "k", mediaId: "m", in: 0, out: 30 }],
			cues: [
				{ id: "a", start: 1, end: 9, source: "你好", text: "សួស្តី" }, // an 8 s slot, its voice lasts 1.5 s
				{ id: "b", start: 10, end: 12, source: "再见", text: "លាហើយ" }, // no voice yet
			],
		};
		const withVoice = { ...p, voice: { ...p.voice!, enabled: true, voice: "km-KH-SreymomNeural", lines: {} } };
		const line = (id: string, duration: number) => ({ path: "/x.wav", duration, text: p.cues.find((c) => c.id === id)!.text, voice: voiceKey(withVoice as never, p.cues.find((c) => c.id === id)! as never) });
		return { ...withVoice, voice: { ...withVoice.voice, lines: { a: line("a", 1.5) } } } as never;
	};

	it("shows a voiced line only while its voice plays", () => {
		const shown = shownCues(base());
		expect(shown.find((c) => c.id === "a")).toMatchObject({ start: 1, end: 2.5, following: true });
		expect(shown.find((c) => c.id === "b")).toMatchObject({ start: 10, end: 12 }); // no voice: its own time
	});

	it("keeps the subtitle times when switched off, or when the voice-over is off", () => {
		const p = base() as { voice: Record<string, unknown> };
		expect(shownCues({ ...p, voice: { ...p.voice, subtitlesFollowVoice: false } } as never).find((c) => c.id === "a")).toMatchObject({ start: 1, end: 9 });
		expect(shownCues({ ...p, voice: { ...p.voice, enabled: false } } as never).find((c) => c.id === "a")).toMatchObject({ start: 1, end: 9 });
	});
});
