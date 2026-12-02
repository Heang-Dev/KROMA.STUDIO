import { existsSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { app, nativeImage } from "electron";
import { type ClipFrame, type ExportBrandClip, type ExportRequest, type FitMode, clipLength, clipSpeed } from "@shared/types";
import { requireTool, run } from "./tools";
import { pixelSize } from "@shared/objects";
import { buildVoiceTrack } from "./voice";
import { t } from "@shared/i18n";

// Renders the timeline with ffmpeg. Subtitles arrive as PNG images drawn by the editor (Chromium shapes Khmer
// correctly, so the export looks exactly like the preview and doesn't depend on ffmpeg having libass).

const FPS = 30;

export async function exportVideo(
	req: ExportRequest,
	onProgress: (progress: number, message: string) => void,
	signal?: AbortSignal,
): Promise<string> {
	if (!req.clips.length) throw new Error(t("The timeline is empty."));
	const ffmpeg = requireTool("ffmpeg");
	const dir = mkdtempSync(join(tmpdir(), "kroma-export-"));
	const total = req.clips.reduce((n, c) => n + clipLength(c), 0);

	try {
		const args: string[] = ["-y", "-hide_banner", "-nostats", "-progress", "pipe:1"];
		const filters: string[] = [];
		// Inputs: every clip's video first, then any separate clip sounds (voice-free backgrounds), so indexes are predictable.
		req.clips.forEach((clip) => args.push("-ss", clip.in.toFixed(3), "-t", (clip.out - clip.in).toFixed(3), "-i", clip.path));
		let nextInput = req.clips.length;
		req.clips.forEach((clip, i) => {
			// A clip's own speed and reframing (zoom into part of the picture) come first, then the format's fit.
			const speed = clipSpeed(clip);
			const pre: string[] = [];
			if (clip.frame && clip.frame.zoom > 1.001) {
				const z = Math.min(3, clip.frame.zoom);
				pre.push(`crop=trunc(iw/${z}/2)*2:trunc(ih/${z}/2)*2:(iw-iw/${z})*${((clip.frame.x + 1) / 2).toFixed(3)}:(ih-ih/${z})*${((clip.frame.y + 1) / 2).toFixed(3)}`);
			}
			if (speed !== 1) pre.push(`setpts=(PTS-STARTPTS)/${speed}`);
			const input = pre.length ? `[${i}:v]${pre.join(",")}[pre${i}];[pre${i}]` : `[${i}:v]`;
			filters.push(videoChain(input, `[v${i}]`, req.width, req.height, req.fit, i, clip.frame));
			const length = clipLength(clip).toFixed(3);
			const tempo = speed !== 1 ? `,atempo=${speed}` : "";
			let source = clip.hasAudio ? `[${i}:a]` : "";
			if (clip.audioPath) {
				args.push("-ss", clip.in.toFixed(3), "-t", (clip.out - clip.in).toFixed(3), "-i", clip.audioPath);
				source = `[${nextInput++}:a]`;
			}
			filters.push(
				source
					? `${source}aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo${tempo},apad,atrim=0:${length},asetpts=PTS-STARTPTS[a${i}]`
					: `anullsrc=r=48000:cl=stereo,atrim=0:${length},aformat=sample_fmts=fltp[a${i}]`,
			);
		});
		const n = nextInput; // index of the next input (subtitle images, then the voice track)
		filters.push(`${req.clips.map((_, i) => `[v${i}][a${i}]`).join("")}concat=n=${req.clips.length}:v=1:a=1[vc][aout]`);

		let videoOut = "[vc]";
		// Objects (blur boxes, logos, text) go over the video and under the subtitles.
		let nextIndex = n;
		const enable = (o: { start?: number; end?: number }) => (o.start !== undefined || o.end !== undefined ? `:enable='between(t,${(o.start ?? 0).toFixed(2)},${(o.end ?? total + 1).toFixed(2)})'` : "");
		(req.objects?.blurs ?? []).forEach((b, i) => {
			const w = even(b.w);
			const h = even(b.h);
			const x = Math.max(0, Math.round(b.x));
			const y = Math.max(0, Math.round(b.y));
			const { luma, chroma } = blurRadii(b.blur, w, h);
			// Pixelated: shrunk to big squares and grown back without smoothing (pixelSize, the same as the preview).
			const block = pixelSize(b.blur, req.width);
			const soften = b.pixelate
				? `scale=${Math.max(1, Math.round(w / block))}:${Math.max(1, Math.round(h / block))}:flags=area,scale=${w}:${h}:flags=neighbor`
				: `boxblur=luma_radius=${luma}:luma_power=2:chroma_radius=${chroma}:chroma_power=2`;
			filters.push(
				`${videoOut}split=2[ob${i}a][ob${i}b]`,
				`[ob${i}b]crop=${w}:${h}:${x}:${y},${soften}[ob${i}c]`,
				`[ob${i}a][ob${i}c]overlay=${x}:${y}${enable(b)}[ob${i}]`,
			);
			videoOut = `[ob${i}]`;
		});
		(req.objects?.images ?? []).forEach((img, i) => {
			let file = img.path;
			if (img.png) {
				file = join(dir, `object${i}.png`);
				writeFileSync(file, img.png);
			}
			if (!file) return;
			args.push("-loop", "1", "-t", total.toFixed(3), "-i", file);
			const index = nextIndex++;
			filters.push(
				`[${index}:v]scale=${even(img.w)}:${even(img.h)},format=rgba,colorchannelmixer=aa=${Math.max(0, Math.min(1, img.opacity)).toFixed(2)}[oi${i}]`,
				`${videoOut}[oi${i}]overlay=${Math.round(img.x)}:${Math.round(img.y)}:eof_action=pass${enable(img)}[oo${i}]`,
			);
			videoOut = `[oo${i}]`;
		});

		if (req.overlays.length) {
			const list = writeOverlayList(dir, req);
			args.push("-f", "concat", "-safe", "0", "-i", list);
			filters.push(`[${nextIndex}:v]format=rgba[subs]`, `${videoOut}[subs]overlay=0:${Math.round(req.bandTop)}:eof_action=pass:format=auto[vout]`);
			nextIndex++;
			videoOut = "[vout]";
		}

		let audioOut = "[aout]";
		if (req.voice?.lines.length) {
			const track = join(dir, "voice.wav");
			await buildVoiceTrack(req.voice.lines, total, track, onProgress, signal);
			const index = nextIndex++;
			args.push("-i", track);
			filters.push(
				`[aout]volume=${req.voice.originalVolume.toFixed(2)}[orig]`,
				`[${index}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,volume=${(req.voice.voiceVolume ?? 1).toFixed(2)}[vo]`,
				"[orig][vo]amix=inputs=2:duration=first:normalize=0[amix]",
			);
			audioOut = "[amix]";
		}

		// Your intro, sponsors and outro (shared/brand) around and inside everything above, fitted to the format like
		// the video: the finished content is cut where a sponsor plays, then every part is joined in order.
		const sequence = req.sequence ?? [];
		if (sequence.some((p) => "clip" in p)) {
			const part = (clip: ExportBrandClip, name: string): string => {
				const seconds = clip.seconds.toFixed(3);
				let file = clip.path;
				if (clip.png) {
					file = join(dir, `${name}.png`);
					writeFileSync(file, clip.png);
					args.push("-loop", "1", "-framerate", String(FPS), "-t", seconds, "-i", file);
				} else {
					if (!file || !existsSync(file)) throw new Error(t("A video in Style → Brand was moved or deleted ({name}). Choose it again, or remove it.", { name: (file ?? "").split(/[\\/]/).pop() ?? "" }));
					args.push("-ss", (clip.start ?? 0).toFixed(3), "-t", seconds, "-i", file);
				}
				const index = nextIndex++;
				// A short fade into and out of it (Style → Brand), on the picture and the sound.
				const fade = Math.min(clip.fade ?? 0, clip.seconds / 3);
				const fadeOut = (clip.seconds - fade).toFixed(3);
				const videoFade = fade > 0 ? `,fade=t=in:st=0:d=${fade.toFixed(3)},fade=t=out:st=${fadeOut}:d=${fade.toFixed(3)}` : "";
				const audioFade = fade > 0 ? `,afade=t=in:st=0:d=${fade.toFixed(3)},afade=t=out:st=${fadeOut}:d=${fade.toFixed(3)}` : "";
				filters.push(videoChain(`[${index}:v]`, `[${name}vr]`, req.width, req.height, req.fit, 900 + index));
				filters.push(`[${name}vr]null${videoFade}[${name}v]`);
				filters.push(
					clip.hasAudio && !clip.png
						? `[${index}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,volume=${(clip.volume ?? 1).toFixed(2)},apad,atrim=0:${seconds},asetpts=PTS-STARTPTS${audioFade}[${name}a]`
						: `anullsrc=r=48000:cl=stereo,atrim=0:${seconds},aformat=sample_fmts=fltp[${name}a]`,
				);
				return `[${name}v][${name}a]`;
			};
			const stretches = sequence.filter((p): p is { from: number; to: number } => !("clip" in p));
			const n = stretches.length;
			if (n) {
				filters.push(
					`${videoOut}setsar=1,fps=${FPS},format=yuv420p,split=${n}${stretches.map((_, i) => `[vm${i}]`).join("")}`,
					`${audioOut}aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,asplit=${n}${stretches.map((_, i) => `[am${i}]`).join("")}`,
				);
				stretches.forEach((s, i) => {
					filters.push(
						`[vm${i}]trim=start=${s.from.toFixed(3)}:end=${s.to.toFixed(3)},setpts=PTS-STARTPTS[vs${i}]`,
						`[am${i}]atrim=start=${s.from.toFixed(3)}:end=${s.to.toFixed(3)},asetpts=PTS-STARTPTS[as${i}]`,
					);
				});
			}
			let stretch = 0;
			const inputs = sequence.map((p, i) => ("clip" in p ? part(p.clip, `b${i}`) : `[vs${stretch}][as${stretch++}]`)).join("");
			filters.push(`${inputs}concat=n=${sequence.length}:v=1:a=1[vbrand][abrand]`);
			videoOut = "[vbrand]";
			audioOut = "[abrand]";
		}
		const length = total + sequence.reduce((sum, p) => sum + ("clip" in p ? p.clip.seconds : 0), 0);

		args.push("-filter_complex", filters.join(";"), "-map", videoOut, "-map", audioOut);
		args.push(
			...videoCodec(req.quality, req.height),
			"-pix_fmt",
			"yuv420p",
			"-r",
			String(FPS),
			"-c:a",
			"aac",
			"-b:a",
			req.quality === "high" ? "192k" : "128k",
			"-movflags",
			"+faststart",
			req.outPath,
		);

		onProgress(0, t("Exporting…"));
		const lines: string[] = [];
		await run(ffmpeg, args, {
			signal,
			onLine: (line) => {
				if (!/^(out_time|frame|fps|stream_|bitrate|total_size|dup_frames|drop_frames|speed|progress)/.test(line)) lines.push(line);
				const m = line.match(/^out_time_us=(\d+)/);
				if (m) {
					const seconds = Number(m[1]) / 1e6;
					onProgress(Math.min(0.999, seconds / length), t("Exporting · {done} / {total}", { done: formatClock(seconds), total: formatClock(length) }));
				}
			},
		}).catch((err: Error) => {
			// The whole FFmpeg command and log, for finding out why (Settings → About shows where it is).
			writeFileSync(join(app.getPath("userData"), "last-export-error.log"), [`ffmpeg ${args.map((a) => (/\s|;|\[/.test(a) ? JSON.stringify(a) : a)).join(" ")}`, "", ...lines, "", err.message].join("\n"));
			throw err;
		});
		return req.outPath;
	} finally {
		rmSync(dir, { recursive: true, force: true });
	}
}

function videoChain(input: string, output: string, W: number, H: number, fit: FitMode, i: number, frame?: ClipFrame): string {
	const tail = `setsar=1,fps=${FPS},format=yuv420p,setpts=PTS-STARTPTS${output}`;
	// Cropped to fill: which part stays follows the clip's reframing (the middle when it has none).
	const px = (((frame?.x ?? 0) + 1) / 2).toFixed(3);
	const py = (((frame?.y ?? 0) + 1) / 2).toFixed(3);
	if (fit === "fill") return `${input}scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H}:(iw-${W})*${px}:(ih-${H})*${py},${tail}`;
	if (fit === "black") return `${input}scale=${W}:${H}:force_original_aspect_ratio=decrease,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:black,${tail}`;
	// Blurred copy of the video behind it, the usual look for horizontal video in a vertical post.
	const w = even(W / 8);
	const h = even(H / 8);
	return (
		`${input}split=2[bg${i}][fg${i}];` +
		`[bg${i}]scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h},boxblur=6:2,scale=${W}:${H},eq=brightness=-0.08[bgb${i}];` +
		`[fg${i}]scale=${W}:${H}:force_original_aspect_ratio=decrease[fgs${i}];` +
		`[bgb${i}][fgs${i}]overlay=(W-w)/2:(H-h)/2,${tail}`
	);
}

/** Writes the subtitle PNGs and an ffconcat list that shows each one for its time, with a blank image in between. */
function writeOverlayList(dir: string, req: ExportRequest): string {
	const blank = join(dir, "blank.png");
	const bandW = req.width;
	const bandH = Math.round(req.bandHeight);
	writeFileSync(blank, nativeImage.createFromBitmap(Buffer.alloc(bandW * bandH * 4), { width: bandW, height: bandH }).toPNG());

	const quote = (p: string) => `'${p.replace(/'/g, "'\\''")}'`;
	const lines = ["ffconcat version 1.0"];
	const sorted = [...req.overlays].sort((a, b) => a.start - b.start);
	let t = 0;
	sorted.forEach((overlay, i) => {
		const start = Math.max(overlay.start, t);
		const end = overlay.end;
		if (end - start < 0.04) return;
		if (start - t > 0.001) lines.push(`file ${quote(blank)}`, `duration ${(start - t).toFixed(3)}`);
		const file = join(dir, `sub${i}.png`);
		writeFileSync(file, overlay.png);
		lines.push(`file ${quote(file)}`, `duration ${(end - start).toFixed(3)}`);
		t = end;
	});
	// The last entry's duration is only honoured when another file follows it.
	lines.push(`file ${quote(blank)}`, "duration 1", `file ${quote(blank)}`);
	const list = join(dir, "subs.ffconcat");
	writeFileSync(list, lines.join("\n"));
	return list;
}

const even = (n: number) => Math.max(2, Math.round(n / 2) * 2);

function formatClock(seconds: number): string {
	const s = Math.floor(seconds);
	const h = Math.floor(s / 3600);
	const m = Math.floor((s % 3600) / 60);
	return `${h ? `${h}:` : ""}${String(m).padStart(h ? 2 : 1, "0")}:${String(s % 60).padStart(2, "0")}`;
}

/**
 * Encoder settings per export size (H.264, what every platform takes):
 * - small: x264 at a capped quality: about 2 Mbit/s at 1080p (~80 MB per 5 min); TikTok and Facebook re-encode anyway
 * - standard: the Mac's video chip at about 4 Mbit/s (~150 MB per 5 min), fast; YouTube
 * - high: x264 at near-original quality, often no bigger than standard (it's more efficient), about 3x slower
 */
function videoCodec(quality: ExportRequest["quality"], height: number): string[] {
	const big = height >= 1080;
	if (quality === "small") return ["-c:v", "libx264", "-preset", "faster", "-crf", "25", "-maxrate", big ? "3M" : "2M", "-bufsize", big ? "6M" : "4M"];
	if (quality === "high") return ["-c:v", "libx264", "-preset", "medium", "-crf", "19"];
	if (process.platform === "darwin") return ["-c:v", "h264_videotoolbox", "-b:v", big ? "4M" : "2.5M", "-maxrate", big ? "6M" : "4M", "-allow_sw", "1"];
	return ["-c:v", "libx264", "-preset", "veryfast", "-crf", "22", "-maxrate", big ? "5M" : "3.5M", "-bufsize", big ? "10M" : "7M"];
}

/**
 * boxblur's radius must stay under half the box's size, and the colour planes are half size (yuv420p), so their
 * radius must stay under a quarter of it. A thin box (a subtitle strip) still blurs as much as it can.
 */
export function blurRadii(blur: number, w: number, h: number): { luma: number; chroma: number } {
	const side = Math.min(w, h);
	const luma = Math.max(1, Math.min(Math.round(blur), Math.ceil(side / 2) - 1));
	const chroma = Math.max(1, Math.min(luma, Math.ceil(side / 4) - 1));
	return { luma, chroma };
}
