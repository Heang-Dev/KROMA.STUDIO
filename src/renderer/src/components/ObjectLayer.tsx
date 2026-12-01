import type { PointerEvent as ReactPointerEvent } from "react";
import { ASPECT_SIZE, type VideoObject } from "@shared/types";
import { TEXT_FONT, fitTextWidth, isVisibleAt, objectsOf, updateObject } from "@/lib/objects";
import { cn } from "@/lib/utils";
import { useEffect, useRef } from "react";
import { pixelSize } from "@shared/objects";
import type { FitMode } from "@shared/types";
import { useEditor } from "@/state/store";
import { mediaUrl } from "./Preview";

/** Objects drawn over the preview, CapCut-style: click to select, drag to move, drag the corner to resize. */
export function ObjectLayer({ width, height }: { width: number; height: number }) {
	const project = useEditor((s) => s.project);
	const time = useEditor((s) => s.time);
	const selectedId = useEditor((s) => (s.selection?.kind === "object" ? s.selection.id : null));
	const output = ASPECT_SIZE[project.aspect];
	const scale = width / output.width;
	const objects = objectsOf(project).filter((o) => isVisibleAt(o, time) || o.id === selectedId);

	const drag = (e: ReactPointerEvent, o: VideoObject, mode: "move" | "resize") => {
		e.stopPropagation();
		e.preventDefault();
		useEditor.getState().select({ kind: "object", id: o.id });
		useEditor.getState().checkpoint();
		const startX = e.clientX;
		const startY = e.clientY;
		const aspect = o.h / o.w;
		const move = (ev: PointerEvent) => {
			const dx = (ev.clientX - startX) / width;
			const dy = (ev.clientY - startY) / height;
			if (mode === "move") {
				updateObject(o.id, { x: Math.min(1 - o.w, Math.max(0, o.x + dx)), y: Math.min(1 - o.h, Math.max(0, o.y + dy)) }, false);
			} else if (o.kind === "blur") {
				updateObject(o.id, { w: Math.max(0.03, Math.min(1 - o.x, o.w + dx)), h: Math.max(0.03, Math.min(1 - o.y, o.h + dy)) }, false);
			} else if (o.kind === "image") {
				const w = Math.max(0.03, Math.min(1 - o.x, o.w + dx));
				updateObject(o.id, { w, h: w * aspect }, false);
			} else {
				// Text: the height sets the font size; the width follows the text.
				const h = Math.max(0.025, Math.min(0.3, o.h + dy));
				updateObject(o.id, fitTextWidth({ ...o, h }, useEditor.getState().project), false);
			}
		};
		const up = () => {
			window.removeEventListener("pointermove", move);
			window.removeEventListener("pointerup", up);
		};
		window.addEventListener("pointermove", move);
		window.addEventListener("pointerup", up);
	};

	return (
		<div className="pointer-events-none absolute inset-0">
			{objects.map((o) => {
				const selected = o.id === selectedId;
				const style = { left: o.x * width, top: o.y * height, width: o.w * width, height: o.h * height };
				return (
					<div
						key={o.id}
						className={cn("pointer-events-auto absolute cursor-move", selected ? "outline-2 outline-white outline-dashed" : "hover:outline hover:outline-white/50")}
						style={style}
						onPointerDown={(e) => drag(e, o, "move")}
						onClick={(e) => e.stopPropagation()}
					>
						{o.kind === "blur" && !o.pixelate && <div className="absolute inset-0" style={{ backdropFilter: `blur(${(o.blur ?? 20) * scale}px)`, WebkitBackdropFilter: `blur(${(o.blur ?? 20) * scale}px)` }} />}
						{o.kind === "blur" && o.pixelate && <PixelateBox o={o} width={width} height={height} block={pixelSize(o.blur ?? 20, output.width) * scale} fit={project.fit} />}
						{o.kind === "image" && o.path && <img src={mediaUrl(o.path)} alt="" draggable={false} className="absolute inset-0 size-full object-fill" style={{ opacity: o.opacity }} />}
						{o.kind === "text" && (
							<div
								className="absolute inset-0 flex items-center justify-center overflow-hidden whitespace-nowrap"
								style={{
									opacity: o.opacity,
									background: o.background || "transparent",
									borderRadius: o.h * height * 0.18,
									color: o.color,
									fontFamily: TEXT_FONT,
									fontWeight: o.bold ? 700 : 500,
									fontSize: o.h * height * 0.62,
									lineHeight: 1,
									textShadow: o.background ? undefined : "0 0 3px rgba(0,0,0,0.9)",
								}}
							>
								{o.text}
							</div>
						)}
						{selected && <div className="absolute -right-1.5 -bottom-1.5 size-3 cursor-nwse-resize rounded-full border border-black/40 bg-white" onPointerDown={(e) => drag(e, o, "resize")} />}
					</div>
				);
			})}
		</div>
	);
}

/**
 * A pixelated blur box in the preview: the video under it redrawn in big squares, every frame (the export does the
 * same with ffmpeg, the squares the same size: pixelSize).
 */
function PixelateBox({ o, width, height, block, fit }: { o: VideoObject; width: number; height: number; block: number; fit: FitMode }) {
	const ref = useRef<HTMLCanvasElement>(null);
	useEffect(() => {
		const canvas = ref.current;
		const video = canvas?.closest("[data-preview-frame]")?.querySelector("video");
		if (!canvas || !video) return;
		const w = Math.max(1, Math.round(o.w * width));
		const h = Math.max(1, Math.round(o.h * height));
		const small = document.createElement("canvas");
		small.width = Math.max(1, Math.round(w / Math.max(2, block)));
		small.height = Math.max(1, Math.round(h / Math.max(2, block)));
		canvas.width = w;
		canvas.height = h;
		const ctx = canvas.getContext("2d")!;
		const sctx = small.getContext("2d")!;
		let frame = 0;
		const draw = () => {
			frame = requestAnimationFrame(draw);
			if (video.readyState < 2 || !video.videoWidth) return;
			// Where the box falls on the video, as the player shows it (contained or cropped to fill).
			const scale = fit === "fill" ? Math.max(width / video.videoWidth, height / video.videoHeight) : Math.min(width / video.videoWidth, height / video.videoHeight);
			const ox = (width - video.videoWidth * scale) / 2;
			const oy = (height - video.videoHeight * scale) / 2;
			const sx = (o.x * width - ox) / scale;
			const sy = (o.y * height - oy) / scale;
			sctx.drawImage(video, sx, sy, w / scale, h / scale, 0, 0, small.width, small.height);
			ctx.imageSmoothingEnabled = false;
			ctx.clearRect(0, 0, w, h);
			ctx.drawImage(small, 0, 0, w, h);
		};
		draw();
		return () => cancelAnimationFrame(frame);
	}, [o.x, o.y, o.w, o.h, width, height, block, fit]);
	return <canvas ref={ref} aria-hidden className="absolute inset-0 size-full" />;
}
