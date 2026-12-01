import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { Clapperboard, Film, ImagePlus, Megaphone, Pause, Play, Plus, RefreshCw, Sparkles, Trash2, Type } from "lucide-react";
import { type Brand, type BrandClip, CARD_SECONDS, FADE_SECONDS, type Sponsor, type SponsorPlace, brandParts, brandSeconds, exportedLength, newCard, sponsorTime, videoRange } from "@shared/brand";
import { t } from "@shared/i18n";
import { mediaUrl } from "@shared/media";
import { SUBTITLE_FONTS, type SubtitleFont } from "@shared/types";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { cardEpisodeTitle, drawCard, fadeAlpha } from "@/lib/brand";
import { errorText } from "@/lib/actions";
import { coverFrame } from "@/lib/covers";
import { formatTime, totalDuration } from "@/lib/timeline";
import { cn } from "@/lib/utils";
import { useEditor } from "@/state/store";
import { AppSelect, Card, Section, Segmented, SliderField, SwitchRow } from "./common";

// Style → Brand: your intro, sponsors and outro, added when the video is exported (shared/brand). A strip shows the
// whole video in order; clicking a part opens its editor below, with a live preview (a video plays its trimmed part
// at its volume, a title card plays with its fade). Saved with the look, so channel presets and Batch carry them.

type Slot = "intro" | "outro";
type CardClip = Extract<BrandClip, { kind: "card" }>;
type VideoClip = Extract<BrandClip, { kind: "video" }>;

/** A part of the exported video, in order. */
type Part = { key: string; role: "intro" | "outro" | "sponsor"; clip: BrandClip; sponsor?: Sponsor; n?: number } | { key: string; role: "video"; from: number; to: number };

const update = (fn: (brand: Brand) => Brand, history = true) =>
	useEditor.getState().update((p) => {
		const next = fn({ ...p.brand });
		for (const k of Object.keys(next) as (keyof Brand)[]) if (next[k] === undefined || (Array.isArray(next[k]) && !(next[k] as unknown[]).length)) delete next[k];
		return { ...p, brand: Object.keys(next).length ? next : undefined };
	}, history);

const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;

/** Picks a video file for a brand clip (copied into a cloud library like any video). */
async function pickVideo(): Promise<VideoClip | null> {
	let media: Awaited<ReturnType<typeof window.kroma.openMedia>>[number] | undefined;
	try {
		[media] = await window.kroma.openMedia();
	} catch (err) {
		useEditor.getState().showToast(t("Couldn't add that video"), "error", errorText(err));
		return null;
	}
	return media ? { kind: "video", path: media.path, name: media.name, duration: media.duration, hasAudio: media.hasAudio } : null;
}

/** A new title card for a role: the channel name carried over from another card. */
function cardFor(role: Part["role"], brand?: Brand): CardClip {
	const others = [brand?.intro, brand?.outro, ...(brand?.sponsors ?? []).map((s) => s.clip)].filter((c): c is CardClip => c?.kind === "card");
	const base = { ...newCard(others[0]?.text ?? ""), ...(others[0] ? { font: others[0].font, color: others[0].color, background: others[0].background, logo: others[0].logo } : {}) } as CardClip;
	if (role === "sponsor") return { ...base, text: t("Sponsored by …"), line2: "", episodeTitle: false, seconds: 4, logo: undefined };
	if (role === "outro") return { ...base, line2: t("Subscribe for the next episode"), episodeTitle: false };
	return base;
}

/** The exported video in order: your video is split where a sponsor plays in the middle (shared/brand). */
function partsOf(brand: Brand | undefined, total: number, cues: { start: number; end: number }[]): Part[] {
	const { intro, outro, sponsors } = brandParts({ ...brand, off: false });
	const numbered = new Map(sponsors.map((s, i) => [s.id, i + 1]));
	const sponsorPart = (s: Sponsor): Part => ({ key: s.id, role: "sponsor", clip: s.clip, sponsor: s, n: numbered.get(s.id) });
	const middle = sponsors
		.filter((s) => s.place === "middle")
		.map((s) => ({ s, time: total > 0 ? sponsorTime(s, cues, total) : 0 }))
		.sort((a, b) => a.time - b.time);
	const parts: Part[] = [];
	if (intro) parts.push({ key: "intro", role: "intro", clip: intro });
	parts.push(...sponsors.filter((s) => s.place === "start").map(sponsorPart));
	let from = 0;
	for (const { s, time } of middle) {
		if (time > from) parts.push({ key: `video-${from}`, role: "video", from, to: time });
		parts.push(sponsorPart(s));
		from = Math.max(from, time);
	}
	parts.push({ key: `video-${from}`, role: "video", from, to: Math.max(from, total) });
	parts.push(...sponsors.filter((s) => s.place === "end").map(sponsorPart));
	if (outro) parts.push({ key: "outro", role: "outro", clip: outro });
	return parts;
}

const roleName = (part: Part) => (part.role === "intro" ? t("Intro") : part.role === "outro" ? t("Outro") : part.role === "sponsor" ? t("Sponsor {n}", { n: part.n ?? 1 }) : t("Your video"));

export function BrandSection() {
	const brand = useEditor((s) => s.project.brand);
	const content = useEditor((s) => totalDuration(s.project.clips));
	const cues = useEditor((s) => s.project.cues);
	const parts = useMemo(() => partsOf(brand, content, cues), [brand, content, cues]);
	const [selected, setSelected] = useState<string | null>(null);
	const clipParts = parts.filter((p): p is Exclude<Part, { role: "video" }> => p.role !== "video");
	const current = clipParts.find((p) => p.key === selected) ?? clipParts[0];

	/** Adds an intro, outro or sponsor, as a video (picked) or a title card, and opens it. */
	const add = async (role: "intro" | "outro" | "sponsor", kind: "video" | "card") => {
		const clip = kind === "video" ? await pickVideo() : cardFor(role, useEditor.getState().project.brand);
		if (!clip) return;
		if (role === "sponsor") {
			const id = newId();
			update((b) => ({ ...b, sponsors: [...(b.sponsors ?? []), { id, clip, place: "middle" }] }));
			setSelected(id);
		} else {
			update((b) => ({ ...b, [role]: clip }));
			setSelected(role);
		}
	};

	return (
		<Section title={t("Brand")} hint={t("Your intro, sponsors and outro, added when this video is exported. Your timeline stays only the content. Saved in channel presets.")}>
			{!clipParts.length ? (
				<div className="space-y-3 rounded-lg border border-dashed p-3">
					<p className="text-xs leading-relaxed text-muted-foreground">{t("Start every video the same way, thank your sponsors, and end with what to watch next. Each part is a video of yours, or a title card Kroma makes.")}</p>
					<div className="grid gap-2">
						<AddButton role="intro" onAdd={add} wide />
						<AddButton role="sponsor" onAdd={add} wide />
						<AddButton role="outro" onAdd={add} wide />
					</div>
				</div>
			) : (
				<>
					<SequenceStrip parts={parts} selected={current?.key} onSelect={setSelected} brand={brand} content={content} onAdd={add} />
					{current && <PartEditor key={current.key} part={current} />}
					<Card>
						<SwitchRow label={t("Add them to this video")} description={t("Off: this video is exported without them (they stay saved).")} checked={!brand?.off} onChange={(on) => update((b) => ({ ...b, off: on ? undefined : true }))} />
						<SwitchRow label={t("Fade in and out")} description={t("A short fade into and out of every part, so the cuts feel smooth.")} checked={brand?.fade !== false} onChange={(on) => update((b) => ({ ...b, fade: on ? undefined : false }))} />
					</Card>
				</>
			)}
		</Section>
	);
}

const ROLE_ICON = { intro: Clapperboard, sponsor: Megaphone, outro: Sparkles };

/** "Add an intro / a sponsor / an outro": a video of yours, or a title card. */
function AddButton({ role, onAdd, wide }: { role: "intro" | "outro" | "sponsor"; onAdd: (role: "intro" | "outro" | "sponsor", kind: "video" | "card") => void; wide?: boolean }) {
	const Icon = ROLE_ICON[role];
	const label = role === "intro" ? t("Add an intro") : role === "outro" ? t("Add an outro") : t("Add a sponsor");
	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<Button variant="outline" size="sm" className={cn("justify-start", wide && "w-full")}>
					<Icon /> {label}
				</Button>
			</DropdownMenuTrigger>
			<DropdownMenuContent align="start" className="w-56">
				<DropdownMenuItem onClick={() => onAdd(role, "video")}>
					<Film /> {t("A video of mine…")}
				</DropdownMenuItem>
				<DropdownMenuItem onClick={() => onAdd(role, "card")}>
					<Type /> {t("A title card")}
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

/**
 * The exported video in order, each part with a picture and its length; click one to edit it. It wraps onto more
 * rows as parts are added, so it fits any panel width.
 */
function SequenceStrip({ parts, selected, onSelect, brand, content, onAdd }: { parts: Part[]; selected?: string; onSelect: (key: string) => void; brand?: Brand; content: number; onAdd: (role: "intro" | "outro" | "sponsor", kind: "video" | "card") => void }) {
	return (
		<div className="space-y-1.5">
			<div className="grid grid-cols-[repeat(auto-fill,minmax(76px,1fr))] gap-1.5" role="tablist" aria-label={t("Parts of the video")}>
				{parts.map((part) =>
					part.role === "video" ? (
						<div key={part.key} className="flex min-h-[88px] flex-col justify-between rounded-md border border-dashed bg-muted/30 px-2 py-1.5" title={t("Your video: the timeline")}>
							<Film className="size-3.5 text-muted-foreground" />
							<span className="text-[10.5px] leading-tight font-medium">{t("Your video")}</span>
							<span className="text-[10px] text-muted-foreground tabular-nums">{parts.filter((p) => p.role === "video").length > 1 ? `${formatTime(part.from)}–${formatTime(part.to)}` : formatTime(content)}</span>
						</div>
					) : (
						<button
							key={part.key}
							type="button"
							role="tab"
							aria-selected={selected === part.key}
							onClick={() => onSelect(part.key)}
							className={cn("flex min-w-0 flex-col overflow-hidden rounded-md border text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", selected === part.key ? "border-primary ring-1 ring-primary" : "hover:border-foreground/30", part.role === "sponsor" && "border-amber-400/60")}
						>
							<ClipThumb clip={part.clip} />
							<span className="truncate px-1.5 pt-1 text-[10.5px] font-medium">{roleName(part)}</span>
							<span className="px-1.5 pb-1 text-[10px] text-muted-foreground tabular-nums">{formatTime(brandSeconds(part.clip))}</span>
						</button>
					),
				)}
				<DropdownMenu>
					<DropdownMenuTrigger asChild>
						<button type="button" aria-label={t("Add a part")} title={t("Add a part")} className="flex min-h-[88px] flex-col items-center justify-center gap-1 rounded-md border border-dashed text-[10.5px] text-muted-foreground hover:border-foreground/40 hover:text-foreground">
							<Plus className="size-4" /> {t("Add")}
						</button>
					</DropdownMenuTrigger>
					<DropdownMenuContent align="end" className="w-60">
						{(["intro", "sponsor", "outro"] as const)
							.filter((role) => role === "sponsor" || !brand?.[role])
							.map((role, i) => (
								<div key={role}>
									{i > 0 && <DropdownMenuSeparator />}
									<DropdownMenuLabel className="text-xs text-muted-foreground">{role === "intro" ? t("Intro") : role === "outro" ? t("Outro") : t("Sponsor")}</DropdownMenuLabel>
									<DropdownMenuItem onClick={() => onAdd(role, "video")}>
										<Film /> {t("A video of mine…")}
									</DropdownMenuItem>
									<DropdownMenuItem onClick={() => onAdd(role, "card")}>
										<Type /> {t("A title card")}
									</DropdownMenuItem>
								</div>
							))}
					</DropdownMenuContent>
				</DropdownMenu>
			</div>
			{!brand?.off && content > 0 && <p className="text-[11px] text-muted-foreground tabular-nums">{t("Exported length: {total}", { total: formatTime(exportedLength(content, brand)) })}</p>}
		</div>
	);
}

/** A small picture of a brand clip: a frame of the video, or the card. */
function ClipThumb({ clip }: { clip: BrandClip }) {
	const ref = useRef<HTMLCanvasElement>(null);
	const title = useEditor((s) => cardEpisodeTitle(s.project));
	useEffect(() => {
		const canvas = ref.current;
		if (!canvas) return;
		const [W, H] = [160, 90];
		const dpr = window.devicePixelRatio || 1;
		canvas.width = W * dpr;
		canvas.height = H * dpr;
		const ctx = canvas.getContext("2d")!;
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		let cancelled = false;
		if (clip.kind === "card") void drawCard(ctx, W, H, clip, title);
		else {
			const { start, end } = videoRange(clip);
			void coverFrame(clip.path, Math.min(start + 1, (start + end) / 2))
				.then((frame) => {
					if (cancelled) return;
					const scale = Math.max(W / frame.width, H / frame.height);
					ctx.drawImage(frame, (W - frame.width * scale) / 2, (H - frame.height * scale) / 2, frame.width * scale, frame.height * scale);
				})
				.catch(() => undefined);
		}
		return () => {
			cancelled = true;
		};
	}, [clip, title]);
	return <canvas ref={ref} aria-hidden className="aspect-video w-full bg-black" />;
}

/** The selected part: its preview, then everything you can change about it. */
function PartEditor({ part }: { part: Exclude<Part, { role: "video" }> }) {
	const brand = useEditor((s) => s.project.brand);
	const set = (clip: BrandClip | undefined, history = true) => {
		if (part.role === "sponsor") update((b) => ({ ...b, sponsors: (b.sponsors ?? []).flatMap((s) => (s.id !== part.key ? [s] : clip ? [{ ...s, clip }] : [])) }), history);
		else update((b) => ({ ...b, [part.role as Slot]: clip }), history);
	};
	const replace = async (kind: "video" | "card") => {
		const clip = kind === "video" ? await pickVideo() : cardFor(part.role, brand);
		if (clip) set(clip);
	};
	return (
		<div className="@container overflow-hidden rounded-lg border bg-card/50">
			<div className="flex items-center gap-1 border-b py-1.5 pr-1.5 pl-3">
				<span className="min-w-0 flex-1 truncate text-[13px] font-medium">
					{roleName(part)} <span className="font-normal text-muted-foreground">· {part.clip.kind === "video" ? part.clip.name : t("Title card")}</span>
				</span>
				<DropdownMenu>
					<DropdownMenuTrigger asChild>
						<Button variant="ghost" size="xs" aria-label={t("Replace")} title={t("Replace")}>
							<RefreshCw /> <span className="hidden @[22rem]:inline">{t("Replace")}</span>
						</Button>
					</DropdownMenuTrigger>
					<DropdownMenuContent align="end" className="w-56">
						<DropdownMenuItem onClick={() => void replace("video")}>
							<Film /> {t("A video of mine…")}
						</DropdownMenuItem>
						<DropdownMenuItem onClick={() => void replace("card")}>
							<Type /> {t("A title card")}
						</DropdownMenuItem>
					</DropdownMenuContent>
				</DropdownMenu>
				<Button variant="ghost" size="icon-xs" aria-label={t("Remove {what}", { what: roleName(part) })} title={t("Remove")} onClick={() => set(undefined)}>
					<Trash2 />
				</Button>
			</div>
			<div className="space-y-3 p-3">
				<ClipPreview clip={part.clip} fade={brand?.fade !== false} />
				{part.role === "sponsor" && part.sponsor && <SponsorPlaceFields sponsor={part.sponsor} />}
				{part.clip.kind === "video" ? <VideoFields clip={part.clip} set={set} /> : <CardFields card={part.clip} set={set} />}
			</div>
		</div>
	);
}

/** Plays a brand clip as it will be exported: a video's trimmed part at its volume, a card with its fade. */
function ClipPreview({ clip, fade }: { clip: BrandClip; fade: boolean }) {
	const aspect = useEditor((s) => s.project.aspect);
	const title = useEditor((s) => cardEpisodeTitle(s.project));
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const videoRef = useRef<HTMLVideoElement>(null);
	const [playing, setPlaying] = useState(false);
	const [progress, setProgress] = useState(0);
	const seconds = brandSeconds(clip);
	const fadeSeconds = fade ? FADE_SECONDS : 0;
	const [W, H] = aspect === "9:16" ? [270, 480] : aspect === "1:1" ? [360, 360] : [480, 270];

	// A card: drawn still, or played frame by frame with its fade.
	useEffect(() => {
		if (clip.kind !== "card") return;
		const canvas = canvasRef.current;
		if (!canvas) return;
		const dpr = window.devicePixelRatio || 1;
		canvas.width = W * dpr;
		canvas.height = H * dpr;
		const ctx = canvas.getContext("2d")!;
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		if (!playing) {
			void drawCard(ctx, W, H, clip, title);
			return;
		}
		let frame = 0;
		const start = performance.now();
		const tick = () => {
			const t = (performance.now() - start) / 1000;
			if (t >= seconds) {
				setPlaying(false);
				setProgress(0);
				return;
			}
			setProgress(t / seconds);
			void drawCard(ctx, W, H, clip, title, fadeAlpha(t, seconds, fadeSeconds));
			frame = requestAnimationFrame(tick);
		};
		tick();
		return () => cancelAnimationFrame(frame);
	}, [clip, title, playing, W, H, seconds, fadeSeconds]);

	// A video: its volume follows the slider while it plays (the preview's loudest is the file's own; the export
	// can go up to 150%).
	const volume = clip.kind === "video" ? (clip.volume ?? 1) : 1;
	useEffect(() => {
		if (videoRef.current) videoRef.current.volume = Math.min(1, volume);
	}, [volume]);
	// From its trimmed start to its end: changing only the volume doesn't start it again.
	const range = clip.kind === "video" ? videoRange(clip) : null;
	const rangeStart = range?.start ?? 0;
	const rangeEnd = range?.end ?? 0;
	useEffect(() => {
		if (clip.kind !== "video") return;
		const video = videoRef.current;
		if (!video) return;
		const start = rangeStart;
		const end = rangeEnd;
		if (!playing) {
			video.pause();
			video.currentTime = start;
			setProgress(0);
			return;
		}
		video.currentTime = start;
		void video.play().catch(() => setPlaying(false));
		const watch = () => {
			setProgress((video.currentTime - start) / (end - start));
			if (video.currentTime >= end) {
				video.pause();
				setPlaying(false);
			}
		};
		video.addEventListener("timeupdate", watch);
		return () => video.removeEventListener("timeupdate", watch);
		// biome-ignore lint/correctness/useExhaustiveDependencies: the clip's start and end are what matter here
	}, [clip.kind, rangeStart, rangeEnd, playing]);

	return (
		<div className="space-y-1.5">
			<div className={cn("relative mx-auto overflow-hidden rounded-md bg-black", aspect === "9:16" ? "h-64 aspect-[9/16]" : aspect === "1:1" ? "h-56 aspect-square" : "aspect-video w-full")}>
				{clip.kind === "card" ? (
					<canvas ref={canvasRef} aria-hidden className="size-full" />
				) : (
					// biome-ignore lint/a11y/useMediaCaption: your own clip, played to check it
					<video ref={videoRef} src={mediaUrl(clip.path)} preload="metadata" className="size-full object-contain" onLoadedMetadata={(e) => (e.currentTarget.currentTime = videoRange(clip).start)} />
				)}
				{/* Clicking the picture plays or pauses it too. */}
				<button type="button" aria-hidden tabIndex={-1} onClick={() => setPlaying((p) => !p)} className="absolute inset-0" />
			</div>
			<div className="flex items-center gap-2 text-[11px] text-muted-foreground tabular-nums">
				<Button variant="outline" size="icon-xs" aria-label={playing ? t("Pause") : t("Play")} title={playing ? t("Pause") : t("Play the preview")} onClick={() => setPlaying((p) => !p)}>
					{playing ? <Pause /> : <Play />}
				</Button>
				<span className="h-1 flex-1 overflow-hidden rounded-full bg-muted">
					<span className="block h-full rounded-full bg-primary" style={{ width: `${Math.round(progress * 100)}%` }} />
				</span>
				{formatTime(seconds)}
			</div>
		</div>
	);
}

/** A video clip: which part of it plays, and how loud. */
function VideoFields({ clip, set }: { clip: VideoClip; set: (clip: BrandClip, history?: boolean) => void }) {
	const { start, end } = videoRange(clip);
	const begin = () => useEditor.getState().checkpoint();
	const trimmed = start > 0 || end < clip.duration;
	return (
		<div className="space-y-1">
			<SliderField label={t("Starts at")} value={start} min={0} max={Math.max(0, clip.duration - 0.5)} step={0.1} format={(v) => formatTime(v)} onStart={begin} onChange={(v) => set({ ...clip, trimStart: v, trimEnd: Math.max(end, v + 0.5) }, false)} />
			<SliderField label={t("Ends at")} value={end} min={0.5} max={clip.duration} step={0.1} format={(v) => formatTime(v)} onStart={begin} onChange={(v) => set({ ...clip, trimEnd: v, trimStart: Math.min(start, v - 0.5) }, false)} />
			{clip.hasAudio && <SliderField label={t("Volume")} value={clip.volume ?? 1} min={0} max={1.5} step={0.05} format={(v) => `${Math.round(v * 100)}%`} onStart={begin} onChange={(volume) => set({ ...clip, volume }, false)} />}
			{trimmed && (
				<Button variant="ghost" size="xs" onClick={() => set({ ...clip, trimStart: undefined, trimEnd: undefined })}>
					{t("Use the whole video")}
				</Button>
			)}
		</div>
	);
}

const FONT_OPTIONS = (Object.keys(SUBTITLE_FONTS) as SubtitleFont[]).map((value) => ({ value, label: SUBTITLE_FONTS[value].label, description: SUBTITLE_FONTS[value].description }));
const LOGO_SIZES: { value: NonNullable<CardClip["logoSize"]>; label: string }[] = [
	{ value: "small", label: "Small" },
	{ value: "medium", label: "Medium" },
	{ value: "large", label: "Large" },
];

/** A title card: its words, look, logo and length. */
function CardFields({ card, set }: { card: CardClip; set: (clip: BrandClip, history?: boolean) => void }) {
	const change = (patch: Partial<CardClip>, history = true) => set({ ...card, ...patch }, history);
	const begin = () => useEditor.getState().checkpoint();
	return (
		<div className="space-y-3">
			<Field label={t("Big line")}>
				<Input placeholder={t("Your channel's name, e.g. Kroma Drama")} value={card.text} onFocus={begin} onChange={(e) => change({ text: e.target.value }, false)} />
			</Field>
			<Field label={t("Second line")}>
				<Input placeholder={t("Optional, e.g. Subscribe for the next episode")} value={card.line2 ?? ""} onFocus={begin} onChange={(e) => change({ line2: e.target.value }, false)} />
			</Field>
			<SwitchRow label={t("Show this episode's title")} checked={card.episodeTitle} onChange={(episodeTitle) => change({ episodeTitle })} />
			<Field label={t("Font")}>
				<AppSelect label={t("Font")} className="w-full" value={card.font ?? "koulen"} options={FONT_OPTIONS} onChange={(font) => change({ font })} labelStyle={(f) => ({ fontFamily: `"${SUBTITLE_FONTS[f].family}"` })} />
			</Field>
			<div className="grid grid-cols-1 gap-2 @[22rem]:grid-cols-2">
				<ColorField label={t("Text colour")} value={card.color ?? "#ffffff"} onFocus={begin} onChange={(color) => change({ color }, false)} />
				<ColorField label={t("Background")} value={card.background} onFocus={begin} onChange={(background) => change({ background }, false)} />
			</div>
			<div className="flex flex-wrap items-center gap-2">
				<Button
					variant="outline"
					size="xs"
					onClick={async () => {
						const backgroundImage = await window.kroma.pickImage();
						if (backgroundImage) change({ backgroundImage });
					}}
				>
					<ImagePlus /> {card.backgroundImage ? t("Change the background picture…") : t("Background picture…")}
				</Button>
				{card.backgroundImage && (
					<Button variant="ghost" size="xs" onClick={() => change({ backgroundImage: undefined })}>
						{t("Plain colour")}
					</Button>
				)}
			</div>
			<Field label={t("Logo")}>
				<div className="flex flex-wrap items-center gap-2">
					<Button
						variant="outline"
						size="xs"
						onClick={async () => {
							const logo = await window.kroma.pickImage();
							if (logo) change({ logo });
						}}
					>
						<ImagePlus /> {card.logo ? t("Change the logo…") : t("Add a logo…")}
					</Button>
					{card.logo && (
						<>
							<Segmented label={t("Logo size")} size="sm" value={card.logoSize ?? "medium"} options={LOGO_SIZES.map((o) => ({ ...o, label: t(o.label) }))} onChange={(logoSize) => change({ logoSize })} />
							<Button variant="ghost" size="xs" onClick={() => change({ logo: undefined })}>
								{t("No logo")}
							</Button>
						</>
					)}
				</div>
			</Field>
			<SliderField label={t("Length")} value={brandSeconds(card)} min={CARD_SECONDS.min} max={CARD_SECONDS.max} step={0.5} format={(v) => `${v.toFixed(1)} s`} onStart={begin} onChange={(seconds) => change({ seconds }, false)} />
		</div>
	);
}

const SPONSOR_PLACES: { value: SponsorPlace; label: string }[] = [
	{ value: "start", label: "After the intro" },
	{ value: "middle", label: "In the middle" },
	{ value: "end", label: "Before the outro" },
];

/** Where a sponsor plays; one in the middle plays at a moment between two lines. */
function SponsorPlaceFields({ sponsor }: { sponsor: Sponsor }) {
	const cues = useEditor((s) => s.project.cues);
	const total = useEditor((s) => totalDuration(s.project.clips));
	const setPlace = (patch: Partial<Sponsor>) => update((b) => ({ ...b, sponsors: (b.sponsors ?? []).map((s) => (s.id === sponsor.id ? { ...s, ...patch } : s)) }));
	return (
		<div className="space-y-2 rounded-md border bg-muted/30 p-2.5">
			<Field label={t("Where it plays")}>
				<AppSelect label={t("Where it plays")} className="w-full" value={sponsor.place} options={SPONSOR_PLACES.map((o) => ({ ...o, label: t(o.label) }))} onChange={(place) => setPlace({ place })} />
			</Field>
			{sponsor.place === "middle" && total > 0 && (
				<>
					<SliderField label={t("At")} value={sponsor.at ?? total / 2} min={0} max={total} step={0.5} format={(v) => formatTime(v)} onStart={() => useEditor.getState().checkpoint()} onChange={(at) => update((b) => ({ ...b, sponsors: (b.sponsors ?? []).map((s) => (s.id === sponsor.id ? { ...s, at } : s)) }), false)} />
					<div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
						<span className="tabular-nums">{t("Plays at {time}, between two lines", { time: formatTime(sponsorTime(sponsor, cues, total)) })}</span>
						<span className="ml-auto flex gap-1">
							<Button variant="outline" size="xs" onClick={() => setPlace({ at: useEditor.getState().time })}>
								{t("Use the playhead")}
							</Button>
							<Button variant="ghost" size="xs" onClick={() => useEditor.getState().seek(sponsorTime(sponsor, cues, total))}>
								{t("Go there")}
							</Button>
						</span>
					</div>
				</>
			)}
		</div>
	);
}

function Field({ label, children }: { label: string; children: ReactNode }) {
	return (
		<div className="space-y-1.5">
			<p className="text-xs text-muted-foreground">{label}</p>
			{children}
		</div>
	);
}

function ColorField({ label, value, onChange, onFocus }: { label: string; value: string; onChange: (v: string) => void; onFocus: () => void }) {
	return (
		<label className="flex h-control items-center gap-2 rounded-md border px-2 text-xs">
			<input type="color" aria-label={label} value={value} onFocus={onFocus} onChange={(e) => onChange(e.target.value)} className="size-5 shrink-0 cursor-pointer rounded border-0 bg-transparent p-0" />
			<span className="truncate">{label}</span>
		</label>
	);
}
