// A voice's pitch (how high it is), for telling a man's voice from a woman's without any AI: adult men speak around
// 85–180 Hz, women around 165–255 Hz. Measured in short frames with autocorrelation; only frames that are clearly
// voiced count, and the middle value (median) is used, so music and noise between words matter less.

const FRAME = 0.04; // seconds
const MIN_HZ = 70;
const MAX_HZ = 400;
/** Below: a man's voice; above FEMALE_HZ: a woman's; in between it can't tell. */
const MALE_HZ = 160;
const FEMALE_HZ = 175;

/** The pitch (Hz) of one frame, or null when it isn't clearly a voice. */
export function framePitch(frame: Float32Array, rate: number): number | null {
	let energy = 0;
	for (let i = 0; i < frame.length; i++) energy += frame[i] * frame[i];
	if (energy / frame.length < 1e-5) return null; // silence
	const minLag = Math.floor(rate / MAX_HZ);
	const maxLag = Math.min(frame.length - 1, Math.ceil(rate / MIN_HZ));
	const corr: number[] = [];
	let best = 0;
	for (let lag = minLag; lag <= maxLag; lag++) {
		let sum = 0;
		let a = 0;
		let b = 0;
		for (let i = 0; i + lag < frame.length; i++) {
			sum += frame[i] * frame[i + lag];
			a += frame[i] * frame[i];
			b += frame[i + lag] * frame[i + lag];
		}
		const c = sum / Math.sqrt(a * b || 1);
		corr.push(c);
		best = Math.max(best, c);
	}
	// A clear voice repeats strongly; noise and music chords don't.
	if (best <= 0.6) return null;
	// A voice also repeats at twice its period (an octave too low): the shortest repeat nearly as strong wins.
	for (let k = 1; k < corr.length - 1; k++) {
		if (corr[k] >= 0.9 * best && corr[k] >= corr[k - 1] && corr[k] >= corr[k + 1]) return rate / (minLag + k);
	}
	return rate / (minLag + corr.indexOf(best));
}

/** The voice's pitch over a line and what it suggests: "male", "female", or null when it can't tell. */
export function voicePitch(samples: Float32Array, rate: number): { hz: number | null; gender: "male" | "female" | null } {
	const size = Math.floor(rate * FRAME);
	const pitches: number[] = [];
	for (let start = 0; start + size <= samples.length; start += size) {
		const hz = framePitch(samples.subarray(start, start + size), rate);
		if (hz) pitches.push(hz);
	}
	// Too few voiced frames to judge.
	if (pitches.length < 3) return { hz: null, gender: null };
	pitches.sort((a, b) => a - b);
	const hz = pitches[Math.floor(pitches.length / 2)];
	return { hz, gender: hz < MALE_HZ ? "male" : hz > FEMALE_HZ ? "female" : null };
}

/**
 * Man or woman for every line from its pitch, judged across the whole video: when the voices fall into two clear
 * groups (a low and a high one), the split is between them; otherwise a fixed line at 160 Hz. Lines with no clear
 * pitch get null.
 */
export function gendersFromPitches(pitches: Record<string, number | null>): Record<string, "male" | "female" | null> {
	const values = Object.values(pitches).filter((v): v is number => v !== null);
	let split = 160;
	if (values.length >= 4) {
		// Two groups (1-D k-means), starting from the lowest and highest quarter.
		const sorted = [...values].sort((a, b) => a - b);
		let low = sorted[Math.floor(sorted.length / 4)];
		let high = sorted[Math.floor((sorted.length * 3) / 4)];
		for (let i = 0; i < 10; i++) {
			const mid = (low + high) / 2;
			const lows = sorted.filter((v) => v < mid);
			const highs = sorted.filter((v) => v >= mid);
			if (!lows.length || !highs.length) break;
			low = lows.reduce((a, b) => a + b, 0) / lows.length;
			high = highs.reduce((a, b) => a + b, 0) / highs.length;
		}
		// Clearly two voices (far enough apart, and the split where men's and women's voices meet): use it.
		const mid = (low + high) / 2;
		if (high - low > 35 && mid > 130 && mid < 200) split = mid;
	}
	return Object.fromEntries(Object.entries(pitches).map(([id, hz]) => [id, hz === null ? null : hz < split ? "male" : "female"]));
}

/**
 * A speaker for every line from their genders: a man's lines to `man`, a woman's to `woman`; a line it couldn't tell
 * goes to whoever spoke just before (or the first one heard).
 */
export function speakersByGender(ids: string[], genders: Record<string, "male" | "female" | null>, names: { man: string; woman: string }): Record<string, string> {
	const out: Record<string, string> = {};
	let last: string | undefined;
	for (const id of ids) {
		const g = genders[id];
		if (g) last = g === "male" ? names.man : names.woman;
		if (last) out[id] = last;
	}
	// Lines before the first one heard: the first speaker.
	const first = ids.map((id) => out[id]).find(Boolean);
	if (first) for (const id of ids) out[id] ??= first;
	return out;
}
