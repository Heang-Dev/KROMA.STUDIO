import { shownName } from "./actions";
import { languageOf } from "@shared/languages";
import type { RecapLine, RecapOptions, RecapRequest } from "@shared/recap";
import type { Cue, Project } from "@shared/types";
import { runTask, useEditor } from "@/state/store";
import { makeVoiceOver, short, voiceSettings } from "./actions";
import { batchMode } from "./batchMode";
import { notify } from "./notify";
import { placeClips, totalDuration, uid } from "./timeline";
import { t } from "@shared/i18n";

// Recap narration in the editor: asks the main process for the narrator's lines, then puts them in place of the
// subtitles and sets up the voice-over for one narrator.

const state = () => useEditor.getState();

export interface RecapChoice extends RecapOptions {
	/** The narrator's voice. */
	narrator: string;
	/** Original sound under the narrator, 0..1. */
	originalVolume: number;
	/** Remove the original voices (keep music and effects). */
	removeVoices: boolean;
}

/** The request for the main process: subtitles, where each part of the timeline comes from, notes. */
export function recapRequest(project: Project, projectPath: string | null, options: RecapOptions): RecapRequest {
	const media = new Map(project.media.map((m) => [m.id, m]));
	return {
		options,
		cues: project.cues.filter((c) => (c.source || c.text).trim()).map((c) => ({ start: c.start, end: c.end, source: c.source, text: c.text })),
		clips: placeClips(project.clips).flatMap((c) => {
			const m = media.get(c.mediaId);
			return m ? [{ start: c.start, end: c.end, path: m.path, in: c.in, speed: c.speed }] : [];
		}),
		duration: totalDuration(project.clips),
		notes: project.context,
		projectPath,
	};
}

/** The project with the narration in place of the subtitles, spoken by one narrator. */
export function withRecap(project: Project, lines: RecapLine[], choice: Pick<RecapChoice, "narrator" | "originalVolume" | "removeVoices">): Project {
	const voice = voiceSettings(project);
	const cues: Cue[] = lines.map((l) => ({ id: uid(), start: l.start, end: l.end, source: "", text: l.text }));
	// Removing voices needs the voice-free sound of every video; when it isn't made yet, the voice-over makes it.
	const ready = project.clips.every((c) => voice.backgrounds?.[c.mediaId]);
	return {
		...project,
		cues,
		voice: { ...voice, enabled: true, voice: choice.narrator, originalVolume: choice.originalVolume, removeVoices: choice.removeVoices ? (ready ? true : undefined) : false },
	};
}

/** Writes the recap and puts it in place (after asking, when there are subtitles to replace). True when applied. */
export async function writeRecapNarration(choice: RecapChoice): Promise<boolean> {
	const { project, projectPath } = state();
	if (!project.clips.length) {
		state().showToast(t("Add a video first."), "error");
		return false;
	}
	const settings = await window.kroma.getSettings();
	if (!settings.hasGeminiKey && !settings.hasAnthropicKey) {
		state().showToast(t("Writing a recap needs Gemini or Claude: add a key in Settings → Translation."), "error");
		return false;
	}
	const existing = project.cues.length;
	if (existing && !batchMode.on && !window.confirm(`${t("Replace the subtitles with the recap?")}\n\n${t("The narration takes the place of the {n} subtitle lines (it reads them first). Undo (⌘Z / Ctrl+Z) brings them back.", { n: existing })}`)) return false;

	const recap: RecapOptions = { tone: choice.tone, nonstop: choice.nonstop, frameEvery: choice.frameEvery, language: choice.language };
	const request = recapRequest(project, projectPath, recap);
	const result = await runTask(`recap-${Date.now()}`, "Recap narration", (id) => window.kroma.recap(id, request), {
		kind: "subtitles",
		done: false,
		failed: t("Couldn't write the recap"),
		retry: () => writeRecapNarration(choice),
	});
	if (!result) return false;
	state().update((p) => withRecap(p, result.lines, choice));
	const lang = t(languageOf(recap.language).name);
	const action = { label: t("Make the voice-over"), run: () => makeVoiceOver() };
	notify(
		result.failed
			? { kind: "subtitles", tone: "error", title: t("Recap written, {n} parts missing", { n: result.failed }), detail: t("{error} To fill them, undo and write the recap again.", { error: result.error ?? "" }), action }
			: { kind: "subtitles", tone: "success", title: t("Recap ready · {n} {language} lines", { n: result.lines.length, language: lang }), detail: short(shownName(project)), action },
	);
	return true;
}
