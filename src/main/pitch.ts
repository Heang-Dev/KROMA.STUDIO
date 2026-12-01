import { mkdtempSync, openSync, readSync, closeSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { requireTool, run } from "./tools";
import { gendersFromPitches, voicePitch } from "@shared/pitch";
import { t } from "@shared/i18n";

// Man or woman for each line, by the pitch of the voice: no AI and no key (shared/pitch). The video's sound is read
// once, at a low rate, and each line's stretch is measured.

const RATE = 8000;

export async function lineGenders(
	mediaPath: string,
	lines: { id: string; start: number; end: number }[],
	onProgress: (progress: number, message: string) => void,
	signal?: AbortSignal,
): Promise<Record<string, "male" | "female" | null>> {
	const pitches: Record<string, number | null> = {};
	const ffmpeg = requireTool("ffmpeg");
	const dir = mkdtempSync(join(tmpdir(), "kroma-pitch-"));
	const raw = join(dir, "sound.f32");
	try {
		onProgress(-1, t("Listening to the voices' pitch…"));
		await run(ffmpeg, ["-y", "-i", mediaPath, "-vn", "-ac", "1", "-ar", String(RATE), "-f", "f32le", raw], { signal });
		const fd = openSync(raw, "r");
		try {
			lines.forEach((line, i) => {
				const from = Math.max(0, Math.floor(line.start * RATE));
				const count = Math.max(0, Math.floor((line.end - line.start) * RATE));
				const buffer = Buffer.alloc(count * 4);
				const read = readSync(fd, buffer, 0, buffer.length, from * 4);
				const samples = new Float32Array(buffer.buffer, buffer.byteOffset, Math.floor(read / 4));
				pitches[line.id] = voicePitch(samples, RATE).hz;
				if (i % 20 === 0) onProgress(i / lines.length, t("Listening to the voices' pitch · {done}/{total}", { done: i, total: lines.length }));
			});
		} finally {
			closeSync(fd);
		}
		return gendersFromPitches(pitches);
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
}
