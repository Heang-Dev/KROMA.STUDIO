import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { app } from "electron";
import type { Settings } from "@shared/types";
import { findTool, installHint, run } from "./tools";
import { t } from "@shared/i18n";

// Speech to text on this computer, with no key and nothing sent anywhere: Whisper, run with uv like voice removal.
// On a Mac with an Apple chip it runs on the GPU (mlx-whisper, ~15× faster); elsewhere on the CPU (whisper-ctranslate2). The first use downloads the tool and the model once; the
// models are kept with Kroma's settings on this computer (not in a cloud library, where they'd be uploaded).

export interface LocalSegment {
	start: number;
	end: number;
	text: string;
}

/** The model for each size in Settings → Speech to Text: Fast, Good, Best. */
export const LOCAL_MODELS = { fast: "base", good: "small", best: "medium" } as const;
export type LocalModelSize = keyof typeof LOCAL_MODELS;

const modelDir = () => join(app.getPath("userData"), "whisper-models");

/** Prompts that steer Whisper to the usual way of writing (Simplified Chinese with punctuation…). */
const PROMPTS: Record<string, string> = { zh: "以下是普通话的句子，使用简体中文。" };

/**
 * Transcribes an audio or video file on this computer. Times are in the file's own seconds. `duration` is only for
 * the progress (how far into the file it has got).
 */
export async function transcribeLocally(
	file: string,
	duration: number,
	language: string,
	settings: Pick<Settings, "localAsrModel">,
	onProgress: (progress: number, message: string) => void,
	signal?: AbortSignal,
): Promise<LocalSegment[]> {
	const uvx = findTool("uvx");
	if (!uvx) throw new Error(t("Speech to text on this computer needs uv. Install it with: {command}", { command: installHint("uvx") }));
	const size = (settings.localAsrModel ?? "good") as LocalModelSize;
	const progress = (line: string, started: { value: boolean }) => {
		// "[01:02.340 --> 01:05.120]  text": how far it has got.
		const m = line.match(/-->\s*(?:(\d+):)?(\d+):(\d+(?:\.\d+)?)\]/);
		if (m) {
			started.value = true;
			const seconds = Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3]);
			onProgress(duration > 0 ? Math.min(0.99, seconds / duration) : -1, t("Transcribing on this computer · {done} of {total}", { done: clock(seconds), total: clock(duration) }));
		} else if (!started.value && /download|fetch/i.test(line)) onProgress(-1, t("Getting speech-to-text ready (first time only: a download of about {size})", { size: SIZES[size] }));
	};
	const engines = appleSilicon() ? [mlxArgs, ctranslate2Args] : [ctranslate2Args];
	for (const [i, engine] of engines.entries()) {
		const out = mkdtempSync(join(tmpdir(), "kroma-whisper-"));
		const started = { value: false };
		try {
			const { args, env } = engine(file, size, out, language);
			await run(uvx, ["--python", "3.12", ...args], { signal, env, onLine: (line) => progress(line, started) });
			const json = readdirSync(out).find((f) => f.endsWith(".json"));
			if (!json) throw new Error(t("Speech to text finished without a result."));
			const data = JSON.parse(readFileSync(join(out, json), "utf8")) as { segments?: RawSegment[] };
			return segmentsFrom(data.segments ?? []);
		} catch (error) {
			// The fast Apple-chip engine failed (an older Mac, a broken download…): the usual engine does the job.
			if (signal?.aborted || i === engines.length - 1) throw error;
			console.warn("Fast speech to text failed, using the usual engine:", error);
		} finally {
			rmSync(out, { recursive: true, force: true });
		}
	}
	throw new Error(t("Speech to text finished without a result."));
}

interface RawSegment {
	start: number;
	end: number;
	text: string;
	no_speech_prob?: number;
	avg_logprob?: number;
}

/**
 * What Whisper makes up over music: the endings of the videos it learned from ("subscribe, like, share", "thanks for
 * watching", subtitle credits), or a word said over and over.
 */
const FILLER = /订阅|訂閱|点赞|點讚|按讚|转发|轉發|打赏|打賞|字幕由|字幕提供|谢谢观看|謝謝觀看|感谢观看|感謝觀看|明镜|明鏡|amara\.org|thanks for watching|subscribe/i;
const repeated = (text: string) => /(\S{1,6}?)(?:[\s,，、。!！]*\1){3,}/u.test(text);

/**
 * Lines with text, leaving out what Whisper made up over music or silence: where it says it's unsure of the words, or
 * where it heard no speech and wrote its usual filler. (A real line can also score high on "no speech", so that alone
 * isn't enough.)
 */
export function segmentsFrom(raw: RawSegment[]): LocalSegment[] {
	return raw
		.filter((s) => !((s.no_speech_prob ?? 0) > 0.6 && (s.avg_logprob ?? 0) < -1))
		.filter((s) => !((s.no_speech_prob ?? 0) > 0.5 && (FILLER.test(s.text) || repeated(s.text))))
		.map((s) => ({ start: s.start, end: s.end, text: s.text.trim() }))
		.filter((s) => s.text);
}

/** Macs with Apple chips run Whisper on the chip's GPU (MLX), many times faster than on the CPU. */
const appleSilicon = () => process.platform === "darwin" && process.arch === "arm64";

type Engine = (file: string, size: LocalModelSize, out: string, language: string) => { args: string[]; env?: Record<string, string> };

const mlxArgs: Engine = (file, size, out, language) => ({
	args: [
		"--from",
		"mlx-whisper",
		"mlx_whisper",
		file,
		"--model",
		`mlx-community/whisper-${LOCAL_MODELS[size] ?? LOCAL_MODELS.good}-mlx`,
		"--output-format",
		"json",
		"--output-dir",
		out,
		"--verbose",
		"True",
		// No voice detection here: not feeding a line into the next keeps a made-up line from repeating.
		"--condition-on-previous-text",
		"False",
		...(language && language !== "auto" ? ["--language", language] : []),
		...(PROMPTS[language] ? ["--initial-prompt", PROMPTS[language]] : []),
	],
	// The models are kept with the others, on this computer.
	env: { HF_HOME: join(modelDir(), "mlx") },
});

const ctranslate2Args: Engine = (file, size, out, language) => ({
	args: [
		"--from",
		"whisper-ctranslate2",
		"whisper-ctranslate2",
		file,
		"--model",
		LOCAL_MODELS[size] ?? LOCAL_MODELS.good,
		"--model_dir",
		modelDir(),
		"--device",
		"cpu",
		"--compute_type",
		"int8",
		"--output_format",
		"json",
		"--output_dir",
		out,
		"--verbose",
		"True",
		// Skips music and silence (fewer made-up lines there).
		"--vad_filter",
		"True",
		...(language && language !== "auto" ? ["--language", language] : []),
		...(PROMPTS[language] ? ["--initial_prompt", PROMPTS[language]] : []),
	],
});

const SIZES: Record<LocalModelSize, string> = { fast: "150 MB", good: "500 MB", best: "1.5 GB" };
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
