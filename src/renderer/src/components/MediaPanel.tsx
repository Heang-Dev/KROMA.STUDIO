import { useEffect, useState } from "react";
import { Captions, ChevronDown, Copy, Download, Ellipsis, ExternalLink, Film, FolderOpen, Languages, Plus, Trash2 } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import type { MediaItem } from "@shared/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { extractLink, extractShareTitle } from "@shared/links";
import { addDownloaded, appendToTimeline, downloadFromLink, importFiles, removeMedia, translateMediaTitles } from "@/lib/actions";
import { formatTime } from "@/lib/timeline";
import { useEditor } from "@/state/store";
import { Card, IconButton, Section, TaskProgress, useBusy } from "./common";
import { EmptyState } from "@/components/empty/EmptyState";
import { t } from "@shared/i18n";

export function MediaPanel() {
	const media = useEditor((s) => s.project.media);
	const translatedTitle = useEditor((s) => s.project.titleTranslated);
	// The video the project is about (its first clip): the translated title belongs to it.
	const titled = useEditor((s) => s.project.clips[0]?.mediaId ?? s.project.media[0]?.id);
	// Videos without a translated title (added before, or in an older project) get one.
	const untranslated = media.filter((m) => !m.titleTranslated).map((m) => m.id).join();
	useEffect(() => {
		if (untranslated) void translateMediaTitles();
	}, [untranslated]);
	// Downloads in this project keep their titles next to the file, for "Your downloads" (older downloads had none).
	useEffect(() => {
		for (const m of media) void window.kroma.rememberDownload?.(m.path, { title: m.name, titleTranslated: m.titleTranslated, sourceUrl: m.sourceUrl });
	}, [media]);
	const [url, setUrl] = useState("");
	const downloading = useBusy("download");
	const shareTitle = extractShareTitle(url);

	const submit = async () => {
		if (!extractLink(url)) return useEditor.getState().showToast(t("Paste a link that starts with https:// (a share message with a link in it works too)."), "error");
		const ok = await downloadFromLink(url);
		if (ok) setUrl("");
	};

	return (
		<>
			<Section title={t("Download from a link")} hint={t("YouTube, Bilibili, Douyin, Youku, iQiyi, Facebook, TikTok and 1,000+ more. The site's own subtitles come too.")}>
				<form
					className="flex gap-1.5"
					onSubmit={(e) => {
						e.preventDefault();
						void submit();
					}}
				>
					<Input className="text-xs" placeholder={t("Paste a link or a share message")} value={url} onChange={(e) => setUrl(e.target.value)} disabled={downloading} aria-label={t("Video link")} />
					<Button type="submit" size="sm" disabled={downloading || !url.trim()}>
						<Download /> {t("Get")}
					</Button>
				</form>
				{shareTitle && !downloading && (
					<p className="truncate text-xs text-muted-foreground" title={shareTitle}>
						{t("Title:")} <span className="text-foreground">{shareTitle}</span>
					</p>
				)}
				<TaskProgress prefix="download" />
				<Button variant="link" size="xs" className="px-0 text-xs" onClick={() => useEditor.getState().openDownloads()}>
					{t("Download many (series, playlist, channel) →")}
				</Button>
			</Section>

			<Section
				title={t("Media")}
				action={
					<Button variant="outline" size="xs" onClick={() => void importFiles()}>
						<FolderOpen /> {t("Import")}
					</Button>
				}
			>
				{media.length === 0 ? (
					<EmptyState compact fill={false} className="rounded-lg border border-dashed" scene="video" title={t("No videos yet")} description={t("Paste a link above to download one, or import a file from your Mac.")} />
				) : (
					<Card className="px-0 [&>*+*]:border-t">
						{media.map((m) => {
							const subs = Object.keys(m.siteSubtitles ?? {});
							// Its own translated title, or the project's for the project's video (older projects).
							const shown = m.titleTranslated ?? (titled === m.id ? translatedTitle : undefined);
							return (
								<div key={m.id} className="flex items-center gap-2.5 px-3 py-2.5">
									<span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
										<Film className="size-4" />
									</span>
									<div className="min-w-0 flex-1">
										{/* The translated title, with the original under it. */}
										{shown ? (
											<>
												<p lang="km" className="truncate text-[13px]" title={`${shown}\n${m.name}`}>
													{shown}
												</p>
												<p className="truncate text-[11px] text-muted-foreground">{m.name}</p>
											</>
										) : (
											<p className="truncate text-[13px]" title={m.name}>
												{m.name}
											</p>
										)}
										<p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
											<span className="tabular-nums">{formatTime(m.duration)}</span>· {m.width}×{m.height}
											{subs.length > 0 && (
												<Badge variant="secondary" className="h-4 gap-1 px-1.5 text-[10px]" title={t("This video came with subtitles from the site")}>
													<Captions className="size-3" /> {subs.join(", ")}
												</Badge>
											)}
										</p>
									</div>
									<IconButton label={t("Add to the end of the timeline")} size="icon-xs" onClick={() => appendToTimeline(m)}>
										<Plus />
									</IconButton>
									<MediaMenu media={m} />
								</div>
							);
						})}
					</Card>
				)}
			</Section>
			<YourDownloads inProject={media} />
		</>
	);
}

/** More for a video in the project: find it, its page, its title, or take it out. */
function MediaMenu({ media }: { media: MediaItem }) {
	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<IconButton label={t("More for this video")} size="icon-xs">
					<Ellipsis />
				</IconButton>
			</DropdownMenuTrigger>
			<DropdownMenuContent align="end" className="w-60">
				<DropdownMenuItem onClick={() => appendToTimeline(media)}>
					<Plus /> {t("Add to the end of the timeline")}
				</DropdownMenuItem>
				<DropdownMenuItem onClick={() => void window.kroma.showInFolder(media.path)}>
					<FolderOpen /> {t("Show in folder")}
				</DropdownMenuItem>
				{media.sourceUrl && (
					<>
						<DropdownMenuItem onClick={() => void window.kroma.openExternal(media.sourceUrl!)}>
							<ExternalLink /> {t("Open the video's page")}
						</DropdownMenuItem>
						<DropdownMenuItem
							onClick={() => {
								void window.kroma.copyText(media.sourceUrl!);
								useEditor.getState().showToast(t("Link copied"));
							}}
						>
							<Copy /> {t("Copy the link")}
						</DropdownMenuItem>
					</>
				)}
				<DropdownMenuItem
					onClick={() => {
						useEditor.getState().update((p) => ({ ...p, media: p.media.map((x) => (x.id === media.id ? { ...x, titleTranslated: undefined } : x)) }), false);
						void translateMediaTitles();
					}}
				>
					<Languages /> {t("Translate the title again")}
				</DropdownMenuItem>
				<DropdownMenuSeparator />
				<DropdownMenuItem variant="destructive" onClick={() => removeMedia(media.id)}>
					<Trash2 /> {t("Remove from project")}
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}

type Downloaded = Awaited<ReturnType<typeof window.kroma.mediaDownloads>>[number];

const sizeText = (bytes: number) => (bytes >= 1e9 ? `${(bytes / 1e9).toFixed(1)} GB` : `${Math.max(1, Math.round(bytes / 1e6))} MB`);
const dayText = (ms: number) => new Date(ms).toLocaleDateString(undefined, { day: "numeric", month: "short" });

/**
 * Every video you've downloaded that isn't in this project, newest first, to add in one click: a new project
 * starts empty, but your downloads are all still here (in the library's downloads folder).
 */
function YourDownloads({ inProject }: { inProject: MediaItem[] }) {
	const [list, setList] = useState<Downloaded[] | null>(null);
	const [open, setOpen] = useState(true);
	const [adding, setAdding] = useState<string | null>(null);
	const downloading = useBusy("download");
	useEffect(() => {
		if (downloading) return;
		void window.kroma.mediaDownloads?.().then(setList).catch(() => setList([]));
	}, [downloading, inProject.length]);
	const have = new Set(inProject.map((m) => m.path));
	const shown = (list ?? []).filter((d) => !have.has(d.path));
	if (!shown.length) return null;
	return (
		<Section
			title={t("Your downloads")}
			hint={t("Videos you downloaded before, kept in your library. Add one to this project.")}
			action={
				<IconButton label={open ? t("Hide") : t("Show")} size="icon-xs" onClick={() => setOpen((o) => !o)}>
					<ChevronDown className={open ? "" : "-rotate-90"} />
				</IconButton>
			}
		>
			{open && (
				<Card className="px-0 [&>*+*]:border-t">
					{shown.map((d) => (
						<div key={d.path} className="flex items-center gap-2.5 px-3 py-2">
							<span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
								<Film className="size-4" />
							</span>
							<div className="min-w-0 flex-1">
								<p lang={d.titleTranslated ? "km" : undefined} className="truncate text-[13px]" title={d.titleTranslated ? `${d.titleTranslated}\n${d.name}` : d.name}>
									{d.titleTranslated || d.name}
								</p>
								<p className="truncate text-[11px] text-muted-foreground">
									{d.titleTranslated ? `${d.name} · ` : ""}
									{dayText(d.added)} · {sizeText(d.size)}
								</p>
							</div>
							<Button
								variant="outline"
								size="xs"
								disabled={adding !== null}
								onClick={async () => {
									setAdding(d.path);
									await addDownloaded(d.path);
									setAdding(null);
								}}
							>
								<Plus /> {t("Add")}
							</Button>
						</div>
					))}
				</Card>
			)}
		</Section>
	);
}
