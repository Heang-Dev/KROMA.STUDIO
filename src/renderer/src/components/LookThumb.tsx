import { useEffect, useRef } from "react";
import { languageOf, languageOfVoice } from "@shared/languages";
import type { Look } from "@shared/look";
import type { Project } from "@shared/types";
import { t } from "@shared/i18n";
import { cn } from "@/lib/utils";
import { coverFrame } from "@/lib/covers";
import { drawCue, ensureFonts } from "@/lib/subtitleRender";
import { mediaUrl } from "@shared/media";

// A small picture of a look (shared/look) before it's used: a frame in the look's format with its whole-video
// objects (blur boxes, logos, text) and a sample subtitle in its style, drawn by the same renderer as the video.
// Shown where a look is copied (Style → Use this look for other episodes…, Batch → Copy the look from…) and on
// channel presets.

type Ctx = CanvasRenderingContext2D;

/** A video frame to draw the look on: a video file and a moment in it. */
export interface ThumbFrame {
	path: string;
	seconds: number;
}

const images = new Map<string, Promise<HTMLImageElement | null>>();
function loadImage(path: string): Promise<HTMLImageElement | null> {
	let p = images.get(path);
	if (!p) {
		p = new Promise((resolve) => {
			const img = new Image();
			img.onload = () => resolve(img);
			img.onerror = () => resolve(null);
			img.src = mediaUrl(path);
		});
		images.set(path, p);
	}
	return p;
}

/** A frame of a project's video to draw its look on: the cover's moment, else a third of the way in. */
export function projectFrame(p: Project): ThumbFrame | null {
	const media = p.media.find((m) => m.id === p.clips[0]?.mediaId) ?? p.media[0];
	if (!media || !media.duration) return null;
	return { path: media.path, seconds: p.cover?.time ?? Math.min(media.duration / 3, 30) };
}

/** The thumbnail's size for a look: 320 px on its long side. */
export function thumbSize(look: Look, long = 320): { width: number; height: number } {
	return look.aspect === "9:16" ? { width: Math.round((long * 9) / 16), height: long } : look.aspect === "1:1" ? { width: long, height: long } : { width: long, height: Math.round((long * 9) / 16) };
}

function fill(ctx: Ctx, image: CanvasImageSource & { width: number; height: number }, W: number, H: number): void {
	const scale = Math.max(W / image.width, H / image.height);
	ctx.drawImage(image, (W - image.width * scale) / 2, (H - image.height * scale) / 2, image.width * scale, image.height * scale);
}

/** The video in the look's frame as the export places it: cropped to fill, with bars, or over a blurred copy. */
function place(ctx: Ctx, image: CanvasImageSource & { width: number; height: number }, W: number, H: number, fit: Look["fit"]): void {
	if (fit === "fill") return fill(ctx, image, W, H);
	ctx.fillStyle = "#000";
	ctx.fillRect(0, 0, W, H);
	if (fit === "blur") {
		ctx.save();
		ctx.filter = `blur(${Math.round(W / 24)}px) brightness(0.8)`;
		fill(ctx, image, W, H);
		ctx.restore();
	}
	const scale = Math.min(W / image.width, H / image.height);
	ctx.drawImage(image, (W - image.width * scale) / 2, (H - image.height * scale) / 2, image.width * scale, image.height * scale);
}

/** Draws the look on a canvas of W×H: the frame (or a plain backdrop), the objects, a sample line. */
export async function drawLook(ctx: Ctx, W: number, H: number, look: Look, frame?: ImageBitmap | null): Promise<void> {
	await ensureFonts();
	ctx.clearRect(0, 0, W, H);
	if (frame) place(ctx, frame, W, H, look.fit);
	else {
		const g = ctx.createLinearGradient(0, 0, W, H);
		g.addColorStop(0, "#2a2540");
		g.addColorStop(1, "#0d0c14");
		ctx.fillStyle = g;
		ctx.fillRect(0, 0, W, H);
	}
	for (const o of look.objects) {
		if (o.hidden) continue;
		const x = o.x * W;
		const y = o.y * H;
		const w = o.w * W;
		const h = o.h * H;
		if (o.kind === "blur") {
			ctx.save();
			ctx.beginPath();
			ctx.rect(x, y, w, h);
			ctx.clip();
			if (frame) {
				ctx.filter = `blur(${Math.max(2, ((o.blur ?? 20) * W) / 640)}px)`;
				place(ctx, frame, W, H, look.fit);
				ctx.filter = "none";
			}
			ctx.fillStyle = "rgba(255,255,255,0.12)";
			ctx.fillRect(x, y, w, h);
			ctx.restore();
		} else if (o.kind === "image" && o.path) {
			const img = await loadImage(o.path);
			ctx.save();
			ctx.globalAlpha = o.opacity;
			if (img) ctx.drawImage(img, x, y, w, h);
			else {
				ctx.strokeStyle = "rgba(255,255,255,0.6)";
				ctx.strokeRect(x, y, w, h);
			}
			ctx.restore();
		} else if (o.kind === "text" && o.text) {
			ctx.save();
			ctx.globalAlpha = o.opacity;
			if (o.background) {
				ctx.fillStyle = o.background;
				ctx.fillRect(x, y, w, h);
			}
			ctx.fillStyle = o.color ?? "#ffffff";
			ctx.font = `${o.bold ? "700 " : ""}${Math.max(6, h * 0.6)}px ${getComputedStyle(document.body).fontFamily}`;
			ctx.textAlign = "center";
			ctx.textBaseline = "middle";
			ctx.fillText(o.text, x + w / 2, y + h / 2, w);
			ctx.restore();
		}
	}
	// A short line (a few words of the language's sample), so the style shows rather than a block of text.
	const first = languageOf(look.language).sample.split(/[,.。，、!?！？]/)[0];
	let sample = "";
	for (const word of first.split(/\s+/)) if (sample.length < 14) sample = sample ? `${sample} ${word}` : word;
	if (look.language === "km") sample = "សួស្តី សូមស្វាគមន៍";
	drawCue(ctx, { text: sample, source: "欢迎来到我的频道" }, look.style, { width: W, height: H });
}

/** The look as a small JPEG (data: URL), kept with a channel preset. */
export async function lookThumbUrl(look: Look, frame?: ThumbFrame | null): Promise<string> {
	const { width, height } = thumbSize(look);
	const canvas = document.createElement("canvas");
	canvas.width = width;
	canvas.height = height;
	const image = frame ? await coverFrame(frame.path, frame.seconds).catch(() => null) : null;
	await drawLook(canvas.getContext("2d")!, width, height, look, image);
	return canvas.toDataURL("image/jpeg", 0.8);
}

/** A voice's short name: "Sreymom (female)", or a designed/cloned voice's own name. */
export function voiceName(id: string): string {
	const instant = languageOfVoice(id)?.voices.find((v) => v.id === id);
	if (instant) return instant.label;
	return id.replace(/^kvs(-design|-clone)?:/, "");
}

/** What a look sets, as short words: "9:16 · Khmer · voice Sreymom (female) · 2 objects". */
export function lookSummary(look: Look): string {
	const parts = [look.aspect, t(languageOf(look.language).name)];
	if (look.voice.enabled) parts.push(t("voice {name}", { name: voiceName(look.voice.voice) }));
	if (look.objects.length) parts.push(look.objects.length === 1 ? t("{n} object", { n: 1 }) : t("{n} objects", { n: look.objects.length }));
	return parts.join(" · ");
}

/** The look, drawn live (or a saved picture of it). */
export function LookThumb({ look, frame, src, className }: { look?: Look | null; frame?: ThumbFrame | null; src?: string; className?: string }) {
	const ref = useRef<HTMLCanvasElement>(null);
	const aspect = look?.aspect ?? "16:9";
	useEffect(() => {
		const canvas = ref.current;
		if (!canvas || !look || src) return;
		let cancelled = false;
		const { width, height } = thumbSize(look);
		const dpr = window.devicePixelRatio || 1;
		canvas.width = width * dpr;
		canvas.height = height * dpr;
		const ctx = canvas.getContext("2d")!;
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		void (async () => {
			const image = frame ? await coverFrame(frame.path, frame.seconds).catch(() => null) : null;
			if (!cancelled) await drawLook(ctx, width, height, look, image);
		})();
		return () => {
			cancelled = true;
		};
	}, [look, frame?.path, frame?.seconds, src]);
	const box = cn("block rounded-md border bg-black object-cover", aspect === "9:16" ? "aspect-[9/16]" : aspect === "1:1" ? "aspect-square" : "aspect-video", className);
	if (src) return <img src={src} alt="" aria-hidden className={box} />;
	return <canvas ref={ref} aria-hidden className={box} />;
}
