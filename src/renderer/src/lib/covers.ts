import type { PostFormat } from "@shared/batch";
import { COVER_SIZE, type CoverSettings, DEFAULT_COVER, defaultCoverTitle, episodeLabel, episodeNumber, isSeriesFolder } from "@shared/cover";
import { hasWrongScript, languageOf } from "@shared/languages";
import { mediaUrl } from "@shared/media";
import type { Project } from "@shared/types";
import { useEditor } from "@/state/store";
import { coverText, drawCover } from "./coverRender";
import { notify } from "./notify";
import { ensureFonts } from "./subtitleRender";
import { pictureBox } from "./objects";
import { t } from "@shared/i18n";

// Episode covers for the open project: the settings it uses, the frame, and making and saving the JPEGs.

const state = () => useEditor.getState();

/** A series' shared cover: its design and picture, used by every episode in the series' folder. */
export interface SeriesCover {
	design: Partial<CoverSettings>;
	picture?: string;
}

const seriesCovers = new Map<string, Promise<SeriesCover | null>>();
const folderOf = (projectPath: string | null) => (projectPath ? projectPath.replace(/[\\/][^\\/]*$/, "") : "");

/** The series cover for a project (null when its folder has none, or it isn't in a series). Read once per folder. */
export function seriesCoverFor(projectPath: string | null): Promise<SeriesCover | null> {
	if (!projectPath || !isSeriesFolder(projectPath)) return Promise.resolve(null);
	const key = folderOf(projectPath);
	let found = seriesCovers.get(key);
	if (!found) {
		found = window.kroma.seriesCover(projectPath).catch(() => null);
		seriesCovers.set(key, found);
	}
	return found;
}
const forgetSeriesCover = (projectPath: string) => seriesCovers.delete(folderOf(projectPath));

/**
 * A project's cover settings: its own, with the series' design over them (its number and frame stay its own). A loose
 * video (Single videos) has no episode number on it unless one was chosen: "01 - " in its file name isn't an episode.
 */
export const coverSettingsOf = (p: Project, series?: SeriesCover | null, projectPath: string | null = state().projectPath): CoverSettings => ({
	...DEFAULT_COVER,
	...(projectPath && !isSeriesFolder(projectPath) ? { label: "none" as const } : {}),
	...p.cover,
	...series?.design,
});

/**
 * The project's blur boxes as parts of the video picture (the cover shows the picture itself, not the output frame),
 * so hidden burned-in subtitles stay hidden on the cover too.
 */
export function coverBlurs(p: Project): { x: number; y: number; w: number; h: number }[] {
	const pic = pictureBox(p);
	return (p.objects ?? [])
		.filter((o) => o.kind === "blur" && !o.hidden && o.start === undefined && o.end === undefined)
		.map((o) => ({ x: (o.x - pic.x) / pic.w, y: (o.y - pic.y) / pic.h, w: o.w / pic.w, h: o.h / pic.h }));
}

/** The video the cover's frame comes from: the first clip's. */
const coverMedia = (p: Project) => p.media.find((m) => m.id === p.clips[0]?.mediaId) ?? p.media[0];

/** The episode number: set by hand, else read from the project's file or video name. */
export function coverEpisode(p: Project, projectPath: string | null): number | null {
	const s = coverSettingsOf(p);
	return s.episode ?? episodeNumber(projectPath, p.name, coverMedia(p)?.name);
}

/** What the cover says: the label ("ភាគ ៥") and the title. */
export function coverWords(p: Project, projectPath: string | null, series?: SeriesCover | null): { label: string; title: string } {
	const s = coverSettingsOf(p, series, projectPath);
	const n = coverEpisode(p, projectPath);
	return { label: n === null ? "" : episodeLabel(n, s.label, s.customWord), title: s.title?.trim() || defaultCoverTitle(projectPath, p.titleTranslated || p.name) };
}

export function setCover(patch: Partial<CoverSettings>, history = true): void {
	state().update((p) => ({ ...p, cover: { ...coverSettingsOf(p), ...patch } }), history);
	// With a series cover, the design is the series': every episode follows (its number and frame stay its own).
	const { projectPath } = state();
	const { time: _time, episode: _episode, ...design } = patch;
	if (!projectPath || !Object.keys(design).length) return;
	void seriesCoverFor(projectPath).then(async (series) => {
		if (!series) return;
		await window.kroma.setSeriesCover(projectPath, { ...series.design, ...design });
		forgetSeriesCover(projectPath);
	});
}

/** A picture file as an image to draw on. */
async function pictureBitmap(path: string): Promise<ImageBitmap> {
	return createImageBitmap(await (await fetch(mediaUrl(path))).blob());
}

/** The picture a project's cover uses: the series picture, else the frame at its chosen moment. */
export async function coverImage(p: Project, projectPath: string | null, series?: SeriesCover | null): Promise<ImageBitmap> {
	if (series?.picture) return pictureBitmap(series.picture);
	const media = coverMedia(p);
	if (!media) throw new Error(t("Add a video first."));
	const s = coverSettingsOf(p, series, projectPath);
	return coverFrame(media.path, s.time ?? (await window.kroma.pickCoverTime(media.path, media.duration)));
}

/** A cover drawn as a JPEG. */
async function renderCover(image: ImageBitmap, format: PostFormat, settings: CoverSettings, words: { label: string; title: string }, blurs: ReturnType<typeof coverBlurs>): Promise<Uint8Array> {
	const { width, height } = COVER_SIZE[format];
	const canvas = new OffscreenCanvas(width, height);
	drawCover(canvas.getContext("2d")!, image, width, height, settings, coverText(settings, words.label, words.title), blurs);
	return new Uint8Array(await (await canvas.convertToBlob({ type: "image/jpeg", quality: 0.9 })).arrayBuffer());
}

/**
 * The title in Kroma's language: a series name in another language (Chinese) is translated once per folder and kept
 * in the project's cover settings, unless a title was typed.
 */
const translatedTitles = new Map<string, Promise<string>>();
async function coverTitle(p: Project, projectPath: string | null, series?: SeriesCover | null): Promise<string | null> {
	const words = coverWords(p, projectPath, series);
	const lang = languageOf(p.language).code;
	if (coverSettingsOf(p, series, projectPath).title || !words.title || !hasWrongScript(words.title, lang)) return null;
	const view = await window.kroma.getSettings().catch(() => null);
	if (view?.translateTitles === false) return null;
	let job = translatedTitles.get(`${lang}|${words.title}`);
	if (!job) {
		job = window.kroma.translateTitle(words.title, lang).catch(() => "");
		translatedTitles.set(`${lang}|${words.title}`, job);
	}
	return (await job) || null;
}

/** The moment the cover uses: chosen, else a good one Kroma picks (and keeps, so the preview and the file match). */
export async function coverTime(): Promise<number> {
	const { project } = state();
	const s = coverSettingsOf(project);
	if (s.time !== undefined) return s.time;
	const media = coverMedia(project);
	if (!media) throw new Error(t("Add a video first."));
	const time = await window.kroma.pickCoverTime(media.path, media.duration);
	setCover({ time }, false);
	return time;
}

const frames = new Map<string, Promise<ImageBitmap>>();
/** The frame at `seconds` of the cover's video, as an image (cached). */
export function coverFrame(path: string, seconds: number): Promise<ImageBitmap> {
	const key = `${path}@${seconds.toFixed(2)}`;
	let f = frames.get(key);
	if (!f) {
		f = window.kroma.coverFrame(path, seconds).then((jpg) => createImageBitmap(new Blob([jpg as BlobPart], { type: "image/jpeg" })));
		f.catch(() => frames.delete(key));
		frames.set(key, f);
	}
	return f;
}

/**
 * Makes the covers in these formats and saves them next to the episode's exports. Returns the files (null when it
 * couldn't). `quiet` skips the notice (Batch says it itself).
 */
export async function makeCovers(formats: PostFormat[], quiet = false): Promise<Partial<Record<PostFormat, string>> | null> {
	const { project, projectPath } = state();
	const media = coverMedia(project);
	if (!media) {
		state().showToast(t("Add a video first."), "error");
		return null;
	}
	try {
		await ensureFonts();
		const series = await seriesCoverFor(projectPath);
		if (!series?.picture) await coverTime();
		const title = await coverTitle(state().project, projectPath, series);
		if (title) state().update((p) => ({ ...p, cover: { ...coverSettingsOf(p), title } }), false);
		const now = state().project;
		const image = await coverImage(now, projectPath, series);
		const settings = coverSettingsOf(now, series);
		const words = coverWords(now, projectPath, series);
		const saved: Partial<Record<PostFormat, string>> = {};
		for (const format of formats) saved[format] = await window.kroma.saveCover(projectPath, now.name, format, await renderCover(image, format, settings, words, series?.picture ? [] : coverBlurs(now)));
		state().update((p) => ({ ...p, covers: { ...p.covers, ...saved } }), false);
		const first = Object.values(saved)[0];
		if (!quiet && first) notify({ kind: "export", tone: "success", title: `${formats.length === 1 ? t("Saved the cover") : t("Saved {n} covers", { n: formats.length })}${words.label ? ` · ${words.label}` : ""}`, detail: t("Next to the exported videos."), action: { kind: "showFile", path: first } });
		return saved;
	} catch (err) {
		const message = err instanceof Error ? err.message : String(err);
		if (!quiet) notify({ kind: "export", tone: "error", title: t("Couldn't make the cover"), detail: message });
		else throw err;
		return null;
	}
}

/**
 * Makes this episode's picture and design the cover of its whole series, then remakes the covers of every episode
 * that has some (each with its own number). `picture`: a JPEG to use instead of this episode's frame.
 */
export async function useForWholeSeries(picture?: Uint8Array): Promise<number> {
	const { project, projectPath } = state();
	if (!projectPath) return 0;
	const media = coverMedia(project);
	const s = coverSettingsOf(project);
	const jpg = picture ?? (media ? new Uint8Array(await window.kroma.coverFrame(media.path, s.time ?? (await coverTime()))) : undefined);
	const { time: _time, episode: _episode, ...design } = s;
	await window.kroma.setSeriesCover(projectPath, design, jpg);
	forgetSeriesCover(projectPath);
	return remakeSeriesCovers();
}

/** Back to each episode's own frame and design. */
export async function stopSeriesCover(): Promise<void> {
	const { projectPath } = state();
	if (!projectPath) return;
	await window.kroma.clearSeriesCover(projectPath);
	forgetSeriesCover(projectPath);
}

/** Remakes the covers of this episode and every other one in the series that has covers. Returns how many episodes. */
export async function remakeSeriesCovers(): Promise<number> {
	const { projectPath } = state();
	if (!projectPath) return 0;
	await ensureFonts();
	const series = await seriesCoverFor(projectPath);
	await makeCovers(["16:9", "9:16"], true);
	let count = 1;
	for (const path of await window.kroma.seriesProjects(projectPath)) {
		try {
			const p = await window.kroma.readProject(path);
			const formats = (Object.keys(p.covers ?? {}) as PostFormat[]).filter((f) => f in COVER_SIZE);
			if (!formats.length) continue;
			const title = await coverTitle(p, path, series);
			const project = title ? { ...p, cover: { ...coverSettingsOf(p, null, path), ...p.cover, title } } : p;
			const image = await coverImage(project, path, series);
			const settings = coverSettingsOf(project, series, path);
			const words = coverWords(project, path, series);
			const covers = { ...project.covers };
			for (const format of formats) covers[format] = await window.kroma.saveCover(path, project.name, format, await renderCover(image, format, settings, words, series?.picture ? [] : coverBlurs(project)));
			await window.kroma.saveProject({ ...project, covers }, path);
			count++;
		} catch {
			// That episode keeps its old cover; the rest go on.
		}
	}
	return count;
}
