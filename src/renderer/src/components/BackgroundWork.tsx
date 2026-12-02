import { itemName } from "@shared/batch";
import { useEffect, useState } from "react";
import { ArrowRight, CircleAlert, CircleCheck, Download, ListChecks, Loader2, X } from "lucide-react";
import type { DownloadCenterState } from "@shared/downloads";
import { STEP_LABEL } from "@shared/batch";
import { t } from "@shared/i18n";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useBatch } from "@/lib/batch";
import { cn } from "@/lib/utils";
import { type Panel, type TaskState, cancelTask, useEditor } from "@/state/store";

// The status bar's "3 running": everything working in the background (on any page), in one short list. Each row says
// what it is, how far along, and where it belongs; clicking it goes there. Recently finished work stays listed for a
// while, so a result you walked away from is one click away.

type Place = { view: "editor"; panel: Panel } | { view: "downloads" } | { view: "story" } | { view: "voices" } | { view: "settings"; section: string } | { view: "batch" };

/** Where each kind of task belongs, by its id's prefix (the ids are "<kind>-<start time>"). */
const PLACES: [string, Place][] = [
	["engine-install-", { view: "settings", section: "voice-engine" }],
	["library-", { view: "settings", section: "folders" }],
	["translate-", { view: "editor", panel: "ai" }],
	["asr-", { view: "editor", panel: "ai" }],
	["gaps-", { view: "editor", panel: "ai" }],
	["glossary-", { view: "editor", panel: "ai" }],
	["timing-", { view: "editor", panel: "ai" }],
	["recap-", { view: "editor", panel: "ai" }],
	["characters-", { view: "editor", panel: "voice" }],
	["voice-", { view: "editor", panel: "voice" }],
	["separate-", { view: "editor", panel: "voice" }],
	["voicefit-", { view: "editor", panel: "voice" }],
	["hear-", { view: "editor", panel: "voice" }],
	["clone-", { view: "editor", panel: "voice" }],
	["preset-", { view: "voices" }],
	["hardsubs-", { view: "editor", panel: "objects" }],
	["captions-", { view: "editor", panel: "post" }],
	["publish-", { view: "editor", panel: "post" }],
	["export-", { view: "editor", panel: "post" }],
	["download-", { view: "editor", panel: "media" }],
	["story-", { view: "story" }],
];

export const placeOf = (taskId: string): Place | null => PLACES.find(([prefix]) => taskId.startsWith(prefix))?.[1] ?? null;

const PANEL_NAME: Record<Panel, string> = { media: "Media", ai: "Translate", voice: "Voice", style: "Style", objects: "Objects", post: "Post" };

function placeName(place: Place | null): string {
	if (!place) return "";
	switch (place.view) {
		case "editor":
			return t(PANEL_NAME[place.panel]);
		case "downloads":
			return t("Downloads");
		case "story":
			return t("Story");
		case "voices":
			return t("Voices");
		case "settings":
			return t("Settings");
		case "batch":
			return t("Batch");
	}
}

export function goTo(place: Place | null): void {
	if (!place) return;
	const s = useEditor.getState();
	if (place.view === "editor") {
		if (s.view.name !== "editor") s.closeVoices();
		s.setPanel(place.panel);
	} else if (place.view === "downloads") s.openDownloads();
	else if (place.view === "story") s.openStory();
	else if (place.view === "voices") s.openVoices();
	else if (place.view === "settings") s.openSettings(place.section);
	else s.openBatch("process");
}

/** When a task started (its id ends with the start time), or 0. */
const startedAt = (id: string) => Number(id.split("-").pop()) || 0;
/** Finished work stays in the list this long. */
const RECENT_MS = 15 * 60 * 1000;

interface Row {
	key: string;
	label: string;
	message: string;
	/** 0–1, or -1 while it can't say. */
	progress: number;
	status: "running" | "done" | "error";
	place: Place | null;
	cancel?: () => void;
}

/** The Download Center's queue while it's working (it runs in the main process, on its own). */
function useDownloads(): DownloadCenterState | null {
	const [state, setState] = useState<DownloadCenterState | null>(null);
	useEffect(() => {
		void window.kroma?.downloadState?.().then(setState).catch(() => undefined);
		return window.kroma?.onDownloads?.(setState);
	}, []);
	return state;
}

function useRows(): { running: Row[]; recent: Row[] } {
	const tasks = useEditor((s) => s.tasks);
	const batchBusy = useBatch((s) => s.busy);
	const batchWorking = useBatch((s) => s.working);
	const batchItems = useBatch((s) => s.state.items);
	const runId = useBatch((s) => s.runId);
	const downloads = useDownloads();
	const [now, setNow] = useState(() => Date.now());
	useEffect(() => {
		const timer = setInterval(() => setNow(Date.now()), 60_000);
		return () => clearInterval(timer);
	}, []);

	const running: Row[] = [];
	const recent: Row[] = [];

	if (batchBusy) {
		const current = batchItems.find((i) => i.status === "running");
		const inRun = batchItems.filter((i) => i.runId === runId);
		const done = inRun.filter((i) => i.status !== "waiting" && i.status !== "running").length;
		running.push({
			key: "batch",
			label: batchBusy === "post" ? t("Posting") : batchBusy === "work" ? (batchWorking ?? t("Working")) : t("Batch · {done}/{total}", { done: Math.min(done + 1, Math.max(inRun.length, 1)), total: Math.max(inRun.length, 1) }),
			message: current ? `${itemName(current)}${current.current ? ` · ${t(STEP_LABEL[current.current])}` : ""}` : "",
			progress: inRun.length ? done / inRun.length : -1,
			status: "running",
			place: { view: "batch" },
		});
	}

	const active = (downloads?.items ?? []).filter((i) => i.status === "downloading" || i.status === "waiting");
	if (active.length) {
		const going = active.filter((i) => i.status === "downloading");
		running.push({
			key: "downloads",
			label: downloads?.paused ? t("Downloads paused · {n} waiting", { n: active.length }) : going.length ? t("Downloading {n} of {total}", { n: going.length, total: active.length }) : t("{n} downloads waiting", { n: active.length }),
			message: going[0]?.titleTranslated ?? going[0]?.title ?? "",
			progress: going.length ? going.reduce((sum, i) => sum + i.progress, 0) / going.length : -1,
			status: "running",
			place: { view: "downloads" },
		});
	}

	// The batch reports its own steps (above), so the tasks it starts aren't listed twice.
	const tasksShown = Object.values(tasks)
		.filter((task) => !(batchBusy && task.status === "running"))
		.sort((a, b) => startedAt(b.id) - startedAt(a.id));
	for (const task of tasksShown) {
		const row = taskRow(task);
		if (task.status === "running") running.push(row);
		else if (task.error !== "Cancelled" && now - startedAt(task.id) < RECENT_MS && recent.length < 6) recent.push(row);
	}
	return { running, recent };
}

function taskRow(task: TaskState): Row {
	return {
		key: task.id,
		label: task.label,
		message: task.status === "error" ? (task.error ?? task.message) : task.message,
		progress: task.status === "running" ? task.progress : 1,
		status: task.status,
		place: placeOf(task.id),
		cancel: task.status === "running" ? () => cancelTask(task.id) : undefined,
	};
}

function WorkRow({ row, onGo }: { row: Row; onGo: () => void }) {
	const where = placeName(row.place);
	return (
		<li className="group relative">
			<button type="button" disabled={!row.place} onClick={onGo} className="flex w-full min-w-0 items-start gap-2 rounded-md px-2 py-1.5 text-left hover:bg-accent disabled:hover:bg-transparent">
				<span className="mt-0.5 shrink-0">
					{row.status === "running" ? (
						row.key === "downloads" ? <Download className="size-3.5 text-primary" /> : row.key === "batch" ? <ListChecks className="size-3.5 text-primary" /> : <Loader2 className="size-3.5 animate-spin text-primary" />
					) : row.status === "done" ? (
						<CircleCheck className="size-3.5 text-success" />
					) : (
						<CircleAlert className="size-3.5 text-destructive" />
					)}
				</span>
				<span className="min-w-0 flex-1 space-y-0.5">
					<span className="flex min-w-0 items-center gap-1.5 text-xs">
						<span className="truncate font-medium">{row.label}</span>
						{where && <span className="shrink-0 rounded-sm bg-muted px-1 text-[10px] text-muted-foreground">{where}</span>}
					</span>
					{row.message && <span className={cn("block truncate text-[11px]", row.status === "error" ? "text-destructive" : "text-muted-foreground")} title={row.message}>{row.message}</span>}
					{row.status === "running" && (
						<span className="block h-1 overflow-hidden rounded-full bg-muted">
							<span className={cn("block h-full rounded-full bg-primary transition-[width] duration-500", row.progress < 0 && "w-1/3 animate-pulse")} style={row.progress >= 0 ? { width: `${Math.round(row.progress * 100)}%` } : undefined} />
						</span>
					)}
				</span>
				{row.place && <ArrowRight className="mt-0.5 size-3 shrink-0 text-muted-foreground opacity-0 group-hover:opacity-100" />}
			</button>
			{row.cancel && (
				<button type="button" onClick={row.cancel} aria-label={t("Cancel {label}", { label: row.label })} title={t("Cancel")} className="absolute top-1 right-6 flex size-5 items-center justify-center rounded-sm text-muted-foreground opacity-0 group-hover:opacity-100 hover:bg-background hover:text-foreground focus-visible:opacity-100">
					<X className="size-3" />
				</button>
			)}
		</li>
	);
}

/** The status bar item: how much is running (or "done" for a while after), opening the list. */
export function BackgroundWork() {
	const { running, recent } = useRows();
	const [open, setOpen] = useState(false);
	if (!running.length && !recent.length) return null;
	const failed = recent.filter((r) => r.status === "error").length;
	const go = (row: Row) => {
		goTo(row.place);
		setOpen(false);
	};
	return (
		<>
			<Popover open={open} onOpenChange={setOpen}>
				<PopoverTrigger asChild>
					<button type="button" className={cn("flex h-5 items-center gap-1.5 rounded-sm px-1.5 hover:bg-accent", open && "bg-accent")} aria-label={t("Background work")}>
						{running.length ? (
							<>
								<Loader2 className="size-3 animate-spin text-primary" />
								<span>{t("{n} running", { n: running.length })}</span>
							</>
						) : failed ? (
							<>
								<CircleAlert className="size-3 text-destructive" />
								<span className="text-muted-foreground">{t("{n} failed", { n: failed })}</span>
							</>
						) : (
							<>
								<CircleCheck className="size-3 text-success" />
								<span className="text-muted-foreground">{t("{n} done", { n: recent.length })}</span>
							</>
						)}
					</button>
				</PopoverTrigger>
				<PopoverContent side="top" align="end" className="w-80 p-1.5">
					<p className="px-2 pt-1 pb-1.5 text-[11px] font-medium text-muted-foreground">{running.length ? t("Working in the background") : t("Nothing running now")}</p>
					{running.length > 0 && (
						<ul aria-label={t("Running")} className="max-h-72 overflow-y-auto">
							{running.map((row) => (
								<WorkRow key={row.key} row={row} onGo={() => go(row)} />
							))}
						</ul>
					)}
					{recent.length > 0 && (
						<>
							<p className="mt-1 border-t px-2 pt-2 pb-1 text-[11px] font-medium text-muted-foreground">{t("Finished recently")}</p>
							<ul aria-label={t("Finished recently")}>
								{recent.map((row) => (
									<WorkRow key={row.key} row={row} onGo={() => go(row)} />
								))}
							</ul>
						</>
					)}
				</PopoverContent>
			</Popover>
			<span className="h-3 w-px bg-border" aria-hidden />
		</>
	);
}
