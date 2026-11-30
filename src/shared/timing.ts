// Lines whose timing is clearly wrong: on screen far longer than their words take to say (speech-to-text sometimes
// stretches a line's end over the music after it, e.g. a 3-word line lasting 24 s). Such a line is fitted to where its
// speech really ends, found by listening to it again.

import type { Cue } from "./types";

const graphemes = (text: string) => Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text)).length;

/** About how long a line takes to say, in seconds: Chinese ~4.5 characters a second, other scripts ~10 letters. */
export function speakingSeconds(text: string): number {
	const clean = text.replace(/\s+/g, " ").trim();
	if (!clean) return 0;
	const han = clean.match(/\p{Script=Han}/gu)?.length ?? 0;
	const letters = clean.match(/\p{L}/gu)?.length ?? 0;
	const rate = letters && han / letters > 0.5 ? 4.5 : 10;
	return Math.max(0.8, graphemes(clean) / rate);
}

/** A line far longer than its words: more than 7 s, and over three times the time to say them (plus a second). */
export function isTooLong(cue: Pick<Cue, "start" | "end" | "source" | "text">): boolean {
	const length = cue.end - cue.start;
	const need = speakingSeconds(cue.source || cue.text);
	return need > 0 && length > Math.max(7, need * 3 + 1);
}

/**
 * The end a too-long line should have, from the speech heard in it again (segments in timeline time): the end of the
 * last segment that starts while the line could still be speaking. With nothing heard, a generous estimate from its
 * words. Never later than the line's own end, never shorter than half a second.
 */
export function fittedEnd(cue: Pick<Cue, "start" | "end" | "source" | "text">, heard: { start: number; end: number }[]): number {
	const need = speakingSeconds(cue.source || cue.text);
	const latestStart = cue.start + need * 2 + 1.5;
	const mine = heard.filter((s) => s.end > cue.start && s.start < Math.min(cue.end, latestStart));
	const end = mine.length ? Math.max(...mine.map((s) => s.end)) + 0.3 : cue.start + need * 1.5 + 0.8;
	return Math.min(cue.end, Math.max(cue.start + 0.5, end));
}
