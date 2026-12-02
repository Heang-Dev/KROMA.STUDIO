// Finding speech that speech-to-text missed: the stretches of a video with no subtitle lines are listened to again,
// in short pieces (Whisper skips speech under music in long pieces), and what's found there is slotted in.

export interface Span {
	start: number;
	end: number;
}

/** Stretches shorter than this aren't worth listening to again (a breath between lines). */
export const MIN_GAP = 5;
/** Gaps are listened to in pieces at most this long: short pieces are where Whisper catches the most. */
export const GAP_PIECE = 60;
/** Each piece starts and ends this much into the lines around it, so a word on the edge isn't cut. */
const PAD = 0.5;

/** The stretches of [0, duration) with no line, at least `minGap` long, split into pieces of at most `piece`. */
export function findGaps(lines: Span[], duration: number, minGap = MIN_GAP, piece = GAP_PIECE): Span[] {
	const sorted = [...lines].sort((a, b) => a.start - b.start);
	const gaps: Span[] = [];
	let covered = 0;
	for (const line of sorted) {
		if (line.start - covered >= minGap) gaps.push({ start: covered, end: line.start });
		covered = Math.max(covered, line.end);
	}
	if (duration - covered >= minGap) gaps.push({ start: covered, end: duration });
	const out: Span[] = [];
	for (const gap of gaps) {
		const count = Math.ceil((gap.end - gap.start) / piece);
		const size = (gap.end - gap.start) / count;
		for (let i = 0; i < count; i++) out.push({ start: gap.start + i * size, end: i === count - 1 ? gap.end : gap.start + (i + 1) * size });
	}
	return out;
}

/** The window to listen to for a gap: a little into the lines on each side, inside the video. */
export const listenWindow = (gap: Span, duration: number): Span => ({ start: Math.max(0, gap.start - PAD), end: Math.min(duration, gap.end + PAD) });

/**
 * Of the lines found while listening again, the ones that belong in the gaps: their middle is inside a gap, trimmed
 * to it so they never cover a line that was already there.
 */
export function keepInGaps<T extends Span>(found: T[], gaps: Span[]): T[] {
	const out: T[] = [];
	for (const line of found) {
		const middle = (line.start + line.end) / 2;
		const gap = gaps.find((g) => middle >= g.start && middle < g.end);
		if (!gap) continue;
		const start = Math.max(line.start, gap.start);
		const end = Math.min(line.end, gap.end);
		if (end - start >= 0.3) out.push({ ...line, start, end });
	}
	return out.sort((a, b) => a.start - b.start);
}

/** The language the lines are in, for speech to text: Chinese when most of their letters are Chinese, else "auto". */
export function guessSpokenLanguage(texts: string[]): string {
	const joined = texts.join("");
	const letters = joined.match(/\p{L}/gu)?.length ?? 0;
	const han = joined.match(/\p{Script=Han}/gu)?.length ?? 0;
	return letters && han / letters > 0.5 ? "zh" : "auto";
}

/**
 * A line no one could say in that time: a few characters stretched over many seconds (Whisper's way of filling music:
 * "使用简体中文。" over 30 s), or one sound said over and over ("嗯嗯嗯嗯嗯嗯…"). Dropped, so that stretch counts as empty
 * and is listened to again in short pieces.
 */
export function impossible(seg: { start: number; end: number; text: string }): boolean {
	const said = seg.text.replace(/[\s\p{P}\p{S}]/gu, "");
	const seconds = seg.end - seg.start;
	if (/(.)\1{5,}/u.test(said)) return true;
	return seconds >= 8 && said.length / seconds < 0.5;
}

