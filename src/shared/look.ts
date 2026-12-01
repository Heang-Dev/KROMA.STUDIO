// A series' look: style one episode, then give the others the same look (Style → Use this look for other episodes…,
// and Batch's "Copy the look from…" step). The look is everything about how an episode looks and sounds that isn't
// tied to its own content: the subtitle style, the objects shown for the whole video (logos, text, blur boxes such as
// "Hide original subtitles"), the cover's design, the format, the target language and the voice-over setup. What
// belongs to one episode stays: its subtitles, objects with their own time range, the cover's episode number, moment
// and title, the voice lines, the characters and the voice-free sound.

import { type CoverSettings, DEFAULT_COVER } from "./cover";
import type { Brand } from "./brand";
import { type Aspect, DEFAULT_VOICE, type FitMode, type Project, type SubtitleStyle, type VideoObject, type VoiceSettings } from "./types";

/** The voice-over settings a look carries (not the lines, the characters or the voice-free sound). */
export type LookVoice = Pick<VoiceSettings, "enabled" | "voice" | "rate" | "originalVolume" | "removeVoices" | "separation" | "backgroundVolume">;

export interface Look {
	style: SubtitleStyle;
	/** The objects shown for the whole video (no start or end). */
	objects: VideoObject[];
	/** The cover design without the episode's own number, moment and title. */
	cover: Omit<CoverSettings, "episode" | "time" | "title">;
	aspect: Aspect;
	fit: FitMode;
	language: string;
	voice: LookVoice;
	/** The intro and outro (shared/brand). Missing in looks saved before they existed: the project keeps its own. */
	brand?: Omit<Brand, "off">;
}

/** An object shown for the whole video (a logo, a watermark, the box hiding burned-in subtitles). */
export const isWholeVideoObject = (o: VideoObject) => o.start === undefined && o.end === undefined;

const VOICE_KEYS = ["enabled", "voice", "rate", "originalVolume", "removeVoices", "separation", "backgroundVolume"] as const;

/** Drops undefined fields, so a missing field and an undefined one compare (and save) the same. */
function defined<T extends object>(o: T): T {
	return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T;
}

/** The look of a project (Kroma's defaults where it has no cover or voice-over yet). */
export function lookOf(project: Project): Look {
	const { episode: _episode, time: _time, title: _title, ...cover } = project.cover ?? DEFAULT_COVER;
	const voice = project.voice ?? DEFAULT_VOICE;
	return {
		style: { ...project.style },
		objects: (project.objects ?? []).filter(isWholeVideoObject).map((o) => ({ ...o })),
		cover: defined(cover),
		aspect: project.aspect,
		fit: project.fit,
		language: project.language ?? "km",
		voice: defined(Object.fromEntries(VOICE_KEYS.map((k) => [k, voice[k]])) as LookVoice),
		brand: defined({ intro: project.brand?.intro, outro: project.brand?.outro, sponsors: project.brand?.sponsors?.length ? project.brand.sponsors : undefined, fade: project.brand?.fade }),
	};
}

/**
 * Gives a project a look. Its own subtitles, timed objects, cover number / moment / title, voice lines, characters
 * and voice-free sound stay. The look's objects get new ids where the project already uses one.
 */
export function applyLook(project: Project, look: Look): Project {
	const timed = (project.objects ?? []).filter((o) => !isWholeVideoObject(o));
	const used = new Set(timed.map((o) => o.id));
	const objects = [
		...look.objects.map((o) => {
			let id = o.id;
			for (let n = 2; used.has(id); n++) id = `${o.id}-${n}`;
			used.add(id);
			return { ...o, id };
		}),
		...timed,
	];
	const own = project.cover ? { episode: project.cover.episode, time: project.cover.time, title: project.cover.title } : {};
	// Every voice field the look has; ones it leaves out are cleared, so the project's own don't linger.
	const voiceSetup = Object.fromEntries(VOICE_KEYS.map((k) => [k, look.voice[k]]));
	const base = project.voice ?? DEFAULT_VOICE;
	const voice = defined({ ...base, lines: { ...base.lines }, ...voiceSetup }) as VoiceSettings;
	return {
		...project,
		style: { ...look.style },
		objects,
		cover: defined({ ...look.cover, ...own }) as CoverSettings,
		aspect: look.aspect,
		fit: look.fit,
		language: look.language,
		voice,
		// The look's intro and outro; whether they're on stays this video's own choice.
		...(look.brand ? { brand: defined({ ...look.brand, off: project.brand?.off }) as Brand } : {}),
	};
}

/** A look in a form that compares: ids and undefined fields left out, keys in order. */
function canonical(look: Look): string {
	const sort = (value: unknown): unknown => {
		if (Array.isArray(value)) return value.map(sort);
		if (value && typeof value === "object")
			return Object.fromEntries(
				Object.entries(value)
					.filter(([, v]) => v !== undefined)
					.sort(([a], [b]) => a.localeCompare(b))
					.map(([k, v]) => [k, sort(v)]),
			);
		return value;
	};
	return JSON.stringify(sort({ ...look, objects: look.objects.map(({ id: _id, ...o }) => o) }));
}

/** Whether a project already has this look. */
export function hasLook(project: Project, look: Look): boolean {
	return canonical(lookOf(project)) === canonical(look);
}

/** A project in the series, for the list of episodes to give the look to. */
export interface SeriesEpisode {
	path: string;
	/** The file name without .kroma. */
	name: string;
	/** Already has the look. */
	same: boolean;
	/** Set when the file couldn't be read (it's left alone). */
	error?: string;
}

/** The outcome of giving episodes the look. */
export interface LookResult {
	done: string[];
	failed: { path: string; reason: string }[];
}

/** Sorts episode files like a person would: "2 - …" before "10 - …". */
export const byEpisodeName = (a: { name: string }, b: { name: string }) => a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: "base" });
