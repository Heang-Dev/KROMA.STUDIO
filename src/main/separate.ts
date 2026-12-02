import { createHash } from "node:crypto";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readdirSync, renameSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { app } from "electron";
import { LIBRARY_DIR } from "./download";
import { findTool, installHint, requireTool, run } from "./tools";
import { t } from "@shared/i18n";

// Removes the original voices from a video's sound and keeps the music and effects (the UVR models, through
// audio-separator), so the Khmer voice-over replaces the Chinese speech instead of talking over it.
// Runs on this Mac with uv; the first run downloads the tool and the model. Results are cached per video and quality.

export type SeparationQuality = "fast" | "best";

const MODELS: Record<SeparationQuality, string> = {
	// ~8x faster than real time on an M-series CPU; removes speech well.
	fast: "UVR-MDX-NET-Inst_HQ_3.onnx",
	// Cleanest result, but slower than real time on a Mac.
	best: "model_bs_roformer_ep_317_sdr_12.ckpt",
};

// Kept on this computer, not in the library: a cloud folder (Google Drive) can refuse to move a file it's still
// uploading, and the result was lost with the work folder. These are large and can always be made again (a project
// whose file is missing gets it remade when it's exported), so they don't use up the cloud's space either.
const CACHE = () => join(app.getPath("userData"), "cache", "separated");
const MODELS_DIR = () => join(app.getPath("userData"), "cache", "separator-models");
const inFlight = new Map<string, Promise<string>>();

export function removeVoices(mediaPath: string, duration: number, quality: SeparationQuality, onProgress: (p: number, m: string) => void, signal?: AbortSignal): Promise<string> {
	const stat = statSync(mediaPath);
	const key = createHash("sha1").update(`${mediaPath}|${stat.size}|${stat.mtimeMs}|${quality}`).digest("hex").slice(0, 16);
	const out = join(CACHE(), `${key}.wav`);
	if (existsSync(out)) return Promise.resolve(out);
	const running = inFlight.get(key);
	if (running) return running;
	const job = separate(mediaPath, duration, quality, out, onProgress, signal).finally(() => inFlight.delete(key));
	inFlight.set(key, job);
	return job;
}

async function separate(mediaPath: string, duration: number, quality: SeparationQuality, out: string, onProgress: (p: number, m: string) => void, signal?: AbortSignal): Promise<string> {
	const uvx = findTool("uvx");
	if (!uvx) throw new Error(t("Removing voices needs uv. Install it with: {command}", { command: installHint("uvx") }));
	const ffmpeg = requireTool("ffmpeg");
	adoptOldModels();
	const work = mkdtempSync(join(tmpdir(), "kroma-separate-"));
	try {
		onProgress(-1, t("Reading the sound"));
		const input = join(work, "sound.wav");
		await run(ffmpeg, ["-y", "-v", "error", "-i", mediaPath, "-vn", "-ac", "2", "-ar", "44100", input], { signal });

		onProgress(-1, t("Preparing voice removal (the first time downloads the tool and model)"));
		let started = false;
		await run(
			uvx,
			[
				"--python",
				"3.12",
				"--from",
				"audio-separator[cpu]",
				// Packages the tool needs but doesn't declare.
				"--with",
				"audioread",
				"--with",
				"standard-aifc",
				"--with",
				"standard-sunau",
				"audio-separator",
				input,
				"-m",
				MODELS[quality],
				"--single_stem",
				"Instrumental",
				"--output_format",
				"WAV",
				"--model_file_dir",
				MODELS_DIR(),
				"--output_dir",
				work,
			],
			{
				signal,
				onLine: (line) => {
					// tqdm progress: " 12/58 [...]"
					const m = line.match(/(\d+)\/(\d+)\s*\[/);
					if (m) {
						started = true;
						const p = Number(m[1]) / Number(m[2]);
						onProgress(p, t("Removing the original voices · {percent}%", { percent: Math.round(p * 100) }));
					} else if (!started && /download/i.test(line)) onProgress(-1, t("Downloading the voice-removal model (first time only)"));
				},
			},
		);
		const result = readdirSync(work).find((f) => f.includes("(Instrumental)"));
		if (!result) throw new Error(t("Voice removal finished without a result."));
		mkdirSync(CACHE(), { recursive: true });
		// Written next to its final name, then renamed: a half-copied file never looks finished.
		copyFileSync(join(work, result), `${out}.part`);
		renameSync(`${out}.part`, out);
		onProgress(1, t("Original voices removed ({n} min of sound)", { n: Math.round(duration / 60) }));
		return out;
	} finally {
		rmSync(work, { recursive: true, force: true });
	}
}

/** Models downloaded before they were kept on this computer (in the library's cache) are copied over, not downloaded again. */
function adoptOldModels(): void {
	const old = join(LIBRARY_DIR, "cache", "separator-models");
	try {
		if (!existsSync(old)) return;
		mkdirSync(MODELS_DIR(), { recursive: true });
		for (const name of readdirSync(old)) {
			const to = join(MODELS_DIR(), name);
			if (!existsSync(to) && statSync(join(old, name)).isFile()) {
				copyFileSync(join(old, name), `${to}.part`);
				renameSync(`${to}.part`, to);
			}
		}
	} catch {
		// Downloaded again instead.
	}
}
