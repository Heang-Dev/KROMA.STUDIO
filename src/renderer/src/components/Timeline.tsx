import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { create } from "zustand";
import { AlertTriangle, AudioLines, Crop, Gauge, Lock, Timer, CheckCircle2, ChevronLeft, ChevronRight, ChevronsDownUp, ChevronsUpDown, Copy, Eraser, FilePlus2, Languages, Merge, Mic, MoreHorizontal, MoveHorizontal, Pencil, Plus, Scissors, Trash2, ZoomIn, ZoomOut } from "lucide-react";
import { type Cue, type MediaItem, type MediaVisuals, type Project, clipSpeed } from "@shared/types";
import { type BrandClip, brandParts, brandSeconds, sponsorTime } from "@shared/brand";
import { planVoice } from "@shared/voice";
import { type PlacedClip, setClipSpeed, deleteClip, formatTime, moveClip, placeClips, rulerLabel, rulerScale, splitAt, totalDuration, trimClip } from "@/lib/timeline";
import { MIN_CUE, readableZoom, addCueAt, cueIssues, cueRows, duplicateCue, mergeWithNext, nextAfter, snapTime, sortCues, splitCue, type CueIssue } from "@/lib/cueEdit";
import { findMissedLines, fixLongTimings, importFiles, isCurrent, longTimingIds, missedSpeechGaps, translateCues, voiceCues, voiceSettings } from "@/lib/actions";
import { hasWrongScript, languageOf } from "@shared/languages";
import { castColor } from "@/lib/cast";
import { cn } from "@/lib/utils";
import { PANEL_LIMITS, useLayout } from "@/state/layout";
import { useMediaVisuals } from "@/state/visuals";
import { mediaUrl } from "./Preview";
import { useEditor } from "@/state/store";
import { ResizeHandle } from "./ResizeHandle";
import { Slider } from "@/components/ui/slider";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuShortcut, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { IconButton, SliderField } from "./common";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { t } from "@shared/i18n";

const PAD = 16;
const RULER = 28;
const VIDEO_TRACK = 64;
const VOICE_TRACK = 30;
/** The overview bar's height (the whole video, above the ruler). */
const OVERVIEW = 30;
const HEAD = 72;
/** How close (in pixels) an edge has to come to another edge or the playhead to snap onto it. */
const SNAP_PX = 6;

// How the timeline is shown (a per-machine view preference, kept in localStorage), and the line being typed into.
type ViewPrefs = { expanded: boolean; showSource: boolean; showVoice: boolean; snap: boolean };
const VIEW_KEY = "kroma.timeline.view";
const loadView = (): ViewPrefs => {
	const defaults: ViewPrefs = { expanded: false, showSource: true, showVoice: true, snap: true };
	try {
		return { ...defaults, ...JSON.parse(localStorage.getItem(VIEW_KEY) || "{}") };
	} catch {
		return defaults;
	}
};
interface TimelineView extends ViewPrefs {
	set: (patch: Partial<ViewPrefs>) => void;
	editing: string | null;
	edit: (id: string | null) => void;
	menu: { id: string; x: number; y: number } | null;
	openMenu: (menu: { id: string; x: number; y: number } | null) => void;
	/** The panel height and zoom before expanding, to go back to. */
	before: { height: number; zoom: number } | null;
}
export const useTimelineView = create<TimelineView>((set, get) => ({
	...loadView(),
	set: (patch) => {
		set(patch);
		const { expanded, showSource, showVoice, snap } = get();
		try {
			localStorage.setItem(VIEW_KEY, JSON.stringify({ expanded, showSource, showVoice, snap }));
		} catch {
			// storage unavailable: the view lasts until the app closes
		}
	},
	editing: null,
	edit: (editing) => set({ editing }),
	menu: null,
	openMenu: (menu) => set({ menu }),
	before: null,
}));

/** What the timeline remembers while it's gone (another page is open): whose zoom it set, and where it was scrolled. */
const memory: { key: string | null; cuesSeen: boolean; left: number; top: number } = { key: null, cuesSeen: false, left: 0, top: 0 };

/** Height of one row of subtitle lines. */
const rowHeight = (expanded: boolean, showSource: boolean) => (expanded ? (showSource ? 76 : 58) : showSource ? 38 : 26);
/** The most the panel grows by itself to show more rows (the rest scrolls), and the most Expand takes of the window. */
const AUTO_GROW_MAX = 300;
const EXPAND_SHARE = 0.5;

export function splitAtPlayhead(): void {
	const { time, update, selection } = useEditor.getState();
	// A selected subtitle line under the playhead is cut; otherwise the video is.
	if (selection?.kind === "cue") {
		const cue = useEditor.getState().project.cues.find((c) => c.id === selection.id);
		if (cue && time > cue.start && time < cue.end) {
			update((p) => ({ ...p, cues: splitCue(p.cues, selection.id, time) }));
			return;
		}
	}
	update((p) => ({ ...p, clips: splitAt(p.clips, time) }));
}

export function deleteSelection(): void {
	const { selection, update, select } = useEditor.getState();
	if (!selection) return;
	if (selection.kind === "clip") update((p) => ({ ...p, ...deleteClip(p.clips, p.cues, selection.id) }));
	else if (selection.kind === "object") update((p) => ({ ...p, objects: (p.objects ?? []).filter((o) => o.id !== selection.id) }));
	else update((p) => ({ ...p, cues: p.cues.filter((c) => c.id !== selection.id) }));
	select(null);
}

/** A new empty subtitle line at the playhead, selected and open for typing. */
export function addSubtitleAtPlayhead(): void {
	const { time, update, select, project } = useEditor.getState();
	const { cues, cue } = addCueAt(project.cues, time, totalDuration(project.clips));
	update((p) => ({ ...p, cues }));
	select({ kind: "cue", id: cue.id });
	useTimelineView.getState().edit(cue.id);
}

function cueAction(id: string, action: "split" | "merge" | "duplicate" | "delete"): void {
	const { update, select, time } = useEditor.getState();
	if (action === "split") update((p) => ({ ...p, cues: splitCue(p.cues, id, time) }));
	else if (action === "merge") update((p) => ({ ...p, cues: mergeWithNext(p.cues, id) }));
	else if (action === "duplicate") {
		const { cues, cue } = duplicateCue(useEditor.getState().project.cues, id);
		update((p) => ({ ...p, cues }));
		if (cue) select({ kind: "cue", id: cue.id });
	} else {
		update((p) => ({ ...p, cues: p.cues.filter((c) => c.id !== id) }));
		select(null);
	}
}

/** Clearing parts of the project, each after asking (and undoable with Cmd+Z). */
function clearPart(part: "subtitles" | "translations" | "voices" | "timeline"): void {
	const { update, select } = useEditor.getState();
	const ask = {
		subtitles: t("Delete every subtitle line (and its voice-over)? You can undo this."),
		translations: t("Clear the Khmer text of every line, keeping the original lines? You can undo this."),
		voices: t("Remove every voice-over recording? You can make them again in Voices. You can undo this."),
		timeline: t("Clear the timeline: remove the video clips and every subtitle line? Your files stay in Media. You can undo this."),
	}[part];
	if (!window.confirm(ask)) return;
	const noVoices = (p: Project) => (p.voice ? { ...p.voice, lines: {} } : p.voice);
	update((p) => {
		if (part === "subtitles") return { ...p, cues: [], voice: noVoices(p) };
		if (part === "translations") return { ...p, cues: p.cues.map((c) => ({ ...c, text: "" })) };
		if (part === "voices") return { ...p, voice: noVoices(p) };
		return { ...p, clips: [], cues: [], voice: noVoices(p) };
	});
	select(null);
	useTimelineView.getState().edit(null);
}

const ISSUE_LABEL: Record<CueIssue, string> = { untranslated: "Not translated yet", mixed: "Mixed with another script", "no-voice": "No voice-over yet" };
const ISSUE_DOT: Record<CueIssue, string> = { untranslated: "bg-warning", mixed: "bg-orange-500", "no-voice": "bg-destructive" };

export function Timeline() {
	const project = useEditor((s) => s.project);
	const zoom = useEditor((s) => s.zoom);
	const height = useLayout((s) => s.sizes.timeline);
	const setZoom = useEditor((s) => s.setZoom);
	const selection = useEditor((s) => s.selection);
	const view = useTimelineView();
	const scrollRef = useRef<HTMLDivElement>(null);
	const headRef = useRef<HTMLDivElement>(null);
	const [visible, setVisible] = useState({ left: 0, width: 1000 });
	const total = totalDuration(project.clips);
	const placed = placeClips(project.clips);
	// The outro's locked block after the end (Style → Brand) is part of what fits on screen.
	const brandAfter = brandParts(project.brand);
	const outroSeconds = brandSeconds(brandAfter.outro) + brandAfter.sponsors.filter((x) => x.place === "end").reduce((sum, x) => sum + brandSeconds(x.clip), 0);
	const width = (total + outroSeconds) * zoom + PAD * 2 + 200;

	const voice = voiceSettings(project);
	const voiceOn = voice.enabled;
	const showVoice = voiceOn && view.showVoice;
	const { row, rows } = useMemo(() => cueRows(project.cues), [project.cues]);
	const language = languageOf(project.language).code;
	const issues = useMemo(() => cueIssues(project.cues, voiceOn, (c) => isCurrent(project, c), (c) => hasWrongScript(c.text, language)), [project, voiceOn, language]);
	const lane = rowHeight(view.expanded, view.showSource);
	const subTrack = rows * lane + 6;
	const tracks = [
		{ key: "subtitles", label: rows > 1 ? t("Subtitles ({rows} rows)", { rows }) : t("Subtitles"), height: subTrack },
		...(showVoice ? [{ key: "voice", label: t("Voice"), height: VOICE_TRACK }] : []),
		{ key: "video", label: t("Video"), height: VIDEO_TRACK },
	];
	const top = (key: string) => RULER + tracks.slice(0, tracks.findIndex((x) => x.key === key)).reduce((n, x) => n + x.height, 0);
	const contentHeight = RULER + tracks.reduce((n, x) => n + x.height, 0);

	const fit = useCallback(() => {
		const el = scrollRef.current;
		if (el && total > 0) setZoom((el.clientWidth - PAD * 2 - 40) / (total + outroSeconds));
	}, [total, outroSeconds, setZoom]);

	// A project's first video (or its first subtitles) zooms to where lines can be read; coming back from another page
	// keeps the zoom and the scroll as they were (the timeline is rebuilt then, so they're remembered in `memory`).
	const key = project.media[0]?.id ?? null;
	const restored = useRef(false);
	const autoZoom = useCallback(() => {
		const el = scrollRef.current;
		if (!el || total <= 0) return;
		const next = readableZoom(useEditor.getState().project.cues, (el.clientWidth - PAD * 2 - 40) / (total + outroSeconds));
		setZoom(next);
		// Keep the playhead in view.
		requestAnimationFrame(() => {
			el.scrollLeft = Math.max(0, PAD + useEditor.getState().time * next - el.clientWidth / 3);
		});
	}, [total, outroSeconds, setZoom]);
	useLayoutEffect(() => {
		const el = scrollRef.current;
		if (!restored.current && el && memory.key === key) {
			el.scrollLeft = memory.left;
			el.scrollTop = memory.top;
		}
		restored.current = true;
		if (total > 0 && memory.key !== key) {
			memory.key = key;
			memory.cuesSeen = project.cues.length > 0;
			autoZoom();
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [key, total]);
	// Subtitles made for the first time: zoom in if their lines are too narrow to read.
	useEffect(() => {
		if (memory.key !== key || memory.cuesSeen || !project.cues.length) return;
		memory.cuesSeen = true;
		autoZoom();
	}, [key, project.cues.length, autoZoom]);

	const onScroll = () => {
		const el = scrollRef.current;
		if (!el) return;
		setVisible({ left: el.scrollLeft, width: el.clientWidth });
		if (headRef.current) headRef.current.scrollTop = el.scrollTop;
		if (restored.current) {
			memory.left = el.scrollLeft;
			memory.top = el.scrollTop;
		}
	};
	useEffect(onScroll, []);

	// The panel grows to show every track (up to its largest size) when more rows appear, so the voice and video
	// tracks never end up hidden below the subtitles. Only when the need grows: the user can still make it smaller.
	const needed = 40 + (total > 0 ? OVERVIEW + 8 : 0) + contentHeight + 14;
	const lastNeeded = useRef(0);
	useEffect(() => {
		if (needed > lastNeeded.current) {
			const layout = useLayout.getState();
			const cap = view.expanded ? Math.round(window.innerHeight * EXPAND_SHARE) : AUTO_GROW_MAX;
			if (needed > layout.sizes.timeline && layout.sizes.timeline < cap) layout.resize("timeline", Math.min(PANEL_LIMITS.timeline.max, cap, needed));
		}
		lastNeeded.current = needed;
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [needed]);

	// Expanded: taller rows with the whole text, zoomed in so a typical line is wide enough to read, and the panel
	// grows to show every row. Collapsing goes back to the size and zoom from before.
	const toggleExpanded = () => {
		const layout = useLayout.getState();
		if (!view.expanded) {
			useTimelineView.setState({ before: { height: layout.sizes.timeline, zoom } });
			view.set({ expanded: true });
			const lengths = project.cues.map((c) => c.end - c.start).sort((a, b) => a - b);
			const typical = lengths[Math.floor(lengths.length / 2)];
			if (typical && typical * zoom < 170) {
				const next = Math.min(400, 170 / typical);
				setZoom(next);
				// Keep the playhead where it was on screen.
				const el = scrollRef.current;
				if (el) {
					const at = PAD + useEditor.getState().time * zoom - el.scrollLeft;
					requestAnimationFrame(() => (el.scrollLeft = PAD + useEditor.getState().time * next - at));
				}
			}
		} else {
			view.set({ expanded: false });
			const before = useTimelineView.getState().before;
			if (before) {
				layout.resize("timeline", before.height);
				setZoom(before.zoom);
			}
		}
		layout.persist();
	};

	// The wheel: pinch / Cmd+wheel zooms around the pointer; a plain wheel scrolls along the video (a timeline is
	// wide, not tall); Shift+wheel scrolls through the rows. A trackpad's sideways swipe scrolls as it always did.
	// A native listener, so the page doesn't scroll as well (React's wheel listeners can't stop that).
	const zoomRef = useRef(zoom);
	zoomRef.current = zoom;
	useEffect(() => {
		const el = scrollRef.current;
		if (!el) return;
		const onWheel = (e: WheelEvent) => {
			if (e.ctrlKey || e.metaKey) {
				e.preventDefault();
				const z = zoomRef.current;
				const at = (e.clientX - el.getBoundingClientRect().left + el.scrollLeft - PAD) / z;
				const next = Math.max(0.5, Math.min(400, z * Math.exp(-e.deltaY * 0.01)));
				setZoom(next);
				requestAnimationFrame(() => {
					el.scrollLeft = at * next + PAD - (e.clientX - el.getBoundingClientRect().left);
				});
			} else if (e.shiftKey) {
				e.preventDefault();
				el.scrollTop += e.deltaY || e.deltaX;
			} else if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
				e.preventDefault();
				el.scrollLeft += e.deltaY;
			}
		};
		el.addEventListener("wheel", onWheel, { passive: false });
		return () => el.removeEventListener("wheel", onWheel);
	}, [setZoom]);

	const timeFromEvent = (clientX: number) => {
		const el = scrollRef.current!;
		return Math.max(0, (clientX - el.getBoundingClientRect().left + el.scrollLeft - PAD) / zoom);
	};

	const scrubStart = (e: ReactPointerEvent) => {
		if (e.button !== 0) return;
		(e.target as Element).setPointerCapture(e.pointerId);
		useEditor.getState().seek(timeFromEvent(e.clientX));
		if (!(e.target as Element).closest("[data-playhead]")) useEditor.getState().select(null);
		const move = (ev: PointerEvent) => useEditor.getState().seek(timeFromEvent(ev.clientX));
		const up = () => {
			window.removeEventListener("pointermove", move);
			window.removeEventListener("pointerup", up);
		};
		window.addEventListener("pointermove", move);
		window.addEventListener("pointerup", up);
	};

	// Jump to a line: playhead on it, selected, scrolled into view.
	const goTo = (id: string, start: number) => {
		const s = useEditor.getState();
		s.seek(start);
		s.select({ kind: "cue", id });
		const el = scrollRef.current;
		if (el) {
			const x = PAD + start * zoom;
			if (x < el.scrollLeft + 40 || x > el.scrollLeft + el.clientWidth - 80) el.scrollLeft = x - el.clientWidth / 3;
			const y = top("subtitles") + (row.get(id) ?? 0) * lane;
			if (y < el.scrollTop + RULER || y + lane > el.scrollTop + el.clientHeight) el.scrollTop = y - RULER - 4;
		}
	};
	const stepIssue = (back: boolean) => {
		const next = nextAfter(issues, useEditor.getState().time, back);
		if (next) goTo(next.id, next.start);
	};

	// Dragging a clip's body reorders it; the bar shows where it will land.
	const [dropAt, setDropAt] = useState<number | null>(null);
	const reorderStart = useCallback(
		(e: ReactPointerEvent, id: string) => {
			const startX = e.clientX;
			let target: number | null = null;
			const targetFor = (clientX: number) => {
				const t = timeFromEvent(clientX);
				const others = placeClips(useEditor.getState().project.clips).filter((c) => c.id !== id);
				const index = others.filter((c) => (c.start + c.end) / 2 < t).length;
				const boundary = index === 0 ? 0 : others[index - 1].end;
				// `others` positions exclude the dragged clip, so map the boundary back onto the current layout.
				const current = placeClips(useEditor.getState().project.clips);
				const anchor = index === 0 ? current.find((c) => c.id === others[0]?.id)?.start ?? 0 : current.find((c) => c.id === others[index - 1].id)?.end ?? boundary;
				return { index, anchor };
			};
			const move = (ev: PointerEvent) => {
				if (target === null && Math.abs(ev.clientX - startX) < 6) return;
				const { index, anchor } = targetFor(ev.clientX);
				target = index;
				setDropAt(anchor);
			};
			const up = () => {
				window.removeEventListener("pointermove", move);
				window.removeEventListener("pointerup", up);
				setDropAt(null);
				if (target !== null) {
					const to = target;
					useEditor.getState().update((p) => ({ ...p, ...moveClip(p.clips, p.cues, id, to) }));
				}
			};
			window.addEventListener("pointermove", move);
			window.addEventListener("pointerup", up);
		},
		// eslint-disable-next-line react-hooks/exhaustive-deps
		[zoom],
	);

	const visibleStart = (visible.left - PAD) / zoom - 5;
	const visibleEnd = (visible.left + visible.width) / zoom + 5;
	const visibleCues = project.cues.filter((c) => c.end >= visibleStart && c.start <= visibleEnd);
	const castIndex = (cue: Cue) => (cue.speaker ? (voice.cast ?? []).findIndex((m) => m.name === cue.speaker) : -1);
	const issueOf = useMemo(() => new Map(issues.map((i) => [i.id, i.issue])), [issues]);
	const selectedCue = selection?.kind === "cue" ? selection.id : null;
	const empty = !project.clips.length && !project.cues.length;
	const untranslated = issues.filter((i) => i.issue === "untranslated").length;
	const mixedIds = issues.filter((i) => i.issue === "mixed").map((i) => i.id);
	const unvoiced = issues.length - untranslated - mixedIds.length;

	return (
		<section className="relative flex shrink-0 flex-col border-t border-border bg-card" style={{ height }}>
			<ResizeHandle panel="timeline" edge="top" label={t("Resize the timeline")} />
			<div className="flex h-10 shrink-0 items-center gap-1 border-b border-border px-2">
				<IconButton label={t("Split at the playhead (S)")} onClick={splitAtPlayhead} disabled={!total}>
					<Scissors className="size-4" />
				</IconButton>
				<IconButton label={t("Delete the selection (Delete)")} onClick={deleteSelection} disabled={!selection}>
					<Trash2 className="size-4" />
				</IconButton>
				<Button variant="ghost" size="sm" className="h-7 gap-1 px-2 text-xs" onClick={addSubtitleAtPlayhead} disabled={!total}>
					<Plus className="size-3.5" /> {t("Add subtitle")}
				</Button>
				<div className="mx-1 h-5 w-px bg-border" />
				{project.cues.length > 0 &&
					(issues.length ? (
						<div className="flex items-center rounded-md border border-warning/40 bg-warning/10 text-warning">
							<IconButton label={t("Previous line to fix")} className="size-7 text-warning hover:text-warning" onClick={() => stepIssue(true)}>
								<ChevronLeft className="size-3.5" />
							</IconButton>
							<Tooltip>
								<TooltipTrigger asChild>
									<button type="button" className="flex items-center gap-1 px-1 text-[11px] font-medium" onClick={() => stepIssue(false)}>
										<AlertTriangle className="size-3.5" />
										{t("{count} to fix", { count: issues.length })}
									</button>
								</TooltipTrigger>
								<TooltipContent>
									{[untranslated ? t("{count} not translated", { count: untranslated }) : "", mixedIds.length ? t("{count} mixed with another script", { count: mixedIds.length }) : "", unvoiced ? t("{count} without a voice-over", { count: unvoiced }) : ""].filter(Boolean).join(" · ")}
									<span className="ml-1.5 opacity-60">{t("Click to go to the next one")}</span>
								</TooltipContent>
							</Tooltip>
							<IconButton label={t("Next line to fix")} className="size-7 text-warning hover:text-warning" onClick={() => stepIssue(false)}>
								<ChevronRight className="size-3.5" />
							</IconButton>
						</div>
					) : (
						<span className="flex items-center gap-1 text-[11px] text-success">
							<CheckCircle2 className="size-3.5" /> {t("Every line is ready")}
						</span>
					))}
				{selection?.kind === "clip" && <ClipControls id={selection.id} />}
				<span className="ml-2 hidden truncate text-[11px] text-muted-foreground lg:inline">
					{selection?.kind === "clip"
						? t("Video clip selected · drag to reorder, edges to trim")
						: selection?.kind === "cue"
							? t("Subtitle selected · drag to move, edges to retime, double-click to type")
							: project.cues.length
								? t("Double-click a line to type · right-click for more")
								: ""}
				</span>
				<div className="ml-auto flex items-center gap-1">
					<IconButton label={view.expanded ? t("Collapse the timeline") : t("Expand: show every line in full")} onClick={toggleExpanded} aria-pressed={view.expanded} className={view.expanded ? "bg-accent text-accent-foreground" : ""}>
						{view.expanded ? <ChevronsDownUp className="size-4" /> : <ChevronsUpDown className="size-4" />}
					</IconButton>
					<TimelineMenu selectedCue={selectedCue} mixed={mixedIds} voiceOn={voiceOn} hasCues={project.cues.length > 0} hasClips={project.clips.length > 0} hasVoices={Object.keys(voice.lines).length > 0} />
					<div className="mx-1 h-5 w-px bg-border" />
					<IconButton label={t("Zoom out")} onClick={() => setZoom(zoom / 1.5)}>
						<ZoomOut className="size-4" />
					</IconButton>
					<div className="w-28 px-1">
						<Slider min={0} max={1} step={0.001} value={[Math.log(zoom / 0.5) / Math.log(800)]} onValueChange={(v) => setZoom(0.5 * 800 ** (Array.isArray(v) ? v[0] : v))} aria-label={t("Zoom")} />
					</div>
					<IconButton label={t("Zoom in")} onClick={() => setZoom(zoom * 1.5)}>
						<ZoomIn className="size-4" />
					</IconButton>
					<IconButton label={t("Fit the whole video")} onClick={fit} disabled={!total}>
						<MoveHorizontal className="size-4" />
					</IconButton>
				</div>
			</div>

			{total > 0 && <Overview total={total} zoom={zoom} visible={visible} scrollRef={scrollRef} issueOf={issueOf} />}
			<div className="relative flex min-h-0 flex-1">
				<div className="flex w-[72px] shrink-0 flex-col border-r border-border text-[11px] text-muted-foreground">
					<div className="shrink-0 border-b border-border" style={{ height: RULER }} />
					<div ref={headRef} className="min-h-0 flex-1 overflow-hidden">
						{tracks.map((track) => (
							<div key={track.key} className="flex items-start border-b border-border/50 px-3 pt-2 leading-tight" style={{ height: track.height }}>
								{track.label}
							</div>
						))}
					</div>
				</div>
				<div ref={scrollRef} className="relative min-w-0 flex-1 overflow-auto" onScroll={onScroll}>
					<div className="relative" style={{ width, height: Math.max(contentHeight, 0), minHeight: "100%" }}>
						<Ruler zoom={zoom} total={total} view={visible} guideHeight={Math.max(RULER, Math.min(contentHeight, (scrollRef.current?.clientHeight ?? contentHeight) - 1))} onPointerDown={scrubStart} />
						<div className="absolute right-0 left-0 border-b border-border/50" style={{ top: top("subtitles"), height: subTrack }} onPointerDown={scrubStart}>
							{visibleCues.map((cue) => (
								<CueBlock
									key={cue.id}
									cue={cue}
									zoom={zoom}
									row={row.get(cue.id) ?? 0}
									lane={lane}
									expanded={view.expanded}
									showSource={view.showSource}
									selected={selectedCue === cue.id}
									issue={issueOf.get(cue.id)}
									color={castColor(castIndex(cue))}
									speaker={cue.speaker}
								/>
							))}
						</div>
						{showVoice && <VoiceTrack project={project} zoom={zoom} top={top("voice")} onSelect={goTo} />}
						<div className="absolute right-0 left-0" style={{ top: top("video"), height: VIDEO_TRACK }} onPointerDown={scrubStart}>
							{placed.map((clip) => (
								<ClipBlock key={clip.id} clip={clip} zoom={zoom} media={project.media.find((m) => m.id === clip.mediaId)} selected={selection?.kind === "clip" && selection.id === clip.id} view={visible} onReorder={reorderStart} />
							))}
							{dropAt !== null && <div className="pointer-events-none absolute top-0 bottom-0 z-20 w-[3px] -translate-x-1/2 rounded-none bg-primary" style={{ left: PAD + dropAt * zoom }} />}
							<BrandMarks project={project} total={total} zoom={zoom} />
						</div>
						<Playhead zoom={zoom} scrollRef={scrollRef} onScrub={scrubStart} />
					</div>
				</div>
				{empty && (
					<div className="pointer-events-none absolute inset-0 flex items-center justify-center">
						<div className="pointer-events-auto flex flex-col items-center gap-2 rounded-lg border border-dashed border-border bg-card/90 px-6 py-4 text-center">
							<p className="text-sm font-medium">{t("Add a video to start")}</p>
							<p className="text-xs text-muted-foreground">{t("Its clips, subtitles and voice-over will show here, ready to edit.")}</p>
							<Button size="sm" variant="outline" className="gap-1.5" onClick={() => void importFiles()}>
								<FilePlus2 className="size-3.5" /> {t("Add a video")}
							</Button>
						</div>
					</div>
				)}
			</div>
			<CueContextMenu />
		</section>
	);
}

/** The ⋯ menu: what the timeline shows, the selected line's actions, and clearing. */
function TimelineMenu({ selectedCue, mixed, voiceOn, hasCues, hasClips, hasVoices }: { selectedCue: string | null; mixed: string[]; voiceOn: boolean; hasCues: boolean; hasClips: boolean; hasVoices: boolean }) {
	const view = useTimelineView();
	// Stretches of the video with no lines (worked out when the menu opens).
	const [gaps, setGaps] = useState(0);
	const [longTimings, setLongTimings] = useState(0);
	return (
		<DropdownMenu
			onOpenChange={(open) => {
				if (!open) return;
				setGaps(hasCues ? (missedSpeechGaps()?.gaps.length ?? 0) : 0);
				setLongTimings(longTimingIds(useEditor.getState().project).length);
			}}
		>
			<Tooltip>
				<TooltipTrigger asChild>
					<DropdownMenuTrigger asChild>
						<Button variant="ghost" size="icon-sm" aria-label={t("More timeline options")}>
							<MoreHorizontal className="size-4" />
						</Button>
					</DropdownMenuTrigger>
				</TooltipTrigger>
				<TooltipContent>{t("More timeline options")}</TooltipContent>
			</Tooltip>
			<DropdownMenuContent align="end" className="w-72">
				<DropdownMenuLabel className="text-xs text-muted-foreground">{t("Show")}</DropdownMenuLabel>
				<DropdownMenuCheckboxItem checked={view.showSource} onCheckedChange={(v) => view.set({ showSource: Boolean(v) })}>
					{t("The original line under the Khmer")}
				</DropdownMenuCheckboxItem>
				<DropdownMenuCheckboxItem checked={view.showVoice} disabled={!voiceOn} onCheckedChange={(v) => view.set({ showVoice: Boolean(v) })}>
					{t("The voice-over track")}
				</DropdownMenuCheckboxItem>
				<DropdownMenuCheckboxItem checked={view.snap} onCheckedChange={(v) => view.set({ snap: Boolean(v) })}>
					{t("Snap to other lines and the playhead")}
				</DropdownMenuCheckboxItem>
				{selectedCue && (
					<>
						<DropdownMenuSeparator />
						<DropdownMenuLabel className="text-xs text-muted-foreground">{t("Selected line")}</DropdownMenuLabel>
						<CueMenuItems id={selectedCue} />
					</>
				)}
				<DropdownMenuSeparator />
				{(mixed.length > 0 || gaps > 0 || longTimings > 0) && (
					<>
						<DropdownMenuLabel className="text-xs text-muted-foreground">{t("Fix")}</DropdownMenuLabel>
						{gaps > 0 && (
							<DropdownMenuItem onSelect={() => void findMissedLines()}>
								<AudioLines /> {gaps === 1 ? t("Find missed lines (1 stretch without lines)") : t("Find missed lines ({n} stretches without lines)", { n: gaps })}
							</DropdownMenuItem>
						)}
						{longTimings > 0 && (
							<DropdownMenuItem onSelect={() => void fixLongTimings()}>
								<Timer /> {longTimings === 1 ? t("Fit 1 too-long line to its speech") : t("Fit {n} too-long lines to their speech", { n: longTimings })}
							</DropdownMenuItem>
						)}
						{mixed.length > 0 && (
							<DropdownMenuItem onSelect={() => void translateCues(false, mixed)}>
								<Languages /> {mixed.length === 1 ? t("Re-translate 1 mixed line") : t("Re-translate {n} mixed lines", { n: mixed.length })}
							</DropdownMenuItem>
						)}
						<DropdownMenuSeparator />
					</>
				)}
				<DropdownMenuLabel className="text-xs text-muted-foreground">{t("Clear")}</DropdownMenuLabel>
				<DropdownMenuItem disabled={!hasCues} onSelect={() => clearPart("translations")}>
					<Eraser /> {t("Clear the Khmer text…")}
				</DropdownMenuItem>
				<DropdownMenuItem disabled={!hasVoices} onSelect={() => clearPart("voices")}>
					<Mic /> {t("Remove all voice-overs…")}
				</DropdownMenuItem>
				<DropdownMenuItem variant="destructive" disabled={!hasCues} onSelect={() => clearPart("subtitles")}>
					<Trash2 /> {t("Delete all subtitles…")}
				</DropdownMenuItem>
				<DropdownMenuItem variant="destructive" disabled={!hasCues && !hasClips} onSelect={() => clearPart("timeline")}>
					<Trash2 /> {t("Clear the timeline…")}
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

/** One line's actions (in the ⋯ menu and on right-click). */
function CueMenuItems({ id }: { id: string }) {
	const cues = useEditor((s) => s.project.cues);
	const time = useEditor((s) => s.time);
	const cue = cues.find((c) => c.id === id);
	if (!cue) return null;
	const sorted = sortCues(cues);
	const last = sorted[sorted.length - 1]?.id === id;
	const canSplit = time >= cue.start + MIN_CUE && time <= cue.end - MIN_CUE;
	return (
		<>
			<DropdownMenuItem onSelect={() => useTimelineView.getState().edit(id)}>
				<Pencil /> {t("Edit the text")}
			</DropdownMenuItem>
			<DropdownMenuItem disabled={!canSplit} onSelect={() => cueAction(id, "split")}>
				<Scissors /> {t("Split at the playhead")}
			</DropdownMenuItem>
			<DropdownMenuItem disabled={last} onSelect={() => cueAction(id, "merge")}>
				<Merge /> {t("Merge with the next line")}
			</DropdownMenuItem>
			<DropdownMenuItem onSelect={() => cueAction(id, "duplicate")}>
				<Copy /> {t("Duplicate")}
			</DropdownMenuItem>
			<DropdownMenuItem variant="destructive" onSelect={() => cueAction(id, "delete")}>
				<Trash2 /> {t("Delete")}
				<DropdownMenuShortcut>⌫</DropdownMenuShortcut>
			</DropdownMenuItem>
		</>
	);
}

/** Right-click on a line: its actions, at the pointer. */
function CueContextMenu() {
	const menu = useTimelineView((s) => s.menu);
	const openMenu = useTimelineView((s) => s.openMenu);
	return (
		<DropdownMenu open={Boolean(menu)} onOpenChange={(open) => !open && openMenu(null)}>
			<DropdownMenuTrigger asChild>
				<div className="pointer-events-none fixed size-0" style={{ left: menu?.x ?? 0, top: menu?.y ?? 0 }} />
			</DropdownMenuTrigger>
			<DropdownMenuContent align="start" className="w-64">
				{menu && <CueMenuItems id={menu.id} />}
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

/**
 * Drag helper: snapshots the project on press so each move is computed from the original, not compounded. `onDrag`
 * hears when a drag really starts (past a few pixels) and ends.
 */
function dragHandler(onMove: (original: Project, dx: number) => Project, onDrag?: (dragging: boolean) => void) {
	return (e: ReactPointerEvent) => {
		if (e.button !== 0) return;
		e.stopPropagation();
		const startX = e.clientX;
		const original = useEditor.getState().project;
		let moved = false;
		const move = (ev: PointerEvent) => {
			const dx = ev.clientX - startX;
			if (!moved && Math.abs(dx) < 3) return;
			if (!moved) {
				useEditor.getState().checkpoint();
				onDrag?.(true);
			}
			moved = true;
			useEditor.getState().update((current) => keepWhatArrived(original, onMove(original, dx), current), false);
		};
		const up = () => {
			window.removeEventListener("pointermove", move);
			window.removeEventListener("pointerup", up);
			if (moved) {
				onDrag?.(false);
				// Keep the lines in time order (the preview finds the line on screen by it).
				useEditor.getState().update((p) => ({ ...p, cues: sortCues(p.cues) }), false);
			}
		};
		window.addEventListener("pointermove", move);
		window.addEventListener("pointerup", up);
	};
}

/**
 * A drag is worked out from the project as it was when the drag began (so moves don't add up), but text, voices and
 * lines that arrived during the drag (a translation filling in) must stay: only the times and the clips come from the
 * drag; everything else, and any line added meanwhile, comes from the project as it is now.
 */
export function keepWhatArrived(original: Project, dragged: Project, current: Project): Project {
	const now = new Map(current.cues.map((c) => [c.id, c]));
	const before = new Set(original.cues.map((c) => c.id));
	const draggedIds = new Set(dragged.cues.map((c) => c.id));
	const cues = dragged.cues.map((c) => {
		const cur = now.get(c.id);
		return cur ? { ...cur, start: c.start, end: c.end } : c;
	});
	// Lines added while dragging (not in the project when the drag began).
	for (const c of current.cues) if (!before.has(c.id) && !draggedIds.has(c.id)) cues.push(c);
	return { ...current, clips: dragged.clips, cues };
}

/** Edges a dragged line can snap to: the other lines' edges and the playhead. */
function snapTargets(cues: Cue[], id: string): number[] {
	const out = [useEditor.getState().time];
	for (const c of cues) if (c.id !== id) out.push(c.start, c.end);
	return out;
}

const CueBlock = memo(function CueBlock({
	cue,
	zoom,
	row,
	lane,
	expanded,
	showSource,
	selected,
	issue,
	color,
	speaker,
}: {
	cue: Cue;
	zoom: number;
	row: number;
	lane: number;
	expanded: boolean;
	showSource: boolean;
	selected: boolean;
	issue?: CueIssue;
	color: string;
	speaker?: string;
}) {
	const [dragging, setDragging] = useState(false);
	const editing = useTimelineView((s) => s.editing === cue.id);
	const edit = (mode: "move" | "start" | "end") =>
		dragHandler((p, dx) => {
			const snap = useTimelineView.getState().snap;
			const targets = snap ? snapTargets(p.cues, cue.id) : [];
			const reach = SNAP_PX / zoom;
			const d = dx / zoom;
			return {
				...p,
				cues: p.cues.map((c) => {
					if (c.id !== cue.id) return c;
					const length = cue.end - cue.start;
					if (mode === "move") {
						let start = Math.max(0, cue.start + d);
						// Snap whichever edge is closer to something.
						const s1 = snapTime(start, targets, reach);
						const s2 = snapTime(start + length, targets, reach) - length;
						start = Math.abs(s1 - start) <= Math.abs(s2 - start) && s1 !== start ? s1 : s2 !== start ? s2 : start;
						return { ...c, start: Math.max(0, start), end: Math.max(0, start) + length };
					}
					if (mode === "start") return { ...c, start: Math.max(0, Math.min(snapTime(cue.start + d, targets, reach), cue.end - MIN_CUE)) };
					return { ...c, end: Math.max(snapTime(cue.end + d, targets, reach), cue.start + MIN_CUE) };
				}),
			};
		}, setDragging);
	const move = edit("move");
	const resizeStart = edit("start");
	const resizeEnd = edit("end");
	const width = Math.max(3, (cue.end - cue.start) * zoom - 2);
	const left = PAD + cue.start * zoom + 1;
	const untranslated = issue === "untranslated";
	const main = cue.text || cue.source;

	const block = (
		<div
			data-cue-block={cue.id}
			className={`absolute cursor-grab overflow-hidden rounded-md border text-white shadow-sm transition-[box-shadow] active:cursor-grabbing ${
				untranslated ? "border-dashed border-warning/70 bg-muted text-foreground" : "border-white/10 bg-track-subtitle/75 hover:bg-track-subtitle/90"
			} ${selected ? "z-10 bg-track-subtitle ring-2 ring-primary ring-offset-1 ring-offset-card" : ""}`}
			style={{ left, width, top: 3 + row * lane, height: lane - 4 }}
			onPointerDown={(e) => {
				if (e.button !== 0) return;
				const rect = e.currentTarget.getBoundingClientRect();
				useEditor.getState().seek(cue.start + (e.clientX - rect.left) / zoom);
				useEditor.getState().select({ kind: "cue", id: cue.id });
				move(e);
			}}
			onDoubleClick={(e) => {
				e.stopPropagation();
				useTimelineView.getState().edit(cue.id);
			}}
			onContextMenu={(e) => {
				e.preventDefault();
				useEditor.getState().select({ kind: "cue", id: cue.id });
				useTimelineView.getState().openMenu({ id: cue.id, x: e.clientX, y: e.clientY });
			}}
		>
			{/* The speaker's colour along the left edge. */}
			{color !== "transparent" && <div className="pointer-events-none absolute inset-y-0 left-0 w-[3px]" style={{ background: color }} />}
			{width > 18 && (
				<div className={`pointer-events-none flex h-full flex-col px-1.5 ${expanded ? "gap-0.5 py-1" : "justify-center"}`}>
					{expanded && width > 70 && (
						<div className="flex items-center gap-1 font-mono text-[9px] text-white/60">
							<span>{formatTime(cue.start, true)}</span>
							<span>·</span>
							<span>{(cue.end - cue.start).toFixed(1)}s</span>
							{speaker && <span className="truncate font-sans text-white/80">· {speaker}</span>}
						</div>
					)}
					<div className={`font-khmer text-[12px] leading-snug ${expanded ? (showSource && cue.source ? "line-clamp-2 break-words" : "line-clamp-3 break-words") : "truncate"} ${untranslated ? "text-muted-foreground italic" : ""}`}>{cue.text || (untranslated ? t("Not translated yet") : "")}</div>
					{showSource && cue.source && <div className={`text-[10px] leading-snug ${untranslated ? "text-foreground/80" : "text-white/60"} ${expanded ? "line-clamp-1 break-words" : "truncate"}`}>{cue.source}</div>}
				</div>
			)}
			{issue && width > 14 && <span className={`pointer-events-none absolute top-1 right-1 size-1.5 rounded-full ${ISSUE_DOT[issue]}`} />}
			{width > 10 && (
				<>
					<div className="absolute inset-y-0 left-0 w-1.5 cursor-ew-resize hover:bg-white/30" onPointerDown={resizeStart} />
					<div className="absolute inset-y-0 right-0 w-1.5 cursor-ew-resize hover:bg-white/30" onPointerDown={resizeEnd} />
				</>
			)}
		</div>
	);

	return (
		<>
			{dragging || editing || !main ? (
				block
			) : (
				<Tooltip>
					<TooltipTrigger asChild>{block}</TooltipTrigger>
					<TooltipContent side="top" className="max-w-sm">
						<div className="font-mono text-[10px] opacity-70">
							{formatTime(cue.start, true)} → {formatTime(cue.end, true)} · {(cue.end - cue.start).toFixed(1)}s{speaker ? ` · ${speaker}` : ""}
						</div>
						{cue.text && <div className="font-khmer text-sm leading-relaxed">{cue.text}</div>}
						{cue.source && <div className="text-xs opacity-80">{cue.source}</div>}
						{issue && <div className="mt-1 text-[11px] text-warning">{t(ISSUE_LABEL[issue])}</div>}
					</TooltipContent>
				</Tooltip>
			)}
			{dragging && (
				<div className="pointer-events-none absolute z-30 -translate-y-full rounded bg-popover px-1.5 py-0.5 font-mono text-[10px] whitespace-nowrap text-popover-foreground shadow" style={{ left, top: 3 + row * lane - 2 }}>
					{formatTime(cue.start, true)} → {formatTime(cue.end, true)} · {(cue.end - cue.start).toFixed(2)}s
				</div>
			)}
			{editing && <InlineEditor cue={cue} left={left} top={3 + row * lane} minWidth={width} />}
		</>
	);
});

/** Typing into a line right on the timeline: Enter saves, Shift+Enter adds a line break, Esc cancels. */
function InlineEditor({ cue, left, top, minWidth }: { cue: Cue; left: number; top: number; minWidth: number }) {
	const ref = useRef<HTMLTextAreaElement>(null);
	const [value, setValue] = useState(cue.text);
	const done = useRef(false);
	useLayoutEffect(() => {
		ref.current?.focus();
		ref.current?.select();
		ref.current?.scrollIntoView({ block: "nearest", inline: "nearest" });
	}, []);
	const finish = (save: boolean) => {
		if (done.current) return;
		done.current = true;
		if (save && value !== cue.text) useEditor.getState().update((p) => ({ ...p, cues: p.cues.map((c) => (c.id === cue.id ? { ...c, text: value } : c)) }));
		useTimelineView.getState().edit(null);
	};
	return (
		<div className="absolute z-40 flex flex-col gap-1 rounded-md border border-primary bg-popover p-1.5 shadow-lg" style={{ left, top, width: Math.max(260, minWidth) }} onPointerDown={(e) => e.stopPropagation()}>
			{cue.source && <div className="px-1 text-[11px] text-muted-foreground">{cue.source}</div>}
			<textarea
				ref={ref}
				value={value}
				rows={2}
				placeholder={t("Type the Khmer line")}
				className="w-full resize-none rounded-sm bg-background px-1.5 py-1 font-khmer text-sm text-foreground outline-none"
				onChange={(e) => setValue(e.target.value)}
				onBlur={() => finish(true)}
				onKeyDown={(e) => {
					e.stopPropagation();
					if (e.key === "Escape") finish(false);
					else if (e.key === "Enter" && !e.shiftKey) {
						e.preventDefault();
						finish(true);
					}
				}}
			/>
			<div className="px-1 text-[10px] text-muted-foreground">{t("Enter saves · Shift+Enter new line · Esc cancels")}</div>
		</div>
	);
}

/** When each voice-over line really plays (it may start late or be sped up), and the lines that have none yet. */
function VoiceTrack({ project, zoom, top, onSelect }: { project: Project; zoom: number; top: number; onSelect: (id: string, start: number) => void }) {
	const lines = useMemo(() => voiceCues(project), [project]);
	const plan = useMemo(() => planVoice(lines), [lines]);
	const missing = useMemo(() => project.cues.filter((c) => c.text.trim() && !isCurrent(project, c)), [project]);
	return (
		<div className="absolute right-0 left-0 border-b border-border/50" style={{ top, height: VOICE_TRACK }}>
			{lines.map((line, i) => {
				const p = plan[i];
				const late = p.end > line.slotEnd + 0.05;
				const fast = p.tempo > 1.02;
				const width = Math.max(3, (p.end - p.start) * zoom - 2);
				const label = `${fast ? `${p.tempo.toFixed(1)}×` : ""}${late ? ` ${t("runs late")}` : ""}`.trim();
				return (
					<Tooltip key={line.id}>
						<TooltipTrigger asChild>
							<button
								type="button"
								className={`absolute top-1 bottom-1 flex items-center gap-1 overflow-hidden rounded-md border px-1.5 text-[10px] font-medium text-white ${late ? "border-destructive bg-destructive/60" : fast ? "border-warning/60 bg-emerald-600/60" : "border-white/10 bg-emerald-600/60"}`}
								style={{ left: PAD + p.start * zoom + 1, width }}
								onPointerDown={(e) => e.stopPropagation()}
								onClick={() => onSelect(line.id, line.start)}
							>
								{width > 16 && <Mic className="size-3 shrink-0" />}
								{width > 40 && label && <span className="truncate">{label}</span>}
							</button>
						</TooltipTrigger>
						<TooltipContent>
							{formatTime(p.start, true)} → {formatTime(p.end, true)}
							{fast ? ` · ${t("played at {speed}× to fit", { speed: p.tempo.toFixed(2) })}` : ""}
							{late ? ` · ${t("runs past the next line")}` : ""}
						</TooltipContent>
					</Tooltip>
				);
			})}
			{missing.map((cue) => (
				<button
					key={cue.id}
					type="button"
					title={t("No voice-over yet")}
					className="absolute top-1 bottom-1 overflow-hidden rounded-md border border-dashed border-destructive/60 bg-[repeating-linear-gradient(135deg,transparent_0_4px,color-mix(in_oklab,var(--destructive)_25%,transparent)_4px_8px)] px-1.5 text-left text-[10px] text-destructive"
					style={{ left: PAD + cue.start * zoom + 1, width: Math.max(3, (cue.end - cue.start) * zoom - 2) }}
					onPointerDown={(e) => e.stopPropagation()}
					onClick={() => onSelect(cue.id, cue.start)}
				>
					{(cue.end - cue.start) * zoom > 60 && <span className="truncate">{t("No voice-over yet")}</span>}
				</button>
			))}
		</div>
	);
}

/**
 * The time ruler: a labelled mark at a step that suits the zoom, smaller marks between them, and, under the pointer,
 * the exact time with a guide line down through the tracks. Click or drag it to move the playhead.
 */
function Ruler({ zoom, total, view, guideHeight, onPointerDown }: { zoom: number; total: number; view: { left: number; width: number }; guideHeight: number; onPointerDown: (e: ReactPointerEvent) => void }) {
	const [hover, setHover] = useState<number | null>(null);
	const { step, minor } = rulerScale(zoom);
	const hours = total >= 3600;
	const startTime = Math.max(0, (view.left - PAD) / zoom - step);
	const endTime = Math.min(Math.max(total, 0) + step, (view.left + view.width) / zoom + step);
	const firstMajor = Math.floor(startTime / step);
	const lastMajor = Math.ceil(endTime / step);
	// Marks counted as whole numbers, so long videos don't drift from adding up 0.1 again and again.
	const majors: number[] = [];
	for (let i = firstMajor; i <= lastMajor; i++) majors.push(i);
	const fine = step / minor;
	let path = "";
	if (minor > 1)
		for (let i = firstMajor * minor; i <= lastMajor * minor; i++) {
			if (i % minor === 0) continue;
			const x = PAD + i * fine * zoom;
			const half = minor % 2 === 0 && i % (minor / 2) === 0;
			path += `M${x.toFixed(1)} ${RULER}V${RULER - (half ? 8 : 5)}`;
		}
	const timeAt = (e: React.PointerEvent) => Math.max(0, Math.min(total, (e.clientX - e.currentTarget.getBoundingClientRect().left - PAD) / zoom));
	return (
		<div
			className="sticky top-0 z-20 cursor-col-resize border-b border-border bg-card select-none"
			style={{ height: RULER }}
			onPointerDown={onPointerDown}
			onPointerMove={(e) => total > 0 && setHover(timeAt(e))}
			onPointerLeave={() => setHover(null)}
		>
			<svg className="pointer-events-none absolute inset-0 h-full w-full overflow-visible text-muted-foreground/45" aria-hidden>
				{path && <path d={path} stroke="currentColor" strokeWidth={1} shapeRendering="crispEdges" />}
				{majors.map((i) => {
					const x = PAD + i * step * zoom;
					return <line key={i} x1={x} x2={x} y1={RULER} y2={RULER - 12} stroke="currentColor" strokeWidth={1} shapeRendering="crispEdges" className="text-muted-foreground/80" />;
				})}
			</svg>
			{majors.map((i) => (
				<span key={i} className="pointer-events-none absolute top-1 pl-1 font-mono text-[10px] leading-none text-muted-foreground tabular-nums" style={{ left: PAD + i * step * zoom }}>
					{rulerLabel(i * step, step, hours)}
				</span>
			))}
			{hover !== null && (
				<>
					{/* The guide line runs down through the tracks you can see. */}
					<div className="pointer-events-none absolute top-0 w-px bg-foreground/30" style={{ left: PAD + hover * zoom, height: guideHeight }} />
					<div className="pointer-events-none absolute top-0.5 z-10 -translate-x-1/2 rounded-sm bg-foreground px-1 py-px font-mono text-[10px] leading-tight text-background tabular-nums shadow" style={{ left: PAD + hover * zoom }}>
						{formatTime(hover, true)}
					</div>
				</>
			)}
		</div>
	);
}

const ClipBlock = memo(function ClipBlock({
	clip,
	zoom,
	media,
	selected,
	view,
	onReorder,
}: {
	clip: PlacedClip;
	zoom: number;
	media: MediaItem | undefined;
	selected: boolean;
	view: { left: number; width: number };
	onReorder: (e: ReactPointerEvent, id: string) => void;
}) {
	const visuals = useMediaVisuals(media);
	const trim = (edge: "in" | "out") =>
		dragHandler((p, dx) => {
			const m = p.media.find((x) => x.id === clip.mediaId);
			const value = (edge === "in" ? clip.in : clip.out) + dx / zoom;
			return { ...p, ...trimClip(p.clips, p.cues, clip.id, edge, value, m?.duration ?? clip.out) };
		});
	const trimIn = trim("in");
	const trimOut = trim("out");
	const left = PAD + clip.start * zoom;
	const width = Math.max(2, (clip.end - clip.start) * zoom);
	// The part of the clip on screen (px from the clip's left edge), so long clips only draw what's visible.
	const visibleFrom = Math.max(0, view.left - left - 200);
	const visibleTo = Math.min(width, view.left + view.width - left + 200);

	return (
		<div
			className={`absolute top-1 bottom-1 cursor-grab overflow-hidden rounded-sm border-2 bg-track-video/40 active:cursor-grabbing ${selected ? "border-primary" : "border-transparent hover:border-track-video"}`}
			style={{ left, width }}
			onPointerDown={(e) => {
				e.stopPropagation();
				// Like CapCut: clicking a clip selects it and puts the playhead (and the preview) on that moment.
				const rect = e.currentTarget.getBoundingClientRect();
				useEditor.getState().seek(clip.start + (e.clientX - rect.left) / zoom);
				useEditor.getState().select({ kind: "clip", id: clip.id });
				onReorder(e, clip.id);
			}}
		>
			{visuals && media && visibleTo > visibleFrom && <Filmstrip clip={clip} zoom={zoom} media={media} visuals={visuals} from={visibleFrom} to={visibleTo} />}
			{visuals && visuals.peaks.length > 0 && visibleTo > visibleFrom && <Waveform clip={clip} zoom={zoom} visuals={visuals} from={visibleFrom} to={visibleTo} />}
			<div className="pointer-events-none absolute inset-x-0 top-0 flex items-center gap-1.5 bg-gradient-to-b from-black/60 to-transparent px-2 pt-0.5 pb-2 text-[10px] text-white">
				<span className="truncate font-medium">{media?.name ?? ""}</span>
				<span className="shrink-0 text-white/60">{formatTime(clip.end - clip.start)}</span>
			</div>
			<div className="absolute inset-y-0 left-0 w-2 cursor-ew-resize hover:bg-white/40" onPointerDown={trimIn} />
			<div className="absolute inset-y-0 right-0 w-2 cursor-ew-resize hover:bg-white/40" onPointerDown={trimOut} />
		</div>
	);
});

/** Frames side by side along the clip, each showing the moment under it (like CapCut). */
function Filmstrip({ clip, zoom, media, visuals, from, to }: { clip: PlacedClip; zoom: number; media: MediaItem; visuals: MediaVisuals; from: number; to: number }) {
	const height = VIDEO_TRACK - 8;
	const tile = Math.max(24, Math.round((height * media.width) / Math.max(1, media.height)));
	const tiles: { x: number; src: string }[] = [];
	const first = Math.floor(from / tile) * tile;
	for (let x = first; x < to; x += tile) {
		const t = clip.in + ((x + tile / 2) / zoom) * clipSpeed(clip);
		const index = Math.min(visuals.thumbs.files.length - 1, Math.max(0, Math.floor(t / visuals.thumbs.interval)));
		const file = visuals.thumbs.files[index];
		if (file) tiles.push({ x, src: mediaUrl(file) });
	}
	return (
		<div className="pointer-events-none absolute inset-0">
			{tiles.map((t) => (
				<img key={t.x} src={t.src} alt="" draggable={false} className="absolute top-0 h-full object-cover" style={{ left: t.x, width: tile }} />
			))}
		</div>
	);
}

/** The sound's loudness along the bottom of the clip. */
function Waveform({ clip, zoom, visuals, from, to }: { clip: PlacedClip; zoom: number; visuals: MediaVisuals; from: number; to: number }) {
	const ref = useRef<HTMLCanvasElement>(null);
	const height = 16;
	const width = Math.min(Math.ceil(to - from), 8000);
	useEffect(() => {
		const canvas = ref.current;
		if (!canvas) return;
		const dpr = window.devicePixelRatio || 1;
		canvas.width = width * dpr;
		canvas.height = height * dpr;
		const ctx = canvas.getContext("2d")!;
		ctx.scale(dpr, dpr);
		ctx.clearRect(0, 0, width, height);
		ctx.fillStyle = "rgba(255,255,255,0.6)";
		const perPx = (visuals.peaksPerSecond / zoom) * clipSpeed(clip); // peaks per pixel
		for (let px = 0; px < width; px++) {
			const t = clip.in + ((from + px) / zoom) * clipSpeed(clip);
			const a = Math.floor(t * visuals.peaksPerSecond);
			const b = Math.max(a + 1, Math.floor(a + perPx));
			let peak = 0;
			for (let i = a; i < b && i < visuals.peaks.length; i++) peak = Math.max(peak, visuals.peaks[i]);
			// Mirrored around a midline, as editors draw it; a gentle curve keeps loud parts from filling the strip.
			const h = Math.max(1, Math.sqrt(peak / 255) * (height - 4));
			ctx.fillRect(px, (height - h) / 2, 1, h);
		}
	}, [clip.in, zoom, visuals, from, width]);
	return <canvas ref={ref} className="pointer-events-none absolute bottom-0 bg-gradient-to-t from-black/55 to-transparent" style={{ left: from, width, height }} />;
}

/**
 * The whole video at a glance, above the ruler. A soft band shows where there are subtitles (neighbouring lines join
 * into one stretch); above it, a marker for each line that needs work (yellow: not translated, orange: mixed with
 * another script, red: no voice-over). The box is the part the timeline shows: drag it to scroll, or click elsewhere
 * to jump there (the playhead goes too).
 */
function Overview({ total, zoom, visible, scrollRef, issueOf }: { total: number; zoom: number; visible: { left: number; width: number }; scrollRef: React.RefObject<HTMLDivElement | null>; issueOf: Map<string, CueIssue> }) {
	const cues = useEditor((s) => s.project.cues);
	const time = useEditor((s) => s.time);
	const barRef = useRef<HTMLDivElement>(null);
	const canvasRef = useRef<HTMLCanvasElement>(null);
	const [width, setWidth] = useState(0);
	const [hover, setHover] = useState<number | null>(null);
	const [dragging, setDragging] = useState(false);
	useEffect(() => {
		const el = barRef.current;
		if (!el) return;
		const observer = new ResizeObserver(() => setWidth(el.clientWidth));
		observer.observe(el);
		setWidth(el.clientWidth);
		return () => observer.disconnect();
	}, []);
	useEffect(() => {
		const canvas = canvasRef.current;
		if (!canvas || !width) return;
		const dpr = window.devicePixelRatio || 1;
		const height = OVERVIEW;
		canvas.width = Math.round(width * dpr);
		canvas.height = Math.round(height * dpr);
		const ctx = canvas.getContext("2d")!;
		ctx.scale(dpr, dpr);
		ctx.clearRect(0, 0, width, height);
		const css = getComputedStyle(canvas);
		const color = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback;
		const x = (t: number) => (t / total) * width;
		// Where there are subtitles: lines less than 2 px apart join into one stretch.
		const band = { y: 17, h: 7 };
		ctx.fillStyle = color("--track-subtitle", "#7c3aed");
		ctx.globalAlpha = 0.55;
		let runStart = -1;
		let runEnd = -1;
		const flush = () => {
			if (runStart < 0) return;
			ctx.beginPath();
			ctx.roundRect(runStart, band.y, Math.max(2, runEnd - runStart), band.h, 2);
			ctx.fill();
		};
		for (const cue of sortCues(cues)) {
			const a = x(cue.start);
			const b = x(cue.end);
			if (runStart >= 0 && a - runEnd < 2) runEnd = Math.max(runEnd, b);
			else {
				flush();
				runStart = a;
				runEnd = b;
			}
		}
		flush();
		ctx.globalAlpha = 1;
		// Lines that need work: a marker each, above the band.
		const fill: Record<CueIssue, string> = { untranslated: color("--warning", "#d4a300"), mixed: "#f97316", "no-voice": color("--destructive", "#dc2626") };
		for (const cue of cues) {
			const issue = issueOf.get(cue.id);
			if (!issue) continue;
			ctx.fillStyle = fill[issue];
			ctx.beginPath();
			ctx.roundRect(x(cue.start) - 1, 6, Math.max(3, x(cue.end) - x(cue.start)), 8, 1.5);
			ctx.fill();
		}
	}, [cues, issueOf, total, width]);

	const from = Math.max(0, (visible.left - PAD) / zoom);
	const to = Math.min(total, (visible.left + visible.width - PAD) / zoom);
	const boxLeft = (from / total) * width;
	const boxWidth = Math.max(10, ((to - from) / total) * width);
	const timeAt = (clientX: number) => Math.max(0, Math.min(total, ((clientX - barRef.current!.getBoundingClientRect().left) / width) * total));
	const scrollTo = (t: number, anchor: number) => {
		const el = scrollRef.current;
		if (el) el.scrollLeft = Math.max(0, PAD + t * zoom - anchor);
	};
	const onPointerDown = (e: ReactPointerEvent) => {
		if (e.button !== 0 || !width) return;
		e.preventDefault();
		const el = scrollRef.current;
		if (!el) return;
		const at = timeAt(e.clientX);
		const onBox = at >= from && at <= to;
		// On the box: drag it, keeping the same spot under the pointer. Elsewhere: jump there, centred, playhead too.
		const offset = onBox ? (at - from) * zoom : el.clientWidth / 2;
		if (!onBox) {
			useEditor.getState().seek(at);
			scrollTo(at, offset);
		}
		setDragging(true);
		const move = (ev: PointerEvent) => scrollTo(timeAt(ev.clientX), offset);
		const up = () => {
			setDragging(false);
			window.removeEventListener("pointermove", move);
			window.removeEventListener("pointerup", up);
		};
		window.addEventListener("pointermove", move);
		window.addEventListener("pointerup", up);
	};
	const playX = (time / total) * width;
	return (
		<div className="flex shrink-0 border-b border-border bg-card" style={{ height: OVERVIEW + 8 }}>
			<div className="flex w-[72px] shrink-0 flex-col justify-center border-r border-border px-3 leading-tight">
				<span className="text-[10px] text-muted-foreground">{t("Overview")}</span>
				<span className="font-mono text-[10px] text-muted-foreground/70 tabular-nums">{formatTime(total)}</span>
			</div>
			<div className="min-w-0 flex-1 px-2 py-1">
				<div
					ref={barRef}
					className={cn("relative h-full touch-none rounded-md bg-muted/40 ring-1 ring-border/60 ring-inset", dragging ? "cursor-grabbing" : "cursor-pointer")}
					onPointerDown={onPointerDown}
					onPointerMove={(e) => setHover(timeAt(e.clientX))}
					onPointerLeave={() => setHover(null)}
					aria-label={t("The whole video: drag the box to scroll, click to jump there")}
					title={t("The whole video: drag the box to scroll, click to jump there")}
				>
					<canvas ref={canvasRef} className="pointer-events-none absolute inset-0" style={{ width, height: OVERVIEW }} />
					{/* The part the timeline shows. */}
					<div
						className={cn("pointer-events-none absolute inset-y-0 flex items-center justify-center rounded-[5px] border-[1.5px] border-primary bg-primary/15 shadow-[0_0_0_1px_rgb(0_0_0/0.25)]", !dragging && "transition-[left,width] duration-75")}
						style={{ left: boxLeft, width: boxWidth }}
					>
						{boxWidth > 22 && <span className="h-2.5 w-[3px] rounded-full border-x border-primary/70" />}
					</div>
					{/* The playhead. */}
					<div className="pointer-events-none absolute inset-y-0 w-px bg-primary" style={{ left: playX }}>
						<span className="absolute -top-[3px] -left-[3px] size-[7px] rounded-full bg-primary" />
					</div>
					{hover !== null && (
						<div className="pointer-events-none absolute -top-0.5 z-10 -translate-x-1/2 -translate-y-full rounded-sm bg-foreground px-1 py-px font-mono text-[10px] leading-tight text-background tabular-nums shadow" style={{ left: (hover / total) * width }}>
							{formatTime(hover)}
						</div>
					)}
				</div>
			</div>
		</div>
	);
}

function Playhead({ zoom, scrollRef, onScrub }: { zoom: number; scrollRef: React.RefObject<HTMLDivElement | null>; onScrub: (e: ReactPointerEvent) => void }) {
	const time = useEditor((s) => s.time);
	const playing = useEditor((s) => s.playing);
	const x = PAD + time * zoom;

	// While playing, the timeline glides with the playhead: once the playhead reaches a third of the way across, it
	// stays there and the lines move past (no jump a screen at a time). Before that point it just moves right.
	useEffect(() => {
		const el = scrollRef.current;
		if (!el || !playing) return;
		const anchor = el.clientWidth / 3;
		if (x - el.scrollLeft > anchor || x < el.scrollLeft) el.scrollLeft = Math.max(0, x - anchor);
	}, [x, playing, scrollRef]);
	// And when it jumps somewhere out of view (a line clicked in the list, a typed time, Home/End, ↑/↓).
	const seekVersion = useEditor((s) => s.seekVersion);
	useEffect(() => {
		const el = scrollRef.current;
		if (!el || playing) return;
		if (x > el.scrollLeft + el.clientWidth - 40 || x < el.scrollLeft + 20) el.scrollLeft = Math.max(0, x - el.clientWidth / 3);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [seekVersion]);

	return (
		<div className="pointer-events-none absolute top-0 bottom-0 z-30 w-px bg-primary" style={{ left: x }}>
			{/* The knob drags the playhead (scrub); a wider invisible grip makes it easy to catch. */}
			<div
				role="slider"
				aria-label={t("Playhead")}
				data-playhead
				aria-valuenow={Math.round(useEditor.getState().time)}
				className="pointer-events-auto absolute -top-px -left-[7px] flex h-4 w-[15px] cursor-ew-resize justify-center"
				onPointerDown={(e) => {
					e.stopPropagation();
					onScrub(e);
				}}
			>
				<div className="h-2.5 w-[11px] rounded-b-sm bg-primary" />
			</div>
		</div>
	);
}

/**
 * Your intro and outro (Style → Brand) on the video track: added when the video is exported, so they're shown, not
 * edited, here: a tag at the start for the intro, a locked block after the end for the outro. Clicking opens Style.
 */
function BrandMarks({ project, total, zoom }: { project: Project; total: number; zoom: number }) {
	const { intro, outro, sponsors } = brandParts(project.brand);
	const startSponsors = sponsors.filter((x) => x.place === "start");
	const endSponsors = sponsors.filter((x) => x.place === "end");
	const middle = sponsors.filter((x) => x.place === "middle");
	if ((!intro && !outro && !sponsors.length) || !total) return null;
	const open = () => useEditor.getState().setPanel("style");
	const seconds = (clips: (BrandClip | undefined)[]) => clips.reduce((sum, c) => sum + brandSeconds(c), 0);
	const name = (parts: [boolean, string][]) => parts.filter(([on]) => on).map(([, label]) => label).join(" + ");
	const before = seconds([intro, ...startSponsors.map((x) => x.clip)]);
	const after = seconds([...endSponsors.map((x) => x.clip), outro]);
	const beforeName = name([[Boolean(intro), t("Intro")], [startSponsors.length > 0, t("Sponsor")]]);
	const afterName = name([[endSponsors.length > 0, t("Sponsor")], [Boolean(outro), t("Outro")]]);
	const stop = (e: { stopPropagation: () => void }) => e.stopPropagation();
	return (
		<>
			{before > 0 && (
				<button
					type="button"
					onPointerDown={stop}
					onClick={open}
					title={t("{what} ({time}), added before the video when it's exported. Change it in Style → Brand.", { what: beforeName, time: formatTime(before) })}
					className="absolute bottom-1 z-10 flex h-5 items-center gap-1 rounded-sm bg-black/70 px-1.5 text-[10px] text-white hover:bg-black/85"
					style={{ left: PAD + 4 }}
				>
					<Lock className="size-2.5" /> {beforeName} {formatTime(before)}
				</button>
			)}
			{/* A sponsor inside the video: a locked marker where it plays (in a gap between lines). */}
			{middle.map((x) => {
				const at = sponsorTime(x, project.cues, total);
				return (
					<button
						key={x.id}
						type="button"
						onPointerDown={stop}
						onClick={open}
						title={t("Sponsor ({time}) plays here when the video is exported, between two lines. Change it in Style → Brand.", { time: formatTime(brandSeconds(x.clip)) })}
						className="absolute top-0 bottom-0 z-10 flex w-0 items-start justify-center"
						style={{ left: PAD + at * zoom }}
					>
						<span className="absolute inset-y-0 w-0.5 bg-amber-400" />
						<span className="relative mt-1 flex h-5 items-center gap-1 rounded-sm bg-amber-400 px-1.5 text-[10px] whitespace-nowrap text-black">
							<Lock className="size-2.5" /> {t("Sponsor")} {formatTime(brandSeconds(x.clip))}
						</span>
					</button>
				);
			})}
			{after > 0 && (
				<button
					type="button"
					onPointerDown={stop}
					onClick={open}
					title={t("{what} ({time}), added after the video when it's exported. Change it in Style → Brand.", { what: afterName, time: formatTime(after) })}
					className="absolute top-1 bottom-1 z-10 flex items-center justify-center gap-1 overflow-hidden rounded-md border border-dashed border-primary/60 bg-[repeating-linear-gradient(135deg,transparent_0_6px,color-mix(in_oklab,var(--primary)_18%,transparent)_6px_12px)] px-1.5 text-[10px] whitespace-nowrap text-foreground hover:border-primary"
					style={{ left: PAD + total * zoom + 2, width: Math.max(56, after * zoom) }}
				>
					<Lock className="size-2.5 shrink-0" /> {afterName} {formatTime(after)}
				</button>
			)}
		</>
	);
}

const CLIP_SPEEDS = [0.5, 0.75, 1, 1.1, 1.25, 1.5, 2];

/** A selected clip's own settings: how fast it plays, and reframing (zoom into part of the picture). */
function ClipControls({ id }: { id: string }) {
	const clip = useEditor((s) => s.project.clips.find((c) => c.id === id));
	if (!clip) return null;
	const speed = clipSpeed(clip);
	const frame = clip.frame ?? { zoom: 1, x: 0, y: 0 };
	const setFrame = (patch: Partial<typeof frame>, history = true) =>
		useEditor.getState().update((p) => ({ ...p, clips: p.clips.map((c) => (c.id === id ? { ...c, frame: { ...frame, ...patch } } : c)) }), history);
	const reframed = Boolean(clip.frame && (clip.frame.zoom > 1 || clip.frame.x || clip.frame.y));
	return (
		<div className="ml-2 flex items-center gap-1">
			<DropdownMenu>
				<DropdownMenuTrigger asChild>
					<Button variant="outline" size="xs" className={speed !== 1 ? "text-primary" : ""} aria-label={t("Clip speed")}>
						<Gauge /> {speed}×
					</Button>
				</DropdownMenuTrigger>
				<DropdownMenuContent align="start">
					{CLIP_SPEEDS.map((v) => (
						<DropdownMenuCheckboxItem key={v} checked={speed === v} onCheckedChange={() => useEditor.getState().update((p) => ({ ...p, ...setClipSpeed(p.clips, p.cues, id, v) }))}>
							{v}× {v === 1 && <span className="text-muted-foreground">{t("normal")}</span>}
						</DropdownMenuCheckboxItem>
					))}
				</DropdownMenuContent>
			</DropdownMenu>
			<Popover>
				<PopoverTrigger asChild>
					<Button variant="outline" size="xs" className={reframed ? "text-primary" : ""}>
						<Crop /> {t("Reframe")}
					</Button>
				</PopoverTrigger>
				<PopoverContent align="start" className="w-72 space-y-1">
					<p className="text-xs text-muted-foreground">{t("Zoom into part of the picture, and choose which part stays. A wide video cropped to a tall format keeps the part you pick.")}</p>
					<SliderField label={t("Zoom")} value={frame.zoom} min={1} max={3} step={0.05} format={(v) => `${Math.round(v * 100)}%`} onStart={() => useEditor.getState().checkpoint()} onChange={(zoom) => setFrame({ zoom }, false)} />
					<SliderField label={t("Left ↔ right")} value={frame.x} min={-1} max={1} step={0.02} format={(v) => (Math.abs(v) < 0.01 ? t("middle") : `${Math.round(v * 100)}`)} onStart={() => useEditor.getState().checkpoint()} onChange={(x) => setFrame({ x }, false)} />
					<SliderField label={t("Top ↕ bottom")} value={frame.y} min={-1} max={1} step={0.02} format={(v) => (Math.abs(v) < 0.01 ? t("middle") : `${Math.round(v * 100)}`)} onStart={() => useEditor.getState().checkpoint()} onChange={(y) => setFrame({ y }, false)} />
					{reframed && (
						<Button variant="ghost" size="xs" onClick={() => useEditor.getState().update((p) => ({ ...p, clips: p.clips.map((c) => (c.id === id ? { ...c, frame: undefined } : c)) }))}>
							{t("Reset")}
						</Button>
					)}
				</PopoverContent>
			</Popover>
		</div>
	);
}
