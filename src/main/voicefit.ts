import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import type { Settings } from "@shared/types";
import { glossaryPrompt, type GlossaryTerm } from "@shared/glossary";
import { hasWrongScript, languageOf } from "@shared/languages";
import { EMOTIONS, type ShortenLine, acceptEmotions, acceptShortened, shortenPrompt } from "@shared/voicefit";
import { geminiWithFallback as gemini } from "./gemini";
import { mapLimit } from "./tools";
import { t } from "@shared/i18n";

// "Fix long lines": the AI rewrites lines that are too long for their time into shorter ones, and "Find emotions":
// the AI suggests how each line is said. Both need Gemini or Claude.

const BATCH = 60;

/** The chosen AI if it has a key; with Google Translate chosen, whichever AI has a key (Gemini first). */
function pickAi(settings: Settings, need: string): "gemini" | "claude" {
	if (settings.translateProvider === "claude" && settings.anthropicKey) return "claude";
	if (settings.geminiKey) return "gemini";
	if (settings.anthropicKey) return "claude";
	throw new Error(need);
}

async function ask<T>(settings: Settings, ai: "gemini" | "claude", system: string, prompt: string, schema: object, zod: z.ZodType<T>, signal?: AbortSignal): Promise<T> {
	if (ai === "gemini") return gemini<T>(settings, { system, prompt, schema, signal });
	const anthropic = new Anthropic({ apiKey: settings.anthropicKey, maxRetries: 4 });
	const response = await anthropic.beta.messages.parse(
		{
			model: settings.translateModel,
			max_tokens: 16000,
			betas: ["server-side-fallback-2026-07-01"],
			fallbacks: "default",
			output_config: { effort: "low", format: betaZodOutputFormat(zod) },
			system,
			messages: [{ role: "user", content: prompt }],
		},
		{ signal },
	);
	if (response.stop_reason === "refusal") throw new Error(t("Claude declined this part"));
	if (!response.parsed_output) throw new Error(t("The AI gave no answer. Try again."));
	return response.parsed_output;
}

export function shortenSystem(languageCode?: string): string {
	const lang = languageOf(languageCode);
	return `You edit a ${lang.name} (${lang.native}) dub of a video for ${lang.audience}. Some lines are too long to be spoken in the time they're on screen, so the voice-over has to speed them up.

Rewrite each numbered line into a shorter, natural spoken ${lang.name} sentence that keeps its meaning, names, who is spoken to and the tone (${lang.pace}).
- Stay under the number of characters given for the line; the shorter the better, as long as it still sounds natural.
- Drop filler words and repetition before meaning. Never add anything new.
- Return exactly one line for every number, with the same number. Write only ${lang.name}: no quotes, notes or romanisation.
${lang.notes ? `- ${lang.notes}\n` : ""}`;
}

const ShortenSchema = z.object({ lines: z.array(z.object({ n: z.number().int(), text: z.string() })) });
const GEMINI_SHORTEN_SCHEMA = {
	type: "OBJECT",
	properties: { lines: { type: "ARRAY", items: { type: "OBJECT", properties: { n: { type: "INTEGER" }, text: { type: "STRING" } }, required: ["n", "text"] } } },
	required: ["lines"],
};

/** New, shorter text for the lines it could shorten (line id → text). Lines it couldn't are left out. */
export async function shortenLines(
	lines: ShortenLine[],
	notes: string,
	languageCode: string | undefined,
	glossary: GlossaryTerm[],
	settings: Settings,
	onProgress: (p: number, m: string) => void,
	signal?: AbortSignal,
): Promise<Record<string, string>> {
	const ai = pickAi(settings, t("Shortening lines needs Gemini or Claude: add a key in Settings → Translation."));
	const system = shortenSystem(languageCode);
	const batches: ShortenLine[][] = [];
	for (let i = 0; i < lines.length; i += BATCH) batches.push(lines.slice(i, i + BATCH));
	const result: Record<string, string> = {};
	const failures: string[] = [];
	let done = 0;
	onProgress(-1, t("Shortening {n} lines", { n: lines.length }));
	await mapLimit(batches, 2, async (items) => {
		const prompt = [glossaryPrompt(glossary, items.map((l) => `${l.source}\n${l.text}`).join("\n")), shortenPrompt(items, notes)].filter(Boolean).join("\n");
		try {
			const answer = await ask(settings, ai, system, prompt, GEMINI_SHORTEN_SCHEMA, ShortenSchema, signal);
			Object.assign(result, acceptShortened(items, answer.lines ?? [], (text) => hasWrongScript(text, languageOf(languageCode).code)));
		} catch (err) {
			if (signal?.aborted) throw err;
			failures.push(err instanceof Error ? err.message : String(err));
		}
		done += 1;
		onProgress(done / batches.length, t("Shortening {n} lines", { n: lines.length }));
	});
	if (failures.length === batches.length) throw new Error(failures[0]);
	return result;
}

const EMOTION_IDS = EMOTIONS.map((e) => e.id);

export const EMOTIONS_SYSTEM = `You direct the voice actors of a dubbed video. For each numbered subtitle line, read in order as one scene, choose how it should be said: one of ${EMOTION_IDS.join(", ")}.
Choose neutral unless the words (or the scene around them) clearly call for another emotion. Return exactly one answer for every number.`;

const EmotionsSchema = z.object({ lines: z.array(z.object({ n: z.number().int(), emotion: z.enum(EMOTION_IDS as [string, ...string[]]) })) });
const GEMINI_EMOTIONS_SCHEMA = {
	type: "OBJECT",
	properties: { lines: { type: "ARRAY", items: { type: "OBJECT", properties: { n: { type: "INTEGER" }, emotion: { type: "STRING", enum: EMOTION_IDS } }, required: ["n", "emotion"] } } },
	required: ["lines"],
};

/** The prompt for one batch: each line with its original and its translation. */
export function emotionsPrompt(lines: { source: string; text: string }[], notes: string): string {
	return [notes.trim() ? `Notes about this video:\n${notes.trim()}\n` : "", "Lines:", ...lines.map((l, k) => `${k + 1}. ${[l.source.trim(), l.text.trim()].filter(Boolean).join(" → ").replace(/\s+/g, " ")}`)].filter(Boolean).join("\n");
}

/** An emotion per line id (neutral lines are left out). */
export async function findEmotions(
	lines: { id: string; source: string; text: string }[],
	notes: string,
	settings: Settings,
	onProgress: (p: number, m: string) => void,
	signal?: AbortSignal,
): Promise<Record<string, string>> {
	const ai = pickAi(settings, t("Finding emotions needs Gemini or Claude: add a key in Settings → Translation."));
	const batches: (typeof lines)[] = [];
	for (let i = 0; i < lines.length; i += BATCH * 2) batches.push(lines.slice(i, i + BATCH * 2));
	const result: Record<string, string> = {};
	const failures: string[] = [];
	let done = 0;
	onProgress(-1, t("Reading {n} lines for their emotion", { n: lines.length }));
	await mapLimit(batches, 2, async (items) => {
		try {
			const answer = await ask(settings, ai, EMOTIONS_SYSTEM, emotionsPrompt(items, notes), GEMINI_EMOTIONS_SCHEMA, EmotionsSchema, signal);
			Object.assign(result, acceptEmotions(items.map((l) => l.id), answer.lines ?? []));
		} catch (err) {
			if (signal?.aborted) throw err;
			failures.push(err instanceof Error ? err.message : String(err));
		}
		done += 1;
		onProgress(done / batches.length, t("Reading {n} lines for their emotion", { n: lines.length }));
	});
	if (failures.length === batches.length) throw new Error(failures[0]);
	return result;
}
