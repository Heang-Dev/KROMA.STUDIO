// Emotion per subtitle line, and how fast each voiced line has to be sped up to fit its time (see planVoice), so
// lines that run too fast can be rewritten shorter.
import { MAX_CATCH_UP_TEMPO, MAX_TEMPO, planVoice } from "./voice";

/** The emotions the subtitle list offers. `style` is what Kroma's voice engine is told (any other text works too). */
export const EMOTIONS = [
	{ id: "neutral", label: "Neutral", emoji: "😐", style: "" },
	{ id: "happy", label: "Happy", emoji: "😊", style: "happy, cheerful" },
	{ id: "sad", label: "Sad", emoji: "😢", style: "sad, sorrowful" },
	{ id: "angry", label: "Angry", emoji: "😠", style: "angry" },
	{ id: "scared", label: "Scared", emoji: "😨", style: "scared, trembling" },
	{ id: "surprised", label: "Surprised", emoji: "😲", style: "surprised" },
	{ id: "whisper", label: "Whisper", emoji: "🤫", style: "whispering" },
	{ id: "shouting", label: "Shouting", emoji: "📢", style: "shouting loudly" },
	{ id: "crying", label: "Crying", emoji: "😭", style: "crying, sobbing" },
	{ id: "laughing", label: "Laughing", emoji: "😂", style: "laughing" },
	{ id: "calm", label: "Calm", emoji: "😌", style: "calm, gentle" },
	{ id: "excited", label: "Excited", emoji: "🤩", style: "excited, energetic" },
] as const;

export type EmotionId = (typeof EMOTIONS)[number]["id"];

/** A known emotion, or undefined for a custom one. */
export const emotionInfo = (emotion?: string) => EMOTIONS.find((e) => e.id === emotion);

/** What a line's emotion should be stored as: nothing for neutral or blank, the id of a known one, else the custom text cleaned up. */
export function normalizeEmotion(emotion?: string | null): string | undefined {
	const text = cleanStyle(emotion ?? "");
	if (!text) return undefined;
	const known = EMOTIONS.find((e) => e.id === text.toLowerCase() || e.label.toLowerCase() === text.toLowerCase());
	if (known) return known.id === "neutral" ? undefined : known.id;
	return text;
}

/**
 * Text that can go in a story script's "V (style): text": no brackets or colons, one line, at most 40 characters
 * (engine/studio/text_utils.py _SPEAKER).
 */
export function cleanStyle(text: string): string {
	return text
		.replace(/[()（）:：៖\r\n]+/g, " ")
		.replace(/\s+/g, " ")
		.trim()
		.slice(0, 40)
		.trim();
}

/** The engine's story script: one "V: text" line per line, "V (style): text" for a line with an emotion. */
export function storyScript(lines: { text: string; style?: string }[]): string {
	return lines
		.map((l) => {
			const style = cleanStyle(l.style ?? "");
			return `V${style ? ` (${style})` : ""}: ${l.text.replace(/[\r\n]+/g, " ")}`;
		})
		.join("\n");
}

/** The style the voice engine speaks a line with ("" = the voice's own way). */
export function emotionStyle(emotion?: string): string {
	if (!emotion) return "";
	const known = emotionInfo(emotion);
	return known ? known.style : cleanStyle(emotion);
}

// ── Speed ──

/** Above this speed-up a line sounds rushed: shown amber, and "Fix long lines" rewrites it. */
export const FAST_TEMPO = 1.25;

export type SpeedLevel = "ok" | "fast" | "limit";

/** ok up to FAST_TEMPO, fast above it, limit at the most a line is normally sped up (MAX_TEMPO) or more. */
export function speedLevel(tempo: number): SpeedLevel {
	if (tempo >= MAX_TEMPO - 0.005) return "limit";
	if (tempo > FAST_TEMPO + 0.005) return "fast";
	return "ok";
}

export const formatTempo = (tempo: number) => `${tempo.toFixed(2)}×`;

/** About how many characters (spaces not counted) a voice says per second, per language. Rough: only for lines not voiced yet. */
const CHARS_PER_SECOND: Record<string, number> = { km: 15, th: 17, vi: 16, lo: 15, en: 14, id: 16, ms: 16 };

/** Seconds a line will probably take to say (instant voices: `rate` is their speed change in percent). */
export function estimateSeconds(text: string, languageCode = "km", rate = 0): number {
	const chars = text.replace(/[\s​]/g, "").length;
	return chars / (CHARS_PER_SECOND[languageCode] ?? 15) / Math.max(0.5, 1 + rate / 100);
}

export interface SpeedLine {
	id: string;
	start: number;
	/** Seconds the recording lasts; missing for a line not voiced (or not up to date): estimated from its text. */
	duration?: number;
	text: string;
}

/**
 * Every line's speed-up as planVoice would play it, with an estimate for lines without a current recording.
 * `lines` are the lines with text, in any order; `total` is the video's length.
 */
export function planSpeeds(lines: SpeedLine[], total: number, estimate: (text: string) => number): Record<string, { tempo: number; estimated: boolean }> {
	const sorted = [...lines].sort((a, b) => a.start - b.start);
	const plan = planVoice(
		sorted.map((l, i) => ({
			start: l.start,
			slotEnd: Math.min(sorted[i + 1]?.start ?? total, total),
			duration: l.duration ?? estimate(l.text),
		})),
	);
	return Object.fromEntries(sorted.map((l, i) => [l.id, { tempo: plan[i].tempo, estimated: l.duration === undefined }]));
}

// ── Shortening ──

export interface ShortenLine {
	id: string;
	/** The line as it is now (translated). */
	text: string;
	/** The original line, for its meaning. */
	source: string;
	/** Seconds from this line's start to the next line's start. */
	seconds: number;
	tempo: number;
}

/** The lines that need more speed-up than FAST_TEMPO (order kept). */
export function linesToShorten<T extends { tempo: number }>(lines: T[]): T[] {
	return lines.filter((l) => l.tempo > FAST_TEMPO + 0.005);
}

/** The most characters a rewrite should have so it's spoken at about 1.1× (never more than the line has now, minus one). */
export function targetLength(text: string, tempo: number): number {
	const len = [...text.trim()].length;
	return Math.max(4, Math.min(len - 1, Math.floor((len * 1.1) / Math.max(1, tempo))));
}

/** The request the AI gets: each line with its time, its speed-up now, and the length to stay under. */
export function shortenPrompt(lines: ShortenLine[], notes: string): string {
	return [
		notes.trim() ? `Notes about this video:\n${notes.trim()}\n` : "",
		"Shorten these lines:",
		...lines.map(
			(l, k) => `${k + 1}. [${l.seconds.toFixed(1)}s, now sped up ${l.tempo.toFixed(2)}×, at most ${targetLength(l.text, l.tempo)} characters]${l.source.trim() ? ` (original: ${l.source.trim().replace(/\s+/g, " ")})` : ""} ${l.text.trim().replace(/\s+/g, " ")}`,
		),
	]
		.filter(Boolean)
		.join("\n");
}

/**
 * The AI's answer → new text per line id. Only real improvements are kept: a non-empty line, shorter than before,
 * without letters of another script (`wrongScript`).
 */
export function acceptShortened(lines: ShortenLine[], answer: { n: number; text: string }[], wrongScript: (text: string) => boolean = () => false): Record<string, string> {
	const result: Record<string, string> = {};
	for (const item of answer) {
		const line = lines[item.n - 1];
		const text = (item.text ?? "").trim().replace(/^["“”'«»]+|["“”'«»]+$/g, "").trim();
		if (!line || !text || [...text].length >= [...line.text.trim()].length || wrongScript(text)) continue;
		result[line.id] = text;
	}
	return result;
}

/** The AI's emotion answer → emotion per line id (known emotions only; neutral is left out). */
export function acceptEmotions(ids: string[], answer: { n: number; emotion: string }[]): Record<string, string> {
	const result: Record<string, string> = {};
	for (const item of answer) {
		const id = ids[item.n - 1];
		const known = emotionInfo(String(item.emotion ?? "").trim().toLowerCase());
		if (id && known && known.id !== "neutral") result[id] = known.id;
	}
	return result;
}

export { MAX_CATCH_UP_TEMPO, MAX_TEMPO };
