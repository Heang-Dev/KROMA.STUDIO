import { type Clip, type Cue, type SourceCue, clipLength, clipSpeed } from "@shared/types";

// Pure timeline maths. Clips play back to back on one main track (like CapCut's main track);
// subtitle cues are timed on the timeline, so cutting video ripples the subtitles with it.

export const MIN_CLIP = 0.1;
export const uid = () => crypto.randomUUID();

export interface PlacedClip extends Clip {
	start: number;
	end: number;
}

export function placeClips(clips: Clip[]): PlacedClip[] {
	let t = 0;
	return clips.map((clip) => {
		const start = t;
		t += clipLength(clip);
		return { ...clip, start, end: t };
	});
}

export const totalDuration = (clips: Clip[]) => clips.reduce((n, c) => n + clipLength(c), 0);

/** The time inside a clip's video for timeline time t (a faster clip covers more of its video). */
export const mediaTimeAt = (clip: PlacedClip, t: number): number => clip.in + (t - clip.start) * clipSpeed(clip);
/** The timeline time where a moment of a clip's video plays. */
export const timelineTimeAt = (clip: PlacedClip, mediaTime: number): number => clip.start + (mediaTime - clip.in) / clipSpeed(clip);

/** The clip under timeline time t (the last clip at the very end). */
export function clipAt(clips: Clip[], t: number): PlacedClip | null {
	const placed = placeClips(clips);
	return placed.find((c) => t >= c.start && t < c.end) ?? placed[placed.length - 1] ?? null;
}

export function splitAt(clips: Clip[], t: number): Clip[] {
	const target = placeClips(clips).find((c) => t > c.start + MIN_CLIP && t < c.end - MIN_CLIP);
	if (!target) return clips;
	const cut = mediaTimeAt(target, t);
	return clips.flatMap((c) => (c.id === target.id ? [{ ...c, out: cut }, { ...c, id: uid(), in: cut }] : [c]));
}

/** Removes the timeline range [a, b] from the cues: cues inside go, cues after move left. */
export function rippleRemove(cues: Cue[], a: number, b: number): Cue[] {
	const length = b - a;
	const out: Cue[] = [];
	for (const cue of cues) {
		if (cue.end <= a) out.push(cue);
		else if (cue.start >= b) out.push({ ...cue, start: cue.start - length, end: cue.end - length });
		else {
			// Overlaps the cut: keep the part outside it, if long enough to read.
			const start = cue.start < a ? cue.start : a;
			const end = cue.end > b ? cue.end - length : a;
			if (end - start >= 0.3) out.push({ ...cue, start, end });
		}
	}
	return out;
}

/** Opens a gap of `length` at timeline time t: cues after t move right. */
export function rippleInsert(cues: Cue[], t: number, length: number): Cue[] {
	return cues.map((c) => (c.start >= t ? { ...c, start: c.start + length, end: c.end + length } : c));
}

export function deleteClip(clips: Clip[], cues: Cue[], id: string): { clips: Clip[]; cues: Cue[] } {
	const target = placeClips(clips).find((c) => c.id === id);
	if (!target) return { clips, cues };
	return { clips: clips.filter((c) => c.id !== id), cues: rippleRemove(cues, target.start, target.end) };
}

/** Moves a clip's start (edge "in") or end (edge "out") inside its media, rippling the cues. */
export function trimClip(clips: Clip[], cues: Cue[], id: string, edge: "in" | "out", value: number, mediaDuration: number): { clips: Clip[]; cues: Cue[] } {
	const target = placeClips(clips).find((c) => c.id === id);
	if (!target) return { clips, cues };
	let next: Clip;
	let nextCues: Cue[];
	if (edge === "in") {
		const v = Math.min(Math.max(0, value), target.out - MIN_CLIP);
		// The change in the video's own seconds, as timeline seconds (a faster clip moves less on the timeline).
		const delta = (v - target.in) / clipSpeed(target); // > 0 shortens
		next = { ...target, in: v };
		nextCues = delta > 0 ? rippleRemove(cues, target.start, target.start + delta) : rippleInsert(cues, target.start, -delta);
	} else {
		const v = Math.max(Math.min(mediaDuration, value), target.in + MIN_CLIP);
		const delta = (target.out - v) / clipSpeed(target); // > 0 shortens
		next = { ...target, out: v };
		nextCues = delta > 0 ? rippleRemove(cues, target.end - delta, target.end) : rippleInsert(cues, target.end, -delta);
	}
	const { start: _s, end: _e, ...clip } = next as PlacedClip;
	return { clips: clips.map((c) => (c.id === id ? clip : c)), cues: nextCues };
}

/** Moves a clip to position `toIndex` (0 = first). Each subtitle travels with the clip it starts in. */
export function moveClip(clips: Clip[], cues: Cue[], id: string, toIndex: number): { clips: Clip[]; cues: Cue[] } {
	const from = clips.findIndex((c) => c.id === id);
	const to = Math.max(0, Math.min(toIndex, clips.length - 1));
	if (from < 0 || from === to) return { clips, cues };
	const before = placeClips(clips);
	const reordered = [...clips];
	const [moved] = reordered.splice(from, 1);
	reordered.splice(to, 0, moved);
	const after = new Map(placeClips(reordered).map((c) => [c.id, c.start]));
	const moves = cues.map((cue) => {
		const owner = before.find((c) => cue.start >= c.start && cue.start < c.end);
		if (!owner) return cue;
		const shift = (after.get(owner.id) ?? owner.start) - owner.start;
		return shift ? { ...cue, start: cue.start + shift, end: cue.end + shift } : cue;
	});
	return { clips: reordered, cues: moves.sort((a, b) => a.start - b.start) };
}

/** Puts source-media cues onto the timeline wherever that media's clips are. */
export function placeSourceCues(source: SourceCue[], mediaId: string, clips: Clip[]): Cue[] {
	const out: Cue[] = [];
	for (const clip of placeClips(clips)) {
		if (clip.mediaId !== mediaId) continue;
		for (const cue of source) {
			const a = Math.max(cue.start, clip.in);
			const b = Math.min(cue.end, clip.out);
			if (b - a < 0.2) continue;
			out.push({ id: uid(), start: timelineTimeAt(clip, a), end: timelineTimeAt(clip, b), source: cue.text, text: "" });
		}
	}
	return out.sort((x, y) => x.start - y.start);
}

/** No subtitle line lasts longer than this (seconds); the preview looks this far back for overlapping lines. */
const MAX_LINE_SECONDS = 120;

/** Index of the cue showing at t (cues sorted by start), or -1. */
export function cueAt(cues: Cue[], t: number): number {
	let lo = 0;
	let hi = cues.length - 1;
	let found = -1;
	while (lo <= hi) {
		const mid = (lo + hi) >> 1;
		if (cues[mid].start <= t) {
			found = mid;
			lo = mid + 1;
		} else hi = mid - 1;
	}
	// Lines can overlap (a long line with short ones starting inside it): look back through every line that started in
	// the last two minutes (no subtitle line is longer), newest first.
	for (let i = found; i >= 0 && t - cues[i].start <= MAX_LINE_SECONDS; i--) if (t >= cues[i].start && t < cues[i].end) return i;
	return -1;
}

export function formatTime(seconds: number, withFrames = false): string {
	const s = Math.max(0, seconds);
	const h = Math.floor(s / 3600);
	const m = Math.floor((s % 3600) / 60);
	const sec = Math.floor(s % 60);
	const base = `${h ? `${h}:` : ""}${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
	return withFrames ? `${base}.${String(Math.floor((s % 1) * 100)).padStart(2, "0")}` : base;
}

/**
 * A time someone typed, in seconds: "90", "1:30", "12:30.5", "1:02:03". Null when it isn't one.
 */
export function parseTime(text: string): number | null {
	const clean = text.trim().replace(",", ".");
	if (!/^\d+(:\d+){0,2}(\.\d+)?$/.test(clean)) return null;
	const parts = clean.split(":").map(Number);
	if (parts.slice(1).some((n) => n >= 60)) return null;
	return parts.reduce((total, n) => total * 60 + n, 0);
}

/** Steps between labelled marks on the ruler, in seconds. */
const RULER_STEPS = [0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600];
/** How each step can be split into smaller marks (tried in order). */
const RULER_SPLITS: Record<number, number[]> = { 0.1: [2], 0.2: [2], 0.5: [5], 1: [10, 5, 2], 2: [4, 2], 5: [5], 10: [10, 5, 2], 15: [3], 30: [6, 3], 60: [6, 4, 2], 120: [4, 2], 300: [5], 600: [10, 5, 2], 900: [3], 1800: [6, 3], 3600: [6, 4, 2] };

/**
 * The ruler's marks at a zoom (px per second): a labelled mark every `step` seconds (at least `labelPx` apart), and
 * `minor` smaller marks per step (at least `minorPx` apart; 1 means none).
 */
export function rulerScale(zoom: number, labelPx = 80, minorPx = 7): { step: number; minor: number } {
	const step = RULER_STEPS.find((s) => s * zoom >= labelPx) ?? RULER_STEPS[RULER_STEPS.length - 1];
	const minor = RULER_SPLITS[step]?.find((d) => (step * zoom) / d >= minorPx) ?? 1;
	return { step, minor };
}

/** A ruler label: tenths of a second when the marks are closer than a second, hours for long videos. */
export function rulerLabel(t: number, step: number, hours: boolean): string {
	const s = Math.max(0, Math.round(t * 10) / 10);
	const h = Math.floor(s / 3600);
	const m = Math.floor((s % 3600) / 60);
	const sec = Math.floor(s % 60);
	const base = `${hours ? `${h}:${String(m).padStart(2, "0")}` : String(m + h * 60).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
	return step < 1 ? `${base}.${Math.round((s % 1) * 10) % 10}` : base;
}

/**
 * Changes a clip's speed. Its subtitles stretch or shrink with it (each line keeps its place in what's said) and
 * everything after it moves by how much the clip got longer or shorter.
 */
export function setClipSpeed(clips: Clip[], cues: Cue[], id: string, speed: number): { clips: Clip[]; cues: Cue[] } {
	const placed = placeClips(clips).find((c) => c.id === id);
	if (!placed) return { clips, cues };
	const next = Math.min(2, Math.max(0.5, speed));
	const ratio = clipSpeed(placed) / next; // > 1: slower, longer
	const newEnd = placed.start + (placed.end - placed.start) * ratio;
	const shift = newEnd - placed.end;
	const moved = cues.map((c) => {
		if (c.start >= placed.end - 1e-6) return { ...c, start: c.start + shift, end: c.end + shift };
		if (c.start >= placed.start) return { ...c, start: placed.start + (c.start - placed.start) * ratio, end: placed.start + (Math.min(c.end, placed.end) - placed.start) * ratio + Math.max(0, c.end - placed.end) };
		return c;
	});
	return { clips: clips.map((c) => (c.id === id ? { ...c, speed: next === 1 ? undefined : next } : c)), cues: moved };
}
