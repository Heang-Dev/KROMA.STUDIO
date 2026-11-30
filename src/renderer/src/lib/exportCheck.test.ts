import { describe, expect, it } from "vitest";
import { exportProblems } from "./exportCheck";
import { useEditor } from "@/state/store";

const cue = (id: string, start: number, end: number, source: string, text: string) => ({ id, start, end, source, text });

describe("the check before export", () => {
	it("lists what's still wrong, most important first", () => {
		const project = {
			...useEditor.getState().project,
			media: [{ id: "m", path: "/v.mp4", name: "v", duration: 60, width: 1920, height: 1080, hasAudio: true }],
			clips: [{ id: "k", mediaId: "m", in: 0, out: 60 }],
			cues: [
				cue("a", 0, 2, "你好", ""), // not translated
				cue("b", 2, 4, "谢谢", "อรគុណ"), // Thai mixed in
				cue("c", 4, 28, "这个咒语太像魔咒了", "អក្សរ"), // 24 s for a short line
				cue("d", 28, 30, "再见", "លាហើយ"),
			],
		} as never;
		useEditor.setState({ project });
		expect(exportProblems(project).map((p) => p.key)).toEqual(["untranslated", "mixed", "timing", "gaps"]);
	});

	it("says nothing for a finished project", () => {
		const project = {
			...useEditor.getState().project,
			media: [{ id: "m", path: "/v.mp4", name: "v", duration: 4, width: 1920, height: 1080, hasAudio: true }],
			clips: [{ id: "k", mediaId: "m", in: 0, out: 4 }],
			cues: [cue("a", 0, 2, "你好", "សួស្តី"), cue("b", 2, 4, "谢谢", "អរគុណ")],
		} as never;
		useEditor.setState({ project });
		expect(exportProblems(project)).toEqual([]);
	});
});
