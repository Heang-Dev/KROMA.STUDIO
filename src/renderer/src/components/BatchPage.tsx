import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { Ban, Check, ChevronDown, ImagePlus, ChevronRight, Circle, CircleAlert, Ellipsis, Minus, CircleCheck, Clock, ExternalLink, FileVideo, FolderOpen, ListChecks, Loader2, Play, RotateCcw, Send, Settings, Square, Trash2, X } from "lucide-react";
import { type BatchFilter, type BatchItem, type BatchOptions, type BatchStep, DEFAULT_PLATFORM_FORMAT, POST_FORMATS, type PostChoice, type PostFormat, STEP_LABEL, STEP_SHORT, type StepStatus, filterCounts, filterItems, groupByRun, nextStep, planSteps, runText, stepStatus } from "@shared/batch";
import type { DownloadCenterState } from "@shared/downloads";
import { t } from "@shared/i18n";
import { TARGET_LANGUAGES, languageOf, languageOfVoice } from "@shared/languages";
import { type ExportQuality, type KvsVoice, type PlatformCaption, type PostAccount, type Project, type PublishPlatform, isFreePostPlan } from "@shared/types";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { PLATFORM_NAMES, openProjectAt } from "@/lib/actions";
import { addToBatch, beginCoverDesign, clearFromBatch, endCoverDesign, exportBatchItemAgain, loadBatch, postBatchItems, readyState, removeFromBatch, retryBatchFrom, retryBatchItem, setBatchOptions, showBatchItem, startBatch, stopBatch, useBatch } from "@/lib/batch";
import { PRESET_OPTIONS } from "@/lib/stylePresets";
import { formatTime } from "@/lib/timeline";
import { cn } from "@/lib/utils";
import { type Panel, useEditor } from "@/state/store";
import { Input } from "@/components/ui/input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { LANGUAGES } from "./AIPanel";
import { EmptyState } from "@/components/empty/EmptyState";
import { Steps, type Step } from "@/components/Steps";
import { voiceChoices } from "./CharactersSection";
import { FormatPicker, ORDER, PaidPlanBadge, PostFields, connectedPlatforms, usageText, usePostProfile } from "./PostPanel";
import { SearchSelect } from "./SearchSelect";
import { AppSelect, Card, Group, IconButton, Row, Section, Segmented } from "./common";
import { PageHeader, PageSection } from "./PageHeader";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { ProjectThumb, Thumb, forgetProjectVideo, useProjectVideo } from "./Thumb";
import { VideoPreview } from "./VideoPreview";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CoverSection } from "./CoverSection";
import { useMyStyles } from "@/state/myStyles";
import { itemName, projectTitle } from "@shared/batch";
import { BatchPresetPicker } from "./ChannelPresets";
import { LookThumb, projectFrame } from "./LookThumb";
import { presetIdOf } from "@shared/channels";
import { useChannels } from "@/state/channels";
import { type Look, lookOf as seriesLookOf } from "@shared/look";

// Batch: pick several projects, run every step on them one after another (like the Download Center's queue), then
// choose per video where it's posted and in which format. Left: what to process and how. Right: the queue.

const QUALITY: { value: ExportQuality; label: string }[] = [
	{ value: "small", label: "Small" },
	{ value: "standard", label: "Standard" },
	{ value: "high", label: "High" },
];

export function BatchPage() {
	const view = useEditor((s) => s.view);
	const tab = view.name === "batch" ? (view.tab ?? "process") : "process";
	const items = useBatch((s) => s.state.items);
	useEffect(() => void loadBatch(), []);
	const ready = items.filter((i) => i.status === "done");
	const active = items.filter((i) => i.status !== "done").length;

	return (
		<div className="flex min-h-0 min-w-0 flex-1 flex-col bg-background">
			<PageHeader icon={<ListChecks />} title="Batch" description={t("Every step on several videos, one after another — then choose where each one is posted")} actions={tab === "ready" ? <ReadyActions items={ready} /> : undefined}>
				<Segmented
					label={t("Process or ready to post")}
					size="sm"
					value={tab}
					options={[
						{ value: "process", label: `${t("Process")}${active ? ` (${active})` : ""}` },
						{ value: "ready", label: `${t("Ready to post")}${ready.length ? ` (${ready.length})` : ""}` },
					]}
					onChange={(next) => useEditor.getState().openBatch(next)}
				/>
			</PageHeader>
			{tab === "process" ? (
				<div className="flex min-h-0 flex-1">
					<ProcessSetup />
					<div className="flex min-w-0 flex-1 flex-col">
						<Queue />
					</div>
				</div>
			) : (
				<ReadyToPost items={ready} />
			)}
		</div>
	);
}

// ── Process: what and how ──

function ProcessSetup() {
	const options = useBatch((s) => s.state.options);
	const items = useBatch((s) => s.state.items);
	const busy = useBatch((s) => s.busy);
	const stopping = useBatch((s) => s.stopping);
	const [picking, setPicking] = useState(false);
	const [clones, setClones] = useState<KvsVoice[]>([]);
	const [hasAi, setHasAi] = useState(true);
	useEffect(() => {
		void window.kroma.kvsVoices().then(setClones).catch(() => undefined);
		void window.kroma.getSettings().then((s) => setHasAi(s.hasGeminiKey || s.hasAnthropicKey));
	}, []);
	const myStyles = useMyStyles((s) => s.list);
	useEffect(() => void useMyStyles.getState().load(), []);
	const set = (patch: Partial<BatchOptions>) => setBatchOptions(patch);
	const lang = languageOf(options.language);
	const steps = planSteps(options);
	const toRun = items.filter((i) => i.status === "waiting" || i.status === "stopped").length;

	const addProjects = async () => {
		const paths = await window.kroma.pickBatchProjects();
		if (!paths.length) return;
		const added = addToBatch(paths);
		useEditor.getState().showToast(added ? (added === 1 ? t("Added {n} video", { n: added }) : t("Added {n} videos", { n: added })) : t("Those are already in the list"));
	};
	const setLanguage = (code: string) => {
		// An instant voice of the old language moves to the new language's first voice.
		const from = languageOfVoice(options.voiceId);
		set({ language: code, ...(from && from.code !== code ? { voiceId: languageOf(code).voices[0].id } : {}) });
	};

	return (
		<aside className="flex w-[420px] shrink-0 flex-col border-r bg-sidebar">
			<div className="@container min-h-0 flex-1 divide-y overflow-y-auto">
				<Section title={t("Videos to process")} hint={t("Projects from the Download Center, or any project file. They run one at a time, in order.")}>
					<div className="grid grid-cols-2 gap-2">
						<Button variant={picking ? "secondary" : "outline"} size="sm" className="min-w-0" onClick={() => setPicking((p) => !p)}>
							<FileVideo /> {t("Add from downloads")}
						</Button>
						<Button variant="outline" size="sm" className="min-w-0" onClick={() => void addProjects()}>
							<FolderOpen /> {t("Add projects…")}
						</Button>
					</div>
					{picking && <FromDownloads onClose={() => setPicking(false)} />}
				</Section>

				<Section title={t("Channel preset")} hint={t("Your saved setups. One click sets every step below, and copies the preset's look first.")}>
					<BatchPresetPicker />
				</Section>

				<Section title={t("Steps")} hint={t("The same for every video. Saved with each project after every step, so nothing is lost if one fails.")}>
					<Card>
						<LookStep options={options} set={set} />
						<StepRow label={t("Subtitles")} hint={t("The site's subtitles when the video has them, else speech to text.")} on={options.subtitles} onChange={(subtitles) => set({ subtitles })}>
							<Field label={t("Spoken language")}>
								<AppSelect label={t("Spoken language")} className="w-full" value={options.spokenLanguage} options={LANGUAGES.map((l) => ({ ...l, label: t(l.label) }))} onChange={(spokenLanguage) => set({ spokenLanguage })} />
							</Field>
						</StepRow>
						<StepRow label={t("Translate")} hint={t("Every line, with the translator in Settings → Translation.")} on={options.translate} onChange={(translate) => set({ translate })}>
							<Field label={t("Translate to")}>
								<AppSelect label={t("Translate to")} className="w-full" value={options.language} options={TARGET_LANGUAGES.map((l) => ({ value: l.code, label: t(l.name), description: l.native }))} onChange={setLanguage} />
							</Field>
						</StepRow>
						<StepRow label={t("Find characters")} hint={t("Who says each line, so each character can have a voice.")} on={options.characters} onChange={(characters) => set({ characters, ...(!characters && options.voice === "cast" ? { voice: "one" } : {}) })} />
						<StepRow label={t("Voice-over")} hint={t("Reads the translated lines aloud.")} on={options.voice !== "off"} onChange={(on) => set({ voice: on ? (options.characters ? "cast" : "one") : "off" })}>
							<Segmented
								label={t("Voices")}
								equalWidth
								value={options.voice === "off" ? "one" : options.voice}
								options={[
									{ value: "one", label: t("One voice") },
									{ value: "cast", label: t("Each character") },
								]}
								onChange={(voice) => set({ voice, ...(voice === "cast" ? { characters: true } : {}) })}
							/>
							<Field label={options.voice === "cast" ? t("Voice for lines with no character") : t("Voice")}>
								<SearchSelect label={t("Voice")} value={options.voiceId} onChange={(voiceId) => set({ voiceId })} options={voiceChoices(clones, lang)} searchPlaceholder={t("Find a voice (king, girl, narrator…)")} className="w-full" />
							</Field>
						</StepRow>
						{options.voice !== "off" && <StepRow label={t("Remove original voices")} hint={t("Keeps the music and effects under the voice-over (fast).")} on={options.removeVoices} onChange={(removeVoices) => set({ removeVoices })} />}
						<StepRow label={t("Hide original subtitles")} hint={t("Finds the Chinese subtitles burned into the video and blurs them, so only yours show.")} on={Boolean(options.hideSubtitles)} onChange={(hideSubtitles) => set({ hideSubtitles })} />
						<StepRow label={t("Subtitle style")} hint={t("Off keeps each project's own style.")} on={options.style !== "keep"} onChange={(on) => set({ style: on ? "classic" : "keep" })}>
							<AppSelect label={t("Subtitle style")} value={options.style === "keep" ? "classic" : options.style} options={[...myStyles.map((m) => ({ value: `my:${m.id}` as const, label: m.name, group: t("My styles") })), ...PRESET_OPTIONS.map((o) => ({ ...o, label: t(o.label), group: t(o.group) }))]} onChange={(style) => set({ style })} />
						</StepRow>
						<StepRow label={t("Export")} hint={t("Into the export folder: <playlist>/<name> (16x9).mp4")} on={options.formats.length > 0} onChange={(on) => set({ formats: on ? [...POST_FORMATS] : [] })}>
							<div className="flex gap-4">
								{POST_FORMATS.map((f) => (
									<label key={f} className="flex items-center gap-2 text-xs">
										<Checkbox checked={options.formats.includes(f)} onCheckedChange={(on) => set({ formats: POST_FORMATS.filter((x) => (x === f ? on === true : options.formats.includes(x))) })} aria-label={t("Export {format}", { format: f })} />
										{f} <span className="text-muted-foreground">{f === "16:9" ? "YouTube" : "TikTok, Reels"}</span>
									</label>
								))}
							</div>
							<Segmented label={t("Export size")} equalWidth value={options.quality === "fast" ? "standard" : options.quality} options={QUALITY.map((q) => ({ ...q, label: t(q.label) }))} onChange={(quality) => set({ quality })} />
						</StepRow>
						<StepRow label={t("Make covers")} hint={t("A thumbnail for each episode with its number (ភាគ ៥) and the series title, next to the exports. The design is each project's Post → Cover.")} on={Boolean(options.covers)} onChange={(covers) => set({ covers })} />
						<StepRow label={t("Write post text")} hint={hasAi ? t("Titles, text and hashtags for each platform.") : t("Needs an AI key (Settings → Translation).")} on={options.writePosts} onChange={(writePosts) => set({ writePosts })} />
					</Card>
					<p className="text-xs leading-relaxed text-muted-foreground">
						{steps.length ? t("{n} steps: {steps}. Then it waits in Ready to post.", { n: steps.length, steps: steps.map((s) => t(STEP_LABEL[s]).toLowerCase()).join(" → ") }) : t("Choose at least one step.")}
					</p>
				</Section>
			</div>

			<div className="shrink-0 space-y-2 border-t p-4">
				{busy === "process" ? (
					<Button className="w-full" variant="outline" disabled={stopping} onClick={stopBatch}>
						{stopping ? <Loader2 className="animate-spin" /> : <Square />} {stopping ? t("Stopping…") : t("Stop")}
					</Button>
				) : (
					<Button className="w-full" disabled={!toRun || !steps.length || busy !== null} onClick={startBatch}>
						<Play /> {toRun ? (toRun === 1 ? t("Process {n} video", { n: toRun }) : t("Process {n} videos", { n: toRun })) : t("Process videos")}
					</Button>
				)}
			</div>
		</aside>
	);
}

/** A step in the Style panel's layout: its name and a line of help, the switch on the right; its options under it while on. */
function StepRow({ label, hint, on, onChange, children }: { label: string; hint?: string; on: boolean; onChange: (on: boolean) => void; children?: ReactNode }) {
	return (
		<div>
			<Row label={label} description={hint} control={<Switch checked={on} onCheckedChange={onChange} aria-label={label} />} />
			{on && children && <div className="space-y-2.5 pb-3">{children}</div>}
		</div>
	);
}

/** Batch → "Copy the look from…": one project's look (shared/look) goes onto each video first. */
function LookStep({ options, set }: { options: BatchOptions; set: (patch: Partial<BatchOptions>) => void }) {
	const openPath = useEditor((s) => s.projectPath);
	const choose = async () => {
		const path = await window.kroma.pickLookProject(options.lookFrom || openPath || undefined);
		if (path) set({ look: true, lookFrom: path });
	};
	const presetId = presetIdOf(options.lookFrom);
	const preset = useChannels((s) => s.list.find((p) => p.id === presetId));
	const name = presetId ? (preset ? t("Preset: {name}", { name: preset.name }) : t("A deleted preset")) : options.lookFrom ? projectTitle(options.lookFrom) : "";
	// A picture of the look that will be copied: the preset's, or the chosen project's drawn on its own video.
	const [projectLook, setProjectLook] = useState<{ look: Look; frame: ReturnType<typeof projectFrame> } | null>(null);
	useEffect(() => {
		setProjectLook(null);
		if (!options.look || !options.lookFrom || presetId) return;
		let cancelled = false;
		void window.kroma
			.readProject(options.lookFrom)
			.then((p) => !cancelled && setProjectLook({ look: seriesLookOf(p), frame: projectFrame(p) }))
			.catch(() => undefined);
		return () => {
			cancelled = true;
		};
	}, [options.look, options.lookFrom, presetId]);
	return (
		<StepRow
			label={t("Copy the look from…")}
			hint={t("First gives every video one project's subtitle style, whole-video logos and blur boxes, cover design, format, language and voice-over setup.")}
			on={Boolean(options.look)}
			onChange={(look) => {
				// On: the open project, when it's saved, until you choose another.
				if (look && !options.lookFrom && !openPath) void choose();
				else set({ look, ...(look && !options.lookFrom && openPath ? { lookFrom: openPath } : {}) });
			}}
		>
			<Field label={presetId ? t("Preset with the look") : t("Project with the look")}>
				{(preset || projectLook) && (
					<div className="mb-2 flex justify-center rounded-md bg-black/40 p-1.5">
						<LookThumb look={preset?.look ?? projectLook?.look} src={preset?.thumb} frame={projectLook?.frame} className={(preset?.look ?? projectLook?.look)?.aspect === "16:9" ? "w-full" : "h-40"} />
					</div>
				)}
				<div className="flex min-w-0 items-center gap-2">
					<span className={cn("flex h-control min-w-0 flex-1 items-center truncate rounded-md border px-2.5 text-[13px]", !name && "text-muted-foreground")} title={options.lookFrom}>
						{name || t("No project chosen")}
					</span>
					<Button variant="outline" size="sm" onClick={() => void choose()}>
						<FolderOpen /> {t("Choose…")}
					</Button>
				</div>
			</Field>
		</StepRow>
	);
}

/** A small label over a full-width control. */
function Field({ label, children }: { label: string; children: ReactNode }) {
	return (
		<div className="space-y-1.5">
			<p className="text-xs text-muted-foreground">{label}</p>
			{children}
		</div>
	);
}

/** The Download Center's finished projects, to tick and add. */
function FromDownloads({ onClose }: { onClose: () => void }) {
	const [center, setCenter] = useState<DownloadCenterState | null>(null);
	const [picked, setPicked] = useState<Set<string>>(new Set());
	const inBatch = useBatch((s) => s.state.items);
	useEffect(() => {
		void window.kroma.downloadState().then(setCenter);
		return window.kroma.onDownloads(setCenter);
	}, []);
	const have = useMemo(() => new Set(inBatch.map((i) => i.projectPath)), [inBatch]);
	const usable = (center?.items ?? []).filter((i) => (i.status === "done" || i.status === "skipped") && i.projectPath);
	const fresh = usable.filter((i) => !have.has(i.projectPath!));
	const set = (path: string, on: boolean) =>
		setPicked((current) => {
			const next = new Set(current);
			if (on) next.add(path);
			else next.delete(path);
			return next;
		});
	const add = () => {
		const added = addToBatch([...picked]);
		useEditor.getState().showToast(added === 1 ? t("Added {n} video", { n: added }) : t("Added {n} videos", { n: added }));
		setPicked(new Set());
		onClose();
	};
	return (
		<PageSection
			title={t("From the Download Center")}
			description={center ? `${usable.length === 1 ? t("{n} project", { n: 1 }) : t("{n} projects", { n: usable.length })} · ${t("{n} picked", { n: picked.size })}` : t("Loading…")}
			action={
				<div className="flex gap-0.5">
					{fresh.length > 1 && (
						<>
							<Button variant="ghost" size="xs" onClick={() => setPicked(new Set(fresh.map((i) => i.projectPath!)))}>
								{t("All")}
							</Button>
							<Button variant="ghost" size="xs" onClick={() => setPicked(new Set())}>
								{t("None")}
							</Button>
						</>
					)}
					<IconButton label={t("Close")} size="icon-xs" onClick={onClose}>
						<X />
					</IconButton>
				</div>
			}
		>
			{center && !usable.length ? (
				<EmptyState scene="download" compact fill={false} title={t("No finished downloads yet")} description={t("Videos you download or import in the Download Center show up here once their project is made.")} />
			) : (
				<Card className="max-h-72 overflow-y-auto px-0">
					{usable.map((i) => {
						const added = have.has(i.projectPath!);
						return (
							<label key={i.id} className={cn("flex items-center gap-2.5 px-3 py-1.5", added ? "opacity-60" : "cursor-pointer hover:bg-foreground/5")} title={i.projectPath}>
								<Checkbox checked={added || picked.has(i.projectPath!)} disabled={added} onCheckedChange={(on) => set(i.projectPath!, on === true)} aria-label={i.title} />
								<Thumb file={i.mediaPath} url={i.thumbnail} siteFirst at={i.duration ? Math.min(60, Math.max(3, i.duration * 0.2)) : undefined} className="aspect-video w-14" />
								<span className="min-w-0 flex-1 truncate text-xs">{i.title}</span>
								{added ? <span className="shrink-0 text-[10px] text-muted-foreground">{t("In the list")}</span> : <span className="max-w-28 shrink-0 truncate text-[11px] text-muted-foreground">{t(i.group)}</span>}
							</label>
						);
					})}
				</Card>
			)}
			<Button size="sm" className={cn("w-full", center && !usable.length && "hidden")} disabled={!picked.size} onClick={add}>
				{picked.size ? t("Add {n} to the list", { n: picked.size }) : t("Add to the list")}
			</Button>
		</PageSection>
	);
}

// ── Process: the list (every job, its steps, and its history) ──

const FILTERS: { value: BatchFilter; label: string }[] = [
	{ value: "all", label: "All" },
	{ value: "running", label: "Running" },
	{ value: "waiting", label: "Waiting" },
	{ value: "failed", label: "Failed" },
	{ value: "ready", label: "Ready to post" },
	{ value: "posted", label: "Posted" },
];

/** The panel a step is fixed by hand in. */
const STEP_PANEL: Record<BatchStep, Panel> = { look: "style", subtitles: "ai", translate: "ai", characters: "voice", removeVoices: "voice", voice: "voice", hideSubtitles: "objects", style: "style", covers: "post", "export-16:9": "post", "export-9:16": "post", posts: "post" };

/** Opens the project in the editor, on the panel of the step to look at. */
async function openAtStep(item: BatchItem, step: BatchStep | null): Promise<void> {
	if (!(await openProjectAt(item.projectPath))) return;
	if (step) useEditor.getState().setPanel(STEP_PANEL[step]);
}

/** "Today 15:20", "Yesterday 09:05", "Nov 20 15:20" */
function runLabel(at: number): string {
	if (!at) return t("Earlier");
	const d = new Date(at);
	const time = d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
	const day = new Date();
	day.setHours(0, 0, 0, 0);
	if (at >= day.getTime()) return t("Today {time}", { time });
	if (at >= day.getTime() - 86_400_000) return t("Yesterday {time}", { time });
	return `${d.toLocaleDateString(undefined, { month: "short", day: "numeric" })} ${time}`;
}

/** The steps a row shows: the ones chosen for its run (or that would run, before it starts), never the others. */
const chosenSteps = (item: BatchItem, planned: BatchStep[]): BatchStep[] => (item.steps.length ? item.steps : planned);

/**
 * Rows: narrow → title, status and actions on top, the steps across the full width under them; wide (the list ≥ 64rem)
 * → one line: Video | Steps | Status | actions.
 */
const ROW_GRID = "grid grid-cols-[minmax(0,1fr)_auto_auto] gap-x-3 gap-y-2.5 px-4 @5xl/queue:grid-cols-[minmax(14rem,19rem)_minmax(0,1fr)_10.5rem_auto]";

/** What the list shows, with counts: the same tab group as the Style panel's choices (Segmented). */
function FilterTabs({ value, counts, onChange }: { value: BatchFilter; counts: Record<BatchFilter, number>; onChange: (v: BatchFilter) => void }) {
	return (
		<div role="radiogroup" aria-label={t("Show")} className="flex h-control max-w-full min-w-0 items-center overflow-x-auto rounded-md border bg-background/50 p-0.5 [scrollbar-width:none]">
			{FILTERS.map((f) => {
				const active = f.value === value;
				const alert = f.value === "failed" && counts.failed > 0;
				return (
					<button
						key={f.value}
						type="button"
						role="radio"
						aria-checked={active}
						onClick={() => onChange(f.value)}
						className={cn(
							"flex h-full shrink-0 items-center gap-1.5 rounded-sm px-2.5 text-xs whitespace-nowrap transition-colors outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50",
							active ? "bg-accent font-medium text-accent-foreground" : "text-muted-foreground hover:text-foreground",
							alert && !active && "text-destructive",
						)}
					>
						{t(f.label)}
						<span className={cn("rounded-sm px-1 text-[10px] tabular-nums", active ? "bg-background/70" : "bg-muted", alert && "bg-destructive/10 text-destructive")}>{counts[f.value]}</span>
					</button>
				);
			})}
		</div>
	);
}

function Queue() {
	const items = useBatch((s) => s.state.items);
	const runs = useBatch((s) => s.state.runs);
	const options = useBatch((s) => s.state.options);
	const selected = useBatch((s) => s.selected);
	const busy = useBatch((s) => s.busy);
	const [filter, setFilter] = useState<BatchFilter>("all");
	const [search, setSearch] = useState("");
	const [closed, setClosed] = useState<Set<string>>(new Set());
	const counts = filterCounts(items);
	const shown = filterItems(items, filter, search);
	const groups = groupByRun(shown, runs);
	const open = items.find((i) => i.id === selected);
	const planned = planSteps(options);
	const failed = items.filter((i) => i.status === "failed");
	const stopped = items.some((i) => i.status === "stopped");
	const finished = items.some((i) => i.status === "done" || i.status === "failed");
	const toggle = (key: string) =>
		setClosed((c) => {
			const next = new Set(c);
			if (next.has(key)) next.delete(key);
			else next.add(key);
			return next;
		});

	if (!items.length) {
		return (
			<EmptyState
				scene="queue"
				title={t("Nothing to process")}
				description={t("Add videos on the left, choose the steps, and press Process. Each video goes through its steps, one video after another, and waits in Ready to post. Every run stays here.")}
			/>
		);
	}
	// Runs are numbered in the order they started, so two in the same minute never read the same.
	const runNumber = (id: string) => [...(runs ?? [])].sort((a, b) => a.at - b.at).findIndex((r) => r.id === id) + 1;
	// Every run gets its header (when it ran, and how it went); the counts per status are on the tabs.
	const headers = groups.length > 0;
	return (
		<div className="flex min-h-0 flex-1">
			<div className="@container/queue flex min-w-0 flex-1 flex-col">
				{/* One bar: what to show (with counts, like the Style panel's choices), search, and the actions. */}
				<div className="flex shrink-0 flex-wrap items-center gap-2 border-b px-4 py-2.5">
					<FilterTabs value={filter} counts={counts} onChange={setFilter} />
					{/* Search and actions stay together: when the bar is narrow they move under the tabs as one group. */}
					<div className="ml-auto flex min-w-0 items-center gap-2">
					<Input aria-label={t("Search videos")} placeholder={t("Search videos")} className="h-control w-40 min-w-0 text-xs" value={search} onChange={(e) => setSearch(e.target.value)} />
					{stopped && !busy && (
						<Button variant="outline" size="sm" onClick={startBatch}>
							<Play /> {t("Resume")}
						</Button>
					)}
					{failed.length > 0 && (
						<Button variant="outline" size="sm" disabled={busy === "post"} onClick={() => failed.forEach((i) => retryBatchItem(i.id))}>
							<RotateCcw /> {t("Retry failed")}
						</Button>
					)}
					{finished && (
						<Button variant="ghost" size="sm" title={t("Removes finished and failed videos from the list (the projects and exports stay)")} onClick={() => clearFromBatch("finished")}>
							{t("Clear finished")}
						</Button>
					)}
					</div>
				</div>
				<div className="min-h-0 flex-1 overflow-x-hidden overflow-y-auto" role="list" aria-label={t("Videos in Batch")}>
					{/* Column names, only when the columns are side by side. */}
					<div className={cn(ROW_GRID, "sticky top-0 z-10 hidden h-8 items-center border-b bg-background text-[11px] text-muted-foreground @5xl/queue:grid")} aria-hidden>
						<span>{t("Video")}</span>
						<span>{t("Steps")}</span>
						<span>{t("Status")}</span>
						<span />
					</div>
					{!shown.length && <EmptyState compact fill={false} scene="search" title={t("No video matches")} description={t("Try another word, or show All.")} />}
					{groups.map(({ run, items: rows }) => {
						const key = run?.id ?? "new";
						const isClosed = headers && closed.has(key);
						return (
							<section key={key} aria-label={run ? runLabel(run.at) : t("Not started")}>
								{headers && (
									<button type="button" className="flex h-8 w-full min-w-0 items-center gap-1.5 border-b bg-muted/40 px-3 text-left text-xs" aria-expanded={!isClosed} onClick={() => toggle(key)}>
										{isClosed ? <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" /> : <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" />}
										<span className="shrink-0 font-medium">{run ? `${runNumber(run.id) ? `${t("Run {n}", { n: runNumber(run.id) })} · ` : ""}${runLabel(run.at)}` : t("Not started")}</span>
										<span className="truncate text-muted-foreground tabular-nums">· {runText(rows)}</span>
									</button>
								)}
								{!isClosed && rows.map((item) => <QueueRow key={item.id} item={item} selected={item.id === selected} steps={chosenSteps(item, planned)} />)}
							</section>
						);
					})}
				</div>
			</div>
			<Details item={open} />
		</div>
	);
}

function StatusIcon({ status }: { status: BatchItem["status"] }) {
	const icon = {
		waiting: <Clock className="text-muted-foreground" />,
		running: <Loader2 className="animate-spin text-primary" />,
		done: <CircleCheck className="text-success" />,
		failed: <CircleAlert className="text-destructive" />,
		stopped: <Ban className="text-muted-foreground" />,
	}[status];
	return <span className="flex size-3.5 shrink-0 items-center justify-center [&_svg]:size-3.5">{icon}</span>;
}

const STEP_STATUS_TEXT: Record<StepStatus, string> = { done: "done", running: "running", failed: "failed", waiting: "waiting", skipped: "not chosen" };

function StepIcon({ status }: { status: StepStatus }) {
	return {
		done: <Check className="size-3 text-success" strokeWidth={3} />,
		running: <Loader2 className="size-3 animate-spin text-primary" />,
		failed: <X className="size-3 text-destructive" strokeWidth={3} />,
		waiting: <Circle className="size-2.5 text-muted-foreground" />,
		skipped: <Minus className="size-3 text-muted-foreground/40" />,
	}[status];
}

/** A video's chosen steps for the shared step track: ✓ done, spinner running, ✗ failed (click: run again from there). */
/** Names short enough that a row's whole track fits on one line (the full names are in the hover text). */
const ROW_LABEL: Record<BatchStep, string> = {
	look: "Look",
	subtitles: "Subtitles",
	translate: "Translate",
	characters: "Cast",
	removeVoices: "Clean",
	voice: "Voice",
	hideSubtitles: "Hide",
	style: "Style",
	covers: "Covers",
	"export-16:9": "16:9",
	"export-9:16": "9:16",
	posts: "Text",
};

function trackSteps(item: BatchItem, steps: BatchStep[], describe = false, fullNames = describe): Step[] {
	const next = nextStep({ steps, done: item.done });
	return steps.map((step) => {
		const status = stepStatus(item, step, steps);
		const entry = item.log?.[step];
		const time = entry?.end && entry.start ? took(entry.end - entry.start) : "";
		const why = status === "failed" ? (item.error ?? entry?.message) : entry?.message;
		const tip = `${t(STEP_SHORT[step])}: ${t(STEP_STATUS_TEXT[status])}${time ? ` · ${time}` : ""}${why ? `\n${why.replace(/^\/Users\/[^/]+/, "~")}` : ""}${status === "failed" ? `\n${t("Click to run it again from this step.")}` : ""}`;
		// A stopped video's next step is where it carries on: ringed like the current one.
		const shown: Step["status"] = status === "waiting" && item.status === "stopped" && step === next ? "current" : status === "skipped" ? "waiting" : status;
		return {
			key: step,
			label: fullNames ? t(STEP_SHORT[step]) : t(ROW_LABEL[step]),
			status: shown,
			title: tip,
			description: describe ? (status === "done" ? time || t("done") : status === "running" ? t("running…") : status === "failed" ? t("failed") : t("waiting")) : undefined,
			onClick: status === "failed" ? () => retryBatchFrom(item.id, step) : undefined,
		};
	});
}

/** When the video started and how long its steps took (so far). */
/**
 * How long a video's work took (its steps added up, not the time from its first step to its last: a retry hours later
 * isn't work) and when it last ran.
 */
function timing(item: BatchItem): { took: number; at: number } | null {
	const logs = Object.values(item.log ?? {}).filter(Boolean) as { start: number; end?: number; status: string }[];
	if (!logs.length) return null;
	const took = logs.reduce((sum, l) => sum + Math.max(0, (l.end ?? (l.status === "running" ? Date.now() : l.start)) - l.start), 0);
	return { took, at: Math.max(...logs.map((l) => l.end ?? l.start)) };
}

function QueueRow({ item, selected, steps }: { item: BatchItem; selected: boolean; steps: BatchStep[] }) {
	const video = useProjectVideo(item.projectPath);
	const busy = useBatch((s) => s.busy);
	const task = useEditor((s) => (item.status === "running" ? Object.values(s.tasks).filter((t) => t.status === "running").pop() : undefined));
	const [, tick] = useState(0);
	useEffect(() => {
		if (item.status !== "running") return;
		const timer = setInterval(() => tick((n) => n + 1), 1000);
		return () => clearInterval(timer);
	}, [item.status]);
	const at = item.status === "failed" || item.status === "stopped" ? nextStep(item) : null;
	const pct = task && task.progress >= 0 ? ` ${Math.round(task.progress * 100)}%` : "";
	const status = {
		waiting: item.done.length ? t("Waiting · resumes") : t("Waiting"),
		running: `${item.current ? t(STEP_LABEL[item.current]) : t("Running")}${pct}`,
		failed: at ? t("Failed at {step}", { step: t(STEP_SHORT[at]) }) : t("Failed at opening"),
		stopped: at ? t("Stopped at {step}", { step: t(STEP_SHORT[at]) }) : t("Stopped"),
		done: item.posted ? t("Posted") : t("Ready to post"),
	}[item.status];
	const timed = timing(item);
	const exports = POST_FORMATS.filter((f) => item.exports?.[f]);
	return (
		<div
			role="listitem"
			className={cn(ROW_GRID, "cursor-pointer items-start border-b py-3 hover:bg-foreground/[0.03]", selected && "bg-accent/60 hover:bg-accent/60")}
			onClick={() => showBatchItem(selected ? null : item.id)}
			aria-selected={selected}
		>
			<div className="flex min-w-0 items-start gap-2.5">
				{/* As tall as the row (its steps): 112 × 63. */}
				<ProjectThumb projectPath={item.projectPath} className="aspect-video w-28" />
				<div className="min-w-0 flex-1">
					<p lang={video.titleTranslated ? "km" : undefined} className="line-clamp-2 text-[13px] leading-snug font-medium" title={video.titleTranslated ? `${video.titleTranslated}\n${item.title}` : item.title}>
						{video.titleTranslated || itemName(item)}
					</p>
					<p className="truncate text-[11px] text-muted-foreground" title={item.projectPath}>
						{t(item.group)}
					</p>
				</div>
			</div>
			<div className="col-span-3 row-start-2 min-w-0 @5xl/queue:col-span-1 @5xl/queue:col-start-2 @5xl/queue:row-start-1">
				<Steps variant="stacked" size="sm" className="-mx-2" steps={trackSteps(item, steps, true, false)} />
			</div>
			<div className="max-w-48 min-w-0 space-y-1 @5xl/queue:max-w-none" title={item.status === "failed" ? item.error : undefined}>
				{/* The state as a badge (green ready, red failed, blue running), then how long it took and when. */}
				<span
					className={cn(
						"inline-flex max-w-full min-w-0 items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium",
						item.status === "failed" && "border-destructive/30 bg-destructive/10 text-destructive",
						item.status === "done" && "border-success/30 bg-success/10 text-success",
						item.status === "running" && "border-primary/30 bg-primary/10 text-primary",
						(item.status === "waiting" || item.status === "stopped") && "border-border bg-muted/40 text-muted-foreground",
					)}
				>
					<StatusIcon status={item.status} />
					<span className="truncate">{status}</span>
				</span>
				<p className="flex min-w-0 flex-wrap items-center gap-x-1.5 px-0.5 text-[11px] text-muted-foreground tabular-nums">
					{timed ? (
						<>
							<span className="whitespace-nowrap">{took(timed.took)}</span>
							<span aria-hidden>·</span>
							<span className="whitespace-nowrap">{new Date(timed.at).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })}</span>
						</>
					) : (
						<span>{t("Not started")}</span>
					)}
					{item.status === "failed" && (
						<button type="button" className="whitespace-nowrap font-medium text-destructive underline-offset-2 hover:underline" onClick={(e) => { e.stopPropagation(); showBatchItem(item.id); }}>
							{t("See why")}
						</button>
					)}
				</p>
			</div>
			<div onClick={(e) => e.stopPropagation()}>
					<div className="flex items-center justify-end gap-0.5">
						{item.status === "failed" && (
							<IconButton label={at ? t("Retry from {step}", { step: t(STEP_SHORT[at]) }) : t("Retry")} size="icon-xs" disabled={busy === "post"} onClick={() => (at ? retryBatchFrom(item.id, at) : retryBatchItem(item.id))}>
								<RotateCcw />
							</IconButton>
						)}
						<IconButton label={busy ? t("Open project (after the batch)") : at ? t("Open project at {step}", { step: t(STEP_SHORT[at]) }) : t("Open project")} size="icon-xs" disabled={Boolean(busy)} onClick={() => void openAtStep(item, at)}>
							<FileVideo />
						</IconButton>
						<DropdownMenu>
							<DropdownMenuTrigger asChild>
								<Button variant="ghost" size="icon-xs" aria-label={t("More for {name}", { name: video.titleTranslated || itemName(item) })}>
									<Ellipsis />
								</Button>
							</DropdownMenuTrigger>
							<DropdownMenuContent align="end" className="w-56">
								{exports.map((f) => (
									<DropdownMenuItem key={f} onClick={() => void window.kroma.showInFolder(item.exports![f]!)}>
										<FolderOpen /> {t("Show {format} export in Finder", { format: f })}
									</DropdownMenuItem>
								))}
								{!exports.length && <DropdownMenuItem disabled>{t("No exports yet")}</DropdownMenuItem>}
								<DropdownMenuItem onClick={() => showBatchItem(item.id)}>
									<ListChecks /> {t("Step details")}
								</DropdownMenuItem>
								<DropdownMenuSeparator />
								<DropdownMenuItem variant="destructive" disabled={item.status === "running"} onClick={() => removeFromBatch(item.id)}>
									<Trash2 /> {t("Remove from the list")}
								</DropdownMenuItem>
							</DropdownMenuContent>
						</DropdownMenu>
					</div>
			</div>
		</div>
	);
}

const clock = (t: number) => new Date(t).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", second: "2-digit" });
const took = (ms: number) =>
	ms < 1000 ? t("<1 s") : ms < 60_000 ? t("{s} s", { s: Math.round(ms / 1000) }) : ms < 3_600_000 ? t("{m} min {s} s", { m: Math.floor(ms / 60_000), s: Math.round((ms % 60_000) / 1000) }) : t("{h} h {m} min", { h: Math.floor(ms / 3_600_000), m: Math.round((ms % 3_600_000) / 60_000) });

/** One video's history, in a sheet from the right: every step top to bottom with its time, message and fixes. */
function Details({ item }: { item: BatchItem | undefined }) {
	return (
		<Sheet open={Boolean(item)} onOpenChange={(open) => !open && showBatchItem(null)}>
			<SheetContent aria-describedby={undefined} onOpenAutoFocus={(e) => e.preventDefault()}>{item && <DetailsBody item={item} />}</SheetContent>
		</Sheet>
	);
}

function DetailsBody({ item }: { item: BatchItem }) {
	const video = useProjectVideo(item.projectPath);
	const options = useBatch((s) => s.state.options);
	const busy = useBatch((s) => s.busy);
	const planned = planSteps(options);
	const chosen = chosenSteps(item, planned);
	const now = Date.now();
	const steps: Step[] = trackSteps(item, chosen, false, true).map((track, i) => {
		const step = chosen[i];
		const status = stepStatus(item, step, planned);
		const entry = item.log?.[step];
		const message = status === "failed" ? (item.error ?? entry?.message) : entry?.message;
		// Only a step that ran can run again (a failed one has its own buttons; one still to come just waits).
		const canRerun = status === "done" && item.status !== "running";
		return {
			...track,
			onClick: undefined,
			meta: (
				<>
					{entry?.start ? `${clock(entry.start)}${entry.end ? ` · ${took(entry.end - entry.start)}` : status === "running" ? ` · ${took(now - entry.start)}` : ""}` : t(STEP_STATUS_TEXT[status])}
					{canRerun && (
						<IconButton label={t("Run again from {step}", { step: t(STEP_SHORT[step]) })} size="icon-xs" disabled={Boolean(busy)} onClick={() => retryBatchFrom(item.id, step)}>
							<RotateCcw />
						</IconButton>
					)}
				</>
			),
			children:
				message || status === "failed" ? (
					<>
						{message && (
							<p className={cn("text-[11px] leading-snug break-words", status === "failed" ? "rounded-md border border-destructive/30 bg-destructive/5 px-2.5 py-2 text-destructive" : "text-muted-foreground")}>
								{message.replace(/^\/Users\/[^/]+/, "~")}
							</p>
						)}
						{status === "failed" && (
							<div className="flex flex-wrap gap-1.5">
								<Button variant="outline" size="xs" disabled={Boolean(busy)} onClick={() => retryBatchFrom(item.id, step)}>
									<RotateCcw /> {t("Retry from here")}
								</Button>
								<Button variant="outline" size="xs" disabled={Boolean(busy)} onClick={() => void openAtStep(item, step)}>
									<FileVideo /> {t("Fix by hand")}
								</Button>
							</div>
						)}
					</>
				) : undefined,
		};
	});
	return (
		<>
			<SheetHeader>
				<SheetTitle className="flex min-w-0 items-center gap-2">
					<StatusIcon status={item.status} />
					<span className="truncate" lang={video.titleTranslated || item.titleTranslated ? "km" : undefined} title={item.title}>
						{video.titleTranslated || itemName(item)}
					</span>
				</SheetTitle>
				<p className="truncate text-[11px] text-muted-foreground" title={item.projectPath}>
					{item.projectPath.replace(/^\/Users\/[^/]+/, "~")}
				</p>
				<p className="text-[11px] text-muted-foreground">
					{t("Added {date}", { date: new Date(item.added).toLocaleString() })}
					{item.duration ? ` · ${formatTime(item.duration)}` : ""}
				</p>
			</SheetHeader>
			<div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-4">
				<Group title={t("Steps")}>
					<Steps variant="vertical" size="sm" steps={steps} />
				</Group>
				{item.exports && Object.keys(item.exports).length > 0 && (
					<Group title={t("Exports")}>
						<Card className="px-0">
							{POST_FORMATS.filter((f) => item.exports?.[f]).map((f) => (
								<div key={f} className="flex items-center gap-2 px-3 py-2">
									<span className="shrink-0 rounded-sm border px-1 text-[10px]">{f}</span>
									<span className="min-w-0 flex-1 truncate text-[11px] text-muted-foreground" title={item.exports![f]}>
										{item.exports![f]!.split(/[\\/]/).pop()}
									</span>
									<IconButton label={t("Show in Finder")} size="icon-xs" onClick={() => void window.kroma.showInFolder(item.exports![f]!)}>
										<FolderOpen />
									</IconButton>
								</div>
							))}
						</Card>
					</Group>
				)}
				{item.posted && (
					<Group title={`${t("Posted")} · ${new Date(item.posted.at).toLocaleString()}`}>
						<Card className="px-0">
							<PostedLine results={item.posted.results} />
						</Card>
					</Group>
				)}
			</div>
			{item.status === "done" && (
				<div className="shrink-0 border-t px-5 py-3">
					<Button size="sm" className="w-full" onClick={() => useEditor.getState().openBatch("ready")}>
						<Send /> {t("Go to Ready to post")}
					</Button>
				</div>
			)}
		</>
	);
}

// ── Ready to post ──

type Choice = Pick<PostChoice, "platforms" | "formats">;

/** Choices and selection are shared by the cards and the header's "Post selected". */
const useReady = (() => {
	let listeners: (() => void)[] = [];
	const store = { choices: {} as Record<string, Choice>, selected: new Set<string>(), privacy: "public" as PostChoice["youtubePrivacy"], tiktokMode: "post" as PostChoice["tiktokMode"] };
	const emit = () => listeners.forEach((l) => l());
	return {
		store,
		set(fn: (s: typeof store) => void) {
			fn(store);
			emit();
		},
		use() {
			const [, tick] = useState(0);
			useEffect(() => {
				const l = () => tick((n) => n + 1);
				listeners.push(l);
				return () => {
					listeners = listeners.filter((x) => x !== l);
				};
			}, []);
			return store;
		},
	};
})();

const choiceFor = (id: string, connected: PublishPlatform[]): Choice => useReady.store.choices[id] ?? { platforms: connected, formats: { ...DEFAULT_PLATFORM_FORMAT } };

/** A post choice without the platforms the plan doesn't include (TikTok on Upload-Post's free plan). */
const allowed = (choice: Choice, account: PostAccount | null): Choice => (isFreePostPlan(account) ? { ...choice, platforms: choice.platforms.filter((p) => p !== "tiktok") } : choice);

function ReadyActions({ items }: { items: BatchItem[] }) {
	const ready = useReady.use();
	const busy = useBatch((s) => s.busy);
	const { profile, account } = usePostProfile();
	const connected = connectedPlatforms(profile, account);
	const selected = items.filter((i) => ready.selected.has(i.id));
	const postable = selected.filter((i) => allowed(choiceFor(i.id, connected), account).platforms.length);
	return (
		<>
			{items.some((i) => i.posted) && (
				<Button variant="outline" size="sm" onClick={() => clearFromBatch("posted")}>
					{t("Clear posted")}
				</Button>
			)}
			<Button
				size="sm"
				disabled={!postable.length || busy !== null || !profile}
				onClick={() => void postBatchItems(postable.map((i) => ({ id: i.id, choice: { ...allowed(choiceFor(i.id, connected), account), youtubePrivacy: ready.privacy, tiktokMode: ready.tiktokMode } })))}
			>
				{busy === "post" ? <Loader2 className="animate-spin" /> : <Send />} {t("Post selected")}{postable.length ? ` (${postable.length})` : ""}
			</Button>
		</>
	);
}

function ReadyToPost({ items }: { items: BatchItem[] }) {
	const ready = useReady.use();
	const { hasKey, profile, account } = usePostProfile();
	const connected = connectedPlatforms(profile, account);
	const usage = usageText(account);
	if (!items.length) {
		return (
			<EmptyState
				scene="video"
				title={t("Nothing ready yet")}
				description={t("Processed videos wait here. Check each one, choose where it goes and in which format, then post.")}
				action={
					<Button variant="outline" size="sm" onClick={() => useEditor.getState().openBatch("process")}>
						<ListChecks /> {t("Go to Process")}
					</Button>
				}
			/>
		);
	}
	const allOn = items.every((i) => ready.selected.has(i.id));
	return (
		<div className="min-h-0 flex-1 overflow-y-auto">
			<div className="mx-auto w-full max-w-[1100px] space-y-4 px-6 py-5">
				{hasKey === false ? (
					<div className="flex items-center gap-3 rounded-lg border border-dashed p-3 text-xs">
						<span className="min-w-0 flex-1">{t("Connect YouTube, Facebook and TikTok once to post from here.")}</span>
						<Button size="sm" onClick={() => useEditor.getState().openSettings("posting")}>
							<Settings /> {t("Connect in Settings → Posting")}
						</Button>
					</div>
				) : (
					<div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-lg border bg-card/50 px-3.5 py-2.5">
						{usage && (
							<span className={cn("w-full text-[11px]", account?.usage && !account.usage.unlimited && account.usage.remaining === 0 ? "text-destructive" : "text-muted-foreground")}>
								Upload-Post · {account?.plan ? `${t("{plan} plan", { plan: account.plan })} · ` : ""}
								{usage}
								{isFreePostPlan(account) && ` · ${t("TikTok needs a paid plan")}`}
							</span>
						)}
						<label className="flex items-center gap-2 text-xs">
							<Checkbox checked={allOn} onCheckedChange={(on) => useReady.set((s) => (s.selected = new Set(on === true ? items.map((i) => i.id) : [])))} aria-label={t("Select all")} /> {t("All {n}", { n: items.length })}
						</label>
						<span className="flex items-center gap-2 text-xs text-muted-foreground">
							YouTube
							<Segmented
								label={t("YouTube visibility")}
								size="sm"
								value={ready.privacy}
								options={[
									{ value: "public", label: t("Public") },
									{ value: "unlisted", label: t("Unlisted") },
									{ value: "private", label: t("Private") },
								]}
								onChange={(v) => useReady.set((s) => (s.privacy = v))}
							/>
						</span>
						<span className="flex items-center gap-2 text-xs text-muted-foreground">
							TikTok
							<Segmented
								label="TikTok"
								size="sm"
								value={ready.tiktokMode}
								options={[
									{ value: "post", label: t("Post now") },
									{ value: "draft", label: t("To drafts") },
								]}
								onChange={(v) => useReady.set((s) => (s.tiktokMode = v))}
							/>
						</span>
					</div>
				)}
				{items.map((item) => (
					<ReadyCard key={item.id} item={item} connected={connected} accounts={profile?.accounts ?? null} hasKey={hasKey} postAccount={account} />
				))}
			</div>
		</div>
	);
}

function ReadyCard({ item, connected, accounts, hasKey, postAccount }: { item: BatchItem; connected: PublishPlatform[]; accounts: Record<string, { name: string; needsReconnect?: boolean } | undefined> | null; hasKey: boolean | null; postAccount: PostAccount | null }) {
	const ready = useReady.use();
	const busy = useBatch((s) => s.busy);
	const [open, setOpen] = useState(false);
	/** The export being watched (a player over the page). */
	const [watching, setWatching] = useState<PostFormat | null>(null);
	const choice = allowed(choiceFor(item.id, connected), postAccount);
	const setChoice = (fn: (c: Choice) => Choice) => useReady.set((s) => (s.choices[item.id] = fn(choiceFor(item.id, connected))));
	const exported = POST_FORMATS.filter((f) => item.exports?.[f]);
	const missing = POST_FORMATS.filter((f) => choice.platforms.some((p) => choice.formats[p] === f) && !item.exports?.[f]);
	const post = () => void postBatchItems([{ id: item.id, choice: { ...choice, youtubePrivacy: ready.privacy, tiktokMode: ready.tiktokMode } }]);
	// Whether the project changed after its export, and its covers: read from the project, again when the window comes
	// back (it may have been edited) and after anything this card did.
	const [state, setState] = useState<{ stale: PostFormat[]; covers: Partial<Record<PostFormat, string>>; titleTranslated?: string } | null>(null);
	const [version, setVersion] = useState(0);
	const [designing, setDesigning] = useState(false);
	useEffect(() => {
		let live = true;
		const load = () => void readyState(item).then((s) => live && setState(s));
		load();
		window.addEventListener("focus", load);
		return () => {
			live = false;
			window.removeEventListener("focus", load);
		};
	}, [item, version]);
	const stale = state?.stale ?? [];
	const cover = state?.covers["16:9"] ?? state?.covers["9:16"];
	const coverFormats = POST_FORMATS.filter((f) => state?.covers[f]);

	return (
		<div className="overflow-hidden rounded-lg border bg-card/50">
			<div className="flex items-center gap-3 px-3.5 py-2.5">
				<Checkbox checked={ready.selected.has(item.id)} onCheckedChange={(on) => useReady.set((s) => (on === true ? s.selected.add(item.id) : s.selected.delete(item.id)))} aria-label={t("Select {name}", { name: state?.titleTranslated || itemName(item) })} />
				<button
					type="button"
					disabled={!exported.length}
					onClick={() => setWatching(exported[0])}
					title={exported.length ? t("Watch it before posting") : t("Not exported yet")}
					className="group relative shrink-0 rounded-md outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-default"
				>
					{/* The cover when there is one (it's what people see on the platform), else a frame of the video. */}
					<Thumb file={cover ?? (exported.length ? item.exports![exported[0]] : undefined)} version={version} at={item.duration ? Math.min(60, Math.max(3, item.duration * 0.2)) : undefined} className="aspect-video w-32 border">
						{cover && <span className="absolute top-1 left-1 rounded bg-black/70 px-1 py-px text-[9px] font-medium text-white">{t("Cover")}</span>}
						{exported.length > 0 && (
							<span className="absolute inset-0 flex items-center justify-center bg-black/20 opacity-90 transition-opacity group-hover:bg-black/40">
								<span className="flex size-8 items-center justify-center rounded-full bg-black/60 text-white [&_svg]:size-4">
									<Play className="translate-x-px fill-current" />
								</span>
							</span>
						)}
						{item.duration ? <span className="absolute right-1 bottom-1 rounded bg-black/70 px-1 py-px text-[10px] text-white tabular-nums">{formatTime(item.duration)}</span> : null}
					</Thumb>
				</button>
				<div className="min-w-0 flex-1">
					{/* The translated title first, with the original under it. */}
					<p lang={state?.titleTranslated ? "km" : undefined} className="truncate text-[13px] font-medium" title={state?.titleTranslated ? `${state.titleTranslated}\n${item.title}` : item.title}>
						{state?.titleTranslated || itemName(item)}
					</p>
					{state?.titleTranslated && <p className="truncate text-[11px] text-muted-foreground">{item.title}</p>}
					<p className="flex items-center gap-1.5 truncate text-[11px] text-muted-foreground tabular-nums">
						{exported.map((f) => (
							<button key={f} type="button" className="rounded-sm border px-1 text-[10px] hover:bg-foreground/5" title={t("Show the {format} export", { format: f })} onClick={() => void window.kroma.showInFolder(item.exports![f]!)}>
								{f}
							</button>
						))}
						{!exported.length && t("Not exported yet")}
						{state && (
							<button
								type="button"
								disabled={busy !== null}
								className={cn("flex items-center gap-0.5 rounded-sm border px-1 text-[10px] hover:bg-foreground/5 hover:text-foreground disabled:opacity-50", !cover && "border-dashed")}
								title={t("Design the episode's cover (with its number). It's posted as the video's thumbnail.")}
								onClick={() => setDesigning(true)}
							>
								<ImagePlus className="size-3" /> {cover ? t("Edit cover") : t("Cover")}
							</button>
						)}
						{item.posted && <span className="text-success">· {t("Posted {date}", { date: new Date(item.posted.at).toLocaleDateString() })}</span>}
					</p>
				</div>
				<Button variant="ghost" size="xs" title={t("Every step this video went through")} onClick={() => showBatchItem(item.id)}>
					<ListChecks /> {t("Steps")}
				</Button>
				<IconButton label={busy ? t("Open project (after the batch)") : t("Open project")} size="icon-xs" disabled={Boolean(busy)} onClick={() => void openProjectAt(item.projectPath)}>
					<FileVideo />
				</IconButton>
				<IconButton label={t("Remove from the list (the project and exports stay)")} size="icon-xs" onClick={() => removeFromBatch(item.id)}>
					<Trash2 />
				</IconButton>
				<Button size="sm" disabled={!choice.platforms.length || busy !== null || hasKey !== true} onClick={post}>
					<Send /> {item.posted ? t("Post again") : t("Post")}
				</Button>
			</div>
			<div className="grid grid-cols-1 border-t md:grid-cols-3 md:divide-x">
				{ORDER.map(({ id }) => {
					const account = accounts?.[id];
					const on = choice.platforms.includes(id);
					return (
						<div key={id} className={cn("flex items-center gap-2.5 px-3.5 py-2", !account && "opacity-60")}>
							<Checkbox
								id={`${item.id}-${id}`}
								checked={on}
								disabled={!account || account.needsReconnect || (id === "tiktok" && isFreePostPlan(postAccount))}
								onCheckedChange={(v) => setChoice((c) => ({ ...c, platforms: v === true ? ORDER.map((o) => o.id).filter((p) => p === id || c.platforms.includes(p)) : c.platforms.filter((p) => p !== id) }))}
							/>
							<label htmlFor={`${item.id}-${id}`} className="min-w-0 flex-1">
								<span className="flex items-center gap-1.5 truncate text-xs font-medium">
									{PLATFORM_NAMES[id]}
									{id === "tiktok" && isFreePostPlan(postAccount) && <PaidPlanBadge />}
								</span>
								<span className="block truncate text-[11px] text-muted-foreground">{account ? (account.needsReconnect ? t("Sign-in expired") : account.name) : hasKey === false ? t("Not set up") : accounts ? t("Not connected") : t("Checking…")}</span>
							</label>
							<FormatPicker platform={id} value={choice.formats[id]} onChange={(f: PostFormat) => setChoice((c) => ({ ...c, formats: { ...c.formats, [id]: f } }))} />
						</div>
					);
				})}
			</div>
			{stale.length > 0 && (
				<div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-t bg-warning/10 px-3.5 py-1.5 text-[11px]">
					<span className="min-w-0 flex-1 text-warning">{t("Edited since it was exported ({formats}): the preview is the old version. Posting exports it again first.", { formats: stale.join(", ") })}</span>
					<Button variant="outline" size="xs" disabled={busy !== null} onClick={() => void exportBatchItemAgain(item.id).then(() => setVersion((v) => v + 1))}>
						<RotateCcw /> {t("Export again")}
					</Button>
				</div>
			)}
			{missing.length > 0 && choice.platforms.length > 0 && <p className="border-t px-3.5 py-1.5 text-[11px] text-muted-foreground">{t("{formats} isn't exported yet: it's exported when you post.", { formats: missing.join(t(" and ")) })}</p>}
			{item.posted && <PostedLine results={item.posted.results} />}
			<button type="button" className="flex w-full items-center gap-1.5 border-t px-3.5 py-2 text-left text-xs text-muted-foreground hover:bg-foreground/5" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
				{open ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />} {t("Post text")}
			</button>
			{open && <PostTexts path={item.projectPath} platforms={choice.platforms} />}
			{designing && (
				<CoverDesignDialog
					id={item.id}
					name={state?.titleTranslated || itemName(item)}
					onClose={() => {
						setDesigning(false);
						forgetProjectVideo(item.projectPath);
						setVersion((v) => v + 1);
					}}
				/>
			)}
			{watching && (
				<VideoPreview
					title={state?.titleTranslated || itemName(item)}
					versions={exported.map((f) => ({ key: f, label: f, path: item.exports![f]! }))}
					value={watching}
					onValue={setWatching}
					onClose={() => setWatching(null)}
				/>
			)}
		</div>
	);
}

/** The cover editor (Post → Cover) for a finished video, over Ready to post. Done saves it into the project. */
function CoverDesignDialog({ id, name, onClose }: { id: string; name: string; onClose: () => void }) {
	const [ready, setReady] = useState(false);
	const [closing, setClosing] = useState(false);
	useEffect(() => {
		void beginCoverDesign(id).then((ok) => (ok ? setReady(true) : onClose()));
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [id]);
	const close = async () => {
		if (closing) return;
		setClosing(true);
		await endCoverDesign(true);
		onClose();
	};
	return (
		<Dialog open onOpenChange={(on) => !on && void close()}>
			<DialogContent className="max-h-[90vh] gap-3 overflow-y-auto p-4 sm:max-w-[min(560px,calc(100vw-2rem))] [&>*]:min-w-0">
				<DialogHeader>
					<DialogTitle className="truncate pr-6 text-sm" title={name}>
						{t("Cover")} · {name}
					</DialogTitle>
					<DialogDescription className="text-xs">{t("Posted as the video's thumbnail, in each platform's format.")}</DialogDescription>
				</DialogHeader>
				{ready ? <CoverSection /> : <Loader2 className="mx-auto my-8 size-5 animate-spin text-muted-foreground" />}
				<div className="flex justify-end">
					<Button size="sm" disabled={!ready || closing} onClick={() => void close()}>
						{closing ? <Loader2 className="animate-spin" /> : <Check />} {t("Done")}
					</Button>
				</div>
			</DialogContent>
		</Dialog>
	);
}

function PostedLine({ results }: { results: NonNullable<BatchItem["posted"]>["results"] }) {
	return (
		<div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t px-3.5 py-1.5 text-[11px]">
			{results.map((r) => (
				<span key={r.platform} className="flex items-center gap-1.5">
					{r.state === "done" ? <Check className="size-3 text-success" /> : r.state === "failed" ? <CircleAlert className="size-3 text-destructive" /> : <Loader2 className="size-3 text-muted-foreground" />}
					{PLATFORM_NAMES[r.platform]}
					{r.state === "failed" && <span className="max-w-60 truncate text-destructive" title={r.message}>{r.message}</span>}
					{r.url && (
						<Button variant="ghost" size="xs" onClick={() => void window.kroma.openExternal(r.url!)}>
							<ExternalLink /> {t("Open")}
						</Button>
					)}
				</span>
			))}
		</div>
	);
}

/** The project's written posts, editable; saved to the project file a moment after each change. */
function PostTexts({ path, platforms }: { path: string; platforms: PublishPlatform[] }) {
	const [project, setProject] = useState<Project | null>(null);
	const [error, setError] = useState(false);
	const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
	// Post texts typed but not saved yet: saved on top of the project file as it is then (posting may have changed it
	// meanwhile: its exports, what was published), never over it with the copy read when the row opened.
	const unsaved = useRef<PlatformCaption[] | null>(null);
	const save = () => {
		clearTimeout(timer.current);
		const posts = unsaved.current;
		unsaved.current = null;
		if (!posts) return;
		void window.kroma
			.readProject(path)
			.then((latest) => window.kroma.saveProject({ ...latest, posts }, path))
			.catch(() => undefined);
	};
	useEffect(() => {
		void window.kroma
			.readProject(path)
			.then(setProject)
			.catch(() => setError(true));
		// Closing the row saves what was typed in the last moment.
		return save;
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [path]);
	if (error) return <p className="border-t px-3.5 py-2 text-xs text-destructive">{t("The project file was moved or deleted.")}</p>;
	if (!project) return <p className="border-t px-3.5 py-2 text-xs text-muted-foreground">{t("Loading…")}</p>;
	const posts = project.posts ?? [];
	if (!posts.length) return <EmptyState scene="chat" compact fill={false} className="border-t" title={t("No posts written yet")} description={t("They're written when you post, or turn on \"Write post text\" in the steps.")} />;
	const shown = ORDER.filter((o) => platforms.includes(o.id)).map((o) => posts.find((p) => p.platform === o.caption)).filter((p): p is PlatformCaption => Boolean(p));
	const change = (platform: PlatformCaption["platform"], patch: Partial<PlatformCaption>) => {
		const next = { ...project, posts: posts.map((p) => (p.platform === platform ? { ...p, ...patch } : p)) };
		setProject(next);
		unsaved.current = next.posts ?? [];
		clearTimeout(timer.current);
		timer.current = setTimeout(save, 600);
	};
	return (
		<div className="grid grid-cols-1 gap-2 border-t p-3 md:grid-cols-3">
			{shown.length ? shown.map((post) => <PostFields key={post.platform} post={post} onChange={(patch) => change(post.platform, patch)} />) : <p className="text-xs text-muted-foreground">{t("Tick a platform to see its post.")}</p>}
		</div>
	);
}
