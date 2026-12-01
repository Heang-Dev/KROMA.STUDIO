import { type TargetLanguage, languageOf } from "./languages";
import { type GlossaryTerm, glossaryPrompt } from "./glossary";

// Recap narration (សម្រាយរឿង): one narrator retells the video in the project's language, timed to the picture.
// The AI looks at frames of the video and reads its subtitles, a few minutes at a time; this file holds the pure
// parts (windows, frames, prompts, cleaning the answer) so they can be tested without an AI.

export type RecapTone = "dramatic" | "calm" | "suspense" | "funny";

/** Each tone, with a sample line of narration in Khmer (shown under it, so the choice isn't blind). */
export const RECAP_TONES: { value: RecapTone; label: string; description: string; prompt: string; example: string }[] = [
	{ value: "dramatic", label: "Dramatic recap", description: "Big emotions, cliffhangers, like recap channels", prompt: "dramatic and gripping, like a popular movie-recap channel: vivid verbs, strong emotions, short punchy sentences, small cliffhangers before turns in the story", example: "ប៉ុន្តែគាត់មិនដឹងទេថា យប់នោះនឹងផ្លាស់ប្តូរជីវិតគាត់ជារៀងរហូត!" },
	{ value: "calm", label: "Calm storyteller", description: "Warm and clear, like telling a story at night", prompt: "calm and warm, like a storyteller telling a tale: clear, flowing sentences, gentle pace, no shouting", example: "នៅក្នុងភូមិតូចមួយ មានក្មេងប្រុសម្នាក់ដែលចូលចិត្តមើលផ្កាយរាល់យប់។" },
	{ value: "suspense", label: "Suspense", description: "Mysterious, keeps people guessing", prompt: "suspenseful and mysterious: hint at danger and secrets, build tension, ask what will happen next", example: "ទ្វារនោះបើកខ្លួនឯង… តើនរណាកំពុងរង់ចាំនៅខាងក្នុង?" },
	{ value: "funny", label: "Funny", description: "Playful jokes about what happens", prompt: "funny and playful: light jokes and witty remarks about what the characters do, but still tell the story clearly", example: "គាត់គិតថាខ្លួនឯងឆ្លាតណាស់ ប៉ុន្តែឆ្កែរបស់គាត់ឆ្លាតជាង!" },
];

export const RECAP_FRAME_CHOICES = [5, 10, 15, 20, 30] as const;
export const DEFAULT_FRAME_EVERY = 10;
/** Each AI request covers this much of the video (frames + subtitles); longer videos are done in several parts. */
export const RECAP_WINDOW = 240;

export interface RecapOptions {
	tone: RecapTone;
	/** True: the narrator speaks all the way through. False: only where nobody speaks in the video. */
	nonstop: boolean;
	/** A frame every this many seconds. */
	frameEvery: number;
	/** The narration's language (the project's). */
	language: string;
}

/** A subtitle line the AI reads (timed on the timeline). Either text may be empty. */
export interface RecapCue {
	start: number;
	end: number;
	source: string;
	text: string;
}

export interface RecapLine {
	start: number;
	end: number;
	text: string;
}

/** Where a clip of the timeline comes from, to find the video frame at a timeline time. */
export interface RecapClip {
	/** Timeline start and end. */
	start: number;
	end: number;
	path: string;
	/** Where the clip starts inside its video. */
	in: number;
	/** How fast it plays (missing: 1). */
	speed?: number;
}

export interface RecapRequest {
	options: RecapOptions;
	cues: RecapCue[];
	clips: RecapClip[];
	duration: number;
	notes: string;
	projectPath?: string | null;
}

export interface RecapWindow {
	start: number;
	end: number;
	/** Timeline times of the frames to look at. */
	frames: number[];
	cues: RecapCue[];
	/** Gap mode: the stretches without dialogue the narrator may use. */
	gaps: [number, number][];
}

/** The video file and time inside it for a timeline time, or null past the end. */
export function sourceAt(clips: RecapClip[], t: number): { path: string; at: number } | null {
	const clip = clips.find((c) => t >= c.start && t < c.end) ?? (t === clips[clips.length - 1]?.end ? clips[clips.length - 1] : undefined);
	return clip ? { path: clip.path, at: clip.in + (t - clip.start) * (clip.speed ?? 1) } : null;
}

/** Frame times: one in the middle of every `every`-second stretch. */
export function frameTimes(start: number, end: number, every: number): number[] {
	const out: number[] = [];
	for (let t = start + every / 2; t < end; t += every) out.push(Math.round(t * 10) / 10);
	if (!out.length && end > start) out.push(Math.round(((start + end) / 2) * 10) / 10);
	return out;
}

/** Stretches of at least `min` seconds where no subtitle line is on screen. */
export function speechGaps(cues: RecapCue[], start: number, end: number, min = 2): [number, number][] {
	const spans = cues.map((c) => [Math.max(start, c.start), Math.min(end, c.end)] as [number, number]).filter(([a, b]) => b > a).sort((a, b) => a[0] - b[0]);
	const gaps: [number, number][] = [];
	let at = start;
	for (const [a, b] of spans) {
		if (a - at >= min) gaps.push([at, a]);
		at = Math.max(at, b);
	}
	if (end - at >= min) gaps.push([at, end]);
	return gaps;
}

/** Splits the video into windows of about `size` seconds (the last one absorbs a short rest). */
export function recapWindows(cues: RecapCue[], duration: number, options: Pick<RecapOptions, "frameEvery" | "nonstop">, size = RECAP_WINDOW): RecapWindow[] {
	const out: RecapWindow[] = [];
	const parts = Math.max(1, Math.round(duration / size));
	const length = duration / parts;
	for (let i = 0; i < parts; i++) {
		const start = i * length;
		const end = i === parts - 1 ? duration : (i + 1) * length;
		out.push({
			start,
			end,
			frames: frameTimes(start, end, options.frameEvery),
			cues: cues.filter((c) => c.end > start && c.start < end && (c.source.trim() || c.text.trim())),
			gaps: options.nonstop ? [] : speechGaps(cues, start, end),
		});
	}
	return out;
}

const PACE = /roughly (\d+(?:\.\d+)?)/;

/** How many syllables (or words, for English) a person says per second in this language. */
export function pace(lang: TargetLanguage): number {
	return Number(lang.pace.match(PACE)?.[1] ?? 4);
}

const KHMER_BASE = /[ក-ឳ]/;
const KHMER_VOWEL = /[ា-ៅំះ]/;
const COENG = "្";

/**
 * About how many Khmer syllables a text has: each consonant cluster with a vowel starts one; a cluster without a vowel
 * after an open syllable is its final consonant (រីក, ណាស់, អ្នក), otherwise it's a syllable of its own.
 */
export function khmerSyllables(text: string): number {
	let count = 0;
	for (const word of text.split(/[^ក-៿]+/)) {
		const chars = [...word];
		let open = false;
		let i = 0;
		while (i < chars.length) {
			if (!KHMER_BASE.test(chars[i])) {
				i++;
				continue;
			}
			let vowel = false;
			let j = i + 1;
			for (; j < chars.length; j++) {
				if (chars[j] === COENG) {
					j++;
					continue;
				}
				if (KHMER_BASE.test(chars[j])) break;
				if (KHMER_VOWEL.test(chars[j])) vowel = true;
			}
			if (vowel || !open) {
				count++;
				open = true;
			} else open = false;
			i = j;
		}
	}
	return count;
}

/** About how many speech units (the ones `pace` counts) a line has in a language. */
export function speechUnits(text: string, code: string): number {
	const words = text.split(/\s+/).filter((w) => /\p{L}/u.test(w));
	if (code === "km") return khmerSyllables(text) + words.filter((w) => !/[ក-៿]/.test(w)).length;
	if (code === "en" || code === "vi") return words.length;
	if (code === "th" || code === "lo") return Math.round((text.match(/\p{L}/gu)?.length ?? 0) / 2.5);
	// Indonesian, Malay: one syllable per vowel group.
	return text.match(/[aeiouy]+/gi)?.length ?? words.length;
}

/** Seconds a line takes to say at the language's pace. */
export function speakingTime(text: string, code: string): number {
	return speechUnits(text, code) / pace(languageOf(code));
}

const clock = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")}`;

/** The narrator's instructions. */
export function recapSystem(options: RecapOptions): string {
	const lang = languageOf(options.language);
	const tone = RECAP_TONES.find((t) => t.value === options.tone) ?? RECAP_TONES[0];
	const unit = lang.code === "en" ? "words" : "syllables";
	return `You are the narrator of a "story recap" video for ${lang.audience}: you retell what happens in a video, in natural spoken ${lang.name} (${lang.native}), while the picture plays.

You get frames of the video (each labelled with its time) and the video's subtitles (with times). Look at the frames to see who is there and what they do; read the subtitles to know what they say. Retell the story in your own words, in the third person, in order: who the characters are, what they want, what happens and why it matters. Never read the dialogue out word by word.

Tone: ${tone.prompt}.

Rules:
- Write each line in ${lang.name} only, as it is spoken aloud. No quotes, no stage directions, no romanisation, no emojis.
${lang.notes ? `- ${lang.notes}\n` : ""}- Time every line to the picture: a line starts when what it talks about is on screen (or just before).
- Each line has a start and an end in seconds (one decimal) and must be short enough to say in that time: about ${pace(lang)} ${unit} per second, so a 4-second line has at most ${Math.round(pace(lang) * 4)} ${unit}. Prefer lines of 2 to 7 seconds.
- Lines never overlap and come in order. Leave at least 0.2 s between lines.
${options.nonstop ? "- Narrate all the way through the part you are given, with only short pauses between lines." : "- Speak only inside the free stretches you are given (where nobody talks in the video); never over the dialogue. Skip stretches too short to say anything in."}
- Keep names exactly as the glossary and notes spell them. Use the same name for the same person all the way through.
- Continue the story from the narration written just before; don't introduce characters again or repeat what was said.`;
}

/** The request for one window: notes, glossary, earlier narration, free stretches, subtitles; the frames go along as pictures. */
export function recapPrompt(window: RecapWindow, options: RecapOptions, context: { notes: string; glossary: GlossaryTerm[]; previous: RecapLine[]; part: number; parts: number }): string {
	const subtitles = window.cues.map((c) => {
		const both = [c.source.trim(), c.text.trim()].filter(Boolean);
		return `[${clock(c.start)}–${clock(c.end)}] ${both.join(" / ")}`;
	});
	const glossary = glossaryPrompt(context.glossary, window.cues.map((c) => `${c.source}\n${c.text}`).join("\n")).trim();
	return [
		`This is part ${context.part} of ${context.parts} of the video: from ${window.start.toFixed(1)} s to ${window.end.toFixed(1)} s. Write narration lines only in this part.`,
		context.notes.trim() ? `\nNotes about this video:\n${context.notes.trim()}` : "",
		glossary ? `\n${glossary}` : "",
		context.previous.length ? `\nThe narration just before this part (continue from it):\n${context.previous.map((l) => `[${clock(l.start)}] ${l.text}`).join("\n")}` : context.part === 1 ? "\nThis is the start of the video: open with a hook that makes people want to keep watching." : "",
		!options.nonstop ? `\nFree stretches where you may speak (seconds):\n${window.gaps.length ? window.gaps.map(([a, b]) => `${a.toFixed(1)}–${b.toFixed(1)}`).join("\n") : "(none: return no lines)"}` : "",
		`\nSubtitles${window.cues.length ? "" : ": (none in this part; tell the story from the pictures)"}`,
		...subtitles,
		"\nThe frames follow, each after its time label.",
	]
		.filter(Boolean)
		.join("\n");
}

/**
 * Cleans the AI's lines for one window: in order, inside the window (and the free stretches in gap mode), no empty
 * text, no overlaps; a line too long for its time grows into the free time after it when there is some.
 */
export function cleanRecapLines(raw: RecapLine[], window: RecapWindow, options: RecapOptions): RecapLine[] {
	const lines = raw
		.map((l) => ({ start: Number(l.start), end: Number(l.end), text: String(l.text ?? "").replace(/\s+/g, " ").trim() }))
		.filter((l) => l.text && Number.isFinite(l.start) && Number.isFinite(l.end))
		.map((l) => ({ ...l, start: Math.max(window.start, l.start), end: Math.min(window.end, Math.max(l.end, l.start + 0.5)) }))
		.flatMap((l) => (options.nonstop ? [l] : intoGap(l, window.gaps)))
		.filter((l) => l.end - l.start >= 0.5)
		.sort((a, b) => a.start - b.start);
	const out: RecapLine[] = [];
	for (const line of lines) {
		const prev = out[out.length - 1];
		if (prev && line.start < prev.end + 0.1) {
			// Overlap: the earlier line ends where this one starts, unless that leaves it too short.
			if (line.start - prev.start >= 1) prev.end = Math.max(prev.start + 0.5, line.start - 0.1);
			else {
				line.start = prev.end + 0.1;
				if (line.end - line.start < 0.5) continue;
			}
		}
		out.push({ ...line });
	}
	const limit = (i: number) => {
		const next = out[i + 1]?.start ?? window.end;
		const gap = options.nonstop ? window.end : (window.gaps.find(([a, b]) => out[i].start >= a - 0.01 && out[i].start < b)?.[1] ?? out[i].end);
		return Math.min(next - 0.1, gap);
	};
	for (let i = 0; i < out.length; i++) {
		const need = speakingTime(out[i].text, options.language);
		if (need > out[i].end - out[i].start) out[i].end = Math.max(out[i].end, Math.min(limit(i), out[i].start + need));
		out[i].start = round(out[i].start);
		out[i].end = round(out[i].end);
	}
	return out;
}

const round = (n: number) => Math.round(n * 100) / 100;

/** Gap mode: the part of a line inside the free stretch it overlaps most (none when it doesn't touch one). */
function intoGap(line: RecapLine, gaps: [number, number][]): RecapLine[] {
	let best: [number, number] | null = null;
	let most = 0;
	for (const [a, b] of gaps) {
		const overlap = Math.min(b, line.end) - Math.max(a, line.start);
		if (overlap > most) {
			most = overlap;
			best = [a, b];
		}
	}
	if (!best) return [];
	return [{ ...line, start: Math.max(best[0], line.start), end: Math.min(best[1], line.end) }];
}

/** Lines that still take longer to say than their time (they would need a big speed-up). */
export function tooLong(lines: RecapLine[], code: string, slack = 1.15): number[] {
	return lines.flatMap((l, i) => (speakingTime(l.text, code) > (l.end - l.start) * slack ? [i] : []));
}

/** The request asking for shorter wording of lines that don't fit their time. */
export function shortenPrompt(lines: RecapLine[], code: string): string {
	const lang = languageOf(code);
	const unit = lang.code === "en" ? "words" : "syllables";
	return [
		`Shorten each numbered ${lang.name} narration line so it can be said in its time (about ${pace(lang)} ${unit} per second). Keep the meaning, the names and the tone; write natural spoken ${lang.name}.`,
		...lines.map((l, i) => `${i + 1}. [${(l.end - l.start).toFixed(1)} s, at most ${Math.max(3, Math.floor(pace(lang) * (l.end - l.start)))} ${unit}] ${l.text}`),
	].join("\n");
}

/** The narrator voice to offer first: Kroma's deep male narrator for Khmer, the language's male instant voice otherwise. */
export function defaultNarrator(code: string | undefined, presets: { name: string }[]): string {
	const lang = languageOf(code);
	if (lang.code === "km" && presets.some((p) => p.name === "Narrator (deep male)")) return "kvs-design:Narrator (deep male)";
	return (lang.voices.find((v) => !v.label.includes("female")) ?? lang.voices[0]).id;
}
