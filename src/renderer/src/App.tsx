import { projectDisplayTitle } from "@shared/batch";
import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { BookOpenText, ChevronDown, Download, ListChecks, Loader2, Square, Film, Library, Minimize2, Shapes, FilePlus, FolderOpen, Megaphone, Paintbrush, Redo2, Save, Settings, Sparkles, TriangleAlert, Undo2, Upload, Volume2, Zap } from "lucide-react";
import { AIPanel } from "./components/AIPanel";
import { AppToaster } from "./components/AppToaster";
import { MediaPanel } from "./components/MediaPanel";
import { ObjectsPanel } from "./components/ObjectsPanel";
import { PostPanel } from "./components/PostPanel";
import { ResizeHandle } from "./components/ResizeHandle";
import { Preview } from "./components/Preview";
import { StylePanel } from "./components/StylePanel";
import { SubtitleList } from "./components/SubtitleList";
import { Timeline, deleteSelection, splitAtPlayhead } from "./components/Timeline";
import { VoicePanel } from "./components/VoicePanel";
import { VoicesPage } from "./components/VoicesPage";
import { StoryPage } from "./components/StoryPage";
import { DownloadsPage } from "./components/DownloadsPage";
import { BatchPage } from "./components/BatchPage";
import * as batch from "./lib/batch";
import { loadBatch, stopBatch, useBatch } from "./lib/batch";
import { startAutoBatch } from "./lib/autoBatch";
import { ExportCheckDialog } from "./components/ExportCheck";
import { neighbourCue } from "./lib/cueEdit";
import { replayLine, toggleLoop, usePlayback } from "./lib/playback";
import { STEP_LABEL, stepText } from "@shared/batch";
import { t } from "@shared/i18n";
import { Tooltip, TooltipContent, TooltipTrigger } from "./components/ui/tooltip";
import { NotificationBell } from "./components/NotificationBell";
import kromaIcon from "./assets/kroma-icon.png";
import { UpdateNotice } from "./components/UpdateButton";
import { ExportMenu, StepBar } from "./components/StepBar";
import { IconButton, ProgressBar, latestTask } from "./components/common";
import { SettingsPage } from "./components/settings/SettingsPage";
import { Button } from "./components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "./components/ui/dropdown-menu";
import { Separator } from "./components/ui/separator";
import { TooltipProvider } from "./components/ui/tooltip";
import * as actions from "./lib/actions";
import { placeName } from "./components/settings/LibraryPlace";
import { exportVideo, openProject, restoreAutosave, saveProject, startAutosave, startNewProject } from "./lib/actions";
import { planVoice } from "@shared/voice";
import { applyAppearance } from "./lib/appearance";
import { notify, startNotifications } from "./lib/notify";
import { useNotifications } from "./state/notifications";
import { objectsForExport } from "./lib/objects";
import { ensureFonts, renderBandPng, subtitleBand } from "./lib/subtitleRender";
import { cn } from "./lib/utils";
import { totalDuration } from "./lib/timeline";
import { ASPECT_SIZE, type ExportQuality, estimateSize } from "@shared/types";
import { useLayout } from "./state/layout";
import { type Panel, cancelTask, subscribeProgress, useEditor } from "./state/store";

const PANELS: { id: Panel; label: string; icon: ReactNode }[] = [
	{ id: "media", label: "Media", icon: <Film /> },
	{ id: "ai", label: "Translate", icon: <Zap /> },
	{ id: "voice", label: "Voice", icon: <Volume2 /> },
	{ id: "style", label: "Style", icon: <Paintbrush /> },
	{ id: "objects", label: "Objects", icon: <Shapes /> },
	{ id: "post", label: "Post", icon: <Megaphone /> },
];

export function App() {
	const panel = useEditor((s) => s.panel);
	const view = useEditor((s) => s.view.name);
	const leftWidth = useLayout((s) => s.sizes.left);
	const [missingTools, setMissingTools] = useState<string[]>([]);
	const [installHints, setInstallHints] = useState<Record<string, string>>({});

	useEffect(() => subscribeProgress(), []);
	useEffect(() => void loadBatch(), []);
	// Downloads marked "Then process them in Batch" go to Batch as they finish.
	useEffect(() => startAutoBatch(), []);
	useEffect(() => startNotifications(), []);
	useEffect(() => void offerCloudLibrary(), []);
	useEffect(() => {
		let stop: (() => void) | undefined;
		// An extra window (New Window) asks before closing when its project isn't saved to a file.
		const guard = (event: BeforeUnloadEvent) => {
			const s = useEditor.getState();
			if (s.project.clips.length && (s.dirty || !s.projectPath)) {
				event.preventDefault();
				event.returnValue = "";
			}
		};
		void window.kroma.info().then(({ e2e, slot }) => {
			if (slot > 1) window.addEventListener("beforeunload", guard);
			if (e2e) return; // end-to-end test runs leave your autosaved project alone
			void restoreAutosave().finally(() => {
				stop = startAutosave();
			});
		});
		return () => {
			stop?.();
			window.removeEventListener("beforeunload", guard);
		};
	}, []);
	useEffect(() => {
		void window.kroma.info().then(({ tools, smoke, installHints: hints, firstRun }) => {
			// Only the very first start opens the settings (to add a key). After a restart or an update, Kroma
			// opens where you work; a missing key is asked for when a step needs it.
			if (firstRun) useEditor.getState().openSettings("translation");
			setInstallHints(hints);
			// The automated smoke test (scripts/smoke.mjs) drives the editor through this handle.
			if (smoke) Object.assign(window, { __kroma: { useEditor, actions, batch, notify, useNotifications, applyAppearance, toast, planVoice, objectsForExport, render: { ensureFonts, renderBandPng, subtitleBand } } });
			setMissingTools(Object.entries(tools).filter(([name, ok]) => !ok && name !== "uv").map(([name]) => (name === "ytdlp" ? "yt-dlp" : name)));
		});
		void window.kroma.getSettings().then((s) => {
			applyAppearance(s.theme);
			setZoomVar(s.uiZoom);
		});
		// Browser-style notice when the interface size changes.
		const stopZoom = window.kroma.onZoomChanged((zoom) => {
			setZoomVar(zoom);
			toast.info(t("Interface size {percent}%", { percent: Math.round(zoom * 100) }), { id: "zoom", duration: 1200 });
		});
		const stopFullscreen = window.kroma.onFullscreenChanged((on) => document.documentElement.toggleAttribute("data-fullscreen", on));
		return () => {
			stopZoom();
			stopFullscreen();
		};
	}, []);
	useShortcuts();

	return (
		<TooltipProvider delayDuration={300}>
			<div className="flex h-full flex-col bg-background">
				<TopBar />
				<BatchBanner />
				{missingTools.length > 0 && (
					<div role="alert" className="flex items-center gap-2 border-b border-destructive/30 bg-destructive/10 px-4 py-2 text-xs text-destructive">
						<TriangleAlert className="size-4" /> {t("Missing {tools}. Install with:", { tools: missingTools.join(", ") })}
						{[missingTools.some((tool) => tool.startsWith("ff")) && installHints.ffmpeg, missingTools.includes("yt-dlp") && installHints.ytdlp].filter(Boolean).map((hint) => (
							<code key={String(hint)} className="rounded-sm bg-background/60 px-1.5 py-0.5">
								{hint}
							</code>
						))}
					</div>
				)}
				{view === "settings" ? (
					<SettingsPage />
				) : (
					<>
						<div className="flex min-h-0 flex-1">
							<Rail panel={view === "editor" ? panel : null} page={view === "voices" || view === "story" || view === "downloads" || view === "batch" ? view : null} />
							{view === "voices" ? (
								<VoicesPage />
							) : view === "story" ? (
								<StoryPage />
							) : view === "downloads" ? (
								<DownloadsPage />
							) : view === "batch" ? (
								<BatchPage />
							) : (
								<>
									<div className="relative shrink-0 border-r bg-sidebar" style={{ width: leftWidth }}>
										{/* Keyed by panel: each opens at its top, not scrolled to where the last one was. */}
										<aside key={panel} className="@container h-full divide-y overflow-y-auto">
											{panel === "media" && <MediaPanel />}
											{panel === "ai" && <AIPanel />}
											{panel === "voice" && <VoicePanel />}
											{panel === "style" && <StylePanel />}
											{panel === "objects" && <ObjectsPanel />}
											{panel === "post" && <PostPanel />}
										</aside>
										<ResizeHandle panel="left" edge="right" label={t("Resize the tools panel")} />
									</div>
									<main className="flex min-w-0 flex-1 flex-col bg-background">
										<Preview />
									</main>
									<SubtitleList />
								</>
							)}
						</div>
						{view === "editor" && <Timeline />}
					</>
				)}
				{/* The status bar is on every page: the steps, the voice engine and updates are always in reach. */}
				<StepBar />
				<ExportCheckDialog />
				<AppToaster />
				<UpdateNotice />
			</div>
		</TooltipProvider>
	);
}

/** The left menu: the editor's tools, then the studios (Voices, Story, Downloads), then Settings. */
function Rail({ panel, page }: { panel: Panel | null; page: "voices" | "story" | "downloads" | "batch" | null }) {
	const locked = useEditor((s) => s.locked);
	const item = (key: string, label: string, icon: ReactNode, active: boolean, onClick: () => void, disabled?: string | null) => {
		const button = (
		<button
			key={key}
			type="button"
			onClick={onClick}
			disabled={Boolean(disabled)}
			aria-current={active ? "page" : undefined}
			className={cn(
				"flex w-16 shrink-0 flex-col items-center gap-1 rounded-md py-2 text-[10px] transition-colors [@media(max-height:800px)]:gap-0.5 [@media(max-height:800px)]:py-1.5 outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 [&_svg]:size-4",
				active ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground" : "text-sidebar-foreground/60 hover:bg-foreground/5 hover:text-sidebar-foreground",
				disabled && "pointer-events-none opacity-40",
			)}
		>
			{icon}
			<span className="max-w-full truncate px-0.5">{label}</span>
		</button>
		);
		if (!disabled) return button;
		// A disabled button gets no pointer events, so the tooltip hangs on a wrapper.
		return (
			<Tooltip key={key}>
				<TooltipTrigger asChild>
					<span tabIndex={0}>{button}</span>
				</TooltipTrigger>
				<TooltipContent side="right" className="max-w-56">
					{t("A batch is using the editor.")} {disabled}
				</TooltipContent>
			</Tooltip>
		);
	};
	const openPanel = (id: Panel) => {
		const s = useEditor.getState();
		if (s.view.name !== "editor") s.closeVoices();
		s.setPanel(id);
	};
	return (
		// On a short window the items sit a little closer, and the rail scrolls rather than cutting off Batch and Settings.
		<nav className="flex min-h-0 w-[72px] shrink-0 flex-col items-center gap-1 overflow-y-auto border-r bg-sidebar py-2 [scrollbar-width:none] [@media(max-height:800px)]:gap-0.5" aria-label={t("Menu")}>
			{PANELS.map((p) => item(p.id, t(p.label), p.icon, panel === p.id, () => openPanel(p.id), locked))}
			<div className="my-1 h-px w-10 bg-border" />
			{item("voices", t("Voices"), <Library />, page === "voices", () => useEditor.getState().openVoices())}
			{item("story", t("Story"), <BookOpenText />, page === "story", () => useEditor.getState().openStory())}
			{item("downloads", t("Downloads"), <Download />, page === "downloads", () => useEditor.getState().openDownloads())}
			{item("batch", t("Batch"), <BatchIcon />, page === "batch", () => useEditor.getState().openBatch())}
			{/* Same style as the other menu items (icon over label), pinned to the bottom. */}
			<div className="mt-auto">{item("settings", t("Settings"), <Settings />, false, () => useEditor.getState().openSettings())}</div>
		</nav>
	);
}

/** The rail's Batch icon, with a dot: blue while it runs, red when a video failed. */
function BatchIcon() {
	const running = useBatch((s) => s.busy !== null);
	const failed = useBatch((s) => s.state.items.some((i) => i.status === "failed"));
	return (
		<span className="relative">
			<ListChecks />
			{(running || failed) && <span className={cn("absolute -top-0.5 -right-1 size-2 rounded-full border border-sidebar", running ? "bg-primary" : "bg-destructive")} aria-label={running ? t("Running") : t("A video failed")} />}
		</span>
	);
}

/** While a batch runs: which video, which step, and Stop. Slim, on every page. */
function BatchBanner() {
	const busy = useBatch((s) => s.busy);
	const stopping = useBatch((s) => s.stopping);
	const item = useBatch((s) => s.state.items.find((i) => i.status === "running"));
	const left = useBatch((s) => s.state.items.filter((i) => i.status === "waiting").length);
	const onBatch = useEditor((s) => s.view.name === "batch");
	// Only a whole batch run, with its Stop: posting and one-video jobs show in the footer's running list instead (a bar
	// coming and going here pushes every page down).
	if (busy !== "process") return null;
	return (
		<div role="status" className="flex h-8 shrink-0 items-center gap-2 border-b bg-primary/10 px-4 text-xs">
			<Loader2 className="size-3.5 animate-spin text-primary" />
			<span className="font-medium">{t("Batch running")}</span>
			{item && (
				<span className="min-w-0 truncate text-muted-foreground" title={item.title}>
					— {item.title} · {item.current ? t(STEP_LABEL[item.current]) : stepLine(item)}
					{left ? ` · ${t("{n} waiting", { n: left })}` : ""}
				</span>
			)}
			<span className="hidden text-muted-foreground lg:inline">· {t("the editor is free again when it's done")}</span>
			<span className="flex-1" />
			{!onBatch && (
				<Button variant="ghost" size="xs" onClick={() => useEditor.getState().openBatch("process")}>
					{t("Open Batch")}
				</Button>
			)}
			{busy === "process" && (
				<Button variant="outline" size="xs" disabled={stopping} onClick={stopBatch}>
					<Square /> {stopping ? t("Stopping…") : t("Stop")}
				</Button>
			)}
		</div>
	);
}

/** "3/7 · Translating", in the interface language (the step's name comes from @shared/batch in English). */
function stepLine(item: Parameters<typeof stepText>[0]): string {
	const [count, label] = stepText(item).split(" · ");
	return label ? `${count} · ${t(label)}` : count;
}

/** The title bar sizes itself against the zoom so the traffic lights always fit (styles.css .title-bar). */
const setZoomVar = (zoom: number) => document.documentElement.style.setProperty("--ui-zoom", String(zoom));

function TopBar() {
	const inEditor = useEditor((s) => s.view.name === "editor");
	// The translated title when there is one (the original is often Chinese).
	const name = useEditor((s) => projectDisplayTitle(s.project));
	const batchBusy = useBatch((s) => s.busy);
	const batchWorking = useBatch((s) => s.working);
	const dirty = useEditor((s) => s.dirty);
	const canUndo = useEditor((s) => s.past.length > 0);
	const canRedo = useEditor((s) => s.future.length > 0);
	const hasClips = useEditor((s) => s.project.clips.length > 0);
	const aspect = useEditor((s) => s.project.aspect);
	const inSettings = useEditor((s) => s.view.name === "settings");
	const exportTask = useEditor((s) => latestTask(s.tasks, "export"));
	const locked = useEditor((s) => Boolean(s.locked));
	const exporting = exportTask?.status === "running" && !locked;

	return (
		<header className="title-bar drag flex shrink-0 items-center gap-2 border-b bg-sidebar pr-2 text-[13px]">
			<span className="flex items-center gap-1.5 font-semibold">
				<img src={kromaIcon} alt="" width={18} height={18} className="rounded-[4px]" draggable={false} />
				Kroma
			</span>
			<Separator orientation="vertical" className="mx-1 h-4!" />
			<input
				title={name}
				className="no-drag h-7 w-64 truncate rounded-md border border-transparent bg-transparent px-2 text-[13px] outline-none hover:border-input focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
				value={locked ? (batchBusy === "post" ? t("Posting…") : batchBusy === "work" && batchWorking ? `${batchWorking}…` : t("Batch running…")) : name}
				readOnly={locked}
				aria-label={t("Project name")}
				onFocus={() => useEditor.getState().checkpoint()}
				onChange={(e) => useEditor.getState().update((p) => ({ ...p, name: e.target.value }), false)}
			/>
			{dirty && !locked && <span className="size-1.5 rounded-full bg-muted-foreground" title={t("Unsaved changes")} />}
			{!inSettings && !locked && (
				<div className="no-drag flex items-center">
					<IconButton label={t("Undo")} shortcut="⌘Z" onClick={() => useEditor.getState().undo()} disabled={!canUndo}>
						<Undo2 />
					</IconButton>
					<IconButton label={t("Redo")} shortcut="⇧⌘Z" onClick={() => useEditor.getState().redo()} disabled={!canRedo}>
						<Redo2 />
					</IconButton>
				</div>
			)}
			<div className="no-drag ml-auto flex items-center gap-0.5">
				{exporting && (
					<div className="mr-3 w-48">
						<p className="mb-1 truncate text-[11px] text-muted-foreground">{exportTask.message}</p>
						<ProgressBar value={exportTask.progress} />
					</div>
				)}
				<IconButton label={t("New project")} shortcut="⌘N" disabled={locked} onClick={startNewProject}>
					<FilePlus />
				</IconButton>
				<IconButton label={t("Open project")} shortcut="⌘O" disabled={locked} onClick={() => void openProject()}>
					<FolderOpen />
				</IconButton>
				<IconButton label={t("Save project")} shortcut="⌘S" disabled={locked} onClick={() => void saveProject()}>
					<Save />
				</IconButton>
				<NotificationBell />
				<Separator orientation="vertical" className="mx-1.5 h-4!" />
				{/* Exporting belongs to the editor (other pages have nothing to export). */}
				{!inEditor ? null : exporting ? (
					<Button variant="outline" size="sm" onClick={() => exportTask && cancelTask(exportTask.id)}>
						{t("Cancel export")}
					</Button>
				) : (
					<ExportMenu>
						<Button size="sm" disabled={!hasClips || locked}>
							<Upload /> {t("Export {aspect}", { aspect })} <ChevronDown className="opacity-60" />
						</Button>
					</ExportMenu>
				)}
			</div>
		</header>
	);
}

function useShortcuts(): void {
	useEffect(() => {
		const onKey = (e: KeyboardEvent) => {
			const s = useEditor.getState();
			const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || (e.target instanceof HTMLElement && e.target.isContentEditable);
			// A focused slider or menu uses the arrow keys itself (zoom, volume…): they don't also move the playhead.
			const ownKeys = e.defaultPrevented || (e.target instanceof HTMLElement && Boolean(e.target.closest('[role="slider"], [role="menu"], [role="listbox"], [role="tablist"], [role="radiogroup"]')));
			const mod = e.metaKey || e.ctrlKey;
			if (mod && e.key === ",") {
				e.preventDefault();
				s.openSettings();
			} else if (mod && e.key.toLowerCase() === "s") {
				e.preventDefault();
				void saveProject(e.shiftKey);
			} else if (mod && !e.shiftKey && e.key.toLowerCase() === "n") {
				e.preventDefault();
				startNewProject();
			} else if (mod && e.key.toLowerCase() === "o") {
				e.preventDefault();
				void openProject();
			} else if (typing || ownKeys || s.locked || s.view.name !== "editor" || document.querySelector('[role="dialog"], [role="menu"]')) {
				return;
			} else if (mod && e.key.toLowerCase() === "z") {
				e.preventDefault();
				if (e.shiftKey) s.redo();
				else s.undo();
			} else if (e.key === " ") {
				e.preventDefault();
				if (s.project.clips.length) s.setPlaying(!s.playing);
			} else if (!mod && e.key.toLowerCase() === "r") replayLine();
			else if (!mod && e.key.toLowerCase() === "l") toggleLoop();
			else if (!mod && e.key.toLowerCase() === "m") usePlayback.setState({ muted: !usePlayback.getState().muted });
			else if (e.key.toLowerCase() === "s") splitAtPlayhead();
			else if (e.key === "Delete" || e.key === "Backspace") deleteSelection();
			else if (e.key === "Home") {
				e.preventDefault();
				s.seek(0);
			} else if (e.key === "End") {
				e.preventDefault();
				s.seek(Number.MAX_SAFE_INTEGER);
			} else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
				// The previous or next subtitle line: playhead on its start, and selected.
				const cue = neighbourCue(s.project.cues, s.time, e.key === "ArrowDown" ? 1 : -1);
				if (cue) {
					e.preventDefault();
					s.seek(cue.start);
					s.select({ kind: "cue", id: cue.id });
				}
			} else if (e.key === "ArrowLeft") s.seek(s.time - (e.shiftKey ? 5 : 1 / 30));
			else if (e.key === "ArrowRight") s.seek(s.time + (e.shiftKey ? 5 : 1 / 30));
			else if (e.key === "Escape") s.select(null);
		};
		window.addEventListener("keydown", onKey);
		return () => window.removeEventListener("keydown", onKey);
	}, []);
}

/**
 * Once: someone whose work is on this computer while Google Drive (or another cloud) is installed is offered to keep
 * it there instead (Settings → Folders). New installs with Google Drive use it from the start, so they never see this.
 */
async function offerCloudLibrary(): Promise<void> {
	const KEY = "kroma.cloudOffer";
	try {
		if (localStorage.getItem(KEY)) return;
	} catch {
		return;
	}
	const info = await window.kroma.libraryInfo?.().catch(() => null);
	const { e2e, smoke } = await window.kroma.info();
	if (!info || e2e || smoke || info.current.place !== "local") return;
	const cloud = info.options.find((o) => o.place === "gdrive" && o.dir) ?? info.options.find((o) => o.place !== "local" && o.place !== "custom" && o.dir);
	if (!cloud) return;
	try {
		localStorage.setItem(KEY, "shown");
	} catch {
		// shown again next time
	}
	const name = placeName(cloud.place);
	setTimeout(() => useEditor.getState().showToast(t("Keep your work on {name}?", { name }), "info", t("Your projects and videos are only on this computer. In {name} they're kept online and open on any computer.", { name }), { label: t("Set up"), onClick: () => useEditor.getState().openSettings("folders") }), 4000);
}
