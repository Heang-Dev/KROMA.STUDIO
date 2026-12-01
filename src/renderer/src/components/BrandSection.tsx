import { type ReactNode, useEffect, useRef, useState } from "react";
import { Film, ImagePlus, Play, Square, Type, X } from "lucide-react";
import { type Brand, type BrandClip, CARD_SECONDS, type Sponsor, type SponsorPlace, brandSeconds, exportedLength, newCard, sponsorTime } from "@shared/brand";
import { t } from "@shared/i18n";
import { mediaUrl } from "@shared/media";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cardEpisodeTitle, drawCard } from "@/lib/brand";
import { totalDuration, formatTime } from "@/lib/timeline";
import { useEditor } from "@/state/store";
import { Card, Row, Section, Segmented, SliderField, SwitchRow } from "./common";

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
	const has = Boolean(brand?.intro || brand?.outro || brand?.sponsors?.length);
	return (
		<Section title={t("Brand")} hint={t("Your intro, outro and sponsors, added to this video when it's exported. Your timeline stays only the content. Saved in channel presets, so every video can get them.")}>
			<Card>
				<SlotRow slot="intro" clip={brand?.intro} />
				{(brand?.sponsors ?? []).map((sponsor, i) => (
					<SponsorRow key={sponsor.id} sponsor={sponsor} n={i + 1} />
				))}
				<AddSponsor />
				<SlotRow slot="outro" clip={brand?.outro} />
				{has && <SwitchRow label={t("Add them to this video")} description={t("Off: this video is exported without its intro and outro (they stay saved).")} checked={!brand?.off} onChange={(on) => setBrand({ off: on ? undefined : true })} />}
			</Card>
			{has && !brand?.off && content > 0 && (
				<p className="px-0.5 text-xs text-muted-foreground tabular-nums">
					{t("Exported length: {total}", { total: formatTime(exportedLength(content, brand)) })}
					{" · "}
					{[
						brand?.intro && t("intro {time}", { time: formatTime(brandSeconds(brand.intro)) }),
						t("video {time}", { time: formatTime(content) }),
						brand?.sponsors?.length && t("sponsors {time}", { time: formatTime(brand.sponsors.reduce((sum, x) => sum + brandSeconds(x.clip), 0)) }),
						brand?.outro && t("outro {time}", { time: formatTime(brandSeconds(brand.outro)) }),
					]
						.filter(Boolean)
						.join(" + ")}
				</p>
			)}
		</Section>
	);
}

/** Picks a video file for a brand clip (copied into a cloud library like any video). */
async function pickVideo(): Promise<BrandClip | null> {
	const [media] = await window.kroma.openMedia();
	return media ? { kind: "video", path: media.path, name: media.name, duration: media.duration, hasAudio: media.hasAudio } : null;
}

function SlotRow({ slot, clip }: { slot: Slot; clip?: BrandClip }) {
	const label = slot === "intro" ? t("Intro") : t("Outro");
	const chooseVideo = async () => {
		const picked = await pickVideo();
		if (picked) setBrand({ [slot]: picked });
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
	const onSet = (next: BrandClip | undefined, history = true) => setBrand({ [slot]: next }, history);
	return clip.kind === "video" ? <VideoSlot label={label} clip={clip} onChange={() => void chooseVideo()} onRemove={() => onSet(undefined)} /> : <CardSlot label={label} card={clip} onSet={onSet} />;
}

function RemoveButton({ label, onRemove }: { label: string; onRemove: () => void }) {
	return (
		<Button variant="ghost" size="icon-xs" aria-label={t("Remove the {what}", { what: label.toLowerCase() })} title={t("Remove")} onClick={onRemove}>
			<X />
		</Button>
	);
}

function VideoSlot({ label, clip, onChange, onRemove, children }: { label: string; clip: Extract<BrandClip, { kind: "video" }>; onChange: () => void; onRemove: () => void; children?: ReactNode }) {
	const [playing, setPlaying] = useState(false);
	return (
		<div className="space-y-2 py-3">
			<div className="flex items-center gap-2">
				<span className="min-w-12 shrink-0 text-[13px] whitespace-nowrap">{label}</span>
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
				<RemoveButton label={label} onRemove={onRemove} />
			</div>
			{children}
			{/* biome-ignore lint/a11y/useMediaCaption: your own intro, played to check it */}
			{playing && <video src={mediaUrl(clip.path)} autoPlay controls onEnded={() => setPlaying(false)} className="aspect-video w-full rounded-md bg-black" />}
		</div>
	);
}

function CardSlot({ label, card, onSet, children }: { label: string; card: Extract<BrandClip, { kind: "card" }>; onSet: (next: BrandClip | undefined, history?: boolean) => void; children?: ReactNode }) {
	const set = (patch: Partial<typeof card>, history = true) => onSet({ ...card, ...patch }, history);
	const begin = () => useEditor.getState().checkpoint();
	return (
		<div className="space-y-2.5 py-3">
			<div className="flex items-center gap-2">
				<span className="min-w-0 flex-1 text-[13px]">
					{label} · <span className="text-muted-foreground">{t("Title card")}</span>
				</span>
				<RemoveButton label={label} onRemove={() => onSet(undefined)} />
			</div>
			{children}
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

const SPONSOR_PLACES: { value: SponsorPlace; label: string }[] = [
	{ value: "start", label: "After the intro" },
	{ value: "middle", label: "In the middle" },
	{ value: "end", label: "Before the outro" },
];

function setSponsor(id: string, patch: Partial<Sponsor> | null, history = true): void {
	useEditor.getState().update((p) => {
		const list = (p.brand?.sponsors ?? []).flatMap((x) => (x.id !== id ? [x] : patch ? [{ ...x, ...patch }] : []));
		const brand: Brand = { ...p.brand, sponsors: list.length ? list : undefined };
		if (!brand.sponsors) delete brand.sponsors;
		return { ...p, brand: Object.keys(brand).length ? brand : undefined };
	}, history);
}

/** "+ Add a sponsor": a video file or a sponsor's title card, playing in the middle by default. */
function AddSponsor() {
	const add = (clip: BrandClip) => {
		const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
		useEditor.getState().update((p) => ({ ...p, brand: { ...p.brand, sponsors: [...(p.brand?.sponsors ?? []), { id, clip, place: "middle" as const }] } }));
	};
	return (
		<Row
			stack
			label={t("Sponsors")}
			description={t("A sponsor's clip after the intro, in the middle of the video (between two lines, never cutting a sentence) or before the outro.")}
			control={
				<div className="grid grid-cols-2 gap-2">
					<Button
						variant="outline"
						size="sm"
						className="min-w-0"
						onClick={async () => {
							const clip = await pickVideo();
							if (clip) add(clip);
						}}
					>
						<Film /> {t("Add a sponsor video…")}
					</Button>
					<Button variant="outline" size="sm" className="min-w-0" onClick={() => add({ ...newCard(t("Sponsored by …")), episodeTitle: false, seconds: 4 } as BrandClip)}>
						<Type /> {t("Sponsor card")}
					</Button>
				</div>
			}
		/>
	);
}

/** One sponsor: its clip, and where it plays (with the moment, for one in the middle). */
function SponsorRow({ sponsor, n }: { sponsor: Sponsor; n: number }) {
	const cues = useEditor((s) => s.project.cues);
	const total = useEditor((s) => totalDuration(s.project.clips));
	const label = t("Sponsor {n}", { n });
	const place = (
		<div className="space-y-2">
			<Segmented label={t("Where it plays")} equalWidth value={sponsor.place} options={SPONSOR_PLACES.map((o) => ({ ...o, label: t(o.label) }))} onChange={(value) => setSponsor(sponsor.id, { place: value })} />
			{sponsor.place === "middle" && total > 0 && (
				<div className="flex flex-wrap items-center gap-2 text-xs">
					<span className="text-muted-foreground tabular-nums">{t("Plays at {time}, between two lines", { time: formatTime(sponsorTime(sponsor, cues, total)) })}</span>
					<Button variant="outline" size="xs" className="ml-auto" onClick={() => setSponsor(sponsor.id, { at: useEditor.getState().time })}>
						{t("Use the playhead")}
					</Button>
					<Button variant="ghost" size="xs" onClick={() => useEditor.getState().seek(sponsorTime(sponsor, cues, total))}>
						{t("Go there")}
					</Button>
				</div>
			)}
		</div>
	);
	const onSet = (clip: BrandClip | undefined, history = true) => setSponsor(sponsor.id, clip ? { clip } : null, history);
	return sponsor.clip.kind === "video" ? (
		<VideoSlot
			label={label}
			clip={sponsor.clip}
			onChange={async () => {
				const clip = await pickVideo();
				if (clip) onSet(clip);
			}}
			onRemove={() => onSet(undefined)}
		>
			{place}
		</VideoSlot>
	) : (
		<CardSlot label={label} card={sponsor.clip} onSet={onSet}>
			{place}
		</CardSlot>
	);
}