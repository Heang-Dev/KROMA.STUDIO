import type { SubtitleFont } from "./types";
// Your brand on every video: an intro before it and an outro after it (Style → Brand). They're added when the video
// is exported, so the timeline stays only your content (subtitles, voices and objects keep their times). They're part
// of the look, so channel presets, "Use this look for other episodes…" and Batch carry them.

/** An intro or outro: one of your videos, or a title card Kroma draws (logo, channel name, the episode's title). */
export type BrandClip =
	| {
			kind: "video";
			path: string;
			name: string;
			/** The whole file's length. */
			duration: number;
			hasAudio: boolean;
			/** Only part of it plays: from `trimStart` to `trimEnd` (seconds in the file). */
			trimStart?: number;
			trimEnd?: number;
			/** Its sound, 0–1.5 (1: as it is). */
			volume?: number;
	  }
	| {
			kind: "card";
			seconds: number;
			/** Your channel's name, the card's big line. */
			text: string;
			/** A smaller line under it, e.g. "Subscribe for the next episode". */
			line2?: string;
			/** Shows this episode's title (its Khmer one when there is one). */
			episodeTitle: boolean;
			/** An image file for the logo, and its size. */
			logo?: string;
			logoSize?: "small" | "medium" | "large";
			/** The background colour (hex), or an image file covering the card. */
			background: string;
			backgroundImage?: string;
			/** The text colour (hex) and font (one of the subtitle fonts). */
			color?: string;
			font?: SubtitleFont;
	  };

/** Where a sponsor clip plays: right after the intro, at a moment in the video, or just before the outro. */
export type SponsorPlace = "start" | "middle" | "end";

export interface Sponsor {
	id: string;
	clip: BrandClip;
	place: SponsorPlace;
	/** "middle": the moment on the timeline (seconds); moved to the nearest gap between subtitle lines. Missing: halfway. */
	at?: number;
}

export interface Brand {
	intro?: BrandClip;
	outro?: BrandClip;
	/** Sponsor clips, in the order they play at each place. */
	sponsors?: Sponsor[];
	/** Turned off for this video (the intro and outro stay saved). */
	off?: boolean;
	/** A short fade into and out of every brand clip. Missing: on. */
	fade?: boolean;
}

/** How long each fade is. */
export const FADE_SECONDS = 0.4;

export const CARD_SECONDS = { min: 2, max: 8, default: 3 };

export const newCard = (text = ""): BrandClip => ({ kind: "card", seconds: CARD_SECONDS.default, text, episodeTitle: true, background: "#0f0d17" });

/** The part of a brand video that plays (whole file unless trimmed). */
export function videoRange(clip: Extract<BrandClip, { kind: "video" }>): { start: number; end: number } {
	const start = Math.min(Math.max(0, clip.trimStart ?? 0), Math.max(0, clip.duration - 0.5));
	const end = Math.max(start + 0.5, Math.min(clip.duration, clip.trimEnd ?? clip.duration));
	return { start, end };
}

/** How long a brand clip plays. */
export function brandSeconds(clip?: BrandClip): number {
	if (!clip) return 0;
	if (clip.kind === "video") {
		const { start, end } = videoRange(clip);
		return end - start;
	}
	return Math.min(CARD_SECONDS.max, Math.max(CARD_SECONDS.min, clip.seconds));
}

/** The intro, outro and sponsors an export adds (none when turned off for this video). */
export function brandParts(brand?: Brand): { intro?: BrandClip; outro?: BrandClip; sponsors: Sponsor[] } {
	if (!brand || brand.off) return { sponsors: [] };
	return { intro: brand.intro, outro: brand.outro, sponsors: brand.sponsors ?? [] };
}

/**
 * The moment nearest `around` where no subtitle is on screen (the middle of the gap between two lines), so a sponsor
 * never cuts a sentence. With no gap at all, `around` itself. Never in the first or last second.
 */
export function quietMoment(cues: { start: number; end: number }[], around: number, total: number): number {
	const lines = [...cues].filter((c) => c.end > c.start).sort((a, b) => a.start - b.start);
	const gaps: { from: number; to: number }[] = [];
	let cursor = 0;
	for (const c of lines) {
		if (c.start > cursor) gaps.push({ from: cursor, to: c.start });
		cursor = Math.max(cursor, c.end);
	}
	if (cursor < total) gaps.push({ from: cursor, to: total });
	const usable = gaps.map((g) => ({ from: Math.max(g.from, 1), to: Math.min(g.to, total - 1) })).filter((g) => g.to >= g.from);
	if (!usable.length || !lines.length) return Math.min(Math.max(around, 1), Math.max(1, total - 1));
	// Inside a gap: right there. Otherwise the middle of the closest gap.
	const inside = usable.find((g) => around >= g.from && around <= g.to);
	if (inside) return around;
	const distance = (g: { from: number; to: number }) => Math.min(Math.abs(g.from - around), Math.abs(g.to - around));
	const best = usable.reduce((a, b) => (distance(b) < distance(a) ? b : a));
	// Just inside the gap, a moment after a line ends (or before one starts); the middle of a short gap.
	const margin = Math.min(0.3, (best.to - best.from) / 2);
	return Math.min(Math.max(around, best.from + margin), best.to - margin);
}

/** Where a middle sponsor plays on the timeline (its moment, moved to a gap between lines). */
export const sponsorTime = (s: Sponsor, cues: { start: number; end: number }[], total: number): number => quietMoment(cues, s.at ?? total / 2, total);

/** What the exported video is made of, in order: brand clips, and stretches of your content (timeline seconds). */
export type ExportPart = { clip: BrandClip } | { from: number; to: number };

export function exportPlan(brand: Brand | undefined, total: number, cues: { start: number; end: number }[]): ExportPart[] {
	const { intro, outro, sponsors } = brandParts(brand);
	const at = (place: SponsorPlace) => sponsors.filter((s) => s.place === place);
	const middles = at("middle")
		.map((s) => ({ s, time: sponsorTime(s, cues, total) }))
		.sort((a, b) => a.time - b.time);
	const parts: ExportPart[] = [];
	if (intro) parts.push({ clip: intro });
	for (const s of at("start")) parts.push({ clip: s.clip });
	let from = 0;
	for (const { s, time } of middles) {
		if (time > from) parts.push({ from, to: time });
		parts.push({ clip: s.clip });
		from = Math.max(from, time);
	}
	if (total > from) parts.push({ from, to: total });
	for (const s of at("end")) parts.push({ clip: s.clip });
	if (outro) parts.push({ clip: outro });
	return parts;
}

/** How long the exported video is: your content and every brand clip around and inside it. */
export const exportedLength = (content: number, brand?: Brand): number => {
	const { intro, outro, sponsors } = brandParts(brand);
	return brandSeconds(intro) + content + brandSeconds(outro) + sponsors.reduce((sum, s) => sum + brandSeconds(s.clip), 0);
};
