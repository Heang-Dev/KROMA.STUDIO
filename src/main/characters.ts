import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { z } from "zod";
import type { Settings } from "@shared/types";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { geminiWithFallback as gemini } from "./gemini";
import { requireTool, run } from "./tools";
import { t } from "@shared/i18n";
import { nameKey, pickVoice } from "@shared/castVoices";

// Finds who says each subtitle line (from the dialogue, read in order) and suggests a voice for each character.
// It reads the words only, not the sound, so it's a guess the creator can fix line by line.

export interface CharacterLine {
	id: string;
	/** The original line (e.g. Chinese), or the Khmer when there's no original. */
	text: string;
	start: number;
}

export interface VoiceChoice {
	id: string;
	label: string;
	description: string;
}

export interface FoundCharacter {
	name: string;
	description: string;
	voice: string;
}

export interface CharactersResult {
	characters: FoundCharacter[];
	/** Line id → character name. */
	speakers: Record<string, string>;
}

const BATCH = 250;

const SYSTEM = `You read the subtitles of a video in order and work out who is speaking each line, so each character can get their own voice in a dubbed version.

Rules:
- Name each character the way the video does (a name, or a role like "Mother", "Boss", "Host"). Write names in English letters. Keep the same name for the same person all the way through.
- A voice talking to the viewer and not in the scene is "Narrator". In a one-person video (vlog, explainer) every line is that one person.
- Use the dialogue to tell speakers apart: questions and answers, names and titles people call each other, how they speak. When you can't tell, give the line to whoever was most likely speaking around it; don't make up extra characters.
- Describe each character (not the voice) in a few words: gender, age (child, young adult, adult, old) and role, e.g. "old man, the grandfather".
- In each character's description, always say the gender and the age group (child, young, adult or old) clearly, e.g. "young woman, the bride". The voice is chosen from that. Still return a voice id from the list.
- Lines marked "(said by X)" are certain: X said them. Use them to learn how each character speaks.
- Return every numbered line with its speaker.`;

const ResultSchema = z.object({
	characters: z.array(z.object({ name: z.string(), description: z.string(), voice: z.string() })),
	lines: z.array(z.object({ n: z.number().int(), speaker: z.string() })),
});

const GEMINI_SCHEMA = {
	type: "OBJECT",
	properties: {
		characters: { type: "ARRAY", items: { type: "OBJECT", properties: { name: { type: "STRING" }, description: { type: "STRING" }, voice: { type: "STRING" } }, required: ["name", "description", "voice"] } },
		lines: { type: "ARRAY", items: { type: "OBJECT", properties: { n: { type: "INTEGER" }, speaker: { type: "STRING" } }, required: ["n", "speaker"] } },
	},
	required: ["characters", "lines"],
};

/**
 * The characters as they're found: names matched whatever their capitals or spaces, and each new character's voice
 * chosen by Kroma from its gender and age (shared/castVoices), not by the AI, so it's the same every time.
 */
class Cast {
	private byKey = new Map<string, FoundCharacter>();
	constructor(
		private voices: VoiceChoice[],
		existing: FoundCharacter[],
	) {
		const ids = new Set(voices.map((v) => v.id));
		for (const c of existing) {
			if (!c.name.trim()) continue;
			// A voice from another family (an instant voice in a designed-voice project…) is chosen again.
			this.add(c.name, c.description, ids.has(c.voice) ? c.voice : undefined);
		}
	}
	get list(): FoundCharacter[] {
		return [...this.byKey.values()];
	}
	get(name: string): FoundCharacter | undefined {
		return this.byKey.get(nameKey(name));
	}
	/** The character by this name: the known one, or a new one with its voice chosen. Returns its name as kept. */
	add(name: string, description = "", voice?: string): string {
		const key = nameKey(name);
		const known = this.byKey.get(key);
		if (known) {
			if (!known.description && description.trim()) known.description = description.trim();
			return known.name;
		}
		const taken = new Set(this.list.map((c) => c.voice));
		const clean = name.trim().replace(/\s+/g, " ");
		this.byKey.set(key, { name: clean, description: description.trim(), voice: voice ?? pickVoice({ name: clean, description }, this.voices, taken) });
		return clean;
	}
}

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export async function findCharacters(
	lines: CharacterLine[],
	voices: VoiceChoice[],
	notes: string,
	settings: Settings,
	onProgress: (progress: number, message: string) => void,
	signal?: AbortSignal,
	/** Characters the project already has: their names are reused (running it again doesn't rename everyone). */
	existing: FoundCharacter[] = [],
	/** Lines whose speaker was chosen by hand (line id → name): kept, and shown to it as certain. */
	fixed: Record<string, string> = {},
): Promise<CharactersResult> {
	// Claude when it's the chosen translator (and has a key), otherwise Gemini; Google Translate can't do this.
	const useClaude = settings.translateProvider === "claude" ? Boolean(settings.anthropicKey) : !settings.geminiKey && Boolean(settings.anthropicKey);
	if (!useClaude && !settings.geminiKey) throw new Error(t("Finding characters needs your free Gemini key (Settings → Translation) or a Claude key."));
	const name = useClaude ? "Claude" : "Gemini";
	const anthropic = useClaude ? new Anthropic({ apiKey: settings.anthropicKey, maxRetries: 4 }) : null;

	const cast = new Cast(voices, existing);
	const speakers: Record<string, string> = { ...fixed };
	const batches = Math.ceil(lines.length / BATCH);
	const voiceList = voices.map((v) => `- ${v.id}: ${v.label}, ${v.description}`).join("\n");

	for (let b = 0; b < batches; b++) {
		onProgress(b / batches, batches > 1 ? t("Finding characters with {name} · part {part}/{parts}", { name, part: b + 1, parts: batches }) : t("Finding characters with {name}", { name }));
		const items = lines.slice(b * BATCH, (b + 1) * BATCH);
		const known = cast.list;
		const prompt = [
			notes.trim() ? `Notes about this video:\n${notes.trim()}\n` : "",
			`Voices to choose from:\n${voiceList}\n`,
			known.length ? `Characters already known (use exactly these names for them; add a new character only for a clearly different person):\n${known.map((c) => `- ${c.name}: ${c.description}`).join("\n")}\n` : "",
			"Subtitles:",
			...items.map((l, k) => `${k + 1}. [${clock(l.start)}] ${l.text}${fixed[l.id] ? ` (said by ${fixed[l.id]})` : ""}`),
		]
			.filter(Boolean)
			.join("\n");

		let answer: z.infer<typeof ResultSchema>;
		if (anthropic) {
			const response = await anthropic.beta.messages.parse(
				{
					model: settings.translateModel,
					max_tokens: 16000,
					betas: ["server-side-fallback-2026-07-01"],
					fallbacks: "default",
					output_config: { effort: "low", format: betaZodOutputFormat(ResultSchema) },
					system: SYSTEM,
					messages: [{ role: "user", content: prompt }],
				},
				{ signal },
			);
			if (response.stop_reason === "refusal") throw new Error(t("Claude declined to read these subtitles."));
			if (!response.parsed_output) throw new Error(t("Claude's answer was cut off. Try again."));
			answer = response.parsed_output;
		} else {
			// Temperature 0: the same subtitles give the same answer every time.
			answer = await gemini<z.infer<typeof ResultSchema>>(settings, { system: SYSTEM, prompt, schema: GEMINI_SCHEMA, temperature: 0, signal, onRetry: (reason) => onProgress(b / batches, reason) });
		}

		for (const c of answer.characters ?? []) if (c.name.trim()) cast.add(c.name, c.description);
		for (const l of answer.lines ?? []) {
			const item = items[l.n - 1];
			const who = l.speaker?.trim();
			if (!item || !who || fixed[item.id]) continue;
			speakers[item.id] = cast.add(who);
		}
	}

	// Lines it skipped go to whoever spoke just before.
	let last: string | undefined;
	for (const l of lines) {
		if (speakers[l.id]) last = speakers[l.id];
		else if (last) speakers[l.id] = last;
	}
	// Keep characters in the order they first speak, and drop any with no lines.
	const order = [...new Set(lines.map((l) => speakers[l.id]).filter(Boolean))];
	return { characters: order.map((n) => cast.get(n)!).filter(Boolean), speakers };
}

// ── Listening to the voices ──

/** A line with its time in the video's own sound (seconds). */
export interface TimedLine extends CharacterLine {
	end: number;
}

/** Each request hears this much of the video. */
const LISTEN_PIECE = 120;

const LISTEN_SYSTEM = `You listen to a video's sound together with its subtitles, and work out who is speaking each line, so each character can get their own voice in a dubbed version.

Rules:
- Tell speakers apart by their VOICE first: man or woman, child, adult or old, pitch, how it sounds. The same voice is the same character everywhere in the video; a different voice is a different character, even when the words don't say so.
- Use the words to name them: names and titles people call each other, "Narrator" for a voice telling the story to the viewer (not in the scene). Write names in English letters.
- Characters already known are listed with how they sound: when you hear the same voice, use exactly that name. Add a new character only for a voice you haven't heard before.
- Lines marked "(said by X)" are certain.
- Describe each new character (not the voice) in a few words: gender, age and role, e.g. "old man, the grandfather".
- In each new character's description, always say the gender and the age group (child, young, adult or old) clearly. The voice is chosen from that. Still return a voice id from the list.
- Each line shows its time in this piece of sound, like [12.3–15.0]. Return every numbered line with its speaker.`;

/**
 * Who says each line, by listening: the video's sound, a couple of minutes at a time, with the lines heard in it, so
 * speakers are told apart by their voices (not only guessed from the words). Gemini only (it hears audio).
 * Characters carry over from one piece to the next, so one voice keeps one name all through.
 */
export async function findCharactersByListening(
	mediaPath: string,
	lines: TimedLine[],
	voices: VoiceChoice[],
	notes: string,
	settings: Settings,
	onProgress: (progress: number, message: string) => void,
	signal?: AbortSignal,
	existing: FoundCharacter[] = [],
	fixed: Record<string, string> = {},
): Promise<CharactersResult> {
	if (!settings.geminiKey) throw new Error(t("Listening to the voices needs your free Gemini key (Settings → Translation)."));
	const ffmpeg = requireTool("ffmpeg");
	const cast = new Cast(voices, existing);
	const speakers: Record<string, string> = { ...fixed };
	const voiceList = voices.map((v) => `- ${v.id}: ${v.label}, ${v.description}`).join("\n");
	const sorted = [...lines].sort((a, b) => a.start - b.start);
	// Pieces of sound, each with the lines that start in it.
	const pieces: { start: number; end: number; items: TimedLine[] }[] = [];
	for (const line of sorted) {
		const last = pieces[pieces.length - 1];
		if (last && line.start < last.start + LISTEN_PIECE) {
			last.items.push(line);
			last.end = Math.max(last.end, line.end);
		} else pieces.push({ start: Math.max(0, line.start - 0.5), end: line.end, items: [line] });
	}
	const dir = mkdtempSync(join(tmpdir(), "kroma-voices-"));
	try {
		for (let i = 0; i < pieces.length; i++) {
			const piece = pieces[i];
			onProgress(i / pieces.length, t("Listening to the voices · part {part}/{parts}", { part: i + 1, parts: pieces.length }));
			const file = join(dir, `piece${i}.m4a`);
			const length = piece.end + 0.5 - piece.start;
			await run(ffmpeg, ["-y", "-ss", String(piece.start), "-t", String(length), "-i", mediaPath, "-vn", "-ac", "1", "-ar", "16000", "-c:a", "aac", "-b:a", "32k", file], { signal });
			const known = cast.list;
			const prompt = [
				notes.trim() ? `Notes about this video:\n${notes.trim()}\n` : "",
				`Voices to choose from:\n${voiceList}\n`,
				known.length ? `Characters already known (use exactly these names when you hear them):\n${known.map((c) => `- ${c.name}: ${c.description}`).join("\n")}\n` : "",
				"Subtitles in this piece of sound:",
				...piece.items.map((l, k) => `${k + 1}. [${(l.start - piece.start).toFixed(1)}–${(l.end - piece.start).toFixed(1)}] ${l.text}${fixed[l.id] ? ` (said by ${fixed[l.id]})` : ""}`),
			]
				.filter(Boolean)
				.join("\n");
			const answer = await gemini<z.infer<typeof ResultSchema>>(settings, {
				system: LISTEN_SYSTEM,
				prompt,
				schema: GEMINI_SCHEMA,
				audio: { mimeType: "audio/mp4", data: readFileSync(file).toString("base64") },
				timeoutMs: 180_000,
				temperature: 0,
				signal,
				onRetry: (reason) => onProgress(i / pieces.length, reason),
			});
			for (const c of answer.characters ?? []) if (c.name.trim()) cast.add(c.name, c.description);
			for (const l of answer.lines ?? []) {
				const item = piece.items[l.n - 1];
				const who = l.speaker?.trim();
				if (!item || !who || fixed[item.id]) continue;
				speakers[item.id] = cast.add(who);
			}
		}
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
	let last: string | undefined;
	for (const l of sorted) {
		if (speakers[l.id]) last = speakers[l.id];
		else if (last) speakers[l.id] = last;
	}
	const order = [...new Set(sorted.map((l) => speakers[l.id]).filter(Boolean))];
	return { characters: order.map((n) => cast.get(n)!).filter(Boolean), speakers };
}
