// Channel presets: a channel's whole setup saved once under a name ("Drama Khmer", "Cartoon TikTok") and applied to
// any project or batch. A preset is a look (shared/look: subtitle style, whole-video objects, cover design, format,
// language, voice-over setup) plus Batch's steps (which steps run, the voices, export formats and size). Kept in
// <userData>/channels.json by the main process (src/main/channels.ts).

import { type BatchOptions, DEFAULT_BATCH_OPTIONS } from "./batch";
import type { Look } from "./look";

/** Batch's steps as a preset keeps them (where the look comes from is the preset itself). */
export type PresetSteps = Omit<BatchOptions, "look" | "lookFrom">;

export interface ChannelPreset {
	id: string;
	name: string;
	look: Look;
	steps: PresetSteps;
	/** A small JPEG of the look (data: URL), drawn when it was saved. */
	thumb?: string;
	/** When it was saved (ISO date). */
	saved: string;
}

/** Batch's `lookFrom` for a preset: "preset:<id>" (a project's path otherwise). */
export const PRESET_PREFIX = "preset:";
export const presetSource = (id: string) => `${PRESET_PREFIX}${id}`;
export const presetIdOf = (lookFrom?: string): string | null => (lookFrom?.startsWith(PRESET_PREFIX) ? lookFrom.slice(PRESET_PREFIX.length) : null);

/** The steps of a batch's options, without where its look comes from. */
export function stepsOf(options: BatchOptions): PresetSteps {
	const { look: _look, lookFrom: _from, ...steps } = options;
	return { ...steps, formats: [...steps.formats] };
}

/** Batch options that run a preset: its steps, and its look first. */
export function optionsFromPreset(preset: ChannelPreset): BatchOptions {
	// Kroma's defaults under it, for steps added to Batch after the preset was saved.
	return { ...DEFAULT_BATCH_OPTIONS, ...preset.steps, formats: [...preset.steps.formats], look: true, lookFrom: presetSource(preset.id) };
}

const MAX_NAME = 40;

/** The presets as they're saved: well-formed ones only, names trimmed and unique (a repeat gets " 2", " 3"…). */
export function cleanPresets(list: unknown): ChannelPreset[] {
	if (!Array.isArray(list)) return [];
	const names = new Set<string>();
	const out: ChannelPreset[] = [];
	for (const p of list as ChannelPreset[]) {
		if (!p || typeof p.id !== "string" || !p.id || typeof p.name !== "string" || !p.look?.style || !p.steps || !Array.isArray(p.steps.formats)) continue;
		const base = p.name.trim().slice(0, MAX_NAME) || "Preset";
		let name = base;
		for (let n = 2; names.has(name.toLowerCase()); n++) name = `${base} ${n}`;
		names.add(name.toLowerCase());
		out.push({ id: p.id, name, look: p.look, steps: p.steps, ...(typeof p.thumb === "string" && p.thumb.startsWith("data:image/") ? { thumb: p.thumb } : {}), saved: typeof p.saved === "string" ? p.saved : new Date(0).toISOString() });
	}
	return out;
}
