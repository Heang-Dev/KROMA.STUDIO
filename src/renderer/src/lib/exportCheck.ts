// The check before export: what's still wrong with the video (untranslated or mixed lines, lines with no voice-over
// or spoken too fast, lines whose timing is off, long stretches with no subtitles), each with the way to fix it.
// Export shows it first when there's anything; "Export anyway" always goes ahead.

import { create } from "zustand";
import type { ExportQuality, Project } from "@shared/types";
import { FAST_TEMPO } from "@shared/voicefit";
import { hasWrongScript, languageOf } from "@shared/languages";
import { t } from "@shared/i18n";
import { useEditor } from "@/state/store";
import { exportVideo, findMissedLines, fixLongTimings, isCurrent, longTimingIds, makeVoiceOver, missedSpeechGaps, translateCues, voiceSettings } from "./actions";
import { fixLongLines, lineSpeeds } from "./voicefit";
import { totalDuration } from "./timeline";

export interface Problem {
	key: "untranslated" | "mixed" | "no-voice" | "fast" | "timing" | "gaps";
	title: string;
	detail: string;
	fix: { label: string; run: () => Promise<unknown> };
}

/** What's still wrong with the project, most important first (empty when it's ready). */
export function exportProblems(project: Project): Problem[] {
	const lang = languageOf(project.language);
	const out: Problem[] = [];
	const count = (n: number, one: string, many: string) => (n === 1 ? t(one) : t(many, { n }));

	const untranslated = project.cues.filter((c) => c.source.trim() && !c.text.trim()).length;
	if (untranslated)
		out.push({ key: "untranslated", title: count(untranslated, "1 line isn't translated", "{n} lines aren't translated"), detail: t("They'd show in the original language."), fix: { label: t("Translate them"), run: () => translateCues(true) } });

	const mixed = project.cues.filter((c) => c.text.trim() && hasWrongScript(c.text, lang.code)).map((c) => c.id);
	if (mixed.length)
		out.push({ key: "mixed", title: count(mixed.length, "1 line is mixed with another script", "{n} lines are mixed with another script"), detail: t("Chinese or Thai letters left in the translation."), fix: { label: t("Re-translate them"), run: () => translateCues(false, mixed) } });

	const voice = voiceSettings(project);
	if (voice.enabled) {
		const unvoiced = project.cues.filter((c) => c.text.trim() && !isCurrent(project, c)).length;
		if (unvoiced)
			out.push({ key: "no-voice", title: count(unvoiced, "1 line has no voice-over", "{n} lines have no voice-over"), detail: t("They'd be silent in the video."), fix: { label: t("Voice them"), run: () => makeVoiceOver() } });
		const fast = lineSpeeds(project).filter((l) => !l.estimated && l.tempo > FAST_TEMPO + 0.005).length;
		if (fast)
			out.push({ key: "fast", title: count(fast, "1 line is spoken too fast", "{n} lines are spoken too fast"), detail: t("Their voice is sped up to fit; a shorter line sounds natural."), fix: { label: t("Shorten them"), run: () => fixLongLines() } });
	}

	const long = longTimingIds(project).length;
	if (long)
		out.push({ key: "timing", title: count(long, "1 line stays on screen far too long", "{n} lines stay on screen far too long"), detail: t("Their end runs long past their words (a speech-to-text slip)."), fix: { label: t("Fit them to the speech"), run: () => fixLongTimings() } });

	const gaps = missedSpeechGaps();
	const total = totalDuration(project.clips);
	const missing = gaps?.gaps.reduce((n, g) => n + g.end - g.start, 0) ?? 0;
	if (gaps && project.cues.length && missing >= Math.max(30, total * 0.05))
		out.push({
			key: "gaps",
			title: t("{n} stretches have no subtitles", { n: gaps.gaps.length }),
			detail: t("About {seconds} s in all. There may be speech there that was missed.", { seconds: Math.round(missing) }),
			fix: { label: t("Find missed lines"), run: () => findMissedLines() },
		});
	return out;
}

/** The export waiting for the check: its quality, while the check is open. */
export const useExportCheck = create<{ quality: ExportQuality | null }>(() => ({ quality: null }));

/** Export, after the check (it opens only when something's wrong). */
export function requestExport(quality: ExportQuality): void {
	if (exportProblems(useEditor.getState().project).length) useExportCheck.setState({ quality });
	else void exportVideo(quality);
}
