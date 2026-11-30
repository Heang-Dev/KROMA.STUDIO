// Animated captions: how a subtitle line comes in (fade, pop, slide) or how its words follow the speech (the spoken
// word lights up, or words appear one by one). Pure timing here; drawing is the renderer's subtitleRender.
//
// There are no word timings from speech to text, so each word gets a share of the line's time by its length
// (graphemes), which follows natural speech closely enough for captions.

export type CaptionAnimation = "none" | "fade" | "pop" | "slide" | "words" | "karaoke" | "build";

export const CAPTION_ANIMATIONS: { value: CaptionAnimation; label: string; description: string }[] = [
	{ value: "none", label: "None", description: "Each line just appears" },
	{ value: "fade", label: "Fade in", description: "Each line fades in" },
	{ value: "pop", label: "Pop", description: "Each line pops in, a little bouncy" },
	{ value: "slide", label: "Slide up", description: "Each line rises into place" },
	{ value: "words", label: "Spoken word", description: "The word being said lights up (TikTok style)" },
	{ value: "karaoke", label: "Karaoke", description: "Words fill with color as they're said, and stay filled" },
	{ value: "build", label: "Word by word", description: "Words appear as they're said" },
];

/** How long a line takes to come in (fade, pop, slide), in seconds. */
export const ENTER_SECONDS = 0.24;
/** Images per second for the coming-in part of an export. */
const ENTER_FPS = 30;

/** The modes whose words follow the speech. */
export const followsWords = (animation: CaptionAnimation | undefined): boolean => animation === "words" || animation === "karaoke" || animation === "build";

/**
 * When the words are actually said, in seconds from the line's start: the voice-over line's real start and end (it may
 * start a little after the subtitle and be sped up). Missing: the words fill the whole time the line is on screen.
 */
export interface SpeechWindow {
	start: number;
	end: number;
}

/** What to draw at one moment: how far the line has come in (0–1), and the word being said (0-based). */
export interface CaptionMotion {
	animation: CaptionAnimation;
	enter?: number;
	word?: number;
}

const graphemes = (text: string) => Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text)).length;

/** Each word's share of the line's time, by its length; they add up to 1. */
export function wordShares(words: string[]): number[] {
	const lengths = words.map((w) => Math.max(1, graphemes(w)));
	const total = lengths.reduce((a, b) => a + b, 0) || 1;
	return lengths.map((n) => n / total);
}

/** The word being said `elapsed` seconds into a line of `duration` seconds. */
export function wordAt(shares: number[], duration: number, elapsed: number): number {
	if (!shares.length) return 0;
	let end = 0;
	for (let i = 0; i < shares.length; i++) {
		end += shares[i] * duration;
		if (elapsed < end) return i;
	}
	return shares.length - 1;
}

/** Eased progress 0–1 (smooth start and end). */
export const ease = (t: number) => {
	const x = Math.min(1, Math.max(0, t));
	return 1 - (1 - x) ** 3;
};

/** The speech window inside a line of `duration` seconds (the whole line when there's no voice-over). */
function speechIn(duration: number, speech?: SpeechWindow): SpeechWindow {
	if (!speech || !(speech.end > speech.start)) return { start: 0, end: duration };
	return { start: speech.start, end: speech.end };
}

/**
 * The word being said `elapsed` seconds into the line: -1 before the speech starts (nothing said yet), the word count
 * after it ends (everything said).
 */
export function spokenWord(shares: number[], duration: number, elapsed: number, speech?: SpeechWindow): number {
	const w = speechIn(duration, speech);
	if (elapsed < w.start) return -1;
	if (speech && elapsed >= w.end) return shares.length;
	return wordAt(shares, w.end - w.start, elapsed - w.start);
}

/** What the line looks like `elapsed` seconds after it appears (the preview, every frame). */
export function motionAt(animation: CaptionAnimation | undefined, shares: number[], duration: number, elapsed: number, speech?: SpeechWindow): CaptionMotion | undefined {
	if (!animation || animation === "none") return undefined;
	if (followsWords(animation)) return { animation, word: spokenWord(shares, duration, elapsed, speech) };
	return { animation, enter: Math.min(1, Math.max(0, elapsed / ENTER_SECONDS)) };
}

/**
 * The still images an export needs for one line: [start, end) times, each with what to draw. A line with no motion is
 * one image; a line that comes in is a few images over its first quarter second, then one; word lines are one image per
 * word, plus one before the voice starts and one after it ends when the line has a voice-over (`speech`, in seconds
 * from the line's start).
 */
export function motionFrames(animation: CaptionAnimation | undefined, shares: number[], start: number, end: number, speech?: SpeechWindow): { start: number; end: number; motion?: CaptionMotion }[] {
	const duration = end - start;
	if (!animation || animation === "none" || duration <= 0) return [{ start, end }];
	if (followsWords(animation)) {
		const w = speechIn(duration, speech);
		const sStart = start + Math.min(duration, Math.max(0, w.start));
		const sEnd = start + Math.min(duration, Math.max(0, w.end));
		const frames: { start: number; end: number; motion: CaptionMotion }[] = [];
		const push = (a: number, b: number, word: number) => {
			if (b - a > 1e-6) frames.push({ start: a, end: b, motion: { animation, word } });
		};
		push(start, sStart, -1);
		const said = Math.max(0, sEnd - sStart);
		let t = sStart;
		shares.forEach((share, word) => {
			const next = word === shares.length - 1 ? sEnd : Math.min(sEnd, t + share * said);
			push(t, next, word);
			t = next;
		});
		if (!shares.length) push(sStart, sEnd, 0);
		push(sEnd, end, speech ? shares.length : Math.max(0, shares.length - 1));
		return frames.length ? frames : [{ start, end, motion: { animation, word: shares.length } }];
	}
	const enterEnd = Math.min(end, start + ENTER_SECONDS);
	const steps = Math.max(1, Math.round((enterEnd - start) * ENTER_FPS));
	const frames: { start: number; end: number; motion?: CaptionMotion }[] = [];
	for (let i = 0; i < steps; i++) {
		const a = start + ((enterEnd - start) * i) / steps;
		const b = start + ((enterEnd - start) * (i + 1)) / steps;
		frames.push({ start: a, end: b, motion: { animation, enter: (i + 0.5) / steps } });
	}
	if (end > enterEnd) frames.push({ start: enterEnd, end });
	return frames;
}
