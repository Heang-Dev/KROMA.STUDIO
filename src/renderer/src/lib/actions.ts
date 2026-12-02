import { extractShareTitle } from "@shared/links";
import { nameKey, pickVoice, startingCast } from "@shared/castVoices";
import { speakersByGender } from "@shared/pitch";
import { brandForExport } from "./brand";
import { toSrt } from "@shared/srt";
import { languageOf, languageOfVoice } from "@shared/languages";
import { ASPECT_SIZE, type Cue, type ExportQuality, type PlatformCaption, type PublishPlatform, type PublishRequest, type PublishResult, DEFAULT_VOICE, type ExportRequest, KHMER_VOICES, KVS_TEMPLATES, isKvsVoice, type MediaItem, type Project, type SourceCue, type VoiceCue, type VoiceSettings } from "@shared/types";
import { newProject, runTask, useEditor } from "@/state/store";
import { type PostChoice, type PostFormat, currentExport, neededFormats, projectDisplayTitle, publishRequest, recordExport } from "@shared/batch";
import { batchMode, noteBatchError } from "./batchMode";
import { notify } from "./notify";
import { objectsForExport } from "./objects";
import { captionWords, ensureFonts, renderBandPng, subtitleBand } from "./subtitleRender";
import { motionFrames, wordShares } from "@shared/captionMotion";
import { mediaTimeAt, placeClips, placeSourceCues, timelineTimeAt, totalDuration, uid } from "./timeline";
import { useGlossary } from "@/state/glossary";
import { t } from "@shared/i18n";
import { emotionStyle } from "@shared/voicefit";
import { planVoice, speakable } from "@shared/voice";
import { hasWrongScript } from "@shared/languages";
import { MIN_GAP, type Span, findGaps, guessSpokenLanguage, impossible } from "@shared/gaps";
import { fittedEnd, isTooLong } from "@shared/timing";

const state = () => useEditor.getState();

export function addMedia(items: MediaItem[]): void {
	const playable = items.filter((m) => m.width > 0);
	if (playable.length < items.length) state().showToast(t("Audio-only files can't go on the video track yet."), "error");
	if (!playable.length) return;
	state().update((p) => {
		const first = p.clips.length === 0;
		const media = [...p.media, ...playable];
		// The first video goes straight onto the timeline, and names the project.
		const clips = first ? [...p.clips, ...playable.map((m) => ({ id: uid(), mediaId: m.id, in: 0, out: m.duration }))] : p.clips;
		const aspect = first && playable[0].height > playable[0].width ? "9:16" : p.aspect;
		const name = p.name === "Untitled" ? playable[0].name.replace(/\.[^.]+$/, "").slice(0, 60) : p.name;
		return { ...p, media, clips, aspect, name };
	});
	void translateTitle().then(() => translateMediaTitles());
}

/**
 * The project's title in the subtitles' language (a Chinese video title → Khmer), kept next to its name: the cover
 * and the media list use it. Done once, in the background; off in Settings → Downloads.
 */
export async function translateTitle(force = false): Promise<string | null> {
	const project = state().project;
	const lang = languageOf(project.language);
	const media = project.media.find((m) => m.id === project.clips[0]?.mediaId) ?? project.media[0];
	const original = (project.name === "Untitled" ? media?.name.replace(/\.[^.]+$/, "") : project.name)?.trim();
	if (!original || (!force && project.titleTranslated) || !hasWrongScript(original, lang.code)) return project.titleTranslated ?? null;
	const view = force ? null : await window.kroma.getSettings().catch(() => null);
	if (view && view.translateTitles === false) return null;
	const title = await window.kroma.translateTitle(original, lang.code).catch(() => "");
	if (!title) return null;
	state().update((p) => ({ ...p, titleTranslated: title }), false);
	return title;
}

const translatingMedia = new Set<string>();

/**
 * Every video in Media gets its title in the subtitles' language too (not only the project's first one), once, in the
 * background. The project's own translated title is reused for its video; off in Settings → Downloads.
 */
export async function translateMediaTitles(again: string[] = []): Promise<void> {
	const { project } = state();
	const lang = languageOf(project.language);
	const stem = (name: string) => name.replace(/\.[^.]+$/, "").trim();
	// `again`: these videos are translated anew ("Translate the title again"), whatever they have and the setting.
	const todo = project.media.filter((m) => !translatingMedia.has(m.id) && (again.includes(m.id) || (!m.titleTranslated && hasWrongScript(stem(m.name), lang.code))));
	if (!todo.length) return;
	const view = again.length ? null : await window.kroma.getSettings().catch(() => null);
	if (view && view.translateTitles === false) return;
	for (const m of todo) {
		translatingMedia.add(m.id);
		try {
			const current = state().project;
			const projectVideo = current.media.find((x) => x.id === current.clips[0]?.mediaId) ?? current.media[0];
			const fresh = again.includes(m.id);
			// The project's title came from this video: the same translation (unless asked to translate it again).
			const title = !fresh && projectVideo?.id === m.id && current.titleTranslated ? current.titleTranslated : await window.kroma.translateTitle(stem(m.name), lang.code).catch(() => "");
			if (!title) {
				if (fresh) state().showToast(t("Couldn't translate the title"), "error", t("Check your translator in Settings → Translation."));
				continue;
			}
			// Translated again for the project's video: the project's own title follows (the cover uses it).
			state().update((p) => ({ ...p, ...(fresh && projectVideo?.id === m.id ? { titleTranslated: title } : {}), media: p.media.map((x) => (x.id === m.id ? { ...x, titleTranslated: title } : x)) }), false);
			void window.kroma.rememberDownload?.(m.path, { titleTranslated: title });
		} finally {
			translatingMedia.delete(m.id);
		}
	}
}

/**
 * Takes a video out of the project, with its clips on the timeline (says how many first). The file itself stays
 * where it is (Media → Your downloads still lists a downloaded one). Undo brings it back.
 */
export function removeMedia(id: string): void {
	const { project, update, showToast, undo } = state();
	const media = project.media.find((m) => m.id === id);
	if (!media) return;
	const clips = project.clips.filter((c) => c.mediaId === id).length;
	if (clips && !window.confirm(clips === 1 ? t("Remove this video from the project? Its clip on the timeline goes too. The file isn't deleted.") : t("Remove this video from the project? Its {n} clips on the timeline go too. The file isn't deleted.", { n: clips }))) return;
	const index = project.media.findIndex((m) => m.id === id);
	const removedClips = project.clips.map((c, i) => ({ c, i })).filter(({ c }) => c.mediaId === id);
	update((p) => ({ ...p, media: p.media.filter((m) => m.id !== id), clips: p.clips.filter((c) => c.mediaId !== id) }));
	// Undo puts this video and its clips back where they were, even after other edits since.
	const restore = () =>
		update((p) => {
			if (p.media.some((m) => m.id === id)) return p;
			const media2 = [...p.media];
			media2.splice(Math.min(index, media2.length), 0, media);
			const clips = [...p.clips];
			for (const { c, i } of removedClips) clips.splice(Math.min(i, clips.length), 0, c);
			return { ...p, media: media2, clips };
		});
	showToast(t("Removed from the project"), "info", short(media.titleTranslated || media.name), { label: t("Undo"), onClick: restore });
}

/** Adds a video you downloaded before (Media → Your downloads) to the project. */
export async function addDownloaded(path: string): Promise<void> {
	try {
		const media = await window.kroma.mediaFromDownload(path);
		addMedia([media]);
	} catch (err) {
		state().showToast(t("Couldn't add that video"), "error", err instanceof Error ? err.message : String(err));
	}
}

export function appendToTimeline(media: MediaItem): void {
	state().update((p) => ({ ...p, clips: [...p.clips, { id: uid(), mediaId: media.id, in: 0, out: media.duration }] }));
}

export async function importFiles(): Promise<void> {
	try {
		addMedia(await window.kroma.openMedia());
	} catch (err) {
		// A cloud library copies the file in first: a full disk or plan stops it.
		state().showToast(t("Couldn't add that video"), "error", errorText(err));
	}
}

/** An error as people read it (without Electron's "Error invoking remote method …" prefix). */
export const errorText = (err: unknown): string => (err instanceof Error ? err.message : String(err)).replace(/^Error invoking remote method '[^']+': (Error: )?/, "");

export async function downloadFromLink(url: string): Promise<MediaItem | null> {
	const result = await runTask(`download-${Date.now()}`, "Download", (id) => window.kroma.download(id, url.trim()), { kind: "downloads", done: false, retry: () => downloadFromLink(url) });
	if (!result) return null;
	// The title from a pasted share message ("【…】 https://…") wins; otherwise the site's own title.
	const title = extractShareTitle(url) ?? result.title;
	result.media.name = title;
	const firstVideo = state().project.clips.length === 0;
	addMedia([result.media]);
	// Kept with the download, so "Your downloads" lists it by this title later.
	void window.kroma.rememberDownload?.(result.media.path, { title, sourceUrl: result.media.sourceUrl });
	if (firstVideo) state().update((p) => ({ ...p, name: title.slice(0, 80) }));
	const subs = Object.keys(result.media.siteSubtitles ?? {});
	// Named by its translated title in the notice: a few seconds at most to get one.
	const lang = languageOf(state().project.language);
	const translated = hasWrongScript(title, lang.code) ? await Promise.race([window.kroma.translateTitle(title, lang.code).catch(() => ""), new Promise<string>((r) => setTimeout(() => r(""), 8000))]) : "";
	notify({ kind: "downloads", tone: "success", title: t("Downloaded {name}", { name: short(translated || title) }), detail: subs.length ? t("With the site's subtitles ({languages}).", { languages: subs.join(", ") }) : undefined });
	return result.media;
}

/** The media whose speech we work on: the first clip's media. */
export function mainMedia(): MediaItem | null {
	const { project } = state();
	const first = project.clips[0];
	return project.media.find((m) => m.id === first?.mediaId) ?? null;
}

export function preferredSiteSubtitle(media: MediaItem): string | null {
	const subs = media.siteSubtitles ?? {};
	// Chinese first (most dramas), then English, then whatever language the site has.
	const order = ["zh-Hans", "zh-CN", "zh", "ai-zh", "zh-Hant", "zh-TW", "en", "en-US", "en-GB"];
	const key = order.find((k) => subs[k]) ?? Object.keys(subs).find((k) => k.startsWith("zh")) ?? Object.keys(subs).find((k) => k.startsWith("en")) ?? Object.keys(subs)[0];
	return key ? subs[key] : null;
}

/** Asks before replacing lines you already have (and may have fixed by hand). True to go ahead. */
function confirmReplace(count: number, what: string): boolean {
	// A batch was told what to do for every project: it doesn't ask.
	if (!count || batchMode.on) return true;
	return window.confirm(`${what}\n\n${count === 1 ? t("This replaces the 1 line you have now, including any you fixed by hand. Undo (⌘Z / Ctrl+Z) brings them back.") : t("This replaces the {n} lines you have now, including any you fixed by hand. Undo (⌘Z / Ctrl+Z) brings them back.", { n: count })}`);
}

/** Fills the subtitle track from the site's subtitles or cloud speech-to-text. Replaces existing cues of that media (after asking). */
export async function getSubtitles(media: MediaItem, source: { kind: "site"; path: string } | { kind: "cloud"; language: string }): Promise<boolean> {
	const { project } = state();
	const existing = project.cues.filter((c) => placeClips(project.clips).some((clip) => clip.mediaId === media.id && c.start >= clip.start && c.start < clip.end));
	if (!confirmReplace(existing.length, t("Get the subtitles again?"))) return false;
	let cues: SourceCue[] | null;
	let note: string | undefined;
	if (source.kind === "site") cues = await window.kroma.readSubtitles(source.path);
	else {
		const answer = await runTask(`asr-${Date.now()}`, "Speech to text", (id) => window.kroma.transcribe(id, media.path, media.duration, source.language), {
			kind: "subtitles",
			done: false,
			failed: t("Speech to text failed"),
			retry: () => getSubtitles(media, source),
		});
		cues = answer?.cues ?? null;
		note = answer?.note;
	}
	if (!cues) return false;
	if (!cues.length) {
		batchMode.noSpeech = true;
		if (source.kind === "cloud") notify({ kind: "subtitles", tone: "error", title: t("No speech was found"), detail: short(media.titleTranslated || media.name) });
		else state().showToast(t("No speech was found."), "error");
		return false;
	}
	state().update((p) => {
		const others = p.cues.filter((c) => !placeClips(p.clips).some((clip) => clip.mediaId === media.id && c.start >= clip.start && c.start < clip.end));
		return { ...p, cues: [...others, ...placeSourceCues(cues, media.id, p.clips)] };
	});
	// Speech to text already listened twice; a site's subtitles get their gaps checked the same way.
	if (source.kind === "site") await fillSiteGaps(media);
	// Speech to text is long work (notified, kept in the history); the site's own subtitles load at once.
	if (source.kind === "cloud") notify(note ? { kind: "subtitles", tone: "error", title: t("{n} subtitle lines ready, lower accuracy", { n: cues.length }), detail: note } : { kind: "subtitles", tone: "success", title: t("{n} subtitle lines ready", { n: cues.length }), detail: short(media.titleTranslated || media.name) });
	else state().showToast(t("{n} subtitle lines ready.", { n: cues.length }));
	return true;
}

/** Translates every line, only the missing ones, or only the lines in `only` (e.g. the ones mixed with another script). */
export async function translateCues(onlyMissing: boolean, only?: string[]): Promise<boolean> {
	const { project } = state();
	const chosen = only ? new Set(only) : null;
	const lines = project.cues.filter((c) => c.source.trim() && (chosen ? chosen.has(c.id) : !onlyMissing || !c.text.trim())).map((c) => ({ id: c.id, text: c.source, seconds: c.end - c.start }));
	if (!lines.length) {
		state().showToast(onlyMissing ? t("Every line is already translated.") : t("There are no lines to translate yet."), "error");
		return false;
	}
	const lang = languageOf(project.language);
	const replacing = onlyMissing || chosen ? 0 : project.cues.filter((c) => c.source.trim() && c.text.trim()).length;
	if (!confirmReplace(replacing, t("Translate every line to {language} again?", { language: t(lang.name) }))) return false;
	const projectPath = state().projectPath;
	const glossary = await useGlossary.getState().load(projectPath);
	// Each batch of translated lines goes into the subtitles as soon as it's in, so the timeline and the list fill up
	// while the rest is translated. The whole translation is one undo step; a cancelled one keeps what was done.
	const taskId = `translate-${Date.now()}`;
	const fill = (result: Record<string, string>) => state().update((p) => ({ ...p, cues: p.cues.map((c) => (result[c.id] !== undefined ? { ...c, text: result[c.id] } : c)) }), false);
	state().checkpoint();
	const stop = window.kroma.onTaskPartial(taskId, (data) => fill(data as Record<string, string>));
	const answer = await runTask(taskId, t("Translate to {language}", { language: t(lang.name) }), (id) => window.kroma.translate(id, lines, project.context, lang.code, projectPath), {
		kind: "subtitles",
		done: false,
		failed: t("Translation failed"),
		retry: () => translateCues(onlyMissing, only),
	}).finally(stop);
	if (!answer) return false;
	const result = answer.translations;
	fill(result);
	const missed = lines.length - Object.keys(result).length;
	// Lines still mixed with another script after Kroma's own fixes: say so, with the way to fix them.
	const mixed = lines.filter((l) => result[l.id] && hasWrongScript(result[l.id], lang.code)).map((l) => l.id);
	if (mixed.length && !only)
		notify({ kind: "subtitles", tone: "error", title: mixed.length === 1 ? t("1 line is mixed with another script") : t("{n} lines are mixed with another script", { n: mixed.length }), detail: t("They have an orange dot on the timeline."), action: { label: t("Re-translate them"), run: () => translateCues(false, mixed) } });
	// A few chosen lines (re-translating one, fixing mixed ones): a short note, not a notification.
	if (only) {
		if (missed) state().showToast(t("Couldn't translate {n} of those lines. Try again in a moment.", { n: missed }), "error");
		else if (mixed.length) state().showToast(mixed.length === 1 ? t("That line is still mixed with another script. Fix it by typing in it.") : t("{n} lines are still mixed with another script. Fix them by typing in them.", { n: mixed.length }), "error");
		else state().showToast(lines.length === 1 ? t("Translated the line again") : t("Translated {n} lines again", { n: lines.length }));
		return true;
	}
	if (missed) notify({ kind: "subtitles", tone: "error", title: t("Translated {done} of {total} lines", { done: lines.length - missed, total: lines.length }), detail: t("{n} need another try.", { n: missed }), action: { label: t("Translate missing"), run: () => translateCues(true) } });
	else if (answer.fallback) notify({ kind: "subtitles", tone: "success", title: t("Translated {n} lines to {language}", { n: lines.length, language: t(lang.name) }), detail: t("Gemini was busy, so {n} lines used Google Translate. Press \"Translate all\" later for Gemini's better wording.", { n: answer.fallback }) });
	else notify({ kind: "subtitles", tone: "success", title: t("Translated {n} lines to {language}", { n: lines.length, language: t(lang.name) }), detail: short(shownName(project)) });
	// The first translated episode of a series fills the glossary, so the next ones spell names the same way.
	if (projectPath && !glossary.length) void findGlossaryNames(true);
	return true;
}

/**
 * Finds the names and terms in the translated lines and adds them to the series glossary (spellings already there
 * stay). `quiet`: after a translation, only says something when it added names.
 */
export async function findGlossaryNames(quiet = false): Promise<number> {
	const { project, projectPath } = state();
	if (!projectPath) {
		if (!quiet) state().showToast(t("Save the project first: the glossary is shared by the projects in its folder."), "error");
		return 0;
	}
	const settings = await window.kroma.getSettings();
	if (!settings.hasGeminiKey && !settings.hasAnthropicKey) {
		if (!quiet) state().showToast(t("Finding names needs Gemini or Claude: add a key in Settings → Translation."), "error");
		return 0;
	}
	const pairs = project.cues.filter((c) => c.source.trim() && c.text.trim()).map((c) => ({ source: c.source, text: c.text }));
	if (!pairs.length) {
		if (!quiet) state().showToast(t("Translate the lines first: names are found in the translation."), "error");
		return 0;
	}
	// After a translation it runs quietly in the background (a failure only means no names this time).
	const found = quiet
		? await window.kroma.findGlossaryTerms(`glossary-${Date.now()}`, pairs, project.language).catch(() => null)
		: await runTask(`glossary-${Date.now()}`, "Find names for the glossary", (id) => window.kroma.findGlossaryTerms(id, pairs, project.language), { kind: "subtitles", done: false, failed: t("Couldn't find names") });
	if (!found) return 0;
	const added = await useGlossary.getState().merge(projectPath, found);
	if (added) notify({ kind: "subtitles", tone: "success", title: added === 1 ? t("Added 1 name to the series glossary") : t("Added {n} names to the series glossary", { n: added }), detail: t("Every episode in this folder now translates them the same way (Translate → Series glossary).") });
	else if (!quiet) state().showToast(t("No new names: the glossary already has them."), "info");
	return added;
}

/** The stretches of the main video (in its own time) with no subtitle lines, where speech may have been missed. */
export function missedSpeechGaps(): { media: MediaItem; gaps: Span[] } | null {
	const { project } = state();
	const media = mainMedia();
	if (!media) return null;
	const placed = placeClips(project.clips).filter((c) => c.mediaId === media.id);
	// The lines, in the video's own time (a trimmed or split video maps back through its clips).
	const lines: Span[] = [];
	for (const cue of project.cues) {
		// A line no one could say there (speech to text's filler over music) doesn't count: its stretch is empty.
		if (impossible({ start: cue.start, end: cue.end, text: cue.source || cue.text })) continue;
		for (const clip of placed)
			if (cue.start >= clip.start && cue.start < clip.end) lines.push({ start: mediaTimeAt(clip, cue.start), end: mediaTimeAt(clip, cue.end) });
	}
	// Only the parts of the video that are on the timeline.
	const gaps = findGaps(lines, media.duration).flatMap((g) =>
		placed.map((clip) => ({ start: Math.max(g.start, clip.in), end: Math.min(g.end, clip.out) })).filter((p) => p.end - p.start >= MIN_GAP),
	);
	return { media, gaps };
}

/**
 * Listens again to the stretches with no lines (speech to text can miss dialogue under music), adds what it hears,
 * then translates the new lines: the text comes first, then the translation, as with Make Khmer subtitles.
 */
export async function findMissedLines(): Promise<boolean> {
	// A line no one could say in its time (speech to text's filler over music, like "使用简体中文。" over 30 s) hides the
	// speech under it: it goes first, so that stretch is listened to again.
	const fake = state().project.cues.filter((c) => impossible({ start: c.start, end: c.end, text: c.source || c.text }));
	if (fake.length) {
		const ids = new Set(fake.map((c) => c.id));
		state().update((p) => ({ ...p, cues: p.cues.filter((c) => !ids.has(c.id)) }));
		notify({ kind: "subtitles", tone: "info", title: fake.length === 1 ? t("Removed 1 made-up line") : t("Removed {n} made-up lines", { n: fake.length }), detail: t("Speech to text had filled music with a line no one says there. Listening to that stretch again.") });
	}
	const found = missedSpeechGaps();
	if (!found) {
		state().showToast(t("Add a video first."), "error");
		return false;
	}
	if (!found.gaps.length) {
		state().showToast(t("There are no long stretches without lines."));
		return false;
	}
	const added = await addMissedLines(found.media, found.gaps);
	if (added === null) return false;
	if (!added) {
		state().showToast(t("No missed speech in the {n} stretches without lines.", { n: found.gaps.length }));
		return true;
	}
	notify({ kind: "subtitles", tone: "success", title: added === 1 ? t("Found 1 missed line") : t("Found {n} missed lines", { n: added }), detail: t("Translating them now.") });
	return translateCues(true);
}

/** Listens to these gaps of the video and adds the lines it hears. Returns how many, or null if it failed. */
async function addMissedLines(media: MediaItem, gaps: Span[]): Promise<number | null> {
	const language = guessSpokenLanguage(state().project.cues.map((c) => c.source));
	const lines = await runTask(`gaps-${Date.now()}`, t("Find missed lines"), (id) => window.kroma.transcribeGaps(id, media.path, media.duration, gaps, language), {
		kind: "subtitles",
		done: false,
		failed: t("Couldn't listen to the gaps"),
		retry: () => findMissedLines(),
	});
	if (!lines) return null;
	if (lines.length) state().update((p) => ({ ...p, cues: [...p.cues, ...placeSourceCues(lines, media.id, p.clips)].sort((a, b) => a.start - b.start) }));
	return lines.length;
}

/**
 * A site's subtitles can skip parts (its automatic ones especially). When they leave long stretches without lines
 * and there's a speech-to-text key, those stretches are listened to as well, so every line is there before translating.
 */
async function fillSiteGaps(media: MediaItem): Promise<void> {
	const view = await window.kroma.getSettings().catch(() => null);
	if (!view || !(view.asrProvider === "local" || (view.asrProvider === "gemini" ? view.hasGeminiKey : view.hasAsrKey))) return;
	const found = missedSpeechGaps();
	if (!found || found.media.id !== media.id || !found.gaps.length) return;
	const missing = found.gaps.reduce((n, g) => n + g.end - g.start, 0);
	// Only when it's more than the odd pause: at least half a minute, and 5 % of the video.
	if (missing < Math.max(30, media.duration * 0.05)) return;
	const added = await addMissedLines(media, found.gaps);
	if (added) state().showToast(added === 1 ? t("The site's subtitles skipped some speech: 1 more line was found.") : t("The site's subtitles skipped some speech: {n} more lines were found.", { n: added }));
}

/** Lines on screen far longer than their words (a bad end from speech-to-text). */
export const longTimingIds = (project: Project): string[] => project.cues.filter((c) => isTooLong(c)).map((c) => c.id);

/**
 * Fits lines whose timing is clearly wrong (a 3-word line lasting 24 s) to their speech: each is listened to again,
 * and its end moves to where the speech it starts with stops. Without speech-to-text, nothing changes.
 */
export async function fixLongTimings(): Promise<boolean> {
	const { project } = state();
	const media = mainMedia();
	const long = project.cues.filter((c) => isTooLong(c));
	if (!long.length) {
		state().showToast(t("Every line's timing looks right."));
		return true;
	}
	if (!media) return false;
	const placed = placeClips(project.clips).filter((c) => c.mediaId === media.id);
	// Each line's stretch, in the video's own time.
	const windows: Span[] = [];
	for (const cue of long) {
		const clip = placed.find((c) => cue.start >= c.start && cue.start < c.end);
		if (!clip) continue;
		windows.push({ start: Math.max(clip.in, cue.start - clip.start + clip.in - 0.3), end: Math.min(clip.out, cue.end - clip.start + clip.in) });
	}
	if (!windows.length) return false;
	const language = guessSpokenLanguage(project.cues.map((c) => c.source));
	const heard = await runTask(`timing-${Date.now()}`, t("Fix bad timings"), (id) => window.kroma.listenWindows(id, media.path, windows, language), {
		kind: "subtitles",
		done: false,
		failed: t("Couldn't listen to those lines"),
		retry: () => fixLongTimings(),
	});
	if (!heard) return false;
	// What was heard, back in timeline time.
	const onTimeline = heard.flatMap((h) => placed.filter((c) => h.start >= c.in && h.start < c.out).map((c) => ({ start: timelineTimeAt(c, h.start), end: timelineTimeAt(c, h.end) })));
	const ids = new Set(long.map((c) => c.id));
	let fixed = 0;
	state().update((p) => ({
		...p,
		cues: p.cues.map((c) => {
			if (!ids.has(c.id)) return c;
			const end = fittedEnd(c, onTimeline);
			if (end >= c.end - 0.05) return c;
			fixed += 1;
			return { ...c, end };
		}),
	}));
	state().showToast(fixed === 1 ? t("Fitted 1 line to its speech.") : t("Fitted {n} lines to their speech.", { n: fixed }));
	return true;
}

/**
 * "Do everything" for the open video, from wherever it is: the subtitles when there are none, the translation of any
 * line without one, then the voice-over (which finds the characters first, so each gets a voice). Stops at the
 * first step that fails, and says what's done. Exporting stays yours, after a look.
 */
export async function doEverything(spokenLanguage: string): Promise<void> {
	if (editorLocked()) return;
	const media = mainMedia();
	if (!media) {
		state().showToast(t("Add a video first."), "error");
		return;
	}
	const p = () => state().project;
	if (!p().cues.length) {
		const site = preferredSiteSubtitle(media);
		if (!(await getSubtitles(media, site ? { kind: "site", path: site } : { kind: "cloud", language: spokenLanguage }))) return;
	}
	if (p().cues.some((c) => c.source.trim() && !c.text.trim())) {
		if (!(await translateCues(true))) return;
	}
	if (!voiceSettings(p()).enabled) setVoice({ enabled: true });
	if (linesNeedingVoice(p()).length && !(await makeVoiceOver())) return;
	notify({ kind: "voices", tone: "success", title: t("Everything's ready"), detail: t("Subtitles, translation and voices are done. Have a look, then export."), action: { label: t("Export"), run: () => useEditor.getState().setPanel("post") } });
}

/** One click: site subtitles if any, otherwise cloud speech-to-text, then translation (with the chosen translator). */
export async function autoKhmer(language: string): Promise<void> {
	const media = mainMedia();
	if (!media) {
		state().showToast(t("Add a video first."), "error");
		return;
	}
	const site = preferredSiteSubtitle(media);
	const ok = await getSubtitles(media, site ? { kind: "site", path: site } : { kind: "cloud", language });
	if (ok) await translateCues(false);
}

/**
 * Exports the video; returns the file (null when cancelled or failed). `quiet` skips revealing it in Finder (posting).
 * `outPath` saves it there (batch) instead of a free name in the export folder.
 */
/** A project's name as shown to you: its translated title when it has one (the original is often Chinese). */
export const shownName = (p: Pick<Project, "name" | "titleTranslated" | "media" | "clips">): string => projectDisplayTitle(p);

/** Exports the video; `aspect` exports another format without changing the project's own (posting needs both). */
export async function exportVideo(quality: ExportQuality, quiet = false, outPath?: string, aspect?: Project["aspect"]): Promise<string | null> {
	if (!state().project.clips.length) {
		state().showToast(t("The timeline is empty."), "error");
		return null;
	}
	// A voice-over made before voices were removed automatically: remove them now, so no original speech is heard.
	if (voiceCues(state().project).length) await removeVoicesUnlessOff();
	// A voice-free background that's gone (made on another computer, or lost by a cloud folder): made again first.
	if (!(await restoreMissingBackgrounds())) return null;
	const project = aspect && aspect !== state().project.aspect ? { ...state().project, aspect } : state().project;
	const target = outPath ?? (await window.kroma.saveVideoDialog(`${project.name} (${project.aspect.replace(":", "x")})`));
	if (!target) return null;
	const frame = ASPECT_SIZE[project.aspect];
	const band = subtitleBand(project.style, frame);

	const taskId = `export-${Date.now()}`;
	const result = await runTask(
		taskId,
		"Export",
		async (id) => {
		await ensureFonts();
		// As they're shown in the preview (following the voice-over when it's on).
		const visible = shownCues(project).filter((c) => (c.text || c.source).trim());
		const overlays: ExportRequest["overlays"] = [];
		const speech = speechTimes(project);
		for (let i = 0; i < visible.length; i++) {
			const cue = visible[i];
			// An animated caption is a few images (coming in) or one per word; a still one is one image.
			const shares = wordShares(captionWords(cue, project.style, frame));
			const said = cue.following ? undefined : speech.get(cue.id);
			for (const part of motionFrames(project.style.animation, shares, cue.start, cue.end, said && { start: said.start - cue.start, end: said.end - cue.start })) overlays.push({ start: part.start, end: part.end, png: await renderBandPng(cue, project.style, frame, band, part.motion) });
			if (i % 25 === 0) useEditor.getState().setTask({ id, label: t("Export"), progress: -1, message: t("Drawing subtitles {done}/{total}", { done: i, total: visible.length }), status: "running" });
		}
		const mediaById = new Map(project.media.map((m) => [m.id, m]));
		const voiceNow = voiceSettings(project);
		const replacing = voiceNow.enabled && voiceNow.removeVoices;
		const clips = project.clips.map((c) => {
			const m = mediaById.get(c.mediaId)!;
			// With "Remove the original voices", the clip's sound is its voice-free background.
			return { path: m.path, in: c.in, out: c.out, hasAudio: m.hasAudio, audioPath: replacing ? voiceNow.backgrounds?.[m.id] : undefined, ...(c.speed && c.speed !== 1 ? { speed: c.speed } : {}), ...(c.frame ? { frame: c.frame } : {}) };
		});
		const voice = voiceSettings(project);
		const voiceLines = voice.enabled ? voiceCues(project) : [];
		if (voice.enabled && voiceLines.length < project.cues.filter((c) => c.text.trim()).length) {
			useEditor.getState().showToast(t("Some lines have no voice yet; they'll be silent. Press 'Make voice-over' to fill them."), "error");
		}
		return window.kroma.exportVideo(id, {
			outPath: target,
			...frame,
			fit: project.fit,
			clips,
			overlays,
			bandTop: band.top,
			bandHeight: band.height,
			quality,
			objects: await objectsForExport(project, frame),
			voice: voiceLines.length ? { lines: voiceLines, originalVolume: replacing ? (voice.backgroundVolume ?? 1) : voice.originalVolume, voiceVolume: voice.voiceVolume ?? 1 } : undefined,
			// Your intro and outro (Style → Brand) around it.
			...(await brandForExport(project, frame.width, frame.height)),
		});
		},
		// Posting exports quietly and notifies once it's posted.
		{ kind: "export", done: false, failed: quiet ? t("Export for posting failed") : t("Export failed"), retry: quiet ? undefined : () => exportVideo(quality, quiet, undefined, aspect) },
	);
	if (!result) return null;
	// Remember it (per format), so posting can reuse this file while nothing in the video changes.
	state().update((p) => recordExport(p, project.aspect, result, videoFingerprint(project)), false);
	if (!quiet) {
		notify({ kind: "export", tone: "success", title: t("Exported {name} · {size}p", { name: short(shownName(project)), size: Math.min(frame.width, frame.height) }), detail: result.replace(/^\/Users\/[^/]+/, "~"), action: { kind: "showFile", path: result } });
		void window.kroma.showInFolder(result);
	}
	return result;
}

/**
 * The video in one format: the current export of that format when nothing changed since, else exported now (the
 * project's own format stays as it is). Returns the file, or null.
 */
export async function exportFormat(format: PostFormat, quality: ExportQuality, outPath?: string): Promise<string | null> {
	// The project keeps its own format; the export is made in this one (the preview doesn't switch meanwhile).
	const now = { ...state().project, aspect: format };
	const ready = currentExport(now, format, videoFingerprint(now));
	if (ready && (!outPath || ready === outPath) && (await window.kroma.fileExists(ready))) return ready;
	return exportVideo(quality, true, outPath, format);
}

/** Changes whenever anything that ends up in the exported video changes (not the posts or notes). */
// Projects are replaced, never changed in place, so each version's fingerprint is worked out once (the step bar asks
// on every playback tick).
const fingerprints = new WeakMap<Project, string>();
const FILE_KEYS = new Set(["path", "logo", "backgroundImage", "audioPath"]);
export function videoFingerprint(p: Project): string {
	const cached = fingerprints.get(p);
	if (cached) return cached;
	const voice = p.voice?.backgrounds ? { ...p.voice, backgrounds: Object.fromEntries(Object.entries(p.voice.backgrounds).map(([id, path]) => [id, { path }])) } : p.voice;
	const parts: unknown[] = [p.aspect, p.fit, p.media.map((m) => ({ path: m.path })), p.clips, p.cues, p.style, p.objects, voice];
	// The intro, sponsors and outro too, only when there are any; a title card shows the episode's title.
	if (p.brand && (p.brand.intro || p.brand.outro || p.brand.sponsors?.length)) {
		const clips = [p.brand.intro, p.brand.outro, ...(p.brand.sponsors ?? []).map((s) => s.clip)];
		parts.push(p.brand, clips.some((c) => c?.kind === "card" && c.episodeTitle) ? p.titleTranslated || p.name : null);
	}
	// Files by their name, not their full path, so a project opened on another computer (a cloud library) still
	// matches its export.
	const text = JSON.stringify(parts, (key, value) => (typeof value === "string" && FILE_KEYS.has(key) ? (value.split(/[\\/]/).pop() ?? value) : value));
	let h = 5381;
	for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) | 0;
	const print = `${text.length}:${(h >>> 0).toString(36)}`;
	fingerprints.set(p, print);
	return print;
}

export async function exportSrt(which: "khmer" | "source"): Promise<void> {
	const { project } = state();
	const content = toSrt(project.cues.map((c) => ({ start: c.start, end: c.end, text: which === "khmer" ? c.text : c.source })));
	const path = await window.kroma.exportSrt(`${project.name}${which === "khmer" ? ".km" : ""}`, content);
	if (path) {
		state().showToast(t("Subtitles saved"), "info", path.replace(/^\/Users\/[^/]+/, "~"));
		void window.kroma.showInFolder(path);
	}
}

export async function importSrt(): Promise<void> {
	const cues = await window.kroma.importSrt();
	if (!cues) return;
	if (!confirmReplace(state().project.cues.length, t("Import {n} lines from this file?", { n: cues.length }))) return;
	const khmer = cues.some((c) => /[ក-៿]/.test(c.text));
	state().update((p) => ({
		...p,
		cues: cues.map((c) => ({ id: uid(), start: c.start, end: c.end, source: khmer ? "" : c.text, text: khmer ? c.text : "" })),
	}));
	state().showToast(t("Imported {n} lines.", { n: cues.length }));
}

/** True (and says why) while a batch is using the editor. */
export function editorLocked(): boolean {
	const { locked } = state();
	if (locked) useEditor.getState().showToast(t("A batch is using the editor"), "error", locked);
	return Boolean(locked);
}

export async function saveProject(saveAs = false): Promise<void> {
	if (editorLocked()) return;
	const { project, projectPath, markSaved, showToast } = state();
	let path: string | null;
	try {
		path = await window.kroma.saveProject(project, saveAs ? null : projectPath);
	} catch (err) {
		showToast(t("Couldn't save the project"), "error", errorText(err));
		return;
	}
	if (path) {
		markSaved(path);
		showToast(t("Project saved."));
	}
}

export async function openProject(): Promise<void> {
	if (editorLocked()) return;
	const res = await window.kroma.openProject();
	if (res) state().load(res.project, res.path);
}

/** Opens a project file (from the Download Center) in the editor, asking first when the open one isn't saved. */
export async function openProjectAt(path: string): Promise<boolean> {
	if (editorLocked()) return false;
	const { dirty, projectPath, project, load, showToast } = state();
	if (dirty && project.clips.length && !window.confirm(projectPath ? t("Open another project? Changes to this one since you last saved are lost.") : t("Open another project? The current one isn't saved to a file (it stays in autosave until you open another)."))) return false;
	try {
		load(await window.kroma.readProject(path), path);
	} catch {
		showToast(t("Couldn't open the project"), "error", t("The file was moved or deleted."));
		return false;
	}
	useEditor.setState({ view: { name: "editor" }, panel: "media" });
	return true;
}

/** The project's voice-over settings, anything missing (an older or hand-edited file) filled from the defaults. */
const voiceCache = new WeakMap<object, VoiceSettings>();
export const voiceSettings = (project: Project): VoiceSettings => {
	const voice = project.voice;
	if (!voice) return DEFAULT_VOICE;
	if (voice.lines) return voice;
	const filled = voiceCache.get(voice) ?? { ...DEFAULT_VOICE, ...voice, lines: {} };
	voiceCache.set(voice, filled);
	return filled;
};

/** The voice that speaks a line: its character's, or the project's default voice. */
export function voiceOf(project: Project, cue: Cue): string {
	const voice = voiceSettings(project);
	return (cue.speaker && voice.cast?.find((c) => c.name === cue.speaker)?.voice) || voice.voice;
}

/** What a recording depends on besides the text: the voice, and the speed for instant voices. */
export function voiceKey(project: Project, cue: Cue): string {
	const v = voiceOf(project, cue);
	// The voice engine acts a line's emotion (instant voices can't), so a new emotion re-voices that line.
	const style = emotionStyle(cue.emotion);
	return isKvsVoice(v) ? (style ? `${v}~${style}` : v) : `${v}@${voiceSettings(project).rate}`;
}

/** A recording is current when its text and voice still match the line (older recordings have no voice: they match). */
export const isCurrent = (project: Project, cue: Cue): boolean => {
	const line = voiceSettings(project).lines[cue.id];
	return Boolean(line && cue.text.trim() && line.text === cue.text.trim() && (line.voice === undefined || line.voice === voiceKey(project, cue)));
};

/** Lines whose Khmer text has no up-to-date voice recording. */
export function linesNeedingVoice(project: Project): { id: string; text: string; style?: string }[] {
	// A line with nothing to say aloud ("ា!", "...") stays silent: not "missing".
	return project.cues.filter((c) => speakable(c.text) && !isCurrent(project, c)).map((c) => ({ id: c.id, text: c.text.trim(), ...(emotionStyle(c.emotion) ? { style: emotionStyle(c.emotion) } : {}) }));
}

/** The voice lines to play or export, each allowed to run until the next line starts. */
export function voiceCues(project: Project): VoiceCue[] {
	const voice = voiceSettings(project);
	const total = totalDuration(project.clips);
	const spoken = project.cues.filter((c) => isCurrent(project, c));
	return spoken.map((c, i) => ({
		id: c.id,
		start: c.start,
		slotEnd: Math.min(spoken[i + 1]?.start ?? total, total),
		path: voice.lines[c.id].path,
		duration: voice.lines[c.id].duration,
	}));
}

/**
 * When each voiced line is actually said (its planned start and end, after any speed-up), in seconds on the timeline,
 * by line id. Empty when the voice-over is off. Animated captions follow these, so the words light up with the voice.
 */
export function speechTimes(project: Project): Map<string, { start: number; end: number }> {
	if (!voiceSettings(project).enabled) return new Map();
	const lines = voiceCues(project);
	const plan = planVoice(lines);
	return new Map(lines.map((line, i) => [line.id, { start: plan[i].start, end: plan[i].end }]));
}

/**
 * The lines as they're shown: with the voice-over on (and "Subtitles follow the voice"), a voiced line shows from when
 * its voice starts to when it stops, so nothing stays on screen while nobody speaks; other lines keep their times.
 * `following` says whether a line's times came from its voice.
 */
export function shownCues(project: Project): (Cue & { following?: boolean })[] {
	const voice = voiceSettings(project);
	if (!voice.enabled || voice.subtitlesFollowVoice === false) return project.cues;
	const speech = speechTimes(project);
	if (!speech.size) return project.cues;
	return project.cues
		.map((c) => {
			const said = speech.get(c.id);
			return said ? { ...c, start: said.start, end: said.end, following: true } : c;
		})
		.sort((a, b) => a.start - b.start);
}

/** Recordings without a voice key were made with the voice the line has now; stamp them so a change re-voices only the lines it affects. */
function stamped(p: Project): Project {
	const current = voiceSettings(p);
	const lines = Object.fromEntries(
		Object.entries(current.lines).map(([id, line]) => {
			const cue = p.cues.find((c) => c.id === id);
			return [id, line.voice || !cue ? line : { ...line, voice: voiceKey(p, cue) }];
		}),
	);
	return { ...p, voice: { ...current, lines } };
}

/** Changes anything that decides which voice speaks a line (voices, cast, speakers). */
export const updateVoicing = (fn: (p: Project) => Project) => state().update((p) => fn(stamped(p)));

/** After deleting a voice: the project and any character that used it move to the language's first instant voice. */
export function forgetVoice(voice: string): void {
	const { project } = state();
	const v = voiceSettings(project);
	const fallback = languageOf(project.language).voices[0].id;
	const usedByCast = v.cast?.some((c) => c.voice === voice) ?? false;
	if (v.voice !== voice && !usedByCast) return;
	setVoice({ ...(v.voice === voice ? { voice: fallback } : {}), ...(usedByCast ? { cast: v.cast?.map((c) => (c.voice === voice ? { ...c, voice: fallback } : c)) } : {}) });
}

export function setVoice(patch: Partial<VoiceSettings>): void {
	updateVoicing((p) => ({ ...p, voice: { ...voiceSettings(p), ...patch } }));
}

/** Makes the voice-free background (music and effects) of every video on the timeline, then switches it on. */
export async function removeOriginalVoices(quality: "fast" | "best"): Promise<boolean> {
	const { project } = state();
	const used = project.media.filter((m) => m.hasAudio && project.clips.some((c) => c.mediaId === m.id));
	if (!used.length) {
		state().showToast(t("Add a video with sound first."), "error");
		return false;
	}
	const backgrounds: Record<string, string> = { ...(voiceSettings(project).backgrounds ?? {}) };
	for (const media of used) {
		const path = await runTask(`separate-${Date.now()}`, "Remove voices", (id) => window.kroma.removeVoices(id, media.path, media.duration, quality), {
			kind: "voices",
			done: false,
			failed: t("Couldn't remove the original voices"),
			retry: () => removeOriginalVoices(quality),
		});
		if (!path) return false;
		backgrounds[media.id] = path;
	}
	state().update((p) => ({ ...p, voice: { ...voiceSettings(p), removeVoices: true, separation: quality, backgrounds, enabled: true } }));
	notify({ kind: "voices", tone: "success", title: t("Original voices removed"), detail: t("The voice-over now plays over the music and effects only.") });
	return true;
}

/** Speaks every line that has no current recording (or only the `only` ones). True when every line has its voice. */
export async function makeVoiceOver(only?: string[]): Promise<boolean> {
	// No characters yet: find them first, so each one gets their own voice (Voice → "Find the characters first").
	// Not for a batch (its own step does it) or when voicing just a few lines.
	if (!only && !batchMode.on) await findCharactersFirst();
	const { project } = state();
	const lines = linesNeedingVoice(project).filter((l) => !only || only.includes(l.id));
	if (!lines.length) {
		const has = project.cues.some((c) => c.text.trim());
		// Nothing left to voice is success for a batch (a retry after the voice-over finished).
		if (batchMode.on && has) return true;
		state().showToast(has ? t("Every line already has a voice.") : t("Make the {language} subtitles first.", { language: t(languageOf(project.language).name) }), "error");
		return false;
	}
	// One run per voice: each character's lines are spoken together, so the voice stays the same.
	const groups = new Map<string, { id: string; text: string; style?: string }[]>();
	for (const line of lines) {
		const v = voiceOf(project, project.cues.find((c) => c.id === line.id)!);
		groups.set(v, [...(groups.get(v) ?? []), line]);
	}
	const voice = voiceSettings(project);
	let voiced = 0;
	let k = 0;
	for (const [v, group] of groups) {
		k += 1;
		const who = voice.cast?.filter((c) => c.voice === v).map((c) => c.name).join(", ");
		const label = groups.size > 1 ? (who ? t("Voice-over {k}/{total}: {who}", { k, total: groups.size, who }) : t("Voice-over {k}/{total}", { k, total: groups.size })) : t("Voice-over");
		const result = await runTask(`voice-${Date.now()}`, label, (id) => window.kroma.voiceOver(id, group, v, voice.rate), { kind: "voices", done: false, failed: t("{label} failed", { label }), retry: () => makeVoiceOver(only) });
		if (!result) break;
		voiced += Object.keys(result).length;
		state().update((p) => {
			const current = voiceSettings(p);
			// A line deleted (or merged away) while its voice was being made is skipped, not a crash.
			const byId = new Map(p.cues.map((c) => [c.id, c]));
			const stamped = Object.fromEntries(Object.entries(result).flatMap(([id, line]) => (byId.has(id) ? [[id, { ...line, voice: voiceKey(p, byId.get(id)!) }]] : [])));
			return { ...p, voice: { ...current, enabled: true, lines: { ...current.lines, ...stamped } } };
		});
	}
	if (!voiced) return false;
	const missed = lines.length - voiced;
	notify(
		missed
			? { kind: "voices", tone: "error", title: t("Voiced {done} of {total} lines", { done: voiced, total: lines.length }), detail: t("{n} not done yet.", { n: missed }), action: { label: t("Finish them"), run: () => makeVoiceOver(only) } }
			: { kind: "voices", tone: "success", title: t("Voice-over ready · {n} lines", { n: voiced }), detail: short(shownName(project)) },
	);
	await removeVoicesUnlessOff();
	if (missed) noteBatchError(t("{missed} of {total} lines have no voice yet.", { missed, total: lines.length }));
	return !missed;
}

/**
 * Makes the voice-free backgrounds again when their files are gone, so an export doesn't fail on a missing file.
 * False when they're needed but couldn't be made.
 */
async function restoreMissingBackgrounds(): Promise<boolean> {
	const { project } = state();
	const voice = voiceSettings(project);
	if (voice.removeVoices === false || !voice.backgrounds) return true;
	const used = new Set(project.clips.map((c) => c.mediaId));
	const paths = Object.entries(voice.backgrounds).filter(([id]) => used.has(id));
	const gone = (await Promise.all(paths.map(async ([, path]) => !(await window.kroma.fileExists(path).catch(() => false))))).some(Boolean);
	if (!gone) return true;
	return removeOriginalVoices(voice.separation ?? "fast");
}

/**
 * A voice-over replaces the original speech, so the original voices are removed too (music and effects stay),
 * unless the creator switched that off. Runs once per video; later it's instant (cached).
 */
async function removeVoicesUnlessOff(): Promise<void> {
	const voice = voiceSettings(state().project);
	if (!voice.enabled || voice.removeVoices !== undefined) return;
	const ok = await removeOriginalVoices(voice.separation ?? "fast");
	if (!ok) state().showToast(t("The original voices are still in"), "error", t("Removing them didn't work, so the original sound plays quietly under the voice-over. Try again from Voice → Mix."));
}

/** The voices the character finder may choose from: the language's instant voices, and the engine's templates for Khmer (not clones of real people). */
function castableVoices(languageCode?: string): { id: string; label: string; description: string }[] {
	const lang = languageOf(languageCode);
	return [
		...lang.voices.map((v) => ({ id: v.id, label: v.label, description: `${v.label.includes("female") ? "adult woman" : "adult man"}, plain and quick (instant voice)` })),
		...(lang.code === "km" ? KVS_TEMPLATES.map((t) => ({ id: `kvs-design:${t.name}`, label: t.name, description: t.description })) : []),
	];
}

/**
 * Switches the language the subtitles are translated into. Instant voices of the old language move to the new
 * language's voice of the same gender; existing translations stay until "Translate" runs again.
 */
export function setLanguage(code: string): void {
	const lang = languageOf(code);
	const swap = (voice: string) => {
		const from = languageOfVoice(voice);
		if (!from || from.code === lang.code) return voice;
		const female = from.voices.find((v) => v.id === voice)?.label.includes("female");
		return (lang.voices.find((v) => v.label.includes("female") === female) ?? lang.voices[0]).id;
	};
	updateVoicing((p) => {
		const voice = voiceSettings(p);
		return { ...p, language: lang.code, voice: { ...voice, voice: swap(voice.voice), cast: voice.cast?.map((c) => ({ ...c, voice: swap(c.voice) })) } };
	});
}

/** Works out who says each line and gives each character a voice. */
export async function findCharacters(): Promise<boolean> {
	const { project } = state();
	const lines = project.cues.filter((c) => (c.source || c.text).trim()).map((c) => ({ id: c.id, text: (c.source || c.text).trim(), start: c.start }));
	if (!lines.length) {
		state().showToast(t("Make the subtitles first."), "error");
		return false;
	}
	// No AI key: a man's and a woman's voice, told apart by their pitch (no key needed).
	const keys = await window.kroma.getSettings().catch(() => null);
	if (keys && !keys.hasGeminiKey && !keys.hasAnthropicKey) return findCharactersByPitch();
	// Prefer the voice family already in use: designed voices when the default is one, instant ones otherwise.
	const all = castableVoices(project.language);
	const kvs = isKvsVoice(voiceSettings(project).voice) && all.some((v) => isKvsVoice(v.id));
	const voices = all.filter((v) => isKvsVoice(v.id) === kvs);
	// The characters already in the project, then the series' (the other episodes in its folder): their names and
	// voices are reused, so running it again, or on the next episode, doesn't rename or re-voice anyone.
	const own = (voiceSettings(project).cast ?? []).map((c) => ({ name: c.name, description: c.description ?? "", voice: c.voice }));
	const series = await window.kroma.seriesCast?.(state().projectPath).catch(() => []) ?? [];
	const existing = startingCast(own, series);
	// Lines whose speaker you chose by hand are told to it as known (and kept as they are).
	const fixed = Object.fromEntries(project.cues.filter((c) => c.speakerByHand && c.speaker).map((c) => [c.id, c.speaker!]));
	// With Gemini, it listens to the voices (much better at telling speakers apart); otherwise it reads the words.
	const settings = await window.kroma.getSettings().catch(() => null);
	const media = mainMedia();
	const timed = media && settings?.hasGeminiKey ? timedLines(project, media) : null;
	const result = await runTask(`characters-${Date.now()}`, "Find characters", (id) => (timed?.length ? window.kroma.findCharactersByListening(id, media!.path, timed, voices, project.context, existing, fixed) : window.kroma.findCharacters(id, lines, voices, project.context, existing, fixed)), {
		kind: "voices",
		done: false,
		failed: t("Couldn't find the characters"),
		retry: () => findCharacters(),
	});
	if (!result) return false;
	updateVoicing((p) => {
		const current = voiceSettings(p);
		// Keep voices the creator already chose for characters with the same name.
		const cast = result.characters.map((c) => ({ ...c, voice: current.cast?.find((x) => x.name === c.name)?.voice ?? c.voice }));
		// Hand-picked speakers stay; their characters stay in the cast too.
		const kept = new Set(p.cues.filter((c) => c.speakerByHand && c.speaker).map((c) => c.speaker!));
		const castNames = new Set(cast.map((c) => c.name));
		const keptCast = (current.cast ?? []).filter((c) => kept.has(c.name) && !castNames.has(c.name));
		return {
			...p,
			cues: p.cues.map((c) => (c.speakerByHand && c.speaker ? c : { ...c, speaker: result.speakers[c.id] ?? c.speaker })),
			voice: { ...current, cast: [...cast, ...keptCast] },
		};
	});
	// The series remembers them for its next episodes.
	void window.kroma.saveSeriesCast?.(state().projectPath, (voiceSettings(state().project).cast ?? []).map((c) => ({ name: c.name, description: c.description ?? "", voice: c.voice })));
	notify({ kind: "voices", tone: "success", title: result.characters.length === 1 ? t("Found 1 character") : t("Found {n} characters", { n: result.characters.length }), detail: t("Each has a voice. Change any voice in the list, or who says a line in the subtitles.") });
	return true;
}

/**
 * Before a voice-over: finds the characters when the video has none yet and an AI key can do it, so each gets their
 * own voice. Skipped when turned off, when there are characters already (yours are never redone), or without a key.
 */
async function findCharactersFirst(): Promise<void> {
	const { project } = state();
	const voice = voiceSettings(project);
	if (voice.findCharactersFirst === false || voice.cast?.length || !project.cues.some((c) => c.text.trim())) return;
	// Without an AI key it tells a man's voice from a woman's by pitch. If it fails, one voice reads every line.
	await findCharacters();
}

/**
 * Characters without an AI key: each line's voice is heard as a man's or a woman's by its pitch, and they get a man's
 * and a woman's voice (the series' when it has a "Man" and a "Woman"). Not names, but a dub with two voices.
 */
async function findCharactersByPitch(): Promise<boolean> {
	const { project } = state();
	const media = mainMedia();
	if (!media) return false;
	const timed = timedLines(project, media);
	if (!timed.length) return false;
	const genders = await runTask(`characters-${Date.now()}`, "Find characters", (id) => window.kroma.lineGenders(id, media.path, timed.map(({ id, start, end }) => ({ id, start, end })), voiceSettings(project).backgrounds?.[media.id]), { kind: "voices", done: false, failed: t("Couldn't find the characters") });
	if (!genders) return false;
	const names = { man: t("Man"), woman: t("Woman") };
	const speakers = speakersByGender(timed.map((l) => l.id), genders, names);
	const used = new Set(Object.values(speakers));
	if (!used.size) {
		state().showToast(t("Couldn't tell the voices apart"), "error", t("Add a free Gemini key (Settings → Translation) to find the characters by listening."));
		return false;
	}
	// The voice family already in use: designed voices when the default is one, instant ones otherwise.
	const all = castableVoices(project.language);
	const kvs = isKvsVoice(voiceSettings(project).voice) && all.some((v) => isKvsVoice(v.id));
	const voices = all.filter((v) => isKvsVoice(v.id) === kvs);
	const series = (await window.kroma.seriesCast?.(state().projectPath).catch(() => [])) ?? [];
	const known = startingCast((voiceSettings(project).cast ?? []).map((c) => ({ name: c.name, description: c.description ?? "", voice: c.voice })), series);
	const taken = new Set<string>();
	const cast = [names.man, names.woman]
		.filter((n) => used.has(n))
		.map((name) => {
			const description = name === names.man ? "adult man" : "adult woman";
			const voice = known.find((c) => nameKey(c.name) === nameKey(name))?.voice ?? pickVoice({ name, description }, voices, taken);
			taken.add(voice);
			return { name, description, voice };
		});
	updateVoicing((p) => ({
		...p,
		cues: p.cues.map((c) => (c.speakerByHand && c.speaker ? c : { ...c, speaker: speakers[c.id] ?? c.speaker })),
		voice: { ...voiceSettings(p), cast },
	}));
	void window.kroma.saveSeriesCast?.(state().projectPath, cast);
	// Lines it couldn't hear clearly went to whoever spoke before them: worth a look.
	const unsure = timed.filter((l) => !genders[l.id]).length;
	const how = t("Told apart by how high the voices are. A free Gemini key finds each character by name.");
	notify({ kind: "voices", tone: "success", title: t("Found a man's and a woman's voice"), detail: unsure ? `${how} ${unsure === 1 ? t("1 line wasn't clear; check who says it.") : t("{n} lines weren't clear; check who says them.", { n: unsure })}` : how });
	return true;
}

/** The lines in the main video's own time (for listening to them), with their text. */
function timedLines(project: Project, media: MediaItem): { id: string; text: string; start: number; end: number }[] {
	const placed = placeClips(project.clips).filter((c) => c.mediaId === media.id);
	const out: { id: string; text: string; start: number; end: number }[] = [];
	for (const cue of project.cues) {
		const text = (cue.source || cue.text).trim();
		const clip = placed.find((c) => cue.start >= c.start && cue.start < c.end);
		if (!text || !clip) continue;
		out.push({ id: cue.id, text, start: mediaTimeAt(clip, cue.start), end: Math.min(clip.out, mediaTimeAt(clip, cue.end)) });
	}
	return out;
}

export function setCharacterVoice(name: string, voice: string): void {
	setVoice({ cast: (voiceSettings(state().project).cast ?? []).map((c) => (c.name === name ? { ...c, voice } : c)) });
	// The series' other episodes give this character the same voice from now on.
	const character = voiceSettings(state().project).cast?.find((c) => c.name === name);
	if (character) void window.kroma.saveSeriesCast?.(state().projectPath, [{ name, description: character.description ?? "", voice }]);
}

export function renameCharacter(from: string, to: string): void {
	const name = to.trim();
	if (!name || name === from) return;
	updateVoicing((p) => {
		const current = voiceSettings(p);
		const exists = current.cast?.some((c) => c.name === name);
		const cast = exists ? current.cast!.filter((c) => c.name !== from) : current.cast!.map((c) => (c.name === from ? { ...c, name } : c));
		return { ...p, cues: p.cues.map((c) => (c.speaker === from ? { ...c, speaker: name } : c)), voice: { ...current, cast } };
	});
}

/** Removes a character; their lines go back to the default voice. */
export function removeCharacter(name: string): void {
	updateVoicing((p) => {
		const current = voiceSettings(p);
		return { ...p, cues: p.cues.map((c) => (c.speaker === name ? { ...c, speaker: undefined } : c)), voice: { ...current, cast: current.cast?.filter((c) => c.name !== name) } };
	});
}

export function addCharacter(): string {
	const current = voiceSettings(state().project);
	const cast = current.cast ?? [];
	let n = cast.length + 1;
	while (cast.some((c) => c.name === t("Character {n}", { n }))) n += 1;
	const name = t("Character {n}", { n });
	setVoice({ cast: [...cast, { name, voice: current.voice }] });
	return name;
}

/** Who says a line, chosen by hand: Find characters won't change it afterwards. */
export function setSpeaker(cueId: string, speaker: string | undefined): void {
	updateVoicing((p) => ({ ...p, cues: p.cues.map((c) => (c.id === cueId ? { ...c, speaker, speakerByHand: true } : c)) }));
}

export function startNewProject(): void {
	if (editorLocked()) return;
	const { dirty, projectPath, load } = state();
	if (dirty && !projectPath && state().project.clips.length && !window.confirm(t("Start a new project? The current one isn't saved to a file (it stays in autosave until you start another)."))) return;
	load(newProject(), null);
}

/** Writes the open project to the autosave file a moment after each change. */
export function startAutosave(): () => void {
	let timer: ReturnType<typeof setTimeout> | undefined;
	const unsubscribe = useEditor.subscribe((s, prev) => {
		if (s.project === prev.project && s.projectPath === prev.projectPath) return;
		// A batch borrows the editor for its projects: the autosave keeps your own project meanwhile.
		if (s.locked || prev.locked) return;
		clearTimeout(timer);
		timer = setTimeout(() => void window.kroma.autosave(s.project, s.projectPath), 1500);
	});
	return () => {
		clearTimeout(timer);
		unsubscribe();
	};
}

export async function restoreAutosave(): Promise<void> {
	const saved = await window.kroma.readAutosave();
	if (!saved?.project?.clips?.length) return;
	state().load(saved.project, saved.path);
	if (saved.path) state().markSaved(saved.path);
	else useEditor.setState({ dirty: true });
	state().showToast(t("Reopened your last project."));
}

/** How many translated lines contain the text. */
export function countInLines(project: Project, find: string): number {
	return find ? project.cues.filter((c) => c.text.includes(find)).length : 0;
}

/**
 * Replaces text in every translated line (one undo step). With `remember`, the translator's notes get the fix, so
 * the next translation writes it right.
 */
export function replaceInLines(find: string, replace: string, remember: boolean): number {
	if (!find) return 0;
	const count = countInLines(state().project, find);
	if (!count) return 0;
	state().update((p) => {
		const note = `Write "${replace}", never "${find}".`;
		const context = remember && !p.context.includes(note) ? `${p.context.trim()}\n${note}`.trim() : p.context;
		return { ...p, context, cues: p.cues.map((c) => (c.text.includes(find) ? { ...c, text: c.text.split(find).join(replace) } : c)) };
	});
	return count;
}

// ── Posting ──

/** Writes the YouTube, Facebook and TikTok posts with AI and keeps them in the project. */
/** `noSpeech`: no one speaks in the video (music only), so the posts are written from its title alone. */
export async function writePosts(noSpeech = false): Promise<boolean> {
	const { project } = state();
	const said = project.cues.map((c) => c.text.trim()).filter(Boolean).join("\n");
	const transcript = said || (noSpeech ? "(No one speaks in this video: it's music and pictures only. Write from the title.)" : "");
	if (!transcript) {
		state().showToast(t("Make the {language} subtitles first.", { language: t(languageOf(project.language).name) }), "error");
		return false;
	}
	const posts = await runTask(`captions-${Date.now()}`, "Write posts", (id) => window.kroma.captions(id, { transcript, title: project.name, context: project.context, language: project.language }), {
		done: () => ({ kind: "export", tone: "success", title: t("Posts written"), detail: t("YouTube, Facebook and TikTok · {name}", { name: short(shownName(project)) }) }),
		failed: t("Couldn't write the posts"),
		retry: () => writePosts(noSpeech),
	});
	if (!posts) return false;
	state().update((p) => ({ ...p, posts }));
	return true;
}

export function updatePost(platform: PlatformCaption["platform"], patch: Partial<PlatformCaption>): void {
	state().update((p) => ({ ...p, posts: (p.posts ?? []).map((x) => (x.platform === platform ? { ...x, ...patch } : x)) }), false);
}

export interface PublishOptions extends PostChoice {
	quality: ExportQuality;
}

/** YouTube removes videos longer than this from channels without long videos turned on. */
export const YOUTUBE_SHORT_LIMIT = 15 * 60;

/**
 * A video over 15 minutes is removed from YouTube after upload unless the channel has long videos turned on, and
 * nothing tells you why. Asks once (a yes is remembered in Settings → Posting); in Batch, where nobody can answer,
 * the item stops with the reason.
 */
async function youtubeLengthOk(options: PublishOptions, longVideosOn: boolean): Promise<boolean> {
	if (!options.platforms.includes("youtube") || longVideosOn) return true;
	const seconds = totalDuration(state().project.clips);
	if (seconds <= YOUTUBE_SHORT_LIMIT) return true;
	const minutes = Math.ceil(seconds / 60);
	const why = t("This video is {minutes} minutes long. YouTube removes videos over 15 minutes unless the channel has long videos turned on (verify it at youtube.com/verify).", { minutes });
	if (batchMode.on) {
		noteBatchError(why);
		state().showToast(t("Not posted to YouTube"), "error", why);
		return false;
	}
	if (!window.confirm(`${why}\n\n${t("Are long videos turned on for your channel? OK posts it and stops asking. Cancel opens YouTube's verification page.")}`)) {
		void window.kroma.openExternal("https://www.youtube.com/verify");
		return false;
	}
	await window.kroma.saveSettings({ youtubeLongVideos: true });
	return true;
}

/**
 * One click: writes the posts if needed, exports each format the chosen platforms need (or reuses an export when
 * nothing changed), uploads each platform its own file through Upload-Post, and records where it went. Returns the
 * results (null when it didn't post).
 */
/**
 * Upload-Post's free plan: TikTok isn't included, and each platform posted to uses one of the month's 10 uploads.
 * Checked first (asking uses none), so a post doesn't stop halfway. When Upload-Post can't be asked, it just goes ahead.
 */
async function enoughUploads(platforms: PublishPlatform[]): Promise<boolean> {
	const account = await window.kroma.postAccount().catch(() => null);
	const usage = account?.usage;
	if (!usage || usage.unlimited) return true;
	const say = (title: string, detail: string) => {
		if (batchMode.on) noteBatchError(`${title} ${detail}`);
		else state().showToast(title, "error", detail);
		return false;
	};
	if (platforms.includes("tiktok")) return say(t("TikTok needs a paid Upload-Post plan"), t("The free plan doesn't include TikTok. Untick TikTok, or upgrade at app.upload-post.com."));
	if (usage.remaining < platforms.length) {
		const when = usage.resetsAt ? t("They reset on {date}.", { date: new Date(usage.resetsAt).toLocaleDateString() }) : "";
		return say(
			usage.remaining ? t("Only {n} uploads left this month", { n: usage.remaining }) : t("This month's uploads are used up"),
			`${t("Posting to {count} places uses {count} of Upload-Post's free uploads (10 a month).", { count: platforms.length })} ${when}`.trim(),
		);
	}
	return true;
}

export async function publishVideo(options: PublishOptions): Promise<PublishResult[] | null> {
	const settings = await window.kroma.getSettings();
	if (!settings.hasPostKey) {
		state().showToast(t("Connect your accounts first"), "error", t("Add your Upload-Post key in Settings → Posting."));
		if (!batchMode.on) state().openSettings("posting");
		return null;
	}
	if (!options.platforms.length) {
		state().showToast(t("Choose where to post."), "error");
		return null;
	}
	if (!(await youtubeLengthOk(options, settings.youtubeLongVideos))) return null;
	if (!state().project.posts?.length && !(await writePosts())) return null;

	let pageId = settings.facebookPageId;
	if (options.platforms.includes("facebook") && !pageId) {
		const pages = await window.kroma.facebookPages().catch(() => []);
		if (pages.length !== 1) {
			state().showToast(t("Choose your Facebook Page"), "error", t("Pick the Page to post to in Settings → Posting."));
			if (!batchMode.on) state().openSettings("posting");
			return null;
		}
		pageId = pages[0].id;
	}

	const platforms = await skipAlreadyPosted(options.platforms);
	if (!platforms) return null;
	options = { ...options, platforms };
	if (!(await enoughUploads(options.platforms))) return null;

	// Each format once, however many platforms share it.
	const files: Partial<Record<PostFormat, string>> = {};
	for (const format of neededFormats(options)) {
		// In Batch, a video edited since its export is exported again over the same file (Exports/<series>/…), never
		// to a new name next to it, and never with a save dialog nobody is there to answer.
		const path = state().projectPath;
		const out = batchMode.on && path ? await window.kroma.batchExportPath(path, format) : undefined;
		const file = await exportFormat(format, options.quality, out);
		if (!file) return null;
		files[format] = file;
	}

	const project = state().project;
	const req: PublishRequest = publishRequest({
		name: project.name,
		posts: project.posts ?? [],
		choice: options,
		files,
		covers: project.covers,
		duration: totalDuration(project.clips),
		profile: settings.postProfile,
		pageId,
		key: `${videoFingerprint(project)}-${Date.now()}`,
	});

	// One record for this click; each platform's line fills in as that platform finishes.
	const at = Date.now();
	const setResult = (result: PublishResult) =>
		state().update((p) => ({ ...p, published: (p.published ?? []).map((r) => (r.at === at ? { ...r, results: r.results.map((x) => (x.platform === result.platform ? result : x)) } : r)) }), false);
	state().update((p) => ({ ...p, published: [...(p.published ?? []), { at, results: req.platforms.map((platform) => ({ platform, state: "working" as const, message: t("Uploading…") })) }] }), false);

	// Every platform posts on its own, all at once: one finishing (or failing) never waits for another.
	const postOne = async (platform: PublishPlatform, n: number): Promise<PublishResult> => {
		const one: PublishRequest = { ...req, platforms: [platform], video: req.videos?.[platform] ?? req.video, idempotencyKey: `${req.idempotencyKey}-${platform}` };
		const results = await runTask(`publish-${platform}-${at + n}`, POSTING_LABEL[platform], (id) => window.kroma.publish(id, one), {
			kind: "export",
			done: false,
			failed: t("Not posted to {platforms}", { platforms: PLATFORM_NAMES[platform] }),
			retry: () => postOne(platform, n),
		});
		const result: PublishResult = results?.find((r) => r.platform === platform) ?? { platform, state: "failed", message: batchMode.lastError ?? t("Posting failed") };
		setResult(result);
		if (!batchMode.on && results) {
			if (result.state === "failed") notify({ kind: "export", tone: "error", title: t("Not posted to {platforms}", { platforms: PLATFORM_NAMES[platform] }), detail: result.message ?? t("See the Post panel for details.") });
			else notify({ kind: "export", tone: "success", title: t("Posted {name} to {platforms}", { name: short(shownName(project)), platforms: PLATFORM_NAMES[platform] }), detail: platform === "tiktok" && options.tiktokMode === "draft" ? t("TikTok: open the app and post it from your drafts.") : undefined });
		}
		return result;
	};
	return Promise.all(req.platforms.map((p, n) => postOne(p, n)));
}

/** Each platform's posting task, as the status bar and the Post panel name it. */
const POSTING_LABEL: Record<PublishPlatform, string> = { youtube: "Posting to YouTube", facebook: "Posting to Facebook", tiktok: "Posting to TikTok" };

/**
 * Posting the same video twice to a platform makes a duplicate there. Finds the platforms this video already went to
 * (this project's own record, or Upload-Post's history: the same title on the same platform), and asks: post only to
 * the others, post again anyway, or stop. Batch can't ask, so it skips them. Returns the platforms to post to, or null
 * to stop. If Upload-Post can't be reached, only the project's record counts.
 */
async function skipAlreadyPosted(platforms: PublishPlatform[]): Promise<PublishPlatform[] | null> {
	const project = state().project;
	const titleOf = (p: PublishPlatform) => {
		const post = (project.posts ?? []).find((x) => x.platform === PLATFORM_NAMES[p]);
		return (p === "tiktok" ? [post?.title, post?.description].filter(Boolean).join("\n") : post?.title) || project.name;
	};
	const found = new Map<PublishPlatform, { url?: string; at?: number }>();
	for (const record of project.published ?? [])
		for (const r of record.results) if (platforms.includes(r.platform) && r.state === "done") found.set(r.platform, { url: r.url, at: record.at });
	const history = await window.kroma.postedBefore(platforms.filter((p) => !found.has(p)).map((p) => ({ platform: p, title: titleOf(p) }))).catch(() => []);
	for (const h of history) found.set(h.platform, { url: h.url, at: h.at ? Date.parse(h.at) : undefined });
	if (!found.size) return platforms;

	const already = platforms.filter((p) => found.has(p));
	const rest = platforms.filter((p) => !found.has(p));
	const names = (ps: PublishPlatform[]) => ps.map((p) => PLATFORM_NAMES[p]).join(", ");
	if (batchMode.on) {
		noteBatchError(t("Already posted to {platforms}, so not posted there again.", { platforms: names(already) }));
		return rest.length ? rest : null;
	}
	const detail = already
		.map((p) => {
			const f = found.get(p)!;
			return `${PLATFORM_NAMES[p]}${f.at ? ` · ${new Date(f.at).toLocaleString()}` : ""}${f.url ? `\n${f.url}` : ""}`;
		})
		.join("\n\n");
	const buttons = [...(rest.length ? [t("Post only to {platforms}", { platforms: names(rest) })] : []), t("Post again"), t("Cancel")];
	const answer = await window.kroma.ask({ message: t("This video is already on {platforms}", { platforms: names(already) }), detail: `${detail}\n\n${t("Posting it again makes a second copy there.")}`, buttons, cancelId: buttons.length - 1 });
	if (answer === buttons.length - 1) return null;
	if (rest.length && answer === 0) return rest;
	return platforms;
}

/** A name short enough for a notification title. */
export function short(text: string, max = 48): string {
	const t = text.trim();
	return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

export const PLATFORM_NAMES: Record<PublishPlatform, string> = { youtube: "YouTube", facebook: "Facebook", tiktok: "TikTok" };
