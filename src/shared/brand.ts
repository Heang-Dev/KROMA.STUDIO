// Your brand on every video: an intro before it and an outro after it (Style → Brand). They're added when the video
// is exported, so the timeline stays only your content (subtitles, voices and objects keep their times). They're part
// of the look, so channel presets, "Use this look for other episodes…" and Batch carry them.

/** An intro or outro: one of your videos, or a title card Kroma draws (logo, channel name, the episode's title). */
export type BrandClip =
	| { kind: "video"; path: string; name: string; duration: number; hasAudio: boolean }
	| {
			kind: "card";
			seconds: number;
			/** Your channel's name, the card's big line. */
			text: string;
			/** Shows this episode's title (its Khmer one when there is one) under the name. */
			episodeTitle: boolean;
			/** An image file for the logo. */
			logo?: string;
			/** The background colour (hex). */
			background: string;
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
}

export const CARD_SECONDS = { min: 2, max: 8, default: 3 };

export const newCard = (text = ""): BrandClip => ({ kind: "card", seconds: CARD_SECONDS.default, text, episodeTitle: true, background: "#0f0d17" });

/** How long a brand clip plays. */
export const brandSeconds = (clip?: BrandClip): number => (!clip ? 0 : clip.kind === "video" ? clip.duration : Math.min(CARD_SECONDS.max, Math.max(CARD_SECONDS.min, clip.seconds)));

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
