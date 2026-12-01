import { type BrandClip, FADE_SECONDS, brandSeconds, exportPlan, videoRange } from "@shared/brand";
import { totalDuration } from "./timeline";
import { mediaUrl } from "@shared/media";
import type { ExportBrandClip, ExportRequest, Project } from "@shared/types";
import { ensureFonts, fontStack, wrapText } from "./subtitleRender";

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

const LOGO_SIZE = { small: 0.18, medium: 0.28, large: 0.4 };

/**
 * Draws a title card at W×H: the background (colour or picture), the logo, your channel's name, a second line and the
 * episode's title, in the card's font and colour. `alpha` fades the whole card (for the preview's fade).
 */
export async function drawCard(ctx: Ctx, W: number, H: number, card: Extract<BrandClip, { kind: "card" }>, episodeTitle: string, alpha = 1): Promise<void> {
	await ensureFonts();
	const [logo, picture] = await Promise.all([card.logo ? loadImage(card.logo) : null, card.backgroundImage ? loadImage(card.backgroundImage) : null]);
	ctx.save();
	ctx.fillStyle = "#000";
	ctx.fillRect(0, 0, W, H);
	ctx.globalAlpha = alpha;
	ctx.fillStyle = card.background || "#0f0d17";
	ctx.fillRect(0, 0, W, H);
	if (picture) {
		const scale = Math.max(W / picture.width, H / picture.height);
		ctx.drawImage(picture, (W - picture.width * scale) / 2, (H - picture.height * scale) / 2, picture.width * scale, picture.height * scale);
		// Darker, so the text reads on any picture.
		ctx.fillStyle = "rgba(0,0,0,0.45)";
		ctx.fillRect(0, 0, W, H);
	} else {
		// A soft light from the top, so a plain colour doesn't look flat.
		const glow = ctx.createRadialGradient(W / 2, H * 0.35, 0, W / 2, H * 0.35, Math.max(W, H) * 0.7);
		glow.addColorStop(0, "rgba(255,255,255,0.10)");
		glow.addColorStop(1, "rgba(255,255,255,0)");
		ctx.fillStyle = glow;
		ctx.fillRect(0, 0, W, H);
	}

	const short = Math.min(W, H);
	const color = card.color || "#ffffff";
	const display = card.font ? fontStack({ font: card.font }) : DISPLAY;
	const blocks: { h: number; draw: (top: number) => void }[] = [];
	if (logo) {
		const size = short * LOGO_SIZE[card.logoSize ?? "medium"];
		const scale = Math.min(size / logo.width, size / logo.height);
		const w = logo.width * scale;
		const h = logo.height * scale;
		blocks.push({ h, draw: (top) => ctx.drawImage(logo, (W - w) / 2, top, w, h) });
	}
	const text = (value: string, font: string, size: number, fill: string, maxLines: number) => {
		ctx.font = `${size}px ${font}`;
		const lines = wrapText(ctx, value, W * 0.84).slice(0, maxLines);
		const lineH = size * 1.35;
		blocks.push({
			h: lines.length * lineH,
			draw: (top) => {
				ctx.font = `${size}px ${font}`;
				ctx.fillStyle = fill;
				ctx.textAlign = "center";
				ctx.textBaseline = "top";
				ctx.shadowColor = "rgba(0,0,0,0.45)";
				ctx.shadowBlur = size * 0.25;
				lines.forEach((line, i) => ctx.fillText(line, W / 2, top + i * lineH));
				ctx.shadowBlur = 0;
			},
		});
	};
	if (card.text.trim()) text(card.text.trim(), display, short * 0.1, color, 2);
	if (card.line2?.trim()) text(card.line2.trim(), BODY, short * 0.055, color, 2);
	if (card.episodeTitle && episodeTitle.trim()) text(episodeTitle.trim(), BODY, short * 0.045, `${color}cc`, 3);
	const gap = short * 0.035;
	const height = blocks.reduce((sum, b) => sum + b.h, 0) + gap * Math.max(0, blocks.length - 1);
	let top = (H - height) / 2;
	for (const b of blocks) {
		b.draw(top);
		top += b.h + gap;
	}
	ctx.restore();
}

/** How visible a brand clip is `t` seconds in, with its fade in and out (for the preview). */
export function fadeAlpha(t: number, seconds: number, fade: number): number {
	const f = Math.min(fade, seconds / 3);
	if (f <= 0) return 1;
	return Math.max(0, Math.min(1, t / f, (seconds - t) / f));
}

/**
 * The export's sequence at W×H (shared/brand exportPlan): your content cut where sponsors play, with every brand
 * clip in its place; a video file as it is, a title card drawn as a PNG. Nothing to add: undefined.
 */
export async function brandForExport(project: Project, W: number, H: number): Promise<{ sequence?: ExportRequest["sequence"] }> {
	const plan = exportPlan(project.brand, totalDuration(project.clips), project.cues);
	if (!plan.some((p) => "clip" in p)) return {};
	const cards = new Map<BrandClip, ExportBrandClip>();
	const fade = project.brand?.fade === false ? 0 : FADE_SECONDS;
	const one = async (clip: BrandClip): Promise<ExportBrandClip | null> => {
		if (clip.kind === "video") {
			const { start } = videoRange(clip);
			return { path: clip.path, start, seconds: brandSeconds(clip), hasAudio: clip.hasAudio, volume: clip.volume ?? 1, fade };
		}
		const drawn = cards.get(clip);
		if (drawn) return drawn;
		const canvas = document.createElement("canvas");
		canvas.width = W;
		canvas.height = H;
		await drawCard(canvas.getContext("2d")!, W, H, clip, cardEpisodeTitle(project));
		const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
		if (!blob) return null;
		const made = { png: new Uint8Array(await blob.arrayBuffer()), seconds: brandSeconds(clip), hasAudio: false, fade };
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
