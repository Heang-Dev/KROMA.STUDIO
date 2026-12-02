import { useEffect, useRef, useState } from "react";
import { Crosshair, FolderOpen, ImageDown, ImageUp, Languages, Layers, Loader2, RectangleHorizontal, RectangleVertical, Sparkles } from "lucide-react";
import { hasWrongScript, languageOf } from "@shared/languages";
import { Slider } from "@/components/ui/slider";
import { formatTime } from "@/lib/timeline";
import { coverOriginalSubtitles } from "@/lib/objects";
import type { PostFormat } from "@shared/batch";
import { COVER_LABELS, COVER_SIZE, COVER_TEMPLATES, type CoverLabel, type CoverSettings, type CoverTemplate, isSeriesFolder } from "@shared/cover";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { coverText, drawCover } from "@/lib/coverRender";
import { type SeriesCover, coverBlurs, coverEpisode, coverFrame, coverImage, coverSettingsOf, coverTime, coverWords, makeCovers, remakeSeriesCovers, seriesCoverFor, setCover, stopSeriesCover, useForWholeSeries } from "@/lib/covers";
import { mediaUrl } from "@shared/media";
import { ensureFonts } from "@/lib/subtitleRender";
import { cn } from "@/lib/utils";
import { useEditor } from "@/state/store";
import { AppSelect, Card, Row, Section, Segmented } from "./common";
import { t } from "@shared/i18n";

const COLORS = ["#e11d48", "#f97316", "#facc15", "#22c55e", "#0ea5e9", "#7f22fe", "#111111"];
const SIZES: { value: PostFormat; label: string }[] = [
	{ value: "16:9", label: "16:9 · YouTube" },
	{ value: "9:16", label: "9:16 · TikTok" },
];

type Frame = ImageBitmap | null;

/** Draws a cover into a canvas (full size for the preview, small for the design tiles). */
/** The value, `ms` after it stops changing (so dragging doesn't load a frame for every step). */
function useDebounced<T>(value: T, ms: number): [T] {
	const [settled, setSettled] = useState(value);
	useEffect(() => {
		const timer = setTimeout(() => setSettled(value), ms);
		return () => clearTimeout(timer);
	}, [value, ms]);
	return [settled];
}

function useCoverCanvas(frame: Frame, width: number, height: number, settings: CoverSettings, label: string, title: string, blurs: ReturnType<typeof coverBlurs>) {
	const ref = useRef<HTMLCanvasElement>(null);
	const key = JSON.stringify([width, height, settings, label, title, blurs]);
	useEffect(() => {
		const c = ref.current;
		if (!c || !frame) return;
		c.width = width;
		c.height = height;
		drawCover(c.getContext("2d")!, frame, width, height, settings, coverText(settings, label, title), blurs);
		// key: everything that's drawn
	}, [frame, key]);
	return ref;
}

/**
 * Post → Cover: a thumbnail for the episode, with its number ("ភាគ ៥") and the series title on a frame of the video.
 * The preview is drawn exactly like the saved JPEG. Batch makes the same covers for a whole series.
 */
export function CoverSection() {
	const project = useEditor((s) => s.project);
	const projectPath = useEditor((s) => s.projectPath);
	const time = useEditor((s) => s.time);
	// The series' shared cover (its picture and design), when this episode's folder has one.
	const [series, setSeries] = useState<SeriesCover | null>(null);
	const [seriesVersion, setSeriesVersion] = useState(0);
	useEffect(() => {
		let live = true;
		void seriesCoverFor(projectPath).then((found) => live && setSeries(found));
		return () => {
			live = false;
		};
	}, [projectPath, seriesVersion]);
	const inSeries = isSeriesFolder(projectPath);
	const settings = coverSettingsOf(project, series);
	const words = coverWords(project, projectPath, series);
	const episode = coverEpisode(project, projectPath);
	const blurs = coverBlurs(project);
	const media = project.media.find((m) => m.id === project.clips[0]?.mediaId) ?? project.media[0];
	const [format, setFormat] = useState<PostFormat>("16:9");
	const [busy, setBusy] = useState<"" | "pick" | "save">("");
	const [frame, setFrame] = useState<Frame>(null);
	// The moment being dragged to (the preview follows it), until it's let go and kept.
	const [scrub, setScrub] = useState<number | null>(null);
	const [scrubbed] = useDebounced(scrub, 120);

	// The frame: the chosen moment (Kroma picks a good one the first time).
	useEffect(() => {
		if (!media) return;
		let cancelled = false;
		void (async () => {
			await ensureFonts();
			const image = series?.picture
				? await coverImage(useEditor.getState().project, projectPath, series).catch(() => null)
				: await coverFrame(media.path, scrubbed ?? (await coverTime().catch(() => 0))).catch(() => null);
			if (!cancelled) setFrame(image);
		})();
		return () => {
			cancelled = true;
		};
	}, [media?.path, settings.time, scrubbed, series?.picture]);

	// A title in another language (the Chinese series name) is translated once, here, unless one is typed.
	useEffect(() => {
		if (settings.title || !words.title || !hasWrongScript(words.title, languageOf(project.language).code)) return;
		let cancelled = false;
		void window.kroma.getSettings().then(async (view) => {
			if (view.translateTitles === false) return;
			const title = await window.kroma.translateTitle(words.title, languageOf(project.language).code).catch(() => "");
			if (title && !cancelled && !coverSettingsOf(useEditor.getState().project).title) setCover({ title }, false);
		});
		return () => {
			cancelled = true;
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [words.title, settings.title]);

	const size = COVER_SIZE[format];
	const preview = useCoverCanvas(frame, size.width, size.height, settings, words.label, words.title, blurs);

	if (!media)
		return (
			<Section title={t("Cover")} hint={t("A thumbnail with the episode number, for YouTube and the other platforms.")}>
				<p className="text-xs text-muted-foreground">{t("Add a video first.")}</p>
			</Section>
		);

	const pick = async () => {
		setBusy("pick");
		try {
			setCover({ time: await window.kroma.pickCoverTime(media.path, media.duration) });
		} finally {
			setBusy("");
		}
	};
	const hide = async () => {
		setBusy("pick");
		try {
			await coverOriginalSubtitles();
		} finally {
			setBusy("");
		}
	};
	const translate = async () => {
		const title = await window.kroma.translateTitle(settings.title || words.title, languageOf(project.language).code).catch(() => "");
		if (title) setCover({ title });
		else useEditor.getState().showToast(t("Couldn't translate the title. Check the translator in Settings."), "error");
	};
	const save = async () => {
		setBusy("save");
		try {
			if (series) {
				const n = await remakeSeriesCovers();
				useEditor.getState().showToast(t("Covers saved for {n} episodes", { n }), "info");
			} else await makeCovers(["16:9", "9:16"]);
		} finally {
			setBusy("");
		}
	};
	/** This episode's frame (or a picture you choose) and design become the whole series' cover. */
	const wholeSeries = async (choose: boolean) => {
		let picture: Uint8Array | undefined;
		if (choose) {
			const path = await window.kroma.pickImage();
			if (!path) return;
			const image = await createImageBitmap(await (await fetch(mediaUrl(path))).blob());
			const canvas = new OffscreenCanvas(image.width, image.height);
			canvas.getContext("2d")!.drawImage(image, 0, 0);
			picture = new Uint8Array(await (await canvas.convertToBlob({ type: "image/jpeg", quality: 0.92 })).arrayBuffer());
		}
		setBusy("save");
		try {
			const n = await useForWholeSeries(picture);
			setSeriesVersion((v) => v + 1);
			useEditor.getState().showToast(t("Every episode now uses this cover"), "info", t("Covers saved for {n} episodes", { n }));
		} finally {
			setBusy("");
		}
	};
	const stopSeries = async () => {
		await stopSeriesCover();
		setSeriesVersion((v) => v + 1);
	};
	const saved = (Object.entries(project.covers ?? {}) as [PostFormat, string][]).filter(([, path]) => path);

	return (
		<Section title={t("Cover")} hint={t("A thumbnail with the episode number and the series title. Batch can make them for a whole series.")}>
			<div className="@container space-y-3">
				{/* Preview */}
				<Card className="space-y-2.5 px-3 py-3 [&>*+*]:border-t-0">
					<Segmented label={t("Cover size")} equalWidth size="sm" value={format} options={SIZES} onChange={setFormat} />
					<div className={cn("relative mx-auto overflow-hidden rounded-md border bg-black", format === "9:16" ? "w-[56%] max-w-56" : "w-full")}>
						<canvas ref={preview} className={cn("block w-full", format === "9:16" ? "aspect-[9/16]" : "aspect-video")} aria-label={t("Cover preview")} />
						{!frame && (
							<span className="absolute inset-0 flex items-center justify-center text-muted-foreground">
								<Loader2 className="size-5 animate-spin" />
							</span>
						)}
						<span className="pointer-events-none absolute top-1.5 right-1.5 flex items-center gap-1 rounded-sm bg-black/60 px-1.5 py-0.5 text-[10px] text-white">
							{format === "9:16" ? <RectangleVertical className="size-3" /> : <RectangleHorizontal className="size-3" />}
							{size.width}×{size.height}
						</span>
					</div>
					{/* One cover for the whole series: the same picture and design, each episode with its own number. */}
					{inSeries && (
						<div className={cn("space-y-2 rounded-md border px-3 py-2.5 text-xs", series ? "border-primary/40 bg-primary/5" : "border-dashed")}>
							<p className="leading-snug text-muted-foreground">
								{series ? t("Series cover: every episode uses this picture and design, each with its own number.") : t("Give every episode in this series the same picture and design, each with its own number.")}
							</p>
							<div className="flex flex-wrap gap-1.5">
								{series ? (
									<>
										<Button variant="outline" size="xs" disabled={busy !== ""} onClick={() => void wholeSeries(true)}>
											<ImageUp /> {t("Choose a picture…")}
										</Button>
										<Button variant="ghost" size="xs" disabled={busy !== ""} onClick={() => void stopSeries()}>
											{t("Stop using the series cover")}
										</Button>
									</>
								) : (
									<>
										<Button size="xs" disabled={busy !== "" || !frame} onClick={() => void wholeSeries(false)}>
											<Layers /> {t("Use for the whole series")}
										</Button>
										<Button variant="outline" size="xs" disabled={busy !== ""} onClick={() => void wholeSeries(true)}>
											<ImageUp /> {t("Choose a picture…")}
										</Button>
									</>
								)}
							</div>
						</div>
					)}
					{!series?.picture && (
					<>
					<div className="grid grid-cols-1 gap-1.5 @[24rem]:grid-cols-2">
						<Button variant="outline" size="sm" disabled={busy !== ""} onClick={() => void pick()} title={t("Kroma picks a sharp, bright moment without subtitles")}>
							{busy === "pick" ? <Loader2 className="animate-spin" /> : <Sparkles />} {t("Auto-pick a frame")}
						</Button>
						<Button variant="outline" size="sm" onClick={() => setCover({ time })} title={t("Use the frame under the playhead")}>
							<Crosshair /> {t("Use the playhead")}
						</Button>
					</div>
					{/* Or choose the moment yourself: the preview follows while you drag. */}
					<div className="space-y-1.5 pt-1">
						<div className="flex items-center justify-between text-[11px] text-muted-foreground">
							<span>{t("Or drag to choose the frame")}</span>
							<span className="font-mono tabular-nums">{formatTime(scrub ?? settings.time ?? 0, true)}</span>
						</div>
						<Slider
							min={0}
							max={Math.max(0.1, media.duration - 0.1)}
							step={0.1}
							value={[scrub ?? settings.time ?? 0]}
							onValueChange={(v) => setScrub(v[0])}
							onValueCommit={(v) => {
								setScrub(null);
								setCover({ time: v[0] });
							}}
							aria-label={t("Cover frame")}
						/>
					</div>
					{blurs.length === 0 && (
						<p className="text-[11px] leading-relaxed text-muted-foreground">
							{t("Subtitles burned into the video show on the cover too.")}{" "}
							<button type="button" className="font-medium text-foreground underline-offset-2 hover:underline disabled:opacity-50" disabled={busy !== ""} onClick={() => void hide()}>
								{t("Hide original subtitles")}
							</button>{" "}
							{t("(on the video too)")}
						</p>
					)}
					</>
					)}
				</Card>

				{/* Design: each one drawn on this episode's frame */}
				<div className="space-y-1.5">
					<p className="px-0.5 text-[11px] text-muted-foreground">{t("Design")}</p>
					<div role="radiogroup" aria-label={t("Design")} className="grid grid-cols-2 gap-1.5 @[26rem]:grid-cols-4">
						{COVER_TEMPLATES.map((tpl) => (
							<DesignTile key={tpl.value} template={tpl.value} label={t(tpl.label)} description={t(tpl.description)} on={settings.template === tpl.value} frame={frame} settings={settings} words={words} blurs={blurs} />
						))}
					</div>
				</div>

				{/* Words */}
				<Card>
					<Row
						stack
						label={t("Episode")}
						description={settings.episode === undefined ? (episode === null ? t("No number in the name: type one.") : t("Read from the project's name.")) : undefined}
						control={
							<div className="flex flex-wrap gap-1.5">
								<Input
									type="number"
									min={0}
									aria-label={t("Episode number")}
									className="w-20 shrink-0"
									placeholder="–"
									value={episode ?? ""}
									onChange={(e) => setCover({ episode: e.target.value === "" ? undefined : Math.max(0, Number.parseInt(e.target.value, 10) || 0) })}
								/>
								<AppSelect<CoverLabel> label={t("Label")} className="min-w-32 flex-1" value={settings.label} options={COVER_LABELS.map((l) => ({ ...l, label: t(l.label) }))} onChange={(label) => setCover({ label })} />
								{settings.label === "custom" && <Input aria-label={t("Word before the number")} className="min-w-32 flex-1 basis-full" placeholder="វគ្គ, Episode…" value={settings.customWord ?? ""} onChange={(e) => setCover({ customWord: e.target.value }, false)} />}
							</div>
						}
					/>
					<Row
						stack
						label={t("Title")}
						description={settings.title ? undefined : t("The series folder's name, unless you type one.")}
						control={
							<div className="flex gap-1.5">
								<Input aria-label={t("Cover title")} lang="km" className="min-w-0 flex-1" placeholder={words.title || t("The series name")} value={settings.title ?? ""} onChange={(e) => setCover({ title: e.target.value }, false)} />
								<Button variant="outline" size="sm" className="shrink-0" onClick={() => void translate()} title={t("Translate the title")}>
									<Languages /> {t("Translate")}
								</Button>
							</div>
						}
					/>
					<Row
						stack
						label={t("Colour")}
						control={
							<div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label={t("Cover colour")}>
								{COLORS.map((c) => (
									<button
										key={c}
										type="button"
										role="radio"
										aria-checked={settings.color === c}
										aria-label={c}
										onClick={() => setCover({ color: c })}
										className={cn("size-7 rounded-full border border-foreground/20 ring-offset-2 ring-offset-background transition-transform outline-none focus-visible:ring-2 focus-visible:ring-ring", settings.color === c ? "ring-2 ring-foreground" : "hover:scale-110")}
										style={{ background: c }}
									/>
								))}
								<label className="relative flex size-7 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-dashed text-[10px] text-muted-foreground hover:text-foreground" title={t("Another colour")}>
									+
									<input type="color" aria-label={t("Another colour")} value={settings.color} onChange={(e) => setCover({ color: e.target.value })} className="absolute inset-0 cursor-pointer opacity-0" />
								</label>
							</div>
						}
					/>
				</Card>

				<div className="space-y-1.5">
					<Button className="w-full" disabled={busy !== "" || !frame} onClick={() => void save()}>
						{busy === "save" ? <Loader2 className="animate-spin" /> : <ImageDown />} {series ? t("Save covers for every episode") : t("Save covers")}
					</Button>
					<p className="px-0.5 text-[11px] leading-relaxed text-muted-foreground">{t("Both sizes, saved as JPEG next to this episode's exported videos.")}</p>
					{saved.length > 0 && (
						<div className="flex flex-wrap gap-1">
							{saved.map(([f, path]) => (
								<Button key={f} variant="ghost" size="xs" onClick={() => void window.kroma.showInFolder(path)}>
									<FolderOpen /> {t("{format} cover", { format: f })}
								</Button>
							))}
						</div>
					)}
				</div>
			</div>
		</Section>
	);
}

const TILE = { width: 320, height: 180 };

function DesignTile({ template, label, description, on, frame, settings, words, blurs }: { template: CoverTemplate; label: string; description: string; on: boolean; frame: Frame; settings: CoverSettings; words: { label: string; title: string }; blurs: ReturnType<typeof coverBlurs> }) {
	const ref = useCoverCanvas(frame, TILE.width, TILE.height, { ...settings, template }, words.label, words.title, blurs);
	return (
		<button
			type="button"
			role="radio"
			aria-checked={on}
			title={description}
			onClick={() => setCover({ template })}
			className={cn(
				"group flex min-w-0 flex-col overflow-hidden rounded-md border text-left transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
				on ? "border-primary ring-1 ring-primary" : "hover:border-foreground/30",
			)}
		>
			<canvas ref={ref} aria-hidden className="block aspect-video w-full bg-muted" />
			<span className={cn("truncate px-2 py-1 text-[11px]", on ? "font-medium text-foreground" : "text-muted-foreground group-hover:text-foreground")}>{label}</span>
		</button>
	);
}
