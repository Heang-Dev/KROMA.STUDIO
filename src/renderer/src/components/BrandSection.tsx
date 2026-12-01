import { useEffect, useRef, useState } from "react";
import { Film, ImagePlus, Play, Square, Type, X } from "lucide-react";
import { type Brand, type BrandClip, CARD_SECONDS, brandSeconds, exportedLength, newCard } from "@shared/brand";
import { t } from "@shared/i18n";
import { mediaUrl } from "@shared/media";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cardEpisodeTitle, drawCard } from "@/lib/brand";
import { totalDuration, formatTime } from "@/lib/timeline";
import { useEditor } from "@/state/store";
import { Card, Row, Section, SliderField, SwitchRow } from "./common";

// Style → Brand: your intro and outro, added around the video when it's exported (shared/brand). The timeline stays
// only your content. Saved with the look, so channel presets and Batch carry them.

type Slot = "intro" | "outro";

function setBrand(patch: Partial<Brand>, history = true): void {
	useEditor.getState().update((p) => {
		const next: Brand = { ...p.brand, ...patch };
		for (const k of Object.keys(next) as (keyof Brand)[]) if (next[k] === undefined) delete next[k];
		return { ...p, brand: Object.keys(next).length ? next : undefined };
	}, history);
}

export function BrandSection() {
	const brand = useEditor((s) => s.project.brand);
	const content = useEditor((s) => totalDuration(s.project.clips));
	const has = Boolean(brand?.intro || brand?.outro);
	return (
		<Section title={t("Brand")} hint={t("Your intro and outro, added before and after this video when it's exported. Your timeline stays only the content. Saved in channel presets, so every video can get them.")}>
			<Card>
				<SlotRow slot="intro" clip={brand?.intro} />
				<SlotRow slot="outro" clip={brand?.outro} />
				{has && <SwitchRow label={t("Add them to this video")} description={t("Off: this video is exported without its intro and outro (they stay saved).")} checked={!brand?.off} onChange={(on) => setBrand({ off: on ? undefined : true })} />}
			</Card>
			{has && !brand?.off && content > 0 && (
				<p className="px-0.5 text-xs text-muted-foreground tabular-nums">
					{t("Exported length: {total}", { total: formatTime(exportedLength(content, brand)) })}
					{" · "}
					{[brand?.intro && t("intro {time}", { time: formatTime(brandSeconds(brand.intro)) }), t("video {time}", { time: formatTime(content) }), brand?.outro && t("outro {time}", { time: formatTime(brandSeconds(brand.outro)) })].filter(Boolean).join(" + ")}
				</p>
			)}
		</Section>
	);
}

function SlotRow({ slot, clip }: { slot: Slot; clip?: BrandClip }) {
	const label = slot === "intro" ? t("Intro") : t("Outro");
	const chooseVideo = async () => {
		const [media] = await window.kroma.openMedia();
		if (!media) return;
		setBrand({ [slot]: { kind: "video", path: media.path, name: media.name, duration: media.duration, hasAudio: media.hasAudio } });
	};
	const makeCard = () => {
		const project = useEditor.getState().project;
		// The channel name from the other slot's card, when there is one.
		const other = project.brand?.[slot === "intro" ? "outro" : "intro"];
		setBrand({ [slot]: { ...newCard(other?.kind === "card" ? other.text : ""), ...(slot === "outro" ? { episodeTitle: false } : {}) } });
	};
	if (!clip) {
		return (
			<Row
				stack
				label={label}
				description={slot === "intro" ? t("Plays before the video: your channel's opening.") : t("Plays after the video: subscribe, the next episode…")}
				control={
					<div className="grid grid-cols-2 gap-2">
						<Button variant="outline" size="sm" className="min-w-0" onClick={() => void chooseVideo()}>
							<Film /> {t("Choose a video…")}
						</Button>
						<Button variant="outline" size="sm" className="min-w-0" onClick={makeCard}>
							<Type /> {t("Title card")}
						</Button>
					</div>
				}
			/>
		);
	}
	return clip.kind === "video" ? <VideoSlot slot={slot} label={label} clip={clip} onChange={() => void chooseVideo()} /> : <CardSlot slot={slot} label={label} card={clip} />;
}

function RemoveButton({ slot, label }: { slot: Slot; label: string }) {
	return (
		<Button variant="ghost" size="icon-xs" aria-label={t("Remove the {what}", { what: label.toLowerCase() })} title={t("Remove")} onClick={() => setBrand({ [slot]: undefined })}>
			<X />
		</Button>
	);
}

function VideoSlot({ slot, label, clip, onChange }: { slot: Slot; label: string; clip: Extract<BrandClip, { kind: "video" }>; onChange: () => void }) {
	const [playing, setPlaying] = useState(false);
	return (
		<div className="space-y-2 py-3">
			<div className="flex items-center gap-2">
				<span className="w-12 shrink-0 text-[13px]">{label}</span>
				<Film className="size-4 shrink-0 text-muted-foreground" />
				<div className="min-w-0 flex-1">
					<p className="truncate text-[13px]" title={clip.path}>
						{clip.name}
					</p>
					<p className="text-[11px] text-muted-foreground tabular-nums">{formatTime(clip.duration)}</p>
				</div>
				<Button variant="ghost" size="icon-xs" aria-label={playing ? t("Stop") : t("Play the {what}", { what: label.toLowerCase() })} onClick={() => setPlaying((p) => !p)}>
					{playing ? <Square /> : <Play />}
				</Button>
				<Button variant="outline" size="xs" onClick={onChange}>
					{t("Change…")}
				</Button>
				<RemoveButton slot={slot} label={label} />
			</div>
			{/* biome-ignore lint/a11y/useMediaCaption: your own intro, played to check it */}
			{playing && <video src={mediaUrl(clip.path)} autoPlay controls onEnded={() => setPlaying(false)} className="aspect-video w-full rounded-md bg-black" />}
		</div>
	);
}

function CardSlot({ slot, label, card }: { slot: Slot; label: string; card: Extract<BrandClip, { kind: "card" }> }) {
	const set = (patch: Partial<typeof card>, history = true) => setBrand({ [slot]: { ...card, ...patch } }, history);
	const begin = () => useEditor.getState().checkpoint();
	return (
		<div className="space-y-2.5 py-3">
			<div className="flex items-center gap-2">
				<span className="min-w-0 flex-1 text-[13px]">
					{label} · <span className="text-muted-foreground">{t("Title card")}</span>
				</span>
				<RemoveButton slot={slot} label={label} />
			</div>
			<CardPreview card={card} />
			<Input aria-label={t("Channel name")} placeholder={t("Channel name, e.g. Kroma Drama")} value={card.text} onFocus={begin} onChange={(e) => set({ text: e.target.value }, false)} />
			<SwitchRow label={t("Show this episode's title")} checked={card.episodeTitle} onChange={(episodeTitle) => set({ episodeTitle })} />
			<div className="flex flex-wrap items-center gap-2">
				<Button
					variant="outline"
					size="xs"
					onClick={async () => {
						const logo = await window.kroma.pickImage();
						if (logo) set({ logo });
					}}
				>
					<ImagePlus /> {card.logo ? t("Change the logo…") : t("Add a logo…")}
				</Button>
				{card.logo && (
					<Button variant="ghost" size="xs" onClick={() => set({ logo: undefined })}>
						{t("No logo")}
					</Button>
				)}
				<label className="ml-auto flex items-center gap-1.5 text-xs text-muted-foreground">
					{t("Background")}
					<input type="color" aria-label={t("Background")} value={card.background} onChange={(e) => set({ background: e.target.value }, false)} onFocus={begin} className="size-6 cursor-pointer rounded border bg-transparent" />
				</label>
			</div>
			<SliderField label={t("Length")} value={brandSeconds(card)} min={CARD_SECONDS.min} max={CARD_SECONDS.max} step={0.5} format={(v) => `${v.toFixed(1)} s`} onStart={begin} onChange={(seconds) => set({ seconds }, false)} />
		</div>
	);
}

/** The card as it will look, drawn like the export (16:9 or the project's format). */
function CardPreview({ card }: { card: Extract<BrandClip, { kind: "card" }> }) {
	const ref = useRef<HTMLCanvasElement>(null);
	const project = useEditor((s) => s.project);
	const tall = project.aspect === "9:16";
	const title = cardEpisodeTitle(project);
	useEffect(() => {
		const canvas = ref.current;
		if (!canvas) return;
		const [W, H] = tall ? [270, 480] : project.aspect === "1:1" ? [400, 400] : [480, 270];
		const dpr = window.devicePixelRatio || 1;
		canvas.width = W * dpr;
		canvas.height = H * dpr;
		const ctx = canvas.getContext("2d")!;
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		void drawCard(ctx, W, H, card, title);
	}, [card, title, tall, project.aspect]);
	return (
		<div className="flex justify-center rounded-md bg-black/40 p-1.5">
			<canvas ref={ref} aria-hidden className={tall ? "h-56 rounded-sm" : project.aspect === "1:1" ? "h-48 rounded-sm" : "w-full rounded-sm"} />
		</div>
	);
}
