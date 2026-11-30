import { useEffect, useMemo, useState } from "react";
import { BookmarkPlus, Check, Loader2, Trash2 } from "lucide-react";
import { type ChannelPreset, type PresetSteps, optionsFromPreset, presetIdOf, stepsOf } from "@shared/channels";
import { STEP_LABEL, planSteps } from "@shared/batch";
import { t } from "@shared/i18n";
import { type Look, applyLook, hasLook, lookOf } from "@shared/look";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { loadBatch, setBatchOptions, useBatch } from "@/lib/batch";
import { cn } from "@/lib/utils";
import { useChannels } from "@/state/channels";
import { useEditor } from "@/state/store";
import { LookThumb, type ThumbFrame, lookSummary, lookThumbUrl, projectFrame } from "./LookThumb";
import { Section } from "./common";

// Channel presets (shared/channels): a channel's whole setup — the look and Batch's steps — saved once under a name,
// then used for any video: Style → Channel presets gives the open project the look; Batch → Channel preset runs the
// steps with the look first.

/** "Subtitles → translate → voice-over → export": a preset's steps in words. */
export function stepsSummary(steps: PresetSteps): string {
	return planSteps({ ...steps, look: false })
		.map((s) => t(STEP_LABEL[s]).toLowerCase())
		.join(" → ");
}

const folderName = (path: string | null) => (path ? (path.split(/[\\/]/).slice(-2, -1)[0] ?? "") : "");

/** A preset as a tile: its picture, name and what it sets. */
function PresetTile({ preset, current, onPick, onDelete }: { preset: ChannelPreset; current: boolean; onPick: () => void; onDelete: () => void }) {
	return (
		<div className="group/tile relative min-w-0">
			<button
				type="button"
				onClick={onPick}
				aria-pressed={current}
				title={`${preset.name}\n${lookSummary(preset.look)}\n${stepsSummary(preset.steps)}`}
				className={cn("flex w-full min-w-0 flex-col overflow-hidden rounded-md border text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50", current ? "border-primary ring-1 ring-primary" : "hover:border-foreground/30")}
			>
				<div className="flex h-20 items-center justify-center bg-black/40">
					<LookThumb look={preset.look} src={preset.thumb} className={cn("h-full rounded-none border-0", preset.look.aspect === "16:9" ? "w-full" : "w-auto")} />
				</div>
				<span className="flex min-w-0 items-center gap-1 px-2 pt-1 text-[11px] font-medium">
					{current && <Check className="size-3 shrink-0 text-primary" />}
					<span className="truncate">{preset.name}</span>
				</span>
				<span className="truncate px-2 pb-1.5 text-[10.5px] text-muted-foreground">{lookSummary(preset.look)}</span>
			</button>
			<button
				type="button"
				aria-label={t("Delete the preset {name}", { name: preset.name })}
				title={t("Delete this preset")}
				onClick={onDelete}
				className="absolute top-1 right-1 flex size-5 items-center justify-center rounded-sm bg-black/60 text-white opacity-0 transition-opacity group-hover/tile:opacity-100 hover:bg-black/80 focus-visible:opacity-100"
			>
				<Trash2 className="size-3" />
			</button>
		</div>
	);
}

const confirmDelete = (preset: ChannelPreset) => {
	if (window.confirm(t(`Delete the channel preset "{name}"? Videos that used it keep their look.`, { name: preset.name }))) void useChannels.getState().remove(preset.id);
};

/** Style → Channel presets: give the open project a saved look, or save this one (with Batch's steps) as a preset. */
export function ChannelPresetsSection() {
	const presets = useChannels((s) => s.list);
	const project = useEditor((s) => s.project);
	const projectPath = useEditor((s) => s.projectPath);
	const options = useBatch((s) => s.state.options);
	const [saving, setSaving] = useState(false);
	const look = useMemo(() => lookOf(project), [project]);
	const frame = useMemo(() => projectFrame(project), [project]);
	useEffect(() => {
		void useChannels.getState().load();
		void loadBatch();
	}, []);

	const apply = (preset: ChannelPreset) => {
		const { update, showToast, undo } = useEditor.getState();
		update((p) => applyLook(p, preset.look));
		showToast(t("This video has the look of {name}", { name: preset.name }), "info", t("Subtitle style, whole-video objects, cover design, format, language and voice-over setup."), { label: t("Undo"), onClick: undo });
	};

	return (
		<Section
			title={t("Channel presets")}
			hint={t("Your channel's whole setup saved under a name: this look, and Batch's steps. Use it for any video, or for a whole batch.")}
			action={
				<Button variant="ghost" size="xs" onClick={() => setSaving(true)}>
					<BookmarkPlus /> {t("Save…")}
				</Button>
			}
		>
			{presets.length > 0 ? (
				<div className="grid grid-cols-[repeat(auto-fill,minmax(120px,1fr))] gap-1.5">
					{presets.map((p) => (
						<PresetTile key={p.id} preset={p} current={hasLook(project, p.look)} onPick={() => apply(p)} onDelete={() => confirmDelete(p)} />
					))}
				</div>
			) : (
				<button type="button" onClick={() => setSaving(true)} className="flex w-full items-center gap-2 rounded-lg border border-dashed px-3 py-3 text-left text-xs text-muted-foreground hover:bg-accent/50 hover:text-foreground">
					<BookmarkPlus className="size-4 shrink-0" />
					{t("Save this video's look as a preset, to use it for your next videos in one click.")}
				</button>
			)}
			<SavePresetDialog open={saving} onOpenChange={setSaving} look={look} frame={frame} steps={stepsOf(options)} defaultName={folderName(projectPath) || project.name} />
		</Section>
	);
}

/** Names a preset (an existing name replaces that preset) and saves the look with Batch's steps. */
export function SavePresetDialog({ open, onOpenChange, look, frame, thumb, steps, defaultName, onSaved }: { open: boolean; onOpenChange: (open: boolean) => void; look: Look; frame: ThumbFrame | null; thumb?: string; steps: PresetSteps; defaultName: string; onSaved?: (preset: ChannelPreset) => void }) {
	const presets = useChannels((s) => s.list);
	const [name, setName] = useState("");
	const [busy, setBusy] = useState(false);
	useEffect(() => {
		if (open) setName(defaultName.slice(0, 40));
	}, [open, defaultName]);
	const replacing = presets.find((p) => p.name.toLowerCase() === name.trim().toLowerCase());
	const steps_ = stepsSummary(steps);

	const save = async () => {
		setBusy(true);
		try {
			// A preset's own picture stays when it's saved again without a video frame to draw on.
			const picture = !frame && thumb ? thumb : await lookThumbUrl(look, frame).catch(() => thumb);
			const preset = await useChannels.getState().save(name, look, steps, picture);
			useEditor.getState().showToast(t("Saved the channel preset {name}", { name: preset.name }));
			onSaved?.(preset);
			onOpenChange(false);
		} catch (err) {
			useEditor.getState().showToast(t("Couldn't save the preset"), "error", err instanceof Error ? err.message : String(err));
		} finally {
			setBusy(false);
		}
	};

	return (
		<Dialog open={open} onOpenChange={(next) => !busy && onOpenChange(next)}>
			<DialogContent className="sm:max-w-md">
				<DialogHeader>
					<DialogTitle>{t("Save as a channel preset")}</DialogTitle>
					<DialogDescription>{t("Everything below is saved under one name. Use it from Style for one video, or from Batch for many.")}</DialogDescription>
				</DialogHeader>
				<form
					className="space-y-3"
					onSubmit={(e) => {
						e.preventDefault();
						if (name.trim() && !busy) void save();
					}}
				>
					<div className="flex justify-center rounded-md bg-black/40 p-2">
						<LookThumb look={look} frame={frame} src={!frame ? thumb : undefined} className={look.aspect === "16:9" ? "w-full" : "h-48"} />
					</div>
					<dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
						<dt className="text-muted-foreground">{t("Look")}</dt>
						<dd className="min-w-0">{lookSummary(look)}</dd>
						<dt className="text-muted-foreground">{t("Batch steps")}</dt>
						<dd className="min-w-0">{steps_ || t("None")}</dd>
					</dl>
					<Input aria-label={t("Preset name")} placeholder={t("Preset name, e.g. Drama Khmer")} value={name} maxLength={40} autoFocus onChange={(e) => setName(e.target.value)} />
					{replacing && <p className="text-xs text-warning">{t("Replaces your preset {name}.", { name: replacing.name })}</p>}
					<DialogFooter>
						<Button type="button" variant="outline" disabled={busy} onClick={() => onOpenChange(false)}>
							{t("Cancel")}
						</Button>
						<Button type="submit" disabled={busy || !name.trim()}>
							{busy && <Loader2 className="animate-spin" />}
							{replacing ? t("Replace preset") : t("Save preset")}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}

/** Batch → Channel preset: one click sets every step and the look; or save the steps you have as a preset. */
export function BatchPresetPicker() {
	const presets = useChannels((s) => s.list);
	const options = useBatch((s) => s.state.options);
	const project = useEditor((s) => s.project);
	const openPath = useEditor((s) => s.projectPath);
	const [saving, setSaving] = useState(false);
	const [source, setSource] = useState<{ look: Look; frame: ThumbFrame | null; thumb?: string; name: string } | null>(null);
	useEffect(() => void useChannels.getState().load(), []);
	const currentId = presetIdOf(options.look ? options.lookFrom : undefined);
	const current = presets.find((p) => p.id === currentId);
	// Changed a step after choosing the preset: it no longer runs the preset as saved.
	const edited = current ? JSON.stringify(stepsOf(options)) !== JSON.stringify(stepsOf(optionsFromPreset(current))) : false;

	/** The look a new preset gets: the look step's source (a preset or a project), else the open project. */
	const startSaving = async () => {
		const from = options.look ? options.lookFrom : undefined;
		if (current) setSource({ look: current.look, frame: null, thumb: current.thumb, name: current.name });
		else if (from) {
			const p = await window.kroma.readProject(from).catch(() => null);
			setSource(p ? { look: lookOf(p), frame: projectFrame(p), name: folderName(from) || p.name } : { look: lookOf(project), frame: projectFrame(project), name: folderName(openPath) || project.name });
		} else setSource({ look: lookOf(project), frame: projectFrame(project), name: folderName(openPath) || project.name });
		setSaving(true);
	};

	return (
		<div className="space-y-2">
			{presets.length > 0 ? (
				<div className="grid grid-cols-[repeat(auto-fill,minmax(120px,1fr))] gap-1.5" role="group" aria-label={t("Channel presets")}>
					{presets.map((p) => (
						<PresetTile key={p.id} preset={p} current={p.id === currentId} onPick={() => setBatchOptions(optionsFromPreset(p))} onDelete={() => confirmDelete(p)} />
					))}
				</div>
			) : (
				<p className="text-xs leading-relaxed text-muted-foreground">{t("No presets yet. Set the steps below, then save them with a look as a preset.")}</p>
			)}
			<div className="flex flex-wrap items-center gap-2">
				<Button variant="outline" size="sm" onClick={() => void startSaving()}>
					<BookmarkPlus /> {current && edited ? t("Update {name}…", { name: current.name }) : t("Save these steps as a preset…")}
				</Button>
				{current && <span className="text-xs text-muted-foreground">{edited ? t("Steps changed since you chose {name}.", { name: current.name }) : t("Using {name}.", { name: current.name })}</span>}
			</div>
			{source && <SavePresetDialog open={saving} onOpenChange={setSaving} look={source.look} frame={source.frame} thumb={source.thumb} steps={stepsOf(options)} defaultName={current?.name ?? source.name} onSaved={(p) => setBatchOptions({ look: true, lookFrom: `preset:${p.id}` })} />}
		</div>
	);
}
