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

export interface Brand {
	intro?: BrandClip;
	outro?: BrandClip;
	/** Turned off for this video (the intro and outro stay saved). */
	off?: boolean;
}

export const CARD_SECONDS = { min: 2, max: 8, default: 3 };

export const newCard = (text = ""): BrandClip => ({ kind: "card", seconds: CARD_SECONDS.default, text, episodeTitle: true, background: "#0f0d17" });

/** How long a brand clip plays. */
export const brandSeconds = (clip?: BrandClip): number => (!clip ? 0 : clip.kind === "video" ? clip.duration : Math.min(CARD_SECONDS.max, Math.max(CARD_SECONDS.min, clip.seconds)));

/** The intro and outro an export adds (none when turned off for this video). */
export function brandParts(brand?: Brand): { intro?: BrandClip; outro?: BrandClip } {
	if (!brand || brand.off) return {};
	return { intro: brand.intro, outro: brand.outro };
}

/** How long the exported video is: the intro, your content, the outro. */
export const exportedLength = (content: number, brand?: Brand): number => {
	const { intro, outro } = brandParts(brand);
	return brandSeconds(intro) + content + brandSeconds(outro);
};
