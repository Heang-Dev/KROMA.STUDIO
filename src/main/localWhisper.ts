import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { app } from "electron";
import type { Settings } from "@shared/types";
import { findTool, installHint, run } from "./tools";
import { t } from "@shared/i18n";

// Speech to text on this computer, with no key and nothing sent anywhere: Whisper (faster-whisper, through
// whisper-ctranslate2), run with uv like voice removal. The first use downloads the tool and the model once; the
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
	const model = LOCAL_MODELS[size] ?? LOCAL_MODELS.good;
	const out = mkdtempSync(join(tmpdir(), "kroma-whisper-"));
	let started = false;
	try {
		await run(
			uvx,
			[
				"--python",
				"3.12",
				"--from",
				"whisper-ctranslate2",
				"whisper-ctranslate2",
				file,
				"--model",
				model,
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
			{
				signal,
				onLine: (line) => {
					// "[01:02.340 --> 01:05.120]  text": how far it has got.
					const m = line.match(/-->\s*(?:(\d+):)?(\d+):(\d+(?:\.\d+)?)\]/);
					if (m) {
						started = true;
						const seconds = Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3]);
						onProgress(duration > 0 ? Math.min(0.99, seconds / duration) : -1, t("Transcribing on this computer · {done} of {total}", { done: clock(seconds), total: clock(duration) }));
					} else if (!started && /download|fetch/i.test(line)) onProgress(-1, t("Getting speech-to-text ready (first time only: a download of about {size})", { size: SIZES[size] }));
				},
			},
		);
		const json = readdirSync(out).find((f) => f.endsWith(".json"));
		if (!json) throw new Error(t("Speech to text finished without a result."));
		const data = JSON.parse(readFileSync(join(out, json), "utf8")) as { segments?: { start: number; end: number; text: string }[] };
		return (data.segments ?? []).map((s) => ({ start: s.start, end: s.end, text: s.text.trim() })).filter((s) => s.text);
	} finally {
		rmSync(out, { recursive: true, force: true });
	}
}

const SIZES: Record<LocalModelSize, string> = { fast: "150 MB", good: "500 MB", best: "1.5 GB" };
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
