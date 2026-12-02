import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { create } from "zustand";
import { ArrowRight, Ban, Check, ExternalLink, CircleAlert, CircleCheck, Clock, Download, FileInput, FileVideo, FolderInput, FolderOpen, Layers, Loader2, Pause, Play, RotateCcw, Search, Trash2, X } from "lucide-react";
import { DEFAULT_DOWNLOAD_OPTIONS, type DownloadCenterState, type DownloadItem, type DownloadQuality, type ImportPick, type ListedSource, type ListedVideo, PLATFORMS, queueSummary } from "@shared/downloads";
import { t } from "@shared/i18n";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { openProjectAt } from "@/lib/actions";
import { addToBatch, useBatch } from "@/lib/batch";
import { STEP_SHORT, planSteps } from "@shared/batch";
import { formatTime } from "@/lib/timeline";
import { cn } from "@/lib/utils";
import { isMac } from "@/lib/platform";
import { useEditor } from "@/state/store";
import { AppSelect, Card, IconButton, ProgressBar, Row, Section, Segmented } from "./common";
import { PageHeader, PageSection } from "./PageHeader";
import { transferText } from "./UpdateButton";
import { EmptyState } from "@/components/empty/EmptyState";
import { Thumb, useProjectVideo } from "./Thumb";
import { VideoPreview } from "./VideoPreview";

// Download Center: paste links (a video, a multi-part upload, a collection, a playlist, a channel), pick the videos,
// and download them all, each into its own Kroma project. Left: adding videos. Right: the queue (or the sites list).
// The queue runs in the main process, so it keeps going on other pages and after a restart.

/** Titles are filled in this many videos per yt-dlp run (about a second each on Bilibili). */
const TITLE_BATCH = 10;

const KIND_LABEL = { video: "Video", playlist: "Playlist", channel: "Channel" } as const;
const QUALITY: { value: DownloadQuality; label: string }[] = [
	{ value: "1080", label: "1080p" },
	{ value: "720", label: "720p" },
	{ value: "480", label: "480p" },
];

/** The status icons' hover text. */
const STATUS_TEXT: Record<DownloadItem["status"], string> = { waiting: "Waiting", downloading: "Downloading", done: "Done", skipped: "Already downloaded", failed: "Failed", cancelled: "Cancelled" };

const key = (source: ListedSource, video: ListedVideo) => `${source.url}\n${video.url}`;

export function DownloadsPage() {
	const [center, setCenter] = useState<DownloadCenterState>({ items: [], options: DEFAULT_DOWNLOAD_OPTIONS, paused: false });
	const [tab, setTab] = useState<"queue" | "downloaded" | "sites">("queue");
	/** Finished downloads ticked to send to Batch. */
	const [picked, setPicked] = useState<Set<string>>(new Set());
	useEffect(() => {
		void window.kroma.downloadState().then(setCenter);
		return window.kroma.onDownloads(setCenter);
	}, []);
	const inQueue = center.items.filter((i) => !isFinished(i)).length;
	const finished = center.items.length - inQueue;

	return (
		<div className="flex min-h-0 min-w-0 flex-1 flex-col bg-background">
			<PageHeader
				icon={<Download />}
				title={t("Downloads")}
				description={t("Whole series, playlists and channels — each video becomes its own project")}
				actions={tab === "queue" ? <QueueActions center={center} /> : tab === "downloaded" ? <DownloadedActions center={center} picked={picked} onSent={() => setPicked(new Set())} /> : undefined}
			>
				<Segmented
						label={t("Queue, downloaded videos or supported sites")}
						size="sm"
						value={tab}
						options={[
							{ value: "queue", label: `${t("Queue")}${inQueue ? ` (${inQueue})` : ""}` },
							{ value: "downloaded", label: `${t("Downloaded")}${finished ? ` (${finished})` : ""}` },
							{ value: "sites", label: t("Supported sites") },
						]}
					onChange={setTab}
				/>
			</PageHeader>
			<div className="flex min-h-0 flex-1">
				<AddVideos center={center} onAdded={() => setTab("queue")} />
				<div className="flex min-w-0 flex-1 flex-col">
					{tab === "queue" ? <Queue center={center} onShowSites={() => setTab("sites")} onShowDownloaded={() => setTab("downloaded")} /> : tab === "downloaded" ? <Downloaded center={center} picked={picked} onPick={setPicked} onShowQueue={() => setTab("queue")} /> : <Sites />}
				</div>
			</div>
		</div>
	);
}

// ── Adding videos ──

/** "Add videos" as you left it: kept while you visit other pages (until you add the videos, or start over). */
interface Draft {
	text: string;
	sources: ListedSource[];
	selected: Set<string>;
	imports: ImportPick | null;
	importSel: Set<string>;
}
const useDraftStore = create<Draft>(() => ({ text: "", sources: [], selected: new Set(), imports: null, importSel: new Set() }));

/** Like useState, for one field of the kept draft. */
function useDraft<K extends keyof Draft>(field: K): [Draft[K], (value: Draft[K] | ((prev: Draft[K]) => Draft[K])) => void] {
	const value = useDraftStore((s) => s[field]);
	const set = useCallback(
		(next: Draft[K] | ((prev: Draft[K]) => Draft[K])) =>
			useDraftStore.setState((s) => ({ [field]: typeof next === "function" ? (next as (prev: Draft[K]) => Draft[K])(s[field]) : next }) as Partial<Draft>),
		[field],
	);
	return [value, set];
}

function AddVideos({ center, onAdded }: { center: DownloadCenterState; onAdded: () => void }) {
	// Kept while you visit other pages (the links, what they found, what's ticked).
	const [text, setText] = useDraft("text");
	const [sources, setSources] = useDraft("sources");
	const [selected, setSelected] = useDraft("selected");
	const [finding, setFinding] = useState(false);
	const [titles, setTitles] = useState<{ done: number; total: number } | null>(null);
	const [loadingMore, setLoadingMore] = useState<string | null>(null);
	const [imports, setImports] = useDraft("imports");
	const [importSel, setImportSel] = useDraft("importSel");
	const [importing, setImporting] = useState(false);
	/** Bumped by each new search, so titles still coming in for an old one are dropped. */
	const search = useRef(0);
	const options = center.options;
	const queued = useMemo(() => new Set(center.items.filter((i) => i.status !== "failed" && i.status !== "cancelled").map((i) => i.url)), [center.items]);

	/** Fills in titles the listing didn't have (Bilibili channels), ten videos at a time, updating rows as they come. */
	const fillTitles = async (list: ListedSource[], run: number) => {
		const missing = list.flatMap((s) => s.items.filter((v) => v.untitled).map((v) => v.url));
		if (!missing.length) return;
		setTitles((t) => ({ done: t?.done ?? 0, total: (t?.total ?? 0) + missing.length }));
		for (let i = 0; i < missing.length; i += TITLE_BATCH) {
			const batch = missing.slice(i, i + TITLE_BATCH);
			const found = await window.kroma.downloadTitles(batch).catch(() => []);
			if (search.current !== run) return;
			setSources((current) =>
				current.map((s) => {
					let source = s;
					const items = s.items.map((v) => {
						const hit = found.find((f) => f.url === v.url || (v.videoId && f.id === v.videoId));
						if (!hit) return v;
						if (s.untitled && hit.uploader) source = { ...source, title: hit.uploader, untitled: false };
						return { ...v, title: hit.title, duration: hit.duration ?? v.duration, untitled: false };
					});
					return { ...source, items };
				}),
			);
			setTitles((t) => (t ? { ...t, done: Math.min(t.total, t.done + batch.length) } : t));
		}
	};

	const find = async () => {
		const run = ++search.current;
		setFinding(true);
		setTitles(null);
		try {
			const found = await window.kroma.listDownloads(text);
			if (search.current !== run) return;
			setSources(found);
			// Everything is picked to start with, except what's already in the queue.
			setSelected(new Set(found.flatMap((s) => s.items.filter((v) => !queued.has(v.url)).map((v) => key(s, v)))));
			void fillTitles(found, run).finally(() => search.current === run && setTitles(null));
		} catch (err) {
			useEditor.getState().showToast(t("Couldn't read the links"), "error", cleanError(err));
		} finally {
			if (search.current === run) setFinding(false);
		}
	};

	/** A video that's an episode of a collection: lists the whole collection in its place, every episode picked. */
	const wholeCollection = async (source: ListedSource) => {
		if (!source.collection) return;
		setLoadingMore(source.url);
		try {
			const [found] = await window.kroma.listDownloads(source.collection.url);
			if (!found) return;
			if (found.error) {
				useEditor.getState().showToast(t("Couldn't list the collection"), "error", t(found.error));
				return;
			}
			setSources((current) => (current.some((s) => s.url === found.url) ? current.filter((s) => s.url !== source.url) : current.map((s) => (s.url === source.url ? found : s))));
			setSelected((current) => {
				const next = new Set([...current].filter((k) => !k.startsWith(`${source.url}\n`)));
				for (const v of found.items) if (!queued.has(v.url)) next.add(key(found, v));
				return next;
			});
		} catch (err) {
			useEditor.getState().showToast(t("Couldn't list the collection"), "error", cleanError(err));
		} finally {
			setLoadingMore(null);
		}
	};

	/** Reads one link again (after choosing a browser's cookies, say), in its place in the list. */
	const retry = async (source: ListedSource) => {
		setLoadingMore(source.url);
		try {
			const [found] = await window.kroma.listDownloads(source.url);
			if (!found) return;
			setSources((current) => current.map((s) => (s.url === source.url ? found : s)));
			setSelected((current) => new Set([...current, ...found.items.filter((v) => !queued.has(v.url)).map((v) => key(found, v))]));
			void fillTitles([found], search.current);
		} catch (err) {
			useEditor.getState().showToast(t("Couldn't read the links"), "error", cleanError(err));
		} finally {
			setLoadingMore(null);
		}
	};

	const loadMore = async (source: ListedSource) => {
		setLoadingMore(source.url);
		const start = (source.items[source.items.length - 1]?.index ?? 0) + 1;
		const more = await window.kroma.listMoreDownloads(source.url, start);
		setLoadingMore(null);
		if (more.error) return useEditor.getState().showToast(t("Couldn't list more videos"), "error", more.error);
		setSources((current) => current.map((s) => (s.url === source.url ? { ...s, items: [...s.items, ...more.items], hasMore: more.hasMore } : s)));
		setSelected((current) => new Set([...current, ...more.items.filter((v) => !queued.has(v.url)).map((v) => key(source, v))]));
		void fillTitles([more], search.current);
	};

	/**
	 * Picks the newest `n` videos of a channel or playlist (sites list them newest first), listing more pages until
	 * there are enough; everything else in that list is unticked.
	 */
	const pickLatest = async (source: ListedSource, n: number) => {
		let current = source;
		setLoadingMore(source.url);
		try {
			while (current.items.length < n && current.hasMore) {
				const start = (current.items[current.items.length - 1]?.index ?? 0) + 1;
				const more = await window.kroma.listMoreDownloads(current.url, start);
				if (more.error) {
					useEditor.getState().showToast(t("Couldn't list more videos"), "error", more.error);
					break;
				}
				current = { ...current, items: [...current.items, ...more.items], hasMore: more.hasMore };
				const merged = current;
				setSources((list) => list.map((s) => (s.url === source.url ? merged : s)));
				void fillTitles([more], search.current);
				if (!more.items.length) break;
			}
		} finally {
			setLoadingMore(null);
		}
		const latest = current.items.slice(0, n);
		setSelected((sel) => {
			const next = new Set(sel);
			for (const v of current.items) next.delete(key(current, v));
			for (const v of latest) next.add(key(current, v));
			return next;
		});
	};

	const toggle = (k: string, on: boolean) =>
		setSelected((current) => {
			const next = new Set(current);
			if (on) next.add(k);
			else next.delete(k);
			return next;
		});
	const selectAll = (source: ListedSource, on: boolean) =>
		setSelected((current) => {
			const next = new Set(current);
			for (const v of source.items) on ? next.add(key(source, v)) : next.delete(key(source, v));
			return next;
		});

	const picked = sources.flatMap((s) => s.items.filter((v) => selected.has(key(s, v))).map((v) => ({ source: s, video: v })));
	const add = async () => {
		let added = 0;
		for (const source of sources) {
			const videos = source.items.filter((v) => selected.has(key(source, v)));
			if (!videos.length) continue;
			const group = source.kind === "video" ? "Single videos" : source.title;
			added += await window.kroma.addDownloads(videos, group, source.kind === "video" ? undefined : (source.count ?? source.items.length));
		}
		setSelected(new Set());
		const skipped = picked.length - added;
		useEditor.getState().showToast(added ? (added === 1 ? t("Added {n} video to the queue", { n: added }) : t("Added {n} videos to the queue", { n: added })) : t("Those videos are already in the queue"), "info", skipped && added ? t("{n} were already in the queue.", { n: skipped }) : undefined);
		onAdded();
	};

	const pickFiles = async (kind: "files" | "folder") => {
		setImporting(true);
		try {
			const pick = await window.kroma.pickImport(kind);
			if (!pick) return;
			if (!pick.files.length) return useEditor.getState().showToast(t("No video files in that folder"), "error", t("Kroma looks for mp4, mov, mkv, webm, m4v, avi and flv files directly in the folder (not in folders inside it)."));
			setImports(pick);
			setImportSel(new Set(pick.files.filter((f) => f.media).map((f) => f.path)));
		} catch (err) {
			useEditor.getState().showToast(t("Couldn't read the files"), "error", cleanError(err));
		} finally {
			setImporting(false);
		}
	};
	const importPicked = imports?.files.filter((f) => f.media && importSel.has(f.path)) ?? [];
	const makeProjects = async () => {
		if (!imports) return;
		const files = imports.files.flatMap((f, i) => (f.media && importSel.has(f.path) ? [{ media: f.media, index: i + 1 }] : []));
		const made = await window.kroma.importProjects(files, imports.group, imports.files.length);
		setImports(null);
		setImportSel(new Set());
		useEditor.getState().showToast(made === 1 ? t("Made {n} project", { n: made }) : t("Made {n} projects", { n: made }), "info", t("They're in the queue on the right: press Open project to start one."));
		onAdded();
	};

	const setOption = (patch: Partial<DownloadCenterState["options"]>) => void window.kroma.setDownloadOptions(patch);

	return (
		<aside className="flex w-[420px] shrink-0 flex-col border-r bg-sidebar">
			<div className="@container min-h-0 flex-1 divide-y overflow-y-auto">
			<Section title={t("Add videos")} hint={t("A video, a series, a collection or a channel — paste links, one per line.")}>
			<form
				className="space-y-2"
				onSubmit={(e) => {
					e.preventDefault();
					void find();
				}}
			>
				<textarea
					aria-label={t("Links")}
					value={text}
					onChange={(e) => setText(e.target.value)}
					onKeyDown={(e) => {
						if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
							e.preventDefault();
							if (text.trim() && !finding) void find();
						}
					}}
					rows={4}
					placeholder={t("Paste links — a Bilibili / Douyin / YouTube video, a series, a collection or a channel (one per line)\n\nShare messages work too: 【第1集】 https://b23.tv/…")}
					className="w-full resize-none rounded-md border border-input bg-background/50 px-3 py-2 text-xs leading-relaxed outline-none placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 dark:bg-input/30"
				/>
				<div className="flex items-center gap-2">
					<Button type="submit" size="sm" className="w-full" disabled={finding || !text.trim()}>
						{finding ? <Loader2 className="animate-spin" /> : <Search />} {finding ? t("Finding…") : t("Find videos")}
					</Button>
				</div>
				{titles && (
					<p className="flex items-center gap-1.5 text-[11px] text-muted-foreground tabular-nums">
						<Loader2 className="size-3 animate-spin" /> {t("Getting titles {done}/{total}", { done: titles.done, total: titles.total })}
					</p>
				)}
			</form>
			</Section>

			<Section title={t("Your own files")} hint={t("Episodes you already have: each becomes its own project, in order (EP1, EP2, … EP10).")}>
				<div className="grid grid-cols-2 gap-2">
					<Button type="button" variant="outline" size="sm" className="min-w-0" disabled={importing} title={t("Make projects from video files you already have")} onClick={() => void pickFiles("files")}>
						<FileInput /> {t("Import files…")}
					</Button>
					<Button type="button" variant="outline" size="sm" className="min-w-0" disabled={importing} title={t("Make projects from the videos in a folder (EP1, EP2, … in order)")} onClick={() => void pickFiles("folder")}>
						<FolderInput /> {t("Import a folder…")}
					</Button>
				</div>
			</Section>

				{/* What was found */}
				{imports && <ImportGroup pick={imports} selected={importSel} onChange={setImportSel} onClose={() => setImports(null)} />}
				{sources.length === 0 && !imports ? (
					<Section title={t("How it works")} hint={t("Paste links and press Find videos, then tick the videos you want before anything starts. A whole series downloads as one folder, and each episode becomes its own project, ready to translate and voice.")}>
						<span />
					</Section>
				) : (
					sources.map((source) => <SourceGroup key={source.url} source={source} selected={selected} queued={queued} loadingMore={loadingMore === source.url} onToggle={toggle} onSelectAll={selectAll} onLoadMore={() => void loadMore(source)} onPickLatest={(n) => void pickLatest(source, n)} onRetry={() => retry(source)} onWholeCollection={() => void wholeCollection(source)} />)
				)}

				<Section title={t("Options")} hint={t("For the videos you download next.")}>
				<Card>
					<Row stack label={t("Quality")} control={<Segmented label={t("Quality")} equalWidth value={options.quality} options={QUALITY} onChange={(quality) => setOption({ quality })} />} />
					<Row label={t("Site subtitles")} control={<Switch checked={options.subtitles} onCheckedChange={(subtitles) => setOption({ subtitles })} aria-label={t("Site subtitles")} />} />
					<Row label={t("Make a project for each video")} control={<Switch checked={options.makeProjects} onCheckedChange={(makeProjects) => setOption({ makeProjects })} aria-label={t("Make a project for each video")} />} />
					<ThenBatch on={Boolean(options.thenBatch) && options.makeProjects} disabled={!options.makeProjects} onChange={(thenBatch) => setOption({ thenBatch })} />
				</Card>
				</Section>
			</div>

			{/* The main action stays in view */}
			<div className="shrink-0 space-y-2 border-t p-4">
				{imports && (
					<Button className="w-full" variant={picked.length ? "outline" : "default"} disabled={!importPicked.length} onClick={() => void makeProjects()}>
						<FileVideo /> {importPicked.length ? (importPicked.length === 1 ? t("Make {n} project", { n: 1 }) : t("Make {n} projects", { n: importPicked.length })) : t("Make projects")}
					</Button>
				)}
				<Button className={cn("w-full", imports && !sources.length && "hidden")} disabled={!picked.length} onClick={() => void add()}>
					<Download /> {picked.length ? (picked.length === 1 ? t("Download {n} video", { n: 1 }) : t("Download {n} videos", { n: picked.length })) : t("Download")}
				</Button>
				{!picked.length && !imports && (
					<p className="text-center text-[11px] text-muted-foreground">{sources.length ? t("Tick the videos you want.") : t("1 Paste links  →  2 Find videos  →  3 Tick  →  4 Download")}</p>
				)}
			</div>
		</aside>
	);
}

/** Files picked with Import files… / Import a folder…, like a listed playlist: tick the ones to make projects of. */
function ImportGroup({ pick, selected, onChange, onClose }: { pick: ImportPick; selected: Set<string>; onChange: (s: Set<string>) => void; onClose: () => void }) {
	const usable = pick.files.filter((f) => f.media);
	const set = (path: string, on: boolean) => {
		const next = new Set(selected);
		if (on) next.add(path);
		else next.delete(path);
		onChange(next);
	};
	return (
		<div className="px-4 py-4">
		<PageSection
			title={<span className="min-w-0 truncate" title={t(pick.group)}>{t(pick.group)}</span>}
			description={`${t("Your files")} · ${pick.files.length === 1 ? t("{n} video", { n: 1 }) : t("{n} videos", { n: pick.files.length })} · ${t("{n} picked", { n: selected.size })}. ${t("Kroma uses the files where they are — don't move or delete them. Subtitle files with the same name (EP1.srt, EP1.zh.srt) come along.")}`}
			action={
				<div className="flex gap-0.5">
					{usable.length > 1 && (
						<>
							<Button variant="ghost" size="xs" onClick={() => onChange(new Set(usable.map((f) => f.path)))}>
								{t("All")}
							</Button>
							<Button variant="ghost" size="xs" onClick={() => onChange(new Set())}>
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
			<Card className="px-0">
				{pick.files.map((f, i) => (
					<label key={f.path} className={cn("flex h-8 items-center gap-2.5 px-3", f.media ? "cursor-pointer hover:bg-foreground/5" : "opacity-60")} title={f.error ?? f.path}>
						<Checkbox checked={selected.has(f.path)} disabled={!f.media} onCheckedChange={(on) => set(f.path, on === true)} aria-label={f.name} />
						<span className="w-7 shrink-0 text-right text-[11px] text-muted-foreground tabular-nums">{i + 1}</span>
						<span className="min-w-0 flex-1 truncate text-xs">{f.name}</span>
						{f.error ? (
							<span className="max-w-40 shrink-0 truncate text-[11px] text-destructive">{f.error}</span>
						) : (
							<>
								{Object.keys(f.media?.siteSubtitles ?? {}).length > 0 && <span className="shrink-0 rounded-sm border px-1 text-[10px] text-muted-foreground">SRT</span>}
								<span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">{formatSize(f.size)}</span>
								<span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">{formatTime(f.media?.duration ?? 0)}</span>
							</>
						)}
					</label>
				))}
			</Card>
		</PageSection>
		</div>
	);
}

const formatSize = (bytes: number) => (bytes >= 1024 ** 3 ? `${(bytes / 1024 ** 3).toFixed(1)} GB` : bytes >= 1024 ** 2 ? `${Math.round(bytes / 1024 ** 2)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);

function SourceGroup({
	source,
	selected,
	queued,
	loadingMore,
	onToggle,
	onSelectAll,
	onLoadMore,
	onPickLatest,
	onRetry,
	onWholeCollection,
}: {
	source: ListedSource;
	selected: Set<string>;
	queued: Set<string>;
	loadingMore: boolean;
	onToggle: (key: string, on: boolean) => void;
	onSelectAll: (source: ListedSource, on: boolean) => void;
	onLoadMore: () => void;
	onPickLatest: (n: number) => void;
	onRetry: () => void;
	onWholeCollection: () => void;
}) {
	const count = source.count ?? source.items.length;
	const [latest, setLatest] = useState("10");
	const latestN = Math.max(1, Math.min(count || 1, Math.floor(Number(latest)) || 1));
	const picked = source.items.filter((v) => selected.has(key(source, v))).length;
	return (
		<div className="px-4 py-4">
		<PageSection
			title={<span className="min-w-0 truncate" title={source.title}>{source.title}</span>}
			description={source.error ? t("Couldn't read this link") : `${t(KIND_LABEL[source.kind])} · ${count === 1 ? t("{n} video", { n: 1 }) : t("{n} videos", { n: count })}${source.items.length < count ? ` · ${t("{n} listed", { n: source.items.length })}` : ""} · ${t("{n} picked", { n: picked })}`}
			action={
				source.items.length > 1 && (
					<div className="flex gap-0.5">
						<Button variant="ghost" size="xs" onClick={() => onSelectAll(source, true)}>
							{t("All")}
						</Button>
						<Button variant="ghost" size="xs" onClick={() => onSelectAll(source, false)}>
							{t("None")}
						</Button>
					</div>
				)
			}
		>
			{!source.error && source.kind !== "video" && count > 1 && (
				<form
					className="flex items-center gap-2 text-xs"
					onSubmit={(e) => {
						e.preventDefault();
						onPickLatest(latestN);
					}}
				>
					<span className="text-muted-foreground">{t("Pick the latest")}</span>
					<Input type="number" min={1} max={count} value={latest} onChange={(e) => setLatest(e.target.value)} aria-label={t("How many of the latest videos")} className="h-7 w-16 px-2 text-xs tabular-nums" />
					<span className="text-muted-foreground">{t("videos")}</span>
					<Button type="submit" variant="outline" size="xs" disabled={loadingMore}>
						{loadingMore ? <Loader2 className="animate-spin" /> : null} {t("Pick")}
					</Button>
				</form>
			)}
			{source.error ? (
				<div className="space-y-2.5 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2.5">
					<p className="text-xs leading-relaxed text-destructive">{t(source.error)}</p>
					{source.needsCookies ? <CookieFix url={source.url} busy={loadingMore} onRetry={onRetry} /> : (
						<Button variant="outline" size="xs" disabled={loadingMore} onClick={onRetry}>
							{loadingMore ? <Loader2 className="animate-spin" /> : <RotateCcw />} {t("Try again")}
						</Button>
					)}
				</div>
			) : (
				<Card className="px-0">
					{source.items.map((v) => {
						const k = key(source, v);
						const inQueue = queued.has(v.url);
						return (
							<label key={k} className="flex cursor-pointer items-center gap-2.5 px-3 py-1.5 hover:bg-foreground/5">
								<Checkbox checked={selected.has(k)} onCheckedChange={(on) => onToggle(k, on === true)} aria-label={v.title} />
								{source.kind !== "video" && <span className="w-6 shrink-0 text-right text-[11px] text-muted-foreground tabular-nums">{v.index}</span>}
								<Thumb url={v.thumbnail} className="aspect-video w-16" />
								<span className="min-w-0 flex-1">
									<span className={cn("line-clamp-2 text-xs leading-snug", v.untitled && "text-muted-foreground")} title={v.title}>
										{v.title}
									</span>
									<span className="mt-0.5 flex gap-2 text-[11px] text-muted-foreground tabular-nums">
										{v.duration !== undefined && <span>{formatTime(v.duration)}</span>}
										{inQueue && <span>{t("In queue")}</span>}
									</span>
								</span>
							</label>
						);
					})}
				</Card>
			)}
			{source.collection && !source.error && (
				<div className="space-y-2 rounded-lg border border-border bg-muted/40 px-3 py-2.5 text-xs">
					<p className="flex min-w-0 items-start gap-2 text-muted-foreground">
						<Layers className="mt-px size-3.5 shrink-0" />
						<span className="min-w-0">
							{t("An episode of")} <span className="font-medium text-foreground">{source.collection.title}</span> · {t("{n} videos", { n: source.collection.count })}
						</span>
					</p>
					<Button variant="outline" size="xs" className="w-full" disabled={loadingMore} onClick={onWholeCollection}>
						{loadingMore ? <Loader2 className="animate-spin" /> : <Layers />} {t("Get the whole collection")}
					</Button>
				</div>
			)}
			{source.hasMore && (
				<Button variant="outline" size="xs" disabled={loadingMore} onClick={onLoadMore}>
					{loadingMore ? <Loader2 className="animate-spin" /> : null} {t("Load more")}
				</Button>
			)}
		</PageSection>
		</div>
	);
}

/** "Then process them in Batch", with the steps Batch will run (chosen on the Batch page). */
function ThenBatch({ on, disabled, onChange }: { on: boolean; disabled: boolean; onChange: (on: boolean) => void }) {
	const options = useBatch((s) => s.state.options);
	const steps = planSteps(options);
	return (
		<>
			<Row
				label={t("Then process them in Batch")}
				description={disabled ? t("Needs Make a project for each video.") : t("Each video runs the Batch steps as soon as it's downloaded, then waits in Ready to post.")}
				control={<Switch checked={on} disabled={disabled} onCheckedChange={onChange} aria-label={t("Then process them in Batch")} />}
			/>
			{on && (
				<div className="space-y-1.5 px-3 pb-3 text-xs">
					<p className="leading-relaxed text-muted-foreground">
						{steps.length ? steps.map((step) => t(STEP_SHORT[step])).join(" → ") : t("No steps chosen yet.")}
					</p>
					<Button variant="outline" size="xs" onClick={() => useEditor.getState().openBatch("process")}>
						{t("Choose the steps")} <ArrowRight />
					</Button>
				</div>
			)}
		</>
	);
}

// ── The queue ──

/** A finished download whose project can be processed in Batch. */
const processable = (item: DownloadItem) => (item.status === "done" || item.status === "skipped") && Boolean(item.projectPath);

/** Done, or downloaded before: it's in Downloaded, not the queue. */
const isFinished = (i: DownloadItem) => i.status === "done" || i.status === "skipped";

function QueueActions({ center }: { center: DownloadCenterState }) {
	const items = center.items.filter((i) => !isFinished(i));
	const failed = items.some((i) => i.status === "failed" || i.status === "cancelled");
	const active = items.some((i) => i.status === "waiting" || i.status === "downloading");
	return (
		<>
			{items.length > 0 && <span className="hidden truncate text-xs text-muted-foreground tabular-nums xl:block">{queueSummary(items)}</span>}
			{(active || center.paused) && (
				<Button variant="outline" size="sm" onClick={() => void window.kroma.pauseDownloads(!center.paused)}>
					{center.paused ? <Play /> : <Pause />} {center.paused ? t("Resume") : t("Pause")}
				</Button>
			)}
			{failed && (
				<Button variant="outline" size="sm" onClick={() => void window.kroma.retryFailedDownloads()}>
					<RotateCcw /> {t("Retry failed")}
				</Button>
			)}
			<AppSelect
				label={t("Downloads at the same time")}
				className="w-36 shrink-0"
				value={String(center.options.concurrency) as "1" | "2" | "3"}
				options={[
					{ value: "1", label: t("{n} at a time", { n: 1 }) },
					{ value: "2", label: t("{n} at a time", { n: 2 }) },
					{ value: "3", label: t("{n} at a time", { n: 3 }) },
				]}
				onChange={(v) => void window.kroma.setDownloadOptions({ concurrency: Number(v) as 1 | 2 | 3 })}
			/>
		</>
	);
}

function DownloadedActions({ center, picked, onSent }: { center: DownloadCenterState; picked: Set<string>; onSent: () => void }) {
	const toBatch = center.items.filter((i) => picked.has(i.id) && processable(i));
	const process = () => {
		const added = addToBatch(toBatch.map((i) => i.projectPath!));
		onSent();
		useEditor.getState().openBatch("process");
		useEditor.getState().showToast(added ? (added === 1 ? t("{n} video ready to process", { n: added }) : t("{n} videos ready to process", { n: added })) : t("Those are already in Batch"), "info", added ? t("Choose the steps, then press Process.") : undefined);
	};
	const finished = center.items.some(isFinished);
	return (
		<>
			{finished && (
				<Button variant="outline" size="sm" onClick={() => void window.kroma.clearFinishedDownloads()} title={t("Takes them off this list. The videos and projects stay where they are.")}>
					{t("Clear the list")}
				</Button>
			)}
			{toBatch.length > 0 && (
				<Button size="sm" onClick={process} title={t("Run every step on them in Batch (subtitles, translation, voice-over, export…)")}>
					{t("Process {n} selected", { n: toBatch.length })} <ArrowRight />
				</Button>
			)}
		</>
	);
}

function Queue({ center, onShowSites, onShowDownloaded }: { center: DownloadCenterState; onShowSites: () => void; onShowDownloaded: () => void }) {
	const items = center.items.filter((i) => !isFinished(i));
	const finished = center.items.length - items.length;
	const groups = useMemo(() => {
		const map = new Map<string, DownloadItem[]>();
		for (const item of items) map.set(item.group, [...(map.get(item.group) ?? []), item]);
		return [...map.entries()];
	}, [items]);

	if (!items.length) {
		return (
			<EmptyState
				scene="download"
				title={finished ? t("Nothing downloading now") : t("Nothing downloading yet")}
				description={finished ? t("Every video in the list has finished. They're in Downloaded.") : t("Paste links on the left and press Find videos. Videos download here one after another, and keep going while you work on other pages.")}
				action={
					finished ? (
						<Button variant="outline" size="sm" onClick={onShowDownloaded}>
							{t("See downloaded videos ({n})", { n: finished })}
						</Button>
					) : (
						<Button variant="outline" size="sm" onClick={onShowSites}>
							{t("Which sites work?")}
						</Button>
					)
				}
			/>
		);
	}
	return (
		<div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5">
			{center.paused && (
				<div role="status" className="flex items-start gap-2 rounded-lg border border-warning/30 bg-warning/10 px-3.5 py-2.5 text-xs">
					<Pause className="mt-0.5 size-3.5 shrink-0" />
					<span className="min-w-0 flex-1">{center.pauseReason ?? t("Paused. Downloads that were running finish; press Resume to start the rest.")}</span>
				</div>
			)}
			{groups.map(([group, groupItems]) => (
				<PageSection key={group} title={<span className="min-w-0 truncate" title={t(group)}>{t(group)}</span>} description={queueSummary(groupItems)}>
					<Card className="px-0">
						{groupItems.map((item) => (
							<QueueRow key={item.id} item={item} />
						))}
					</Card>
				</PageSection>
			))}
		</div>
	);
}

/** Finished videos as pictures, by series (the newest first), each ready to open or to send to Batch. */
function Downloaded({ center, picked, onPick, onShowQueue }: { center: DownloadCenterState; picked: Set<string>; onPick: (s: Set<string>) => void; onShowQueue: () => void }) {
	const [query, setQuery] = useState("");
	const pick = (id: string, on: boolean) => {
		const next = new Set(picked);
		if (on) next.add(id);
		else next.delete(id);
		onPick(next);
	};
	const groups = useMemo(() => {
		const q = query.trim().toLowerCase();
		const map = new Map<string, DownloadItem[]>();
		for (const item of center.items) {
			if (!isFinished(item)) continue;
			if (q && !`${item.title} ${item.titleTranslated ?? ""} ${item.group}`.toLowerCase().includes(q)) continue;
			map.set(item.group, [...(map.get(item.group) ?? []), item]);
		}
		const newest = (list: DownloadItem[]) => Math.max(...list.map((i) => i.added));
		return [...map.entries()].map(([g, list]) => [g, [...list].sort((a, b) => a.index - b.index || b.added - a.added)] as const).sort((a, b) => newest(b[1]) - newest(a[1]));
	}, [center.items, query]);
	const any = center.items.some(isFinished);

	if (!any) {
		return (
			<EmptyState
				scene="download"
				title={t("No downloaded videos yet")}
				description={t("Videos you download show up here when they finish, each with its project, ready to translate and voice.")}
				action={
					center.items.length ? (
						<Button variant="outline" size="sm" onClick={onShowQueue}>
							{t("See the queue")}
						</Button>
					) : undefined
				}
			/>
		);
	}
	return (
		<div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-6 py-5">
			<div className="relative max-w-sm">
				<Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
				<Input aria-label={t("Search downloaded videos")} placeholder={t("Search downloaded videos")} className="pl-8 text-xs" value={query} onChange={(e) => setQuery(e.target.value)} />
			</div>
			{!groups.length && <p className="text-xs text-muted-foreground">{t("No downloaded video matches \"{query}\".", { query })}</p>}
			{groups.map(([group, items]) => {
				const ready = items.filter(processable);
				const all = ready.length > 0 && ready.every((i) => picked.has(i.id));
				return (
					<PageSection
						key={group}
						title={<span className="min-w-0 truncate" title={t(group)}>{t(group)}</span>}
						description={items.length === 1 ? t("{n} video", { n: 1 }) : t("{n} videos", { n: items.length })}
						action={
							ready.length > 1 && (
								<Button variant="ghost" size="xs" onClick={() => onPick(new Set([...[...picked].filter((id) => !ready.some((i) => i.id === id)), ...(all ? [] : ready.map((i) => i.id))]))}>
									{all ? t("Select none") : t("Select all")}
								</Button>
							)
						}
					>
						<div className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-3">
							{items.map((item) => (
								<DownloadedCard key={item.id} item={item} picked={picked.has(item.id)} onPick={processable(item) ? (on) => pick(item.id, on) : undefined} />
							))}
						</div>
					</PageSection>
				);
			})}
		</div>
	);
}

function DownloadedCard({ item, picked, onPick }: { item: DownloadItem; picked: boolean; onPick?: (on: boolean) => void }) {
	const open = () => item.projectPath && void openProjectAt(item.projectPath);
	const title = item.titleTranslated || item.title;
	const [watching, setWatching] = useState(false);
	// Its cover first (what's posted), when its project has one.
	const project = useProjectVideo(item.projectPath ?? "");
	return (
		<div className={cn("group flex min-w-0 flex-col overflow-hidden rounded-lg border border-border bg-card transition-colors", picked && "border-primary ring-1 ring-primary")}>
			<Thumb file={(item.projectPath && project.cover) || item.mediaPath} url={item.projectPath && project.cover ? undefined : item.thumbnail} siteFirst={!(item.projectPath && project.cover)} at={item.duration ? Math.min(60, Math.max(3, item.duration * 0.2)) : undefined} className="aspect-video w-full rounded-none">
				{item.mediaPath && (
					<button type="button" className="group/play absolute inset-0 flex items-center justify-center outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset" onClick={() => setWatching(true)} aria-label={t("Watch the video")} title={t("Watch the video")}>
						<span className="flex size-9 items-center justify-center rounded-full bg-black/60 text-white opacity-0 transition-opacity group-hover/play:opacity-100 group-focus-visible/play:opacity-100 [&_svg]:size-4">
							<Play className="translate-x-px fill-current" />
						</span>
					</button>
				)}
				{onPick && (
					<span className="absolute top-1.5 left-1.5 flex rounded bg-background/90 p-1 shadow-sm">
						<Checkbox checked={picked} onCheckedChange={(on) => onPick(on === true)} aria-label={t("Select {name} to process", { name: item.title })} />
					</span>
				)}
				{item.index > 0 && item.groupSize !== undefined && <span className="pointer-events-none absolute bottom-1.5 left-1.5 rounded bg-black/70 px-1 py-px text-[10px] text-white tabular-nums">#{item.index}</span>}
				{item.duration !== undefined && <span className="pointer-events-none absolute right-1.5 bottom-1.5 rounded bg-black/70 px-1 py-px text-[10px] text-white tabular-nums">{formatTime(item.duration)}</span>}
			</Thumb>
			<div className="flex min-w-0 flex-1 flex-col gap-1 p-2.5">
				<p lang={item.titleTranslated ? "km" : undefined} className="line-clamp-2 text-xs leading-snug" title={item.titleTranslated ? `${item.titleTranslated}\n${item.title}` : item.title}>
					{title}
				</p>
				<p className="truncate text-[11px] text-muted-foreground">{item.imported ? t("Your file") : item.status === "skipped" ? t("Already downloaded") : t("Downloaded")}{item.projectPath ? ` · ${t("project ready")}` : ""}</p>
				{watching && item.mediaPath && (
					<VideoPreview
						title={title}
						versions={[{ key: "video", label: "", path: item.mediaPath }]}
						value="video"
						onClose={() => setWatching(false)}
						actions={
							item.projectPath && (
								<Button size="xs" onClick={() => { setWatching(false); open(); }}>
									<FileVideo /> {t("Open project")}
								</Button>
							)
						}
					/>
				)}
				<div className="mt-auto flex items-center gap-0.5 pt-1">
					{item.projectPath && (
						<Button variant="outline" size="xs" className="flex-1" onClick={open}>
							<FileVideo /> {t("Open project")}
						</Button>
					)}
					{(item.mediaPath || item.projectPath) && (
						<IconButton label={t("Show in folder")} size="icon-xs" onClick={() => void window.kroma.showDownload(item.id)}>
							<FolderOpen />
						</IconButton>
					)}
					<IconButton label={t("Remove from the list (the files stay)")} size="icon-xs" onClick={() => void window.kroma.removeDownload(item.id)}>
						<Trash2 />
					</IconButton>
				</div>
			</div>
		</div>
	);
}

function StatusIcon({ status }: { status: DownloadItem["status"] }) {
	const icon = {
		waiting: <Clock className="text-muted-foreground" />,
		downloading: <Loader2 className="animate-spin text-primary" />,
		done: <CircleCheck className="text-success" />,
		skipped: <Check className="text-muted-foreground" />,
		failed: <CircleAlert className="text-destructive" />,
		cancelled: <Ban className="text-muted-foreground" />,
	}[status];
	return (
		<span className="flex size-4 shrink-0 items-center justify-center [&_svg]:size-4" title={t(STATUS_TEXT[status])}>
			{icon}
		</span>
	);
}

function QueueRow({ item }: { item: DownloadItem }) {
	const detail = (() => {
		switch (item.status) {
			case "waiting":
				return t("Waiting");
			case "downloading": {
				if (item.message) return item.message;
				const pct = item.progress >= 0 ? `${Math.round(item.progress * 100)}%` : "";
				return [pct, transferText(item)].filter(Boolean).join(" · ") || t("Starting…");
			}
			case "done":
				if (item.imported) return t("Your file · project ready");
				return item.projectPath ? t("Downloaded · project ready") : t("Downloaded");
			case "skipped":
				return item.projectPath ? t("Already downloaded · project ready") : t("Already downloaded");
			case "failed":
				return item.error ?? t("Failed");
			case "cancelled":
				return t("Cancelled");
		}
	})();
	const open = () => item.projectPath && void openProjectAt(item.projectPath);
	return (
		<div className="flex items-center gap-3 px-3.5 py-2">
			<StatusIcon status={item.status} />
			{item.index > 0 && item.groupSize !== undefined && <span className="w-6 shrink-0 text-right text-[11px] text-muted-foreground tabular-nums">{item.index}</span>}
			<Thumb url={item.thumbnail} className="aspect-video w-20" />
			<div className="min-w-0 flex-1 space-y-1">
				{/* The translated title first (with the original under it), once it's in. */}
				<p lang={item.titleTranslated ? "km" : undefined} className={cn("truncate text-[13px]", item.untitled && "text-muted-foreground")} title={item.titleTranslated ? `${item.titleTranslated}\n${item.title}` : item.title}>
					{item.titleTranslated || item.title}
				</p>
				{item.titleTranslated && <p className="-mt-0.5 truncate text-[11px] text-muted-foreground">{item.title}</p>}
				{item.status === "downloading" && <ProgressBar value={item.progress} />}
				<p className={cn("truncate text-[11px] tabular-nums", item.status === "failed" ? "text-destructive" : "text-muted-foreground")} title={detail}>
					{detail}
					{item.status === "waiting" || item.status === "downloading" ? ` · ${item.quality}p` : ""}
				</p>
			</div>
			<div className="flex shrink-0 items-center gap-0.5">
				{(item.status === "done" || item.status === "skipped") && item.projectPath && (
					<Button variant="outline" size="xs" onClick={open}>
						<FileVideo /> {t("Open project")}
					</Button>
				)}
				{(item.status === "failed" || item.status === "cancelled") && (
					<Button variant="outline" size="xs" onClick={() => void window.kroma.retryDownload(item.id)}>
						<RotateCcw /> {t("Retry")}
					</Button>
				)}
				{(item.status === "waiting" || item.status === "downloading") && (
					<IconButton label={t("Cancel")} size="icon-xs" onClick={() => void window.kroma.cancelDownload(item.id)}>
						<X />
					</IconButton>
				)}
				{(item.mediaPath || item.projectPath) && (
					<IconButton label={t("Show in folder")} size="icon-xs" onClick={() => void window.kroma.showDownload(item.id)}>
						<FolderOpen />
					</IconButton>
				)}
				{item.status !== "downloading" && (
					<IconButton label={t("Remove from the list (the files stay)")} size="icon-xs" onClick={() => void window.kroma.removeDownload(item.id)}>
						<Trash2 />
					</IconButton>
				)}
			</div>
		</div>
	);
}

// ── Supported sites ──

function Sites() {
	const [all, setAll] = useState<{ name: string; broken: boolean }[] | null>(null);
	const [query, setQuery] = useState("");
	useEffect(() => {
		void window.kroma
			.downloadPlatforms()
			.then(setAll)
			.catch(() => setAll([]));
	}, []);
	const q = query.trim().toLowerCase();
	const matches = (all ?? []).filter((s) => !q || s.name.toLowerCase().includes(q));
	return (
		<div className="min-h-0 flex-1 overflow-y-auto">
			<div className="mx-auto w-full max-w-[1600px] space-y-8 px-6 py-5">
				{(["chinese", "global"] as const).map((region) => (
					<PageSection
						key={region}
						title={region === "chinese" ? t("Chinese sites") : t("Global sites")}
						description={
							region === "chinese"
								? t("Protected (DRM) VIP episodes can't be downloaded by any app like this one. Videos that need an account work after you turn on browser logins in Settings → Downloads.")
								: t("Videos that need an account work after you turn on browser logins in Settings → Downloads.")
						}
					>
						<ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
							{PLATFORMS.filter((p) => p.region === region).map((p) => (
								<li key={p.name} className="flex min-w-0 flex-col gap-2 rounded-lg border bg-card/50 p-3.5">
									<div className="flex items-start justify-between gap-2">
										<p className="min-w-0 truncate text-[13px] font-medium" title={p.name}>
											{p.name}
										</p>
										{p.support === "yes" ? (
											<span className="flex shrink-0 items-center gap-1 rounded-sm border border-success/40 px-1.5 text-[10px] leading-5 text-success">
												<Check className="size-3" /> {t("Works")}
											</span>
										) : (
											<span className="shrink-0 rounded-sm border border-warning/40 px-1.5 text-[10px] leading-5 text-warning">{t("Free only")}</span>
										)}
									</div>
									<p className="flex-1 text-xs leading-relaxed text-muted-foreground">{t(p.note)}</p>
									<div className="flex items-center justify-between gap-2 border-t pt-2">
										<span className="min-w-0 truncate font-mono text-[11px] text-muted-foreground">{new URL(p.url).host.replace(/^www\./, "")}</span>
										<Button variant="outline" size="xs" className="shrink-0" onClick={() => void window.kroma.openExternal(p.url)} aria-label={t("Open {name} in your browser", { name: p.name })}>
											{t("Open site")} <ExternalLink />
										</Button>
									</div>
								</li>
							))}
						</ul>
					</PageSection>
				))}
				<PageSection
					title={`${t("Every site")}${all ? ` (${all.length.toLocaleString()})` : ""}`}
					description={t("Everything yt-dlp, the downloader inside Kroma, can read.")}
					action={<Input aria-label={t("Search sites")} placeholder={t("Search sites")} className="w-56 text-xs" value={query} onChange={(e) => setQuery(e.target.value)} />}
				>
					{all === null ? (
						<p className="flex items-center gap-2 text-xs text-muted-foreground">
							<Loader2 className="size-3 animate-spin" /> {t("Loading the list…")}
						</p>
					) : matches.length === 0 ? (
						<EmptyState fill={false} compact className="rounded-lg border border-dashed" scene={all.length ? "search" : "error"} tone={all.length ? "primary" : "warning"} title={all.length ? t("No site matches") : t("The list isn't available")} description={all.length ? t("Nothing called \"{query}\". Sites not listed may still work: try the link.", { query }) : t("yt-dlp, the downloader inside Kroma, is missing.")} />
					) : (
						<ul className="grid grid-cols-[repeat(auto-fill,minmax(180px,1fr))] gap-x-4 rounded-lg border bg-card/50 px-3.5 py-2.5">
							{matches.map((s) => (
								<li key={s.name} className={cn("flex h-6 min-w-0 items-center gap-1.5 text-xs", s.broken && "text-muted-foreground")} title={s.broken ? t("{name}: not working right now", { name: s.name }) : s.name}>
									<span className="truncate">{s.name}</span>
									{s.broken && <span className="shrink-0 text-[10px]">{t("not working")}</span>}
								</li>
							))}
						</ul>
					)}
				</PageSection>
			</div>
		</div>
	);
}

function cleanError(err: unknown): string {
	const text = err instanceof Error ? err.message : String(err);
	return text.replace(/^Error invoking remote method '[^']+': (Error: )?/, "");
}

const COOKIE_BROWSERS = [
	{ value: "chrome", label: "Chrome" },
	{ value: "safari", label: "Safari" },
	{ value: "firefox", label: "Firefox" },
	{ value: "edge", label: "Edge" },
	{ value: "brave", label: "Brave" },
];

/**
 * A link that needs a browser's cookies, fixed where it failed: which browser's cookies to use (the same setting as
 * Settings → Downloads), the site to open in it once, and Try again for this link.
 */
function CookieFix({ url, busy, onRetry }: { url: string; busy: boolean; onRetry: () => void }) {
	const [browser, setBrowser] = useState<string | null>(null);
	useEffect(() => {
		void window.kroma.getSettings().then((s) => setBrowser(s.cookiesBrowser || ""));
	}, []);
	const site = (() => {
		try {
			const host = new URL(url).hostname.replace(/^(www|m|v)\./, "");
			return /douyin\.com$/.test(host) ? "douyin.com" : host;
		} catch {
			return "";
		}
	})();
	const choose = async (value: string) => {
		setBrowser(value);
		await window.kroma.saveSettings({ cookiesBrowser: value });
	};
	if (browser === null) return null;
	return (
		<ol className="space-y-2 text-xs text-foreground">
			<li className="flex flex-wrap items-center gap-2">
				<span className="w-4 text-muted-foreground">1</span>
				<span>{t("Use cookies from")}</span>
				<AppSelect label={t("Browser")} className="h-7 w-32" value={browser || "chrome"} options={COOKIE_BROWSERS} onChange={(v) => void choose(v)} />
				{!browser && <span className="text-muted-foreground">{t("(not chosen yet)")}</span>}
			</li>
			{site && (
				<li className="flex flex-wrap items-center gap-2">
					<span className="w-4 text-muted-foreground">2</span>
					<span>{t("Open {site} in that browser once", { site })}</span>
					<Button variant="outline" size="xs" onClick={() => void window.kroma.openExternal(`https://www.${site}/`)}>
						<ExternalLink /> {t("Open {site}", { site })}
					</Button>
				</li>
			)}
			<li className="flex flex-wrap items-center gap-2">
				<span className="w-4 text-muted-foreground">{site ? 3 : 2}</span>
				<Button
					size="xs"
					disabled={busy}
					onClick={async () => {
						if (!browser) await choose("chrome");
						onRetry();
					}}
				>
					{busy ? <Loader2 className="animate-spin" /> : <RotateCcw />} {t("Try again")}
				</Button>
				{isMac && <span className="text-muted-foreground">{t("Your Mac may ask to let Kroma read the browser's cookies: allow it.")}</span>}
			</li>
		</ol>
	);
}