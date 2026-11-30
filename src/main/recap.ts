import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import type { Settings } from "@shared/types";
import type { GlossaryTerm } from "@shared/glossary";
import { type RecapLine, type RecapRequest, cleanRecapLines, recapPrompt, recapSystem, recapWindows, shortenPrompt, sourceAt, tooLong } from "@shared/recap";
import { languageOf } from "@shared/languages";
import { geminiWithFallback as gemini } from "./gemini";
import { ffmpegOut } from "./cover";
import { mapLimit } from "./tools";
import { t } from "@shared/i18n";

// Recap narration: the AI watches frames of the video and reads its subtitles, a few minutes at a time, and writes
// one narrator's lines timed to the picture. Each part gets the last lines of the part before, so the story flows on.

const PREVIOUS_LINES = 6;

export interface RecapFrame {
	/** Timeline time it shows. */
	time: number;
	jpg: Uint8Array;
}

/** One request to the AI: system, prompt and pictures → raw lines. */
export type RecapAsk = (request: { system: string; prompt: string; frames: RecapFrame[]; signal?: AbortSignal; onRetry?: (reason: string) => void }) => Promise<RecapLine[]>;
/** A shorter wording for each numbered line. */
export type RecapShorten = (request: { prompt: string; count: number; signal?: AbortSignal }) => Promise<string[]>;

export interface RecapDeps {
	ask: RecapAsk;
	shorten: RecapShorten;
	frame: (path: string, at: number, signal?: AbortSignal) => Promise<Uint8Array>;
}

/** A small frame (512 px wide), enough to see who is there and what happens. */
export async function recapFrame(path: string, at: number, signal?: AbortSignal): Promise<Uint8Array> {
	const jpg = await ffmpegOut(["-v", "error", "-ss", Math.max(0, at).toFixed(2), "-i", path, "-frames:v", "1", "-vf", "scale=512:-2", "-q:v", "6", "-f", "image2", "-c:v", "mjpeg", "-"], signal);
	return new Uint8Array(jpg);
}

const LinesSchema = z.object({ lines: z.array(z.object({ start: z.number(), end: z.number(), text: z.string() })) });
const GEMINI_LINES_SCHEMA = {
	type: "OBJECT",
	properties: { lines: { type: "ARRAY", items: { type: "OBJECT", properties: { start: { type: "NUMBER" }, end: { type: "NUMBER" }, text: { type: "STRING" } }, required: ["start", "end", "text"] } } },
	required: ["lines"],
};
const ShortSchema = z.object({ lines: z.array(z.object({ n: z.number().int(), text: z.string() })) });
const GEMINI_SHORT_SCHEMA = {
	type: "OBJECT",
	properties: { lines: { type: "ARRAY", items: { type: "OBJECT", properties: { n: { type: "INTEGER" }, text: { type: "STRING" } }, required: ["n", "text"] } } },
	required: ["lines"],
};

const label = (s: number) => `Frame at ${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0")} (${s.toFixed(1)} s)`;

/** Claude when it's the chosen translator (and has a key), otherwise Gemini; Google Translate can't watch video. */
export function recapAI(settings: Settings): RecapDeps {
	const useClaude = settings.translateProvider === "claude" ? Boolean(settings.anthropicKey) : !settings.geminiKey && Boolean(settings.anthropicKey);
	if (!useClaude && !settings.geminiKey) throw new Error(t("Writing a recap needs Gemini or Claude: add a key in Settings → Translation."));
	const anthropic = useClaude ? new Anthropic({ apiKey: settings.anthropicKey, maxRetries: 4 }) : null;
	const b64 = (jpg: Uint8Array) => Buffer.from(jpg).toString("base64");

	const ask: RecapAsk = async ({ system, prompt, frames, signal, onRetry }) => {
		if (anthropic) {
			const content: Anthropic.Beta.BetaContentBlockParam[] = [{ type: "text", text: prompt }];
			for (const f of frames) content.push({ type: "text", text: label(f.time) }, { type: "image", source: { type: "base64", media_type: "image/jpeg", data: b64(f.jpg) } });
			const response = await anthropic.beta.messages.parse(
				{ model: settings.translateModel, max_tokens: 16000, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default", output_config: { effort: "medium", format: betaZodOutputFormat(LinesSchema) }, system, messages: [{ role: "user", content }] },
				{ signal },
			);
			if (response.stop_reason === "refusal") throw new Error(t("Claude declined to narrate this part."));
			if (!response.parsed_output) throw new Error(t("Claude's answer was cut off. Try again."));
			return response.parsed_output.lines;
		}
		const parts = frames.flatMap((f) => [{ text: label(f.time) }, { inlineData: { mimeType: "image/jpeg", data: b64(f.jpg) } }]);
		const answer = await gemini<{ lines: RecapLine[] }>(settings, { system, prompt, parts, schema: GEMINI_LINES_SCHEMA, timeoutMs: 150_000, temperature: 0.8, signal, onRetry });
		return answer.lines ?? [];
	};

	const shorten: RecapShorten = async ({ prompt, count, signal }) => {
		const system = "You shorten narration lines for a voice-over. Return every numbered line, shorter, with the same number.";
		let lines: { n: number; text: string }[];
		if (anthropic) {
			const response = await anthropic.beta.messages.parse(
				{ model: settings.translateModel, max_tokens: 8000, betas: ["server-side-fallback-2026-07-01"], fallbacks: "default", output_config: { effort: "low", format: betaZodOutputFormat(ShortSchema) }, system, messages: [{ role: "user", content: prompt }] },
				{ signal },
			);
			lines = response.parsed_output?.lines ?? [];
		} else lines = (await gemini<{ lines: { n: number; text: string }[] }>(settings, { system, prompt, schema: GEMINI_SHORT_SCHEMA, signal })).lines ?? [];
		return Array.from({ length: count }, (_, i) => lines.find((l) => l.n === i + 1)?.text.trim() ?? "");
	};

	return { ask, shorten, frame: recapFrame };
}

/** Writes the whole narration, part by part. */
export async function writeRecap(
	request: RecapRequest,
	glossary: GlossaryTerm[],
	deps: RecapDeps,
	onProgress: (progress: number, message: string) => void,
	signal?: AbortSignal,
): Promise<{ lines: RecapLine[]; failed: number; error?: string }> {
	const { options } = request;
	const windows = recapWindows(request.cues, request.duration, options);
	const system = recapSystem(options);
	const all: RecapLine[] = [];
	const step = (k: number, half: number) => (k + half) / (windows.length + 0.5);
	const failures: string[] = [];

	for (let k = 0; k < windows.length; k++) {
		if (signal?.aborted) throw new Error("Cancelled");
		const window = windows[k];
		const part = windows.length > 1 ? t("part {part}/{parts}", { part: k + 1, parts: windows.length }) : "";
		onProgress(step(k, 0), part ? t("Looking at the video · {part}", { part }) : t("Looking at the video"));
		// Gap mode with no free time here: nothing to say, no request needed.
		if (!options.nonstop && !window.gaps.length) continue;
		const frames = (
			await mapLimit(window.frames, 4, async (time) => {
				const at = sourceAt(request.clips, time);
				if (!at) return null;
				const jpg = await deps.frame(at.path, at.at, signal).catch(() => new Uint8Array());
				return jpg.length ? { time, jpg } : null;
			})
		).filter((f): f is RecapFrame => Boolean(f));
		if (signal?.aborted) throw new Error("Cancelled");
		onProgress(step(k, 0.4), part ? t("Writing the narration · {part}", { part }) : t("Writing the narration"));
		const prompt = recapPrompt(window, options, { notes: request.notes, glossary, previous: all.slice(-PREVIOUS_LINES), part: k + 1, parts: windows.length });
		try {
			const raw = await deps.ask({ system, prompt, frames, signal, onRetry: (reason) => onProgress(step(k, 0.4), reason) });
			const lines = cleanRecapLines(raw, window, options);
			// A line may not start before the last one of the part before ends.
			const last = all[all.length - 1];
			all.push(...lines.filter((l) => !last || l.start >= last.end));
		} catch (err) {
			if (signal?.aborted) throw err;
			failures.push(err instanceof Error ? err.message : String(err));
		}
	}
	if (!all.length) throw new Error(failures[0] ?? t("The AI wrote no narration for this video."));

	// Lines that are still too long to say in their time get one shorter wording.
	const long = tooLong(all, options.language);
	if (long.length) {
		onProgress(step(windows.length, 0), long.length === 1 ? t("Shortening 1 line that is too long to say in its time") : t("Shortening {n} lines that are too long to say in their time", { n: long.length }));
		try {
			const shorter = await deps.shorten({ prompt: shortenPrompt(long.map((i) => all[i]), languageOf(options.language).code), count: long.length, signal });
			long.forEach((i, k) => {
				if (shorter[k]) all[i] = { ...all[i], text: shorter[k] };
			});
		} catch (err) {
			if (signal?.aborted) throw err;
			// keep the longer wording: the voice-over speeds it up
		}
	}
	return { lines: all, failed: failures.length, error: failures[0] };
}
