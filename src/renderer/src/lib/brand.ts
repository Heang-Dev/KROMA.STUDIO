import { type BrandClip, brandSeconds, exportPlan } from "@shared/brand";
import { totalDuration } from "./timeline";
import { mediaUrl } from "@shared/media";
import type { ExportBrandClip, ExportRequest, Project } from "@shared/types";
import { fontStack, wrapText } from "./subtitleRender";

// Style → Brand: the title card's drawing (the same for the preview and the export) and the intro / outro an export
// gets (shared/brand).

type Ctx = CanvasRenderingContext2D;

const DISPLAY = fontStack({ font: "koulen" });
const BODY = fontStack({ font: "kantumruy" });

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

/** The title shown on a card: this video's Khmer title when there is one, else its name. */
export const cardEpisodeTitle = (project: Project): string => project.titleTranslated || project.name;

/** Draws a title card at W×H: the background, the logo, your channel's name, the episode's title. */
export async function drawCard(ctx: Ctx, W: number, H: number, card: Extract<BrandClip, { kind: "card" }>, episodeTitle: string): Promise<void> {
	await document.fonts.ready;
	ctx.fillStyle = card.background || "#0f0d17";
	ctx.fillRect(0, 0, W, H);
	// A soft light from the top, so a plain colour doesn't look flat.
	const glow = ctx.createRadialGradient(W / 2, H * 0.35, 0, W / 2, H * 0.35, Math.max(W, H) * 0.7);
	glow.addColorStop(0, "rgba(255,255,255,0.10)");
	glow.addColorStop(1, "rgba(255,255,255,0)");
	ctx.fillStyle = glow;
	ctx.fillRect(0, 0, W, H);

	const short = Math.min(W, H);
	const blocks: { h: number; draw: (top: number) => void }[] = [];
	const logo = card.logo ? await loadImage(card.logo) : null;
	if (logo) {
		const size = short * 0.28;
		const scale = Math.min(size / logo.width, size / logo.height);
		const w = logo.width * scale;
		const h = logo.height * scale;
		blocks.push({ h, draw: (top) => ctx.drawImage(logo, (W - w) / 2, top, w, h) });
	}
	const text = (value: string, font: string, size: number, color: string) => {
		ctx.font = `${size}px ${font}`;
		const lines = wrapText(ctx, value, W * 0.84).slice(0, 3);
		const lineH = size * 1.35;
		blocks.push({
			h: lines.length * lineH,
			draw: (top) => {
				ctx.font = `${size}px ${font}`;
				ctx.fillStyle = color;
				ctx.textAlign = "center";
				ctx.textBaseline = "top";
				lines.forEach((line, i) => ctx.fillText(line, W / 2, top + i * lineH));
			},
		});
	};
	if (card.text.trim()) text(card.text.trim(), DISPLAY, short * 0.1, "#ffffff");
	if (card.episodeTitle && episodeTitle.trim()) text(episodeTitle.trim(), BODY, short * 0.05, "rgba(255,255,255,0.8)");
	const gap = short * 0.04;
	const height = blocks.reduce((sum, b) => sum + b.h, 0) + gap * Math.max(0, blocks.length - 1);
	let top = (H - height) / 2;
	for (const b of blocks) {
		b.draw(top);
		top += b.h + gap;
	}
}

/**
 * The export's sequence at W×H (shared/brand exportPlan): your content cut where sponsors play, with every brand
 * clip in its place; a video file as it is, a title card drawn as a PNG. Nothing to add: undefined.
 */
export async function brandForExport(project: Project, W: number, H: number): Promise<{ sequence?: ExportRequest["sequence"] }> {
	const plan = exportPlan(project.brand, totalDuration(project.clips), project.cues);
	if (!plan.some((p) => "clip" in p)) return {};
	const cards = new Map<BrandClip, ExportBrandClip>();
	const one = async (clip: BrandClip): Promise<ExportBrandClip | null> => {
		if (clip.kind === "video") return { path: clip.path, seconds: clip.duration, hasAudio: clip.hasAudio };
		const drawn = cards.get(clip);
		if (drawn) return drawn;
		const canvas = document.createElement("canvas");
		canvas.width = W;
		canvas.height = H;
		await drawCard(canvas.getContext("2d")!, W, H, clip, cardEpisodeTitle(project));
		const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
		if (!blob) return null;
		const made = { png: new Uint8Array(await blob.arrayBuffer()), seconds: brandSeconds(clip), hasAudio: false };
		cards.set(clip, made);
		return made;
	};
	const sequence: NonNullable<ExportRequest["sequence"]> = [];
	for (const part of plan) {
		if (!("clip" in part)) sequence.push(part);
		else {
			const clip = await one(part.clip);
			if (clip) sequence.push({ clip });
		}
	}
	return { sequence };
}
