import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Settings, SourceCue } from "@shared/types";
import { geminiWithFallback } from "./gemini";
import { findTool, mapLimit, requireTool, run } from "./tools";
import { t } from "@shared/i18n";
import { transcribeLocally } from "./localWhisper";
import { type Span, findGaps, impossible, keepInGaps, listenWindow } from "@shared/gaps";

// Cloud speech-to-text through an OpenAI-compatible endpoint (Groq by default).
// The audio is cut into small pieces and sent in parallel, so a long movie takes about as long as one piece.

const CHUNK_SECONDS = 600;
const GEMINI_CHUNK_SECONDS = 120;
const MAX_CUE_SECONDS = 7;

// Lines Whisper is known to invent over silence or music in Chinese videos.
const HALLUCINATIONS = [/普通话的句子/, /使用简体中文/, /以下是普通话/, /请不吝点赞/, /订阅.*频道/, /字幕由.*提供/, /明镜与点点/, /感谢观看/, /^谢谢大家?[。！]?$/, /Amara\.org/i];

interface Segment {
	start: number;
	end: number;
	text: string;
	/** Whisper's guess that there's no speech here (music, noise). */
	no_speech_prob?: number;
	/** Whisper's confidence in the words (closer to 0 is surer). */
	avg_logprob?: number;
}

/**
 * Whisper's own rule for a line it made up over music or silence: it thinks there's no speech AND isn't sure of the
 * words. Going by the first alone dropped real dialogue under background music (cartoons, dramas with a score).
 */
export function isSilence(seg: Pick<Segment, "no_speech_prob" | "avg_logprob">): boolean {
	const noSpeech = seg.no_speech_prob ?? 0;
	if (seg.avg_logprob === undefined) return noSpeech > 0.9;
	return noSpeech > 0.6 && seg.avg_logprob < -1;
}

export async function transcribe(
	mediaPath: string,
	duration: number,
	language: string,
	settings: Settings,
	onProgress: (progress: number, message: string) => void,
	signal?: AbortSignal,
): Promise<{ cues: SourceCue[]; note?: string }> {
	settings = effective(settings);
	const useGemini = settings.asrProvider === "gemini";
	checkKeys(settings);
	// On this computer: the whole video in one go, no key. Then, like the others, the empty stretches again.
	if (settings.asrProvider === "local") {
		const cues = clean(await transcribeLocally(mediaPath, duration, language, settings, (p, m) => onProgress(p < 0 ? p : p * 0.8, m), signal));
		return { cues: [...cues, ...(await gapLines(mediaPath, duration, cues, language, settings, signal, (p, m) => onProgress(0.8 + p * 0.2, m)))].sort((a, b) => a.start - b.start) };
	}
	// Gemini listens to shorter pieces (its timings stay accurate and each answer stays small); Whisper takes 10 minutes at once.
	const pieceSeconds = useGemini ? GEMINI_CHUNK_SECONDS : CHUNK_SECONDS;
	const windows: Span[] = [];
	for (let t = 0; t < duration; t += pieceSeconds) windows.push({ start: t, end: Math.min(duration, t + pieceSeconds) });
	const first = await listen(mediaPath, windows, language, settings, signal, (done, total, reason) =>
		onProgress(done / total / 2, reason ?? (useGemini ? t("Transcribing with {name} · {done}/{total} parts", { name: "Gemini", done, total }) : t("Transcribing in the cloud · {done}/{total} parts", { done, total }))),
	);
	const cues = clean(first.segments);
	const found = await gapLines(mediaPath, duration, cues, language, settings, signal, (p, m) => onProgress(0.5 + p / 2, m));
	const note = first.liteParts
		? t("Gemini's main model wasn't available (free daily limit or busy), so {n} of {total} parts used the lighter Flash-Lite model, which is less accurate. Add a free Groq key in Settings → Speech to Text for full accuracy on long videos.", { n: first.liteParts, total: windows.length })
		: undefined;
	return { cues: [...cues, ...found].sort((a, b) => a.start - b.start), note };
}

/** The stretches with no lines, again, in short pieces: speech under music is often missed in long ones. */
async function gapLines(mediaPath: string, duration: number, cues: SourceCue[], language: string, settings: Settings, signal: AbortSignal | undefined, onProgress: (progress: number, message: string) => void): Promise<SourceCue[]> {
	const gaps = findGaps(cues, duration);
	if (!gaps.length) return [];
	try {
		return await listenToGaps(mediaPath, duration, gaps, language, settings, signal, (done, total) => onProgress(done / total, t("Listening again to {n} quiet stretches · {done}/{total}", { n: gaps.length, done, total })));
	} catch (err) {
		if (signal?.aborted) throw err;
		// The first pass stands on its own; the gaps can be filled later (Find missed lines).
		return [];
	}
}

/**
 * Lines in the stretches with none: each gap listened to again in a short piece, and only what belongs there kept. A
 * cloud service can hear nothing where speech starts under music (OpenAI's Whisper over a video's opening): those
 * stretches are tried once more with Whisper on this computer, when it's there.
 */
async function listenToGaps(mediaPath: string, duration: number, gaps: Span[], language: string, settings: Settings, signal: AbortSignal | undefined, onProgress: (done: number, total: number) => void): Promise<SourceCue[]> {
	const heard = await listen(mediaPath, gaps.map((g) => listenWindow(g, duration)), language, settings, signal, (done, total) => onProgress(done, total));
	const kept = keepInGaps(clean(heard.segments), gaps);
	if (settings.asrProvider === "local" || !findTool("uvx")) return kept;
	const empty = gaps.filter((g) => !kept.some((c) => c.start < g.end && c.end > g.start));
	if (!empty.length) return kept;
	try {
		const local = await listen(mediaPath, empty.map((g) => listenWindow(g, duration)), language, { ...settings, asrProvider: "local" }, signal, (done, total) => onProgress(done, total));
		return [...kept, ...keepInGaps(clean(local.segments), empty)].sort((a, b) => a.start - b.start);
	} catch (err) {
		if (signal?.aborted) throw err;
		return kept;
	}
}

/**
 * Speech that speech-to-text missed in a video you already have lines for: the given gaps (media time) are listened
 * to again. Returns only the new lines.
 */
export async function transcribeGaps(mediaPath: string, duration: number, gaps: Span[], language: string, settings: Settings, onProgress: (progress: number, message: string) => void, signal?: AbortSignal): Promise<SourceCue[]> {
	settings = effective(settings);
	checkKeys(settings);
	onProgress(0, t("Listening again to {n} quiet stretches · {done}/{total}", { n: gaps.length, done: 0, total: gaps.length }));
	return listenToGaps(mediaPath, duration, gaps, language, settings, signal, (done, total) => onProgress(done / total, t("Listening again to {n} quiet stretches · {done}/{total}", { n: gaps.length, done, total })));
}

/** What's said in these stretches of the video (media time): to fit lines whose timing is wrong to their speech. */
export async function transcribeWindows(mediaPath: string, windows: Span[], language: string, settings: Settings, onProgress: (progress: number, message: string) => void, signal?: AbortSignal): Promise<SourceCue[]> {
	settings = effective(settings);
	checkKeys(settings);
	const report = (done: number, total: number) => onProgress(done / total, total === 1 ? t("Listening to 1 line again") : t("Listening to {n} lines again · {done}/{total}", { n: total, done, total }));
	const heard = await listen(mediaPath, windows, language, settings, signal, report);
	return clean(heard.segments);
}

/**
 * The service to use: the chosen one, or this computer when the chosen one has no key yet and uv is there (so speech
 * to text works with no key at all). Otherwise the chosen one, which then asks for its key.
 */
function effective(settings: Settings): Settings {
	const missing = (settings.asrProvider === "gemini" && !settings.geminiKey) || (settings.asrProvider === "whisper" && !settings.asrKey);
	return missing && findTool("uvx") ? { ...settings, asrProvider: "local" } : settings;
}

function checkKeys(settings: Settings): void {
	if (settings.asrProvider === "local") return; // no key needed
	if (settings.asrProvider === "gemini" && !settings.geminiKey) throw new Error(t("Add your free Gemini key in Settings → Translation (speech to text uses it too), or choose Groq in Settings → Speech to Text."));
	if (settings.asrProvider !== "gemini" && !settings.asrKey) throw new Error(t("Add your speech-to-text API key in Settings → Speech to Text (Groq is free to start)."));
}

/** Cuts each window out of the video's sound and transcribes them in parallel. Segment times are in video time. */
async function listen(
	mediaPath: string,
	windows: Span[],
	language: string,
	settings: Settings,
	signal: AbortSignal | undefined,
	onProgress: (done: number, total: number, reason?: string) => void,
): Promise<{ segments: Segment[]; liteParts: number }> {
	const useGemini = settings.asrProvider === "gemini";
	const ffmpeg = requireTool("ffmpeg");
	const dir = mkdtempSync(join(tmpdir(), "kroma-asr-"));
	let done = 0;
	let liteParts = 0;
	onProgress(0, windows.length);
	try {
		const local = settings.asrProvider === "local";
		// On this computer, one stretch at a time (it uses the whole processor).
		const parts = await mapLimit(windows, local ? 1 : useGemini ? Math.min(settings.concurrency, 3) : settings.concurrency, async ({ start, end }, i) => {
			const chunk = join(dir, `part${i}.m4a`);
			const length = end - start;
			// Mono 16 kHz at 32 kbps: ~2.4 MB per 10 minutes, well under upload limits.
			await run(ffmpeg, ["-y", "-ss", String(start), "-t", String(length), "-i", mediaPath, "-vn", "-ac", "1", "-ar", "16000", "-c:a", "aac", "-b:a", "32k", chunk], { signal });
			const segments = local
				? await transcribeLocally(chunk, length, language, settings, () => undefined, signal)
				: useGemini
				? await geminiTranscription(chunk, length, language, settings, signal, (reason) => onProgress(done, windows.length, t("{reason} · {done}/{total} parts done", { reason, done, total: windows.length })), () => liteParts++)
				: await requestTranscription(chunk, language, settings, signal);
			done += 1;
			onProgress(done, windows.length);
			return segments.map((s) => ({ ...s, start: s.start + start, end: Math.min(s.end, length) + start }));
		});
		return { segments: parts.flat(), liteParts };
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
}

async function requestTranscription(file: string, language: string, settings: Settings, signal?: AbortSignal): Promise<Segment[]> {
	const url = `${settings.asrBaseUrl.replace(/\/$/, "")}/audio/transcriptions`;
	for (let attempt = 0; ; attempt++) {
		const form = new FormData();
		form.append("file", new Blob([readFileSync(file)], { type: "audio/mp4" }), "audio.m4a");
		form.append("model", settings.asrModel);
		form.append("response_format", "verbose_json");
		form.append("timestamp_granularities[]", "segment");
		if (language && language !== "auto") form.append("language", language);
		// Steers Whisper towards Simplified Chinese with punctuation.
		if (language === "zh") form.append("prompt", "以下是普通话的句子，使用简体中文。");

		const response = await fetch(url, { method: "POST", headers: { Authorization: `Bearer ${settings.asrKey}` }, body: form, signal });
		if (response.ok) {
			const data = (await response.json()) as { segments?: Segment[]; text?: string };
			return data.segments ?? [];
		}
		const body = await response.text();
		const retryable = response.status === 429 || response.status >= 500;
		if (!retryable || attempt >= 4) {
			if (response.status === 401) throw new Error(t("The speech-to-text API key was refused. Check it in Settings."));
			throw new Error(t("Speech-to-text failed ({status}): {message}", { status: response.status, message: body.slice(0, 200) }));
		}
		const wait = Number(response.headers.get("retry-after")) || 2 ** attempt * 3;
		await new Promise((r) => setTimeout(r, wait * 1000));
	}
}

const LANGUAGE_NAMES: Record<string, string> = { zh: "Simplified Chinese", yue: "Cantonese (written in Traditional Chinese)", en: "English", ko: "Korean", ja: "Japanese", th: "Thai", vi: "Vietnamese" };

const SEGMENT_SCHEMA = {
	type: "OBJECT",
	properties: { segments: { type: "ARRAY", items: { type: "OBJECT", properties: { start: { type: "NUMBER" }, end: { type: "NUMBER" }, text: { type: "STRING" } }, required: ["start", "end", "text"] } } },
	required: ["segments"],
};

/** Gemini listens to one audio piece and returns timed subtitle lines (seconds from the start of the piece). */
async function geminiTranscription(file: string, length: number, language: string, settings: Settings, signal: AbortSignal | undefined, onRetry: (reason: string) => void, onFallback: () => void): Promise<Segment[]> {
	const written = LANGUAGE_NAMES[language] ?? "the language spoken, as it is normally written";
	const answer = await geminiWithFallback<{ segments: Segment[] }>(settings, {
		system: "You make accurate subtitles from audio. You write exactly what is said, never summarise, never translate, and never invent lines for music or silence.",
		prompt: `Transcribe the speech in this ${Math.round(length)}-second audio in ${written}, with punctuation. Split it into subtitle lines of one short sentence (at most about 16 Chinese characters or 12 words). Give each line's start and end time in seconds from the beginning of the audio. Skip music, sound effects and silence.`,
		schema: SEGMENT_SCHEMA,
		audio: { mimeType: "audio/mp4", data: readFileSync(file).toString("base64") },
		timeoutMs: 180_000,
		// Low thinking makes Gemini mishear sound-alike words (过度 → 过渡) and round timings; listening keeps its default.
		thinking: "model",
		temperature: 0,
		signal,
		onRetry,
		onFallback,
	});
	// Keep timings inside the piece and in order; Gemini occasionally rounds past the end.
	return (answer.segments ?? [])
		.map((s) => ({ start: Math.max(0, Math.min(length, Number(s.start) || 0)), end: Math.max(0, Math.min(length, Number(s.end) || 0)), text: String(s.text ?? "") }))
		.filter((s) => s.end > s.start && s.text.trim())
		.sort((a, b) => a.start - b.start);
}

/** Drops invented lines and splits long segments at punctuation so each line fits on screen. */
export function clean(segments: Segment[]): SourceCue[] {
	const out: SourceCue[] = [];
	for (const seg of segments) {
		const text = seg.text.trim();
		if (!text || isSilence(seg)) continue;
		if (HALLUCINATIONS.some((re) => re.test(text)) || impossible({ ...seg, text })) continue;
		const prev = out[out.length - 1];
		if (prev && prev.text === text && seg.start - prev.end < 1) continue; // Whisper repeat loop
		out.push(...splitLong({ start: seg.start, end: seg.end, text }));
	}
	return out;
}

export function splitLong(cue: SourceCue): SourceCue[] {
	const length = cue.end - cue.start;
	// A subtitle should be one readable sentence: split long or wordy lines at their punctuation.
	if (length <= MAX_CUE_SECONDS && !(length > 3.5 && [...cue.text].length > 18)) return [cue];
	const pieces = cue.text.split(/(?<=[。！？，,.!?；;])/).filter((p) => p.trim());
	if (pieces.length < 2) return [cue];
	const total = pieces.reduce((n, p) => n + p.length, 0);
	const out: SourceCue[] = [];
	let t = cue.start;
	for (const piece of pieces) {
		const end = t + (length * piece.length) / total;
		out.push({ start: t, end, text: piece.trim() });
		t = end;
	}
	return out;
}
