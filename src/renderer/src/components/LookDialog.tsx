import { useEffect, useMemo, useState } from "react";
import { CircleAlert, CircleCheck, Loader2, Search } from "lucide-react";
import { t } from "@shared/i18n";
import { type SeriesEpisode, lookOf } from "@shared/look";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { EmptyState } from "@/components/empty/EmptyState";
import { giveLookTo } from "@/lib/look";
import { LookThumb, lookSummary, projectFrame } from "./LookThumb";
import { useEditor } from "@/state/store";

// Style → "Use this look for other episodes…": the other projects in this project's folder, all ticked, then the
// look (subtitle style, whole-video objects, cover design, format, language, voice-over setup) goes into each file.

export function LookDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
	const projectPath = useEditor((s) => s.projectPath);
	const project = useEditor((s) => s.project);
	const look = useMemo(() => lookOf(project), [project]);
	const frame = useMemo(() => projectFrame(project), [project]);
	const [episodes, setEpisodes] = useState<SeriesEpisode[] | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [ticked, setTicked] = useState<Set<string>>(new Set());
	const [search, setSearch] = useState("");
	const [busy, setBusy] = useState(false);

	useEffect(() => {
		if (!open || !projectPath) return;
		let cancelled = false;
		setEpisodes(null);
		setError(null);
		setSearch("");
		window.kroma
			.lookSeries(projectPath, lookOf(useEditor.getState().project))
			.then((list) => {
				if (cancelled) return;
				setEpisodes(list);
				setTicked(new Set(list.filter((e) => !e.error).map((e) => e.path)));
			})
			.catch((err: unknown) => !cancelled && setError(err instanceof Error ? err.message : String(err)));
		return () => {
			cancelled = true;
		};
	}, [open, projectPath]);

	const shown = useMemo(() => {
		const words = search.toLowerCase().split(/\s+/).filter(Boolean);
		return (episodes ?? []).filter((e) => words.every((w) => e.name.toLowerCase().includes(w)));
	}, [episodes, search]);
	const usable = shown.filter((e) => !e.error);
	const chosen = (episodes ?? []).filter((e) => ticked.has(e.path) && !e.error);
	const matching = (episodes ?? []).filter((e) => e.same).length;
	const folder = projectPath?.split(/[\\/]/).slice(-2, -1)[0] ?? "";

	const setAll = (on: boolean) =>
		setTicked((prev) => {
			const next = new Set(prev);
			for (const e of usable) if (on) next.add(e.path);
			else next.delete(e.path);
			return next;
		});
	const toggle = (path: string, on: boolean) =>
		setTicked((prev) => {
			const next = new Set(prev);
			if (on) next.add(path);
			else next.delete(path);
			return next;
		});

	const apply = async () => {
		setBusy(true);
		const result = await giveLookTo(chosen.map((e) => e.path));
		setBusy(false);
		if (result) onOpenChange(false);
	};

	return (
		<Dialog open={open} onOpenChange={(next) => !busy && onOpenChange(next)}>
			<DialogContent className="flex max-h-[85vh] flex-col sm:max-w-lg">
				<DialogHeader>
					<DialogTitle>{t("Use this look for other episodes")}</DialogTitle>
					<DialogDescription>
						{t("The episodes you tick get this project's subtitle style, the logos, text and blur boxes shown for the whole video, the cover design, the format, the language and the voice-over setup. Their own subtitles, voice lines, characters and episode numbers stay.")}
					</DialogDescription>
				</DialogHeader>

				{/* The look the episodes get, drawn on this episode's video. */}
				<div className="flex items-center gap-3 rounded-md border bg-muted/30 p-2">
					<LookThumb look={look} frame={frame} className={look.aspect === "16:9" ? "h-20" : "h-28"} />
					<div className="min-w-0 space-y-0.5 text-xs">
						<p className="font-medium">{t("This look")}</p>
						<p className="text-muted-foreground">{lookSummary(look)}</p>
					</div>
				</div>

				{!projectPath ? (
					<EmptyState compact fill={false} scene="folder" title={t("Save this project first")} description={t("Save it in the series' folder: the other episodes are the projects next to it.")} />
				) : error ? (
					<EmptyState compact fill={false} scene="error" tone="destructive" title={t("Couldn't list the episodes")} description={error} />
				) : !episodes ? (
					<div className="flex items-center justify-center gap-2 py-10 text-xs text-muted-foreground">
						<Loader2 className="size-4 animate-spin" /> {t("Looking for the other episodes…")}
					</div>
				) : episodes.length === 0 ? (
					<EmptyState compact fill={false} scene="folder" title={t("No other episodes here")} description={t("The other episodes are the projects in the same folder ({folder}). The Download Center puts a playlist's episodes in one folder.", { folder })} />
				) : (
					<div className="flex min-h-0 flex-1 flex-col gap-2">
						<div className="flex flex-wrap items-center gap-2">
							<div className="relative min-w-40 flex-1">
								<Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
								<Input aria-label={t("Find an episode")} placeholder={t("Find an episode")} value={search} onChange={(e) => setSearch(e.target.value)} className="h-control pl-8" />
							</div>
							<Button variant="ghost" size="sm" disabled={!usable.length} onClick={() => setAll(true)}>
								{t("Select all")}
							</Button>
							<Button variant="ghost" size="sm" disabled={!usable.length} onClick={() => setAll(false)}>
								{t("Select none")}
							</Button>
						</div>
						<p className="text-xs text-muted-foreground">
							{t("{n} episodes in {folder}", { n: episodes.length, folder })}
							{matching > 0 && ` · ${t("{n} already have this look", { n: matching })}`}
						</p>
						<ul aria-label={t("Episodes")} className="min-h-0 flex-1 divide-y overflow-y-auto rounded-md border">
							{shown.map((e) => (
								<li key={e.path}>
									<label className={`flex min-h-control items-center gap-2.5 px-3 py-1.5 text-[13px] ${e.error ? "opacity-60" : "cursor-pointer hover:bg-accent/50"}`}>
										<Checkbox checked={!e.error && ticked.has(e.path)} disabled={Boolean(e.error)} onCheckedChange={(on) => toggle(e.path, on === true)} aria-label={e.name} />
										<span className="min-w-0 flex-1 truncate" title={e.path}>
											{e.name}
										</span>
										{e.error ? (
											<span className="flex shrink-0 items-center gap-1 text-[11px] text-destructive" title={e.error}>
												<CircleAlert className="size-3" /> {t("Can't read")}
											</span>
										) : (
											e.same && (
												<span className="flex shrink-0 items-center gap-1 text-[11px] text-muted-foreground">
													<CircleCheck className="size-3 text-success" /> {t("Has this look")}
												</span>
											)
										)}
									</label>
								</li>
							))}
							{!shown.length && <li className="px-3 py-6 text-center text-xs text-muted-foreground">{t("No episode matches “{search}”", { search })}</li>}
						</ul>
					</div>
				)}

				<DialogFooter>
					<Button variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>
						{t("Cancel")}
					</Button>
					<Button disabled={busy || !chosen.length} onClick={() => void apply()}>
						{busy && <Loader2 className="animate-spin" />}
						{chosen.length === 1 ? t("Give {n} episode this look", { n: 1 }) : t("Give {n} episodes this look", { n: chosen.length })}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
