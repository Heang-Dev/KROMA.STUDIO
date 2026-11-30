// Timeline edits on subtitle lines (pure: they take and return cue lists), and what the timeline needs to lay them out:
// rows so overlapping lines never cover each other, snapping, and the lines that still need work.

import type { Cue } from "@shared/types";
import { uid } from "./timeline";

/** The shortest a subtitle line can be, in seconds. */
export const MIN_CUE = 0.2;
/** How long a new line is when added at the playhead. */
export const NEW_CUE = 2;

export const sortCues = (cues: Cue[]): Cue[] => [...cues].sort((a, b) => a.start - b.start || a.end - b.end);

/**
 * The row each line sits on: a line goes on the first row whose last line has ended, so overlapping lines stack
 * instead of covering each other. `rows` is how many rows that takes (at least 1).
 */
export function cueRows(cues: Cue[]): { row: Map<string, number>; rows: number } {
	const ends: number[] = [];
	const row = new Map<string, number>();
	for (const cue of sortCues(cues)) {
		let r = ends.findIndex((end) => end <= cue.start + 1e-6);
		if (r < 0) r = ends.push(0) - 1;
		ends[r] = cue.end;
		row.set(cue.id, r);
	}
	return { row, rows: Math.max(1, ends.length) };
}

/** `t` moved onto the nearest target within `tolerance` seconds, or unchanged. */
export function snapTime(t: number, targets: number[], tolerance: number): number {
	let best = t;
	let distance = tolerance;
	for (const target of targets) {
		const d = Math.abs(target - t);
		if (d <= distance) {
			distance = d;
			best = target;
		}
	}
	return best;
}

/** A new empty line at `t` (2 s, or up to the next line or the end of the video), and the list with it, in order. */
export function addCueAt(cues: Cue[], t: number, total: number): { cues: Cue[]; cue: Cue } {
	const next = sortCues(cues).find((c) => c.start > t + 1e-6);
	const limit = Math.min(total > 0 ? total : Infinity, next ? next.start : Infinity);
	const start = Math.max(0, Math.min(t, (Number.isFinite(limit) ? limit : t + NEW_CUE) - MIN_CUE));
	const end = Math.max(start + MIN_CUE, Math.min(start + NEW_CUE, limit));
	const cue: Cue = { id: uid(), start, end, source: "", text: "" };
	return { cues: sortCues([...cues, cue]), cue };
}

/** Cuts a line in two at `t`; the text stays with the first half. Unchanged when `t` isn't inside it by MIN_CUE. */
export function splitCue(cues: Cue[], id: string, t: number): Cue[] {
	const cue = cues.find((c) => c.id === id);
	if (!cue || t < cue.start + MIN_CUE || t > cue.end - MIN_CUE) return cues;
	const second: Cue = { id: uid(), start: t, end: cue.end, source: "", text: "", ...(cue.speaker ? { speaker: cue.speaker } : {}) };
	return sortCues([...cues.map((c) => (c.id === id ? { ...c, end: t } : c)), second]);
}

/** Joins a line with the one after it: one line from the first's start to the second's end, texts joined. */
export function mergeWithNext(cues: Cue[], id: string): Cue[] {
	const sorted = sortCues(cues);
	const i = sorted.findIndex((c) => c.id === id);
	if (i < 0 || i === sorted.length - 1) return cues;
	const a = sorted[i];
	const b = sorted[i + 1];
	const join = (x: string, y: string) => [x.trim(), y.trim()].filter(Boolean).join(" ");
	const merged: Cue = { ...a, end: Math.max(a.end, b.end), text: join(a.text, b.text), source: join(a.source, b.source) };
	return sorted.filter((c) => c.id !== b.id).map((c) => (c.id === id ? merged : c));
}

/** A copy of the line right after it (same length, same text), and the list with it. */
export function duplicateCue(cues: Cue[], id: string): { cues: Cue[]; cue: Cue | null } {
	const cue = cues.find((c) => c.id === id);
	if (!cue) return { cues, cue: null };
	const copy: Cue = { ...cue, id: uid(), start: cue.end, end: cue.end + (cue.end - cue.start) };
	return { cues: sortCues([...cues, copy]), cue: copy };
}

export type CueIssue = "untranslated" | "mixed" | "no-voice";

/**
 * What's still missing on each line: no translation yet, a translation mixed with another script (`mixed`: Chinese
 * left in, Thai letters in Khmer), or (with the voice-over on) no up-to-date voice. `voiced` says whether a line's
 * recording is current. In timeline order.
 */
export function cueIssues(cues: Cue[], voiceOn: boolean, voiced: (cue: Cue) => boolean, mixed: (cue: Cue) => boolean = () => false): { id: string; start: number; issue: CueIssue }[] {
	const out: { id: string; start: number; issue: CueIssue }[] = [];
	for (const cue of sortCues(cues)) {
		if (!cue.text.trim()) out.push({ id: cue.id, start: cue.start, issue: "untranslated" });
		else if (mixed(cue)) out.push({ id: cue.id, start: cue.start, issue: "mixed" });
		else if (voiceOn && !voiced(cue)) out.push({ id: cue.id, start: cue.start, issue: "no-voice" });
	}
	return out;
}

/** The next (or previous) item after `t`, wrapping around; null when there are none. */
export function nextAfter<T extends { start: number }>(items: T[], t: number, back = false): T | null {
	if (!items.length) return null;
	if (back) return [...items].reverse().find((x) => x.start < t - 0.01) ?? items[items.length - 1];
	return items.find((x) => x.start > t + 0.01) ?? items[0];
}

/** How wide (px) a typical line should be to read its text, and the most the timeline zooms in by itself (px/s). */
export const READABLE_LINE = 140;
export const MAX_AUTO_ZOOM = 120;

/**
 * The zoom (px per second) a timeline opens at: wide enough that a typical (median-length) line can be read, or the
 * whole video when that's already readable (or there are no lines yet). Never less than `fitZoom`.
 */
export function readableZoom(cues: Cue[], fitZoom: number): number {
	const lengths = cues.map((c) => c.end - c.start).filter((d) => d > 0).sort((a, b) => a - b);
	if (!lengths.length) return fitZoom;
	const typical = lengths[Math.floor(lengths.length / 2)];
	return Math.max(fitZoom, Math.min(MAX_AUTO_ZOOM, READABLE_LINE / typical));
}

/** The line that starts after `t` (`dir` 1) or before it (-1), for stepping through the lines; null at either end. */
export function neighbourCue(cues: Cue[], t: number, dir: 1 | -1): Cue | null {
	const sorted = sortCues(cues);
	if (dir === 1) return sorted.find((c) => c.start > t + 0.01) ?? null;
	for (let i = sorted.length - 1; i >= 0; i--) if (sorted[i].start < t - 0.01) return sorted[i];
	return null;
}
