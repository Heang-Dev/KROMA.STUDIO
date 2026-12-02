import { shownName } from "./actions";
import { isKvsVoice, type Project } from "@shared/types";
import { languageOf } from "@shared/languages";
import { planVoice } from "@shared/voice";
import { type ShortenLine, emotionStyle, estimateSeconds, linesToShorten, normalizeEmotion, planSpeeds } from "@shared/voicefit";
import { mediaUrl } from "@shared/media";
import { runTask, useEditor } from "@/state/store";
import { totalDuration } from "./timeline";
import { makeVoiceOver, short, updateVoicing, voiceCues, voiceOf, voiceSettings } from "./actions";
import { notify } from "./notify";
import { t } from "@shared/i18n";

// Emotion per line, each voiced line's speed-up, and "Fix long lines" (see shared/voicefit).

const state = () => useEditor.getState();

/** Sets how the lines are said (undefined / "neutral" = the voice's own way). Re-voices them with the voice engine. */
export function setEmotion(ids: string[], emotion: string | undefined): void {
	const value = normalizeEmotion(emotion);
	updateVoicing((p) => ({ ...p, cues: p.cues.map((c) => (ids.includes(c.id) ? withEmotion(c, value) : c)) }));
}

function withEmotion<T extends { emotion?: string }>(cue: T, emotion: string | undefined): T {
	const { emotion: _old, ...rest } = cue;
	return (emotion ? { ...rest, emotion } : rest) as T;
}

/** True when the line's voice can act an emotion (Kroma's voice engine); Microsoft's instant voices can't. */
export const actsEmotion = (project: Project, cueId: string): boolean => {
	const cue = project.cues.find((c) => c.id === cueId);
	return Boolean(cue && isKvsVoice(voiceOf(project, cue)));
};

/** How much each voiced line is sped up, exactly as the preview and the export play it (line id → tempo). */
export function voicedSpeeds(project: Project): Record<string, number> {
	const cues = voiceCues(project).sort((a, b) => a.start - b.start);
	const plan = planVoice(cues);
	return Object.fromEntries(cues.map((c, i) => [c.id, plan[i].tempo]));
}

/** Every line with text and its speed-up: the real one when voiced, otherwise estimated from its length. */
export function lineSpeeds(project: Project): (ShortenLine & { estimated: boolean })[] {
	const total = totalDuration(project.clips);
	const voiced = new Map(voiceCues(project).map((c) => [c.id, c.duration]));
	const real = voicedSpeeds(project);
	const lines = project.cues.filter((c) => c.text.trim()).sort((a, b) => a.start - b.start);
	const rate = voiceSettings(project).rate;
	const estimates = planSpeeds(
		lines.map((c) => ({ id: c.id, start: c.start, text: c.text, duration: voiced.get(c.id) })),
		total,
		(text) => estimateSeconds(text, project.language, rate),
	);
	return lines.map((c, i) => ({
		id: c.id,
		text: c.text.trim(),
		source: c.source,
		seconds: Math.max(0.2, Math.min(lines[i + 1]?.start ?? total, total) - c.start),
		tempo: real[c.id] ?? estimates[c.id]?.tempo ?? 1,
		estimated: real[c.id] === undefined,
	}));
}

/** The lines "Fix long lines" would rewrite. */
export const longLines = (project: Project) => linesToShorten(lineSpeeds(project));

async function hasAi(message: string): Promise<boolean> {
	const settings = await window.kroma.getSettings();
	if (settings.hasGeminiKey || settings.hasAnthropicKey) return true;
	state().showToast(message, "error");
	return false;
}

/**
 * "Fix long lines": the AI rewrites the lines that need more than 1.25× speed-up into shorter ones (after asking),
 * then the ones that had a voice are voiced again. Undo brings the old text back.
 */
export async function fixLongLines(): Promise<number> {
	const { project, projectPath } = state();
	const lines = longLines(project);
	if (!lines.length) {
		state().showToast(t("No line needs shortening: every line fits its time."), "info");
		return 0;
	}
	if (!(await hasAi(t("Shortening lines needs Gemini or Claude: add a key in Settings → Translation.")))) return 0;
	const ask = lines.length === 1 ? t("Shorten 1 line that runs too fast?") : t("Shorten {n} lines that run too fast?", { n: lines.length });
	if (!window.confirm(`${ask}\n\n${t("The AI rewrites them shorter in the same language, keeping the meaning. Lines that had a voice are voiced again. Undo (⌘Z / Ctrl+Z) brings the old text back.")}`)) return 0;
	const result = await runTask(
		`voicefit-${Date.now()}`,
		"Fix long lines",
		(id) =>
			window.kroma.shortenLines(
				id,
				lines.map(({ estimated: _e, ...l }) => l),
				project.context,
				project.language,
				projectPath,
			),
		{ kind: "subtitles", done: false, failed: t("Couldn't shorten the lines"), retry: () => fixLongLines() },
	);
	if (!result) return 0;
	const changed = Object.keys(result);
	if (!changed.length) {
		state().showToast(t("The AI found no shorter way to say these lines."), "info");
		return 0;
	}
	state().update((p) => ({ ...p, cues: p.cues.map((c) => (result[c.id] !== undefined ? { ...c, text: result[c.id] } : c)) }));
	notify({
		kind: "subtitles",
		tone: "success",
		title: changed.length === 1 ? t("Shortened 1 line") : t("Shortened {n} lines", { n: changed.length }),
		detail: changed.length < lines.length ? t("{n} lines stayed as they were.", { n: lines.length - changed.length }) : short(shownName(project)),
	});
	const revoice = changed.filter((id) => voiceSettings(project).lines[id]);
	if (revoice.length) await makeVoiceOver(revoice);
	return changed.length;
}

/** "Find emotions": the AI suggests how each line is said; lines that already have an emotion keep it. */
export async function findLineEmotions(): Promise<number> {
	const { project } = state();
	const lines = project.cues.filter((c) => c.text.trim() || c.source.trim()).map((c) => ({ id: c.id, source: c.source, text: c.text }));
	if (!lines.length) {
		state().showToast(t("Make the {language} subtitles first.", { language: t(languageOf(project.language).name) }), "error");
		return 0;
	}
	if (!(await hasAi(t("Finding emotions needs Gemini or Claude: add a key in Settings → Translation.")))) return 0;
	const result = await runTask(`voicefit-${Date.now()}`, "Find emotions", (id) => window.kroma.findEmotions(id, lines, project.context), {
		kind: "voices",
		done: false,
		failed: t("Couldn't find the emotions"),
		retry: () => findLineEmotions(),
	});
	if (!result) return 0;
	const open = new Set(state().project.cues.filter((c) => !c.emotion).map((c) => c.id));
	const set = Object.entries(result).filter(([id]) => open.has(id));
	if (set.length) updateVoicing((p) => ({ ...p, cues: p.cues.map((c) => (open.has(c.id) && result[c.id] ? withEmotion(c, normalizeEmotion(result[c.id])) : c)) }));
	notify({
		kind: "voices",
		tone: "success",
		title: set.length === 1 ? t("Gave 1 line an emotion") : t("Gave {n} lines an emotion", { n: set.length }),
		detail: t("Change any of them from the chip on the line in the subtitle list."),
	});
	return set.length;
}

let hearing: HTMLAudioElement | null = null;

/**
 * Plays the line said with an emotion, before choosing it (the emotion menu's ▶). The voice engine speaks it once;
 * the recording is kept, so choosing that emotion afterwards voices the line at once. Resolves when it starts playing.
 */
export async function hearEmotion(cueId: string, emotion: string | undefined): Promise<void> {
	const project = state().project;
	const cue = project.cues.find((c) => c.id === cueId);
	if (!cue?.text.trim()) return;
	const voice = voiceOf(project, cue);
	const style = emotionStyle(normalizeEmotion(emotion));
	const id = `hear-${cueId}`;
	const result = await runTask(id, t("Hearing the line"), (task) => window.kroma.voiceOver(task, [{ id: "hear", text: cue.text.trim(), ...(style ? { style } : {}) }], voice, voiceSettings(project).rate), { kind: "voices", done: false });
	const line = result?.hear;
	if (!line) return;
	hearing?.pause();
	hearing = new Audio(mediaUrl(line.path));
	await hearing.play().catch(() => undefined);
}

/** Stops a line playing from hearEmotion. */
export function stopHearing(): void {
	hearing?.pause();
	hearing = null;
}
