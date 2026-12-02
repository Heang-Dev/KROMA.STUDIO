import { create } from "zustand";
import {
	type BatchItem,
	type BatchOptions,
	type BatchState,
	type BatchStep,
	EMPTY_BATCH,
	type PostChoice,
	type StepLog,
	STEP_NOUN,
	addItems,
	nextStep,
	pruneHistory,
	retryFrom,
	nextToRun,
	planSteps,
	retryItem,
	runSummary,
	stepFormat,
	type StylePreset,
	type PostFormat,
} from "@shared/batch";
import { t } from "@shared/i18n";
import { cancelTask, useEditor } from "@/state/store";
import { batchMode } from "./batchMode";
import { exportFormat, videoFingerprint, findCharacters, getSubtitles, linesNeedingVoice, mainMedia, makeVoiceOver, preferredSiteSubtitle, publishVideo, removeOriginalVoices, setLanguage, setVoice, short, translateCues, voiceSettings, writePosts, PLATFORM_NAMES } from "./actions";
import { notify } from "./notify";
import { lookOf } from "./stylePresets";
import { coverOriginalSubtitles, HIDE_SUBTITLES_NAME } from "./objects";
import { coverWords, makeCovers } from "./covers";
import { myStyleOf, useMyStyles } from "@/state/myStyles";
import { totalDuration } from "./timeline";
import { applyLook, lookOf as seriesLookOf } from "@shared/look";
import { presetIdOf } from "@shared/channels";
import { presetById, useChannels } from "@/state/channels";
import { currentExport, itemName, projectDisplayTitle, projectTitle } from "@shared/batch";

// Batch: runs the editor's own steps (lib/actions.ts) on one project after another, without asking anything, saving
// each project after every step so a restart resumes where it stopped. Stops before posting: "Ready to post" posts
// each video where you choose. While it runs it borrows the editor (your open project is put back after).

interface BatchStore {
	state: BatchState;
	loaded: boolean;
	/** What the batch is doing with the editor: processing the list, posting, or one job on a finished video. */
	busy: "process" | "post" | "work" | null;
	/** The job on a finished video, in a few words ("Exporting again · <title>"): the footer's running list shows it. */
	working?: string;
	stopping: boolean;
	/** The row whose details are open. */
	selected: string | null;
	/** The run going on now. */
	runId: string | null;
}

export const useBatch = create<BatchStore>(() => ({ state: EMPTY_BATCH, loaded: false, busy: null, stopping: false, selected: null, runId: null }));

/** Opens a row's details (from Ready to post too). */
export function showBatchItem(id: string | null): void {
	useBatch.setState({ selected: id });
	if (id) useEditor.getState().openBatch("process");
}

const get = () => useBatch.getState().state;
let saveTimer: ReturnType<typeof setTimeout> | undefined;

/** Changes the list and writes it to <library>/batch.json a moment later. */
function change(fn: (s: BatchState) => BatchState): void {
	useBatch.setState((b) => ({ state: fn(b.state) }));
	clearTimeout(saveTimer);
	saveTimer = setTimeout(() => void window.kroma.writeBatch(get()).catch(() => undefined), 250);
}

const patch = (id: string, fields: Partial<BatchItem> | ((i: BatchItem) => Partial<BatchItem>)) =>
	change((s) => ({ ...s, items: s.items.map((i) => (i.id === id ? { ...i, ...(typeof fields === "function" ? fields(i) : fields) } : i)) }));

const itemOf = (id: string) => get().items.find((i) => i.id === id);

export async function loadBatch(): Promise<void> {
	if (useBatch.getState().loaded) return;
	const state = await window.kroma.readBatch().catch(() => EMPTY_BATCH);
	useBatch.setState({ state, loaded: true });
}

/** Adds projects to the list (waiting); returns how many were new. */
export function addToBatch(paths: string[]): number {
	let added = 0;
	change((s) => {
		const r = addItems(s, paths);
		added = r.added;
		return r.state;
	});
	return added;
}

export function removeFromBatch(id: string): void {
	if (itemOf(id)?.status === "running") return;
	change((s) => ({ ...s, items: s.items.filter((i) => i.id !== id) }));
}

/** Clears finished projects that were posted, or every finished one (done or failed). */
export function clearFromBatch(which: "posted" | "finished"): void {
	change((s) => ({ ...s, items: s.items.filter((i) => !(which === "posted" ? i.status === "done" && i.posted : i.status === "done" || i.status === "failed")) }));
}

export function setBatchOptions(patchOptions: Partial<BatchOptions>): void {
	change((s) => ({ ...s, options: { ...s.options, ...patchOptions } }));
}

/** Runs every waiting and stopped project, one at a time. */
export function startBatch(): void {
	change((s) => ({ ...s, items: s.items.map((i) => (i.status === "stopped" ? retryItem(i) : i)) }));
	void runQueue();
}

/** Carries on from the step that failed. */
export function retryBatchItem(id: string): void {
	const item = itemOf(id);
	if (!item || (item.status !== "failed" && item.status !== "stopped")) return;
	patch(id, retryItem(item));
	void runQueue();
}

/** Runs the project again from this step (it and the later ones are done again). */
export function retryBatchFrom(id: string, step: BatchStep): void {
	const item = itemOf(id);
	if (!item || item.status === "running") return;
	patch(id, retryFrom(item, step));
	void runQueue();
}

/** Stops after cancelling the step that's running; the project resumes from that step next time. */
export function stopBatch(): void {
	if (!useBatch.getState().busy) return;
	useBatch.setState({ stopping: true });
	// Only the batch's own step is cancelled: while it's still waiting for your task, that task goes on.
	if (!batchMode.on) return;
	for (const task of Object.values(useEditor.getState().tasks)) if (task.status === "running") cancelTask(task.id);
}

/**
 * Lends the editor to the batch: your project (with its undo history) is put aside and comes back after; meanwhile
 * the editor can't be used, and the autosave keeps your project.
 */
async function borrowEditor<T>(reason: string, work: () => Promise<T>): Promise<T> {
	// Your own translation, voice-over or export finishes first: a batch never takes the editor from under it.
	await editorIdle();
	const e = useEditor.getState();
	const saved = { project: e.project, projectPath: e.projectPath, dirty: e.dirty, past: e.past, future: e.future, pending: e.pending, time: e.time, selection: e.selection };
	useEditor.setState({ locked: reason, playing: false, selection: null });
	if (e.view.name === "editor") e.openBatch(useBatch.getState().busy === "process" ? "process" : "ready");
	batchMode.on = true;
	batchMode.lastError = null;
	try {
		return await work();
	} finally {
		batchMode.on = false;
		batchMode.lastError = null;
		useEditor.setState({ ...saved, locked: null, seekVersion: useEditor.getState().seekVersion + 1 });
	}
}

const editorBusy = () => Object.values(useEditor.getState().tasks).some((task) => task.status === "running");

/** Resolves once no task of yours is running in the editor (or the batch is stopped meanwhile). */
function editorIdle(): Promise<void> {
	if (!editorBusy()) return Promise.resolve();
	useEditor.getState().showToast(t("Batch starts when your current task finishes."));
	return new Promise((resolve) => {
		const check = () => {
			if (editorBusy() && !useBatch.getState().stopping) return;
			offEditor();
			offBatch();
			resolve();
		};
		const offEditor = useEditor.subscribe(check);
		const offBatch = useBatch.subscribe(check);
	});
}

async function runQueue(): Promise<void> {
	if (useBatch.getState().busy || !nextToRun(get().items)) return;
	const runId = `run-${Date.now().toString(36)}`;
	useBatch.setState({ busy: "process", stopping: false, runId });
	// The videos waiting now belong to this run (ones added while it runs join it when they start).
	change((s) => ({ ...s, runs: [...(s.runs ?? []), { id: runId, at: Date.now() }], items: s.items.map((i) => (i.status === "waiting" && !i.runId ? { ...i, runId } : i)) }));
	const tally = { ready: 0, failed: 0, stopped: 0 };
	try {
		await borrowEditor(t("It's processing videos. Wait for it, or press Stop in the bar above."), async () => {
			for (;;) {
				if (useBatch.getState().stopping) break;
				const item = nextToRun(get().items);
				if (!item) break;
				const outcome = await processItem(item.id);
				tally[outcome] += 1;
			}
		});
	} finally {
		useBatch.setState({ busy: null, stopping: false, runId: null });
		// The run's group goes when nothing was processed in it (all stopped before starting).
		change((s) => pruneHistory({ ...s, runs: (s.runs ?? []).filter((r) => r.id !== runId || s.items.some((i) => i.runId === runId)) }));
		clearTimeout(saveTimer);
		await window.kroma.writeBatch(get()).catch(() => undefined);
	}
	const total = tally.ready + tally.failed;
	if (total > 1 || tally.stopped) {
		notify({
			batch: true,
			kind: "export",
			tone: tally.failed ? "error" : "success",
			title: t("Batch finished: {summary}", { summary: runSummary(total, tally.failed, tally.stopped) }),
			detail: tally.ready ? t("{n} ready to post.", { n: tally.ready }) : undefined,
			action: { kind: "view", view: "batch", section: "ready" },
		});
	}
}

/** Saves the open (batch) project to its file. */
async function saveOpen(path: string): Promise<void> {
	const saved = await window.kroma.saveProject(useEditor.getState().project, path);
	if (saved) useEditor.getState().markSaved(saved);
}

async function processItem(id: string): Promise<"ready" | "failed" | "stopped"> {
	const start = itemOf(id)!;
	const steps = start.steps.length ? start.steps : planSteps(get().options);
	patch(id, { status: "running", steps, error: undefined, current: nextStep({ steps, done: start.done }) ?? undefined, runId: start.runId ?? useBatch.getState().runId ?? undefined });
	const log = (step: BatchStep, entry: Partial<StepLog>) => patch(id, (i) => ({ log: { ...i.log, [step]: { ...(i.log?.[step] ?? { status: "running", start: Date.now() }), ...entry } } }));
	const fail = (step: BatchStep | null, reason: string) => {
		const stopped = useBatch.getState().stopping;
		if (step) log(step, stopped ? { status: "failed", end: Date.now(), message: t("Stopped") } : { status: "failed", end: Date.now(), message: reason });
		patch(id, { status: stopped ? "stopped" : "failed", current: undefined, error: stopped ? undefined : reason });
		if (stopped) return "stopped" as const;
		const title = itemName(itemOf(id) ?? start);
		notify({
			batch: true,
			kind: "export",
			tone: "error",
			title: step ? t("{title}: {step} failed", { title: short(title, 32), step: t(STEP_NOUN[step]) }) : t("{title}: couldn't open", { title: short(title, 32) }),
			detail: reason,
			action: { kind: "retry", run: () => retryBatchItem(id) },
		});
		return "failed" as const;
	};

	try {
		useEditor.getState().load(await window.kroma.readProject(start.projectPath), start.projectPath);
	} catch {
		return fail(null, t("The project file was moved or deleted."));
	}
	const named = projectDisplayTitle(useEditor.getState().project);
	if (named) patch(id, { titleTranslated: named });

	for (;;) {
		const item = itemOf(id)!;
		const step = nextStep(item);
		if (!step) break;
		if (useBatch.getState().stopping) return fail(step, t("Stopped"));
		patch(id, (i) => ({ current: step, log: { ...i.log, [step]: { status: "running", start: Date.now() } } }));
		batchMode.lastError = null;
		batchMode.lastNote = null;
		let ok = false;
		try {
			ok = await runStep(step, item);
		} catch (err) {
			batchMode.lastError ??= err instanceof Error ? err.message : String(err);
		}
		if (!ok) return fail(step, batchMode.lastError ?? t("It didn't work. Open the project to see why."));
		await saveOpen(item.projectPath);
		const format = stepFormat(step);
		log(step, { status: "done", end: Date.now(), message: (format && itemOf(id)?.exports?.[format]) || batchMode.lastNote || undefined });
		patch(id, (i) => ({ done: [...i.done, step] }));
	}

	const project = useEditor.getState().project;
	patch(id, { status: "done", current: undefined, duration: totalDuration(project.clips), title: itemOf(id)!.title });
	if (projectDisplayTitle(project) !== project.name) patch(id, { titleTranslated: projectDisplayTitle(project) });
	notify({ batch: true, kind: "export", tone: "success", title: t("{title} ready to post", { title: short(itemName(itemOf(id) ?? start), 40) }), detail: (itemOf(id)?.exports && Object.keys(itemOf(id)!.exports!).join(t(" and "))) || undefined, action: { kind: "view", view: "batch", section: "ready" } });
	return "ready";
}

const NO_SPEECH = "No speech in this video (music only): kept as it is";
/** Steps about what's said: nothing to do in a video where no one speaks. */
const SPEECH_STEPS: BatchStep[] = ["translate", "characters", "removeVoices", "voice"];

/** One step on the open project. True when it worked. */
async function runStep(step: BatchStep, item: BatchItem): Promise<boolean> {
	const o = get().options;
	const editor = useEditor.getState();
	const format = stepFormat(step);
	if (format) {
		const out = await window.kroma.batchExportPath(item.projectPath, format);
		const file = await exportFormat(format, o.quality, out);
		if (file) patch(item.id, (i) => ({ exports: { ...i.exports, [format]: file } }));
		return Boolean(file);
	}
	switch (step) {
		case "look": {
			// The look of the chosen project (its own row just keeps it).
			const from = o.lookFrom;
			// A channel preset's look.
			const presetId = presetIdOf(from);
			if (presetId) {
				await useChannels.getState().load();
				const preset = presetById(presetId);
				if (!preset) throw new Error(t("The channel preset was deleted. Choose another in the steps."));
				editor.update((p) => applyLook(p, preset.look));
				batchMode.lastNote = t("Look from the preset {name}", { name: preset.name });
				return true;
			}
			if (!from || from === item.projectPath) {
				batchMode.lastNote = t("This is the project the look comes from");
				return true;
			}
			let source: Awaited<ReturnType<typeof window.kroma.readProject>>;
			try {
				source = await window.kroma.readProject(from);
			} catch {
				throw new Error(t("The project to copy the look from was moved or deleted. Choose another in the steps."));
			}
			editor.update((p) => applyLook(p, seriesLookOf(source)));
			batchMode.lastNote = t("Look from {name}", { name: projectTitle(from) });
			return true;
		}
		case "subtitles": {
			const media = mainMedia();
			if (!media) {
				batchMode.lastError = t("The project has no video.");
				return false;
			}
			const site = preferredSiteSubtitle(media);
			batchMode.noSpeech = false;
			const ok = await getSubtitles(media, site ? { kind: "site", path: site } : { kind: "cloud", language: o.spokenLanguage });
			// Only music (no one speaks): not a failure. The video goes on as it is, without the speech steps.
			if (!ok && batchMode.noSpeech) {
				batchMode.lastError = null;
				batchMode.lastNote = t(NO_SPEECH);
				return true;
			}
			return ok;
		}
	}
	// After "no speech", the steps about speech have nothing to do.
	if (SPEECH_STEPS.includes(step) && item.log?.subtitles?.message === t(NO_SPEECH) && !editor.project.cues.some((c) => (c.source || c.text).trim())) {
		batchMode.lastNote = t("Skipped: no speech in this video");
		return true;
	}
	switch (step) {
		case "translate":
			if (editor.project.language !== o.language) setLanguage(o.language);
			return translateCues(false);
		case "characters":
			return findCharacters();
		case "removeVoices":
			return removeOriginalVoices("fast");
		case "voice": {
			const v = voiceSettings(useEditor.getState().project);
			// One voice: every line, characters too. Each character's voice: the voice is for lines without one.
			setVoice({
				voice: o.voiceId,
				...(o.voice === "one" && v.cast?.length ? { cast: v.cast.map((c) => ({ ...c, voice: o.voiceId })) } : {}),
				// Off: the voice-over plays over the original sound (quietly), instead of removing the voices on its own.
				...(!o.removeVoices && v.removeVoices === undefined ? { removeVoices: false } : {}),
			});
			if (await makeVoiceOver()) return true;
			// The free voice service drops some lines at random: the ones left get one more go, a moment later.
			if (useBatch.getState().stopping || !linesNeedingVoice(useEditor.getState().project).length) return !linesNeedingVoice(useEditor.getState().project).length;
			await new Promise((r) => setTimeout(r, 3000));
			batchMode.lastError = null;
			return makeVoiceOver();
		}
		case "hideSubtitles": {
			// Found: blurred exactly. None found isn't a failure (many videos have none): the step notes it.
			const found = await coverOriginalSubtitles({ quiet: true });
			batchMode.lastNote = found ? t("Burned-in subtitles blurred") : t("No burned-in subtitles found");
			if (!found) editor.update((p) => ({ ...p, objects: (p.objects ?? []).filter((x) => x.name !== HIDE_SUBTITLES_NAME) }));
			return true;
		}
		case "style": {
			const choice = o.style;
			if (choice === "keep") return true;
			if (choice.startsWith("my:")) {
				// One of my styles: the whole look, size and position included.
				await useMyStyles.getState().load();
				const mine = myStyleOf(choice);
				if (!mine) throw new Error(t("That saved style was deleted. Choose another subtitle style in the steps."));
				editor.update((p) => ({ ...p, style: { ...mine.style, showSource: p.style.showSource } }));
				batchMode.lastNote = t("Style: {name}", { name: mine.name });
				return true;
			}
			const preset = choice as StylePreset;
			editor.update((p) => ({ ...p, style: { ...p.style, ...lookOf(preset) } }));
			batchMode.lastNote = t("Style: {name}", { name: preset });
			return true;
		}
		case "covers": {
			// The covers in the formats this batch exports (both when it exports none).
			const formats = o.formats.length ? o.formats : (["16:9", "9:16"] as PostFormat[]);
			const saved = await makeCovers(formats, true);
			const now = useEditor.getState();
			const words = coverWords(now.project, now.projectPath);
			const formatsMade = Object.keys(saved ?? {}).join(", ");
			batchMode.lastNote = words.label ? t("Covers · {label}: {formats}", { label: words.label, formats: formatsMade }) : t("Covers: {formats}", { formats: formatsMade });
			return Boolean(saved);
		}
		case "posts":
			return writePosts(item.log?.subtitles?.message === t(NO_SPEECH));
		default:
			return false;
	}
}

/**
 * A finished video's state for Ready to post, read from its project: which exports no longer match it (it was edited
 * after exporting; posting re-exports those anyway) and its covers.
 */
export async function readyState(item: BatchItem): Promise<{ stale: PostFormat[]; covers: Partial<Record<PostFormat, string>>; hasCover: boolean; titleTranslated?: string }> {
	const project = await window.kroma.readProject(item.projectPath).catch(() => null);
	if (!project) return { stale: [], covers: {}, hasCover: false };
	const stale = (Object.keys(item.exports ?? {}) as PostFormat[]).filter((f) => {
		const as = { ...project, aspect: f };
		return currentExport(as, f, videoFingerprint(as)) !== item.exports?.[f];
	});
	const shown = projectDisplayTitle(project);
	return { stale, covers: project.covers ?? {}, hasCover: Boolean(project.cover), ...(shown !== project.name ? { titleTranslated: shown } : {}) };
}

/** Exports a finished video again in its formats (after it was edited), next to the old files. */
export async function exportBatchItemAgain(id: string): Promise<boolean> {
	return onFinishedItem(id, t("It's exporting a video again. Wait for it to finish."), t("Exporting again"), async (item) => {
		const formats = (Object.keys(item.exports ?? {}) as PostFormat[]).length ? (Object.keys(item.exports!) as PostFormat[]) : get().options.formats;
		const files: Partial<Record<PostFormat, string>> = {};
		for (const format of formats) {
			const file = await exportFormat(format, get().options.quality, await window.kroma.batchExportPath(item.projectPath, format));
			if (!file) throw new Error(batchMode.lastError ?? t("The export didn't finish."));
			files[format] = file;
		}
		patch(id, (i) => ({ exports: { ...i.exports, ...files } }));
		return t("Exported again: {formats}", { formats: Object.keys(files).join(", ") });
	});
}

/** Runs work on a finished video's project in the editor (like posting does), saves it and says how it went. */
async function onFinishedItem(id: string, reason: string, label: string, work: (item: BatchItem) => Promise<string>): Promise<boolean> {
	const item = itemOf(id);
	if (!item || useBatch.getState().busy) return false;
	// A toast that goes, and a line in the footer's running list: nothing that pushes the page around.
	const working = `${label} · ${short(itemName(item), 40)}`;
	useBatch.setState({ busy: "work", working, stopping: false });
	useEditor.getState().showToast(`${working}…`, "info");
	try {
		return await borrowEditor(reason, async () => {
			try {
				useEditor.getState().load(await window.kroma.readProject(item.projectPath), item.projectPath);
			} catch {
				notify({ batch: true, kind: "export", tone: "error", title: t("{title}: couldn't open", { title: short(itemName(item), 32) }), detail: t("The project file was moved or deleted.") });
				return false;
			}
			const named = projectDisplayTitle(useEditor.getState().project);
			if (named) patch(id, { titleTranslated: named });
			try {
				const done = await work(item);
				await saveOpen(item.projectPath);
				notify({ batch: true, kind: "export", tone: "success", title: short(itemName(item), 40), detail: done });
				return true;
			} catch (err) {
				notify({ batch: true, kind: "export", tone: "error", title: short(itemName(item), 40), detail: err instanceof Error ? err.message : String(err) });
				return false;
			}
		});
	} finally {
		useBatch.setState({ busy: null, working: undefined, stopping: false });
	}
}

/**
 * Designing a finished video's cover from Ready to post: its project goes into the editor (yours is set aside and put
 * back after, unsaved changes and all) while the cover editor is open over the page. Ends with `endCoverDesign`.
 */
let designing: { id: string; saved: Partial<ReturnType<typeof useEditor.getState>> } | null = null;

export async function beginCoverDesign(id: string): Promise<boolean> {
	const item = itemOf(id);
	if (!item || designing || useBatch.getState().busy) return false;
	await editorIdle();
	let project: Awaited<ReturnType<typeof window.kroma.readProject>>;
	try {
		project = await window.kroma.readProject(item.projectPath);
	} catch {
		useEditor.getState().showToast(t("The project file was moved or deleted."), "error");
		return false;
	}
	const e = useEditor.getState();
	designing = { id, saved: { project: e.project, projectPath: e.projectPath, dirty: e.dirty, past: e.past, future: e.future, pending: e.pending, time: e.time, selection: e.selection } };
	useBatch.setState({ busy: "work", working: `${t("Designing the cover")} · ${short(itemName(item), 40)}`, stopping: false });
	e.load(project, item.projectPath);
	return true;
}

/** Saves the cover design into its project (and remakes its covers when it had some), then puts your project back. */
export async function endCoverDesign(remake: boolean): Promise<void> {
	if (!designing) return;
	const { id, saved } = designing;
	const item = itemOf(id);
	try {
		if (item && useEditor.getState().dirty) {
			if (remake) {
				batchMode.on = true;
				try {
					await makeCovers((Object.keys(item.exports ?? {}) as PostFormat[]).length ? (Object.keys(item.exports!) as PostFormat[]) : (["16:9", "9:16"] as PostFormat[]), true);
				} finally {
					batchMode.on = false;
				}
			}
			await saveOpen(item.projectPath);
		}
	} finally {
		designing = null;
		useEditor.setState({ ...saved, seekVersion: useEditor.getState().seekVersion + 1 });
		useBatch.setState({ busy: null, working: undefined, stopping: false });
	}
}

/** Posts finished projects, each where its choice says (missing formats are exported first). */
export async function postBatchItems(choices: { id: string; choice: PostChoice }[]): Promise<void> {
	if (useBatch.getState().busy || !choices.length) return;
	useBatch.setState({ busy: "post", stopping: false });
	try {
		await borrowEditor(t("It's posting videos. Wait for it to finish."), async () => {
			for (const { id, choice } of choices) {
				if (useBatch.getState().stopping) break;
				const item = itemOf(id);
				if (!item) continue;
				try {
					useEditor.getState().load(await window.kroma.readProject(item.projectPath), item.projectPath);
				} catch {
					notify({ batch: true, kind: "export", tone: "error", title: t("{title}: not posted", { title: short(itemName(item), 32) }), detail: t("The project file was moved or deleted.") });
					continue;
				}
				const named = projectDisplayTitle(useEditor.getState().project);
				if (named) {
					patch(id, { titleTranslated: named });
					item.titleTranslated = named;
				}
				batchMode.lastError = null;
				const results = await publishVideo({ ...choice, quality: get().options.quality });
				// Exports made for posting and the post record are kept with the project.
				await saveOpen(item.projectPath);
				const exports = useEditor.getState().project.exports;
				patch(id, (i) => ({ exports: { ...i.exports, ...Object.fromEntries(Object.entries(exports ?? {}).filter(([f]) => f !== "1:1").map(([f, e]) => [f, e!.path])) } }));
				if (!results) {
					notify({ batch: true, kind: "export", tone: "error", title: t("{title}: not posted", { title: short(itemName(item), 32) }), detail: batchMode.lastError ?? t("Posting didn't start.") });
					continue;
				}
				patch(id, { posted: { at: Date.now(), results } });
				const failed = results.filter((r) => r.state === "failed");
				notify(
					failed.length
						? { batch: true, kind: "export", tone: "error", title: t("{title}: not posted to {platforms}", { title: short(itemName(item), 32), platforms: failed.map((r) => PLATFORM_NAMES[r.platform]).join(", ") }), detail: failed[0].message }
						: { batch: true, kind: "export", tone: "success", title: t("Posted {title} to {platforms}", { title: short(itemName(item), 32), platforms: results.map((r) => PLATFORM_NAMES[r.platform]).join(", ") }) },
				);
			}
		});
	} finally {
		useBatch.setState({ busy: null, stopping: false });
	}
}

/** The project shown in the banner: the one running now. */
export function runningItem(): BatchItem | undefined {
	return get().items.find((i) => i.status === "running");
}
