import { useEffect, useRef, useState } from "react";
import { SkipForward } from "lucide-react";
import { type BrandClip, FADE_SECONDS, brandSeconds, videoRange } from "@shared/brand";
import { t } from "@shared/i18n";
import { mediaUrl } from "@shared/media";
import { cardEpisodeTitle, drawCard, fadeAlpha } from "@/lib/brand";
import { usePlayback } from "@/lib/playback";
import { useEditor } from "@/state/store";

// The preview's "with brand" mode (Preview → Transport): your intro, sponsors and outro played over the player where
// the export puts them, one after another, then the video carries on. A video plays its trimmed part at its volume;
// a title card plays with its fade.

export interface BrandQueue {
	clips: { clip: BrandClip; label: string }[];
	/** When the last one finishes (or Skip on the last). */
	onDone: () => void;
}

export function BrandOverlay({ queue, width, height }: { queue: BrandQueue; width: number; height: number }) {
	const [index, setIndex] = useState(0);
	const item = queue.clips[index];
	const next = () => {
		if (index + 1 < queue.clips.length) setIndex(index + 1);
		else queue.onDone();
	};
	if (!item) return null;
	return (
		<div className="absolute inset-0 z-30 bg-black" onClick={(e) => e.stopPropagation()}>
			{item.clip.kind === "video" ? <VideoPart key={index} clip={item.clip} onEnd={next} /> : <CardPart key={index} clip={item.clip} width={width} height={height} onEnd={next} />}
			<div className="pointer-events-none absolute top-2 left-2 rounded-sm bg-black/60 px-1.5 py-0.5 text-[11px] text-white">{item.label}</div>
			<button type="button" onClick={next} className="absolute right-2 bottom-2 flex items-center gap-1 rounded-sm bg-black/60 px-2 py-1 text-[11px] text-white hover:bg-black/80">
				{t("Skip")} <SkipForward className="size-3" />
			</button>
		</div>
	);
}

const fadeOf = () => (useEditor.getState().project.brand?.fade === false ? 0 : FADE_SECONDS);

function VideoPart({ clip, onEnd }: { clip: Extract<BrandClip, { kind: "video" }>; onEnd: () => void }) {
	const ref = useRef<HTMLVideoElement>(null);
	const endRef = useRef(onEnd);
	endRef.current = onEnd;
	const [alpha, setAlpha] = useState(0);
	useEffect(() => {
		const video = ref.current;
		if (!video) return;
		const { start, end } = videoRange(clip);
		const seconds = end - start;
		const fade = fadeOf();
		const { muted, rate } = usePlayback.getState();
		video.muted = muted;
		video.playbackRate = rate;
		let frame = 0;
		let finished = false;
		const finish = () => {
			if (finished) return;
			finished = true;
			video.pause();
			endRef.current();
		};
		const tick = () => {
			frame = requestAnimationFrame(tick);
			const t = video.currentTime - start;
			setAlpha(fadeAlpha(Math.max(0, t), seconds, fade));
			video.volume = Math.min(1, (clip.volume ?? 1) * fadeAlpha(Math.max(0, t), seconds, fade));
			if (video.currentTime >= end - 0.02 || video.ended) finish();
		};
		const begin = () => {
			video.currentTime = start;
			void video.play().catch((err: unknown) => (err instanceof DOMException && err.name === "AbortError" ? undefined : finish()));
			frame = requestAnimationFrame(tick);
		};
		if (video.readyState >= 1) begin();
		else video.addEventListener("loadedmetadata", begin, { once: true });
		video.addEventListener("error", finish, { once: true });
		return () => {
			cancelAnimationFrame(frame);
			video.pause();
		};
	}, [clip]);
	// biome-ignore lint/a11y/useMediaCaption: your own clip, previewed
	return <video ref={ref} src={mediaUrl(clip.path)} playsInline className="size-full object-contain" style={{ opacity: alpha }} />;
}

function CardPart({ clip, width, height, onEnd }: { clip: Extract<BrandClip, { kind: "card" }>; width: number; height: number; onEnd: () => void }) {
	const ref = useRef<HTMLCanvasElement>(null);
	const endRef = useRef(onEnd);
	endRef.current = onEnd;
	useEffect(() => {
		const canvas = ref.current;
		if (!canvas || !width || !height) return;
		const dpr = window.devicePixelRatio || 1;
		canvas.width = width * dpr;
		canvas.height = height * dpr;
		const ctx = canvas.getContext("2d")!;
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		const seconds = brandSeconds(clip);
		const fade = fadeOf();
		const title = cardEpisodeTitle(useEditor.getState().project);
		const rate = usePlayback.getState().rate;
		const started = performance.now();
		let frame = 0;
		const tick = () => {
			const t = ((performance.now() - started) / 1000) * rate;
			if (t >= seconds) return endRef.current();
			void drawCard(ctx, width, height, clip, title, fadeAlpha(t, seconds, fade));
			frame = requestAnimationFrame(tick);
		};
		tick();
		return () => cancelAnimationFrame(frame);
	}, [clip, width, height]);
	return <canvas ref={ref} aria-hidden className="size-full" />;
}
