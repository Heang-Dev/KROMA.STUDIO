import { existsSync, mkdtempSync, openSync, readSync, closeSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { requireTool, run } from "./tools";
import { gendersFromPitches, voicePitch } from "@shared/pitch";
import { t } from "@shared/i18n";

// Man or woman for each line, by the pitch of the voice: no AI and no key (shared/pitch). The video's sound is read
// once, at a low rate, and each line's stretch is measured. When the original voices were removed (Voice → Remove
// original voices), the voices alone are the original minus that music-and-effects track: music under a line no
// longer pulls its pitch around.

const RATE = 8000;

export async function lineGenders(
	mediaPath: string,
	backgroundPath: string | undefined,
	lines: { id: string; start: number; end: number }[],
	onProgress: (progress: number, message: string) => void,
	signal?: AbortSignal,
): Promise<Record<string, "male" | "female" | null>> {
	const pitches: Record<string, number | null> = {};
	const ffmpeg = requireTool("ffmpeg");
	const dir = mkdtempSync(join(tmpdir(), "kroma-pitch-"));
	const mixed = join(dir, "sound.f32");
	const voices = join(dir, "voices.f32");
	try {
		onProgress(-1, t("Listening to the voices' pitch…"));
		await run(ffmpeg, ["-y", "-i", mediaPath, "-vn", "-ac", "1", "-ar", String(RATE), "-f", "f32le", mixed], { signal });
		let useVoices = false;
		if (backgroundPath && existsSync(backgroundPath)) {
			// (amix ignores a negative weight, so the two go side by side and one is taken from the other.)
			const mono = `aresample=${RATE},aformat=sample_fmts=flt:channel_layouts=mono`;
			const filter = `[0:a]${mono}[a];[1:a]${mono}[b];[a][b]amerge=inputs=2,pan=mono|c0=c0-c1,highpass=f=70,lowpass=f=1000`;
			useVoices = await run(ffmpeg, ["-y", "-i", mediaPath, "-i", backgroundPath, "-filter_complex", filter, "-f", "f32le", voices], { signal })
				.then(() => true)
				.catch((error) => {
					if (signal?.aborted) throw error;
					return false;
				});
		}
		const mixedFd = openSync(mixed, "r");
		const voicesFd = useVoices ? openSync(voices, "r") : null;
		try {
			lines.forEach((line, i) => {
				const from = Math.max(0, Math.floor(line.start * RATE));
				const count = Math.max(0, Math.floor((line.end - line.start) * RATE));
				const original = slice(mixedFd, from, count);
				const alone = voicesFd === null ? null : slice(voicesFd, from, count);
				// The voices alone, unless taking the music away left (almost) nothing or more than there was: the
				// tracks don't line up there, and the original is the safer guess.
				const clean = alone && rms(alone) > 0.05 * rms(original) && rms(alone) < rms(original) ? voicePitch(alone, RATE).hz : null;
				pitches[line.id] = clean ?? voicePitch(original, RATE).hz;
				if (i % 20 === 0) onProgress(i / lines.length, t("Listening to the voices' pitch · {done}/{total}", { done: i, total: lines.length }));
			});
		} finally {
			closeSync(mixedFd);
			if (voicesFd !== null) closeSync(voicesFd);
		}
		return gendersFromPitches(pitches);
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
}

function slice(fd: number, from: number, count: number): Float32Array {
	const buffer = Buffer.alloc(count * 4);
	const read = readSync(fd, buffer, 0, buffer.length, from * 4);
	return new Float32Array(buffer.buffer, buffer.byteOffset, Math.floor(read / 4));
}

function rms(samples: Float32Array): number {
	let sum = 0;
	for (const v of samples) sum += v * v;
	return samples.length ? Math.sqrt(sum / samples.length) : 0;
}
