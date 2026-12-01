import { useEffect, useState } from "react";
import { Cloud, ExternalLink, FolderOpen, HardDrive, Loader2, RotateCw, TriangleAlert } from "lucide-react";
import { CLOUDS, type LibraryInfo, type LibraryOption, type LibraryPlace } from "@shared/cloud";
import { t } from "@shared/i18n";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { runTask, useEditor } from "@/state/store";
import { Card, Group, TaskProgress, useBusy } from "../common";

// Settings → Folders → "Where Kroma keeps your work": Google Drive (the default), OneDrive, iCloud Drive, Dropbox,
// this computer or another folder. Moving copies the library there and restarts Kroma into it (src/main/library.ts).

const home = (path: string) => path.replace(/^\/Users\/[^/]+/, "~").replace(/^C:\\Users\\[^\\]+/i, "~");

export const placeName = (place: LibraryPlace): string =>
	place === "local" ? t("This computer") : place === "custom" ? t("Chosen folder") : (CLOUDS.find((c) => c.id === place)?.name ?? place);

function sizeText(bytes: number): string {
	if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(1)} GB`;
	if (bytes >= 1e6) return `${Math.round(bytes / 1e6)} MB`;
	return `${Math.max(1, Math.round(bytes / 1e3))} KB`;
}

export function LibraryPlaceGroup() {
	const [info, setInfo] = useState<LibraryInfo | null>(null);
	const [target, setTarget] = useState<{ place: LibraryPlace; dir?: string; customDir?: string; hasLibrary?: boolean } | null>(null);
	const [moved, setMoved] = useState<string | null>(null);
	const moving = useBusy("library-");
	const refresh = () => void window.kroma.libraryInfo().then(setInfo);
	useEffect(refresh, []);
	if (!info) return null;
	const current = info.current;

	const chooseOther = async () => {
		const dir = await window.kroma.chooseFolder(current.dir);
		if (dir) setTarget({ place: "custom", dir: `${dir}/Kroma Studio`, customDir: dir });
	};

	return (
		<Group title={t("Where Kroma keeps your work")} description={t("Projects, downloaded videos, voices, exports, Batch and stories, all in one Kroma Studio folder. In a cloud folder they're kept safe online and open on any computer that signs in to the same account.")}>
			{current.missing && (
				<div className="flex items-start gap-2 rounded-lg border border-warning/40 bg-warning/10 px-3 py-2.5 text-xs leading-relaxed">
					<TriangleAlert className="mt-0.5 size-3.5 shrink-0 text-warning" />
					<span>
						{t("Your library is set to {path}, but that folder isn't on this computer now. Is its app running and signed in? Until it's back, Kroma uses this computer's library.", { path: home(current.missing) })}
					</span>
				</div>
			)}
			<Card>
				{info.options.map((o) => (
					<PlaceRow key={o.place} option={o} busy={moving} onMove={() => setTarget({ place: o.place, dir: o.dir, hasLibrary: o.hasLibrary })} />
				))}
				<div className="flex items-center gap-3 py-3">
					<FolderOpen className="size-4 shrink-0 text-muted-foreground" />
					<div className="min-w-0 flex-1">
						<p className="text-[13px]">{t("Another folder")}</p>
						<p className="text-xs text-muted-foreground">{t("Any folder, like an external drive or another sync app's folder.")}</p>
					</div>
					<Button variant="outline" size="sm" disabled={moving} onClick={() => void chooseOther()}>
						{t("Choose…")}
					</Button>
				</div>
			</Card>
			<TaskProgress prefix="library-" />
			{moved && (
				<div className="flex flex-wrap items-center gap-2 rounded-lg border border-primary/40 bg-primary/5 px-3 py-2.5 text-xs">
					<span className="min-w-0 flex-1">{t("Your work is copied to {path}. Kroma is restarting to use it…", { path: home(moved) })}</span>
					<Button size="sm" onClick={() => void window.kroma.restartForLibrary()}>
						<RotateCw /> {t("Restart now")}
					</Button>
				</div>
			)}
			{info.computerHasWork && !moved && (
				<p className="text-xs leading-relaxed text-muted-foreground">
					{t("Your earlier library is still on this computer, untouched. When you've checked everything opened from the new place, you can delete it yourself.")}{" "}
					<button type="button" className="underline underline-offset-2 hover:text-foreground" onClick={() => void window.kroma.openFolder(info.options.find((o) => o.place === "local")?.dir ?? "")}>
						{t("Show it")}
					</button>
				</p>
			)}
			<MoveDialog
				target={target}
				from={current.dir}
				onClose={() => setTarget(null)}
				onMoved={(dir) => {
					setTarget(null);
					setMoved(dir);
					refresh();
				}}
			/>
		</Group>
	);
}

function PlaceRow({ option, busy, onMove }: { option: LibraryOption; busy: boolean; onMove: () => void }) {
	const cloud = CLOUDS.find((c) => c.id === option.place);
	const Icon = cloud ? Cloud : HardDrive;
	return (
		<div className={cn("flex items-center gap-3 py-3", option.current && "")}>
			<Icon className={cn("size-4 shrink-0", option.current ? "text-primary" : "text-muted-foreground")} />
			<div className="min-w-0 flex-1 space-y-0.5">
				<p className="flex flex-wrap items-center gap-1.5 text-[13px]">
					{placeName(option.place)}
					{option.place === "gdrive" && <span className="text-[11px] text-muted-foreground">· {t("default")}</span>}
					{cloud && <span className="text-[11px] text-muted-foreground">· {t("{size} free", { size: cloud.free })}</span>}
					{option.current && <Badge className="h-4 px-1.5 text-[10px]">{t("In use")}</Badge>}
					{option.hasLibrary && <span className="text-[11px] text-primary">· {t("already has a Kroma library")}</span>}
				</p>
				<p className="font-mono text-[11px] break-all text-muted-foreground">{option.dir ? home(option.dir) : t("Not on this computer yet: install its app and sign in.")}</p>
			</div>
			{option.current ? (
				<Button variant="outline" size="sm" onClick={() => option.dir && void window.kroma.openFolder(option.dir)}>
					<FolderOpen /> {t("Open")}
				</Button>
			) : option.dir ? (
				<Button variant="outline" size="sm" disabled={busy} onClick={onMove}>
					{t("Move here…")}
				</Button>
			) : (
				cloud && (
					<Button variant="ghost" size="sm" onClick={() => void window.kroma.openExternal(cloud.getUrl)}>
						{t("Get {name}", { name: cloud.name })} <ExternalLink />
					</Button>
				)
			)}
		</div>
	);
}

function MoveDialog({ target, from, onClose, onMoved }: { target: { place: LibraryPlace; dir?: string; customDir?: string; hasLibrary?: boolean } | null; from: string; onClose: () => void; onMoved: (dir: string) => void }) {
	const [size, setSize] = useState<number | null>(null);
	const [busy, setBusy] = useState(false);
	useEffect(() => {
		if (!target) return;
		setSize(null);
		void window.kroma.librarySize().then(setSize).catch(() => setSize(-1));
	}, [target]);
	const name = target ? placeName(target.place) : "";

	const move = async () => {
		if (!target) return;
		// Nothing should be writing into the library while it's copied.
		const running = Object.values(useEditor.getState().tasks).some((task) => task.status === "running" && !task.id.startsWith("library-"));
		if (running && !window.confirm(t("Some work is still running. It may not be copied if it finishes during the move. Move anyway?"))) return;
		setBusy(true);
		const dir = await runTask(`library-${Date.now()}`, t("Moving your work to {name}", { name }), (id) => window.kroma.moveLibrary(id, target.place, target.customDir), { kind: "export", done: () => ({ tone: "success", title: t("Your work is in {name}", { name }), detail: t("Kroma restarts to use it.") }) });
		setBusy(false);
		if (dir) {
			onMoved(dir);
			// Until Kroma restarts it still writes to the old library, so it restarts right away.
			setTimeout(() => void window.kroma.restartForLibrary(), 1500);
		}
	};

	return (
		<Dialog open={Boolean(target)} onOpenChange={(open) => !open && !busy && onClose()}>
			<DialogContent className="sm:max-w-md">
				<DialogHeader>
					<DialogTitle>{t("Move your work to {name}?", { name })}</DialogTitle>
					<DialogDescription>{t("Kroma copies your library there; then restart Kroma to use it. Your current folder isn't deleted: remove it yourself once you've checked the copy.")}</DialogDescription>
				</DialogHeader>
				<dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5 text-xs">
					<dt className="text-muted-foreground">{t("From")}</dt>
					<dd className="font-mono break-all">{home(from)}</dd>
					<dt className="text-muted-foreground">{t("To")}</dt>
					<dd className="font-mono break-all">{target?.dir ? home(target.dir) : ""}</dd>
					<dt className="text-muted-foreground">{t("Size")}</dt>
					<dd>{size === null ? <Loader2 className="size-3 animate-spin" /> : size < 0 ? "?" : sizeText(size)}</dd>
				</dl>
				{target?.hasLibrary && (
					<p className="rounded-md border border-primary/40 bg-primary/5 px-2.5 py-2 text-xs leading-relaxed">{t("There's already a Kroma library here (from another computer, or one you used before). Kroma keeps the newer copy of each file and adds what's missing.")}</p>
				)}
				{target?.place !== "local" && target?.place !== "custom" && (
					<p className="text-xs leading-relaxed text-muted-foreground">{t("The cloud's app uploads the files in the background; big videos take a while. Make sure your plan has room for them.")}</p>
				)}
				<DialogFooter>
					<Button variant="outline" disabled={busy} onClick={onClose}>
						{t("Cancel")}
					</Button>
					<Button disabled={busy} onClick={() => void move()}>
						{busy && <Loader2 className="animate-spin" />} {t("Move here")}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
