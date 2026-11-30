import { create } from "zustand";
import type { ChannelPreset, PresetSteps } from "@shared/channels";
import type { Look } from "@shared/look";
import { t } from "@shared/i18n";

// Channel presets (shared/channels), loaded once and shared by the Style panel and Batch.
interface ChannelsState {
	list: ChannelPreset[];
	loaded: boolean;
	load: () => Promise<void>;
	/** Saves a new preset, or replaces the one with that name (same id, so Batch keeps pointing at it). */
	save: (name: string, look: Look, steps: PresetSteps, thumb?: string) => Promise<ChannelPreset>;
	remove: (id: string) => Promise<void>;
}

const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

export const useChannels = create<ChannelsState>((set, get) => ({
	list: [],
	loaded: false,
	load: async () => {
		if (get().loaded) return;
		const list = (await window.kroma?.channelPresets?.().catch(() => [])) ?? [];
		set({ list, loaded: true });
	},
	save: async (name, look, steps, thumb) => {
		const clean = name.trim() || t("My channel");
		const same = get().list.find((p) => p.name.toLowerCase() === clean.toLowerCase());
		const entry: ChannelPreset = { id: same?.id ?? newId(), name: clean, look, steps, ...(thumb ? { thumb } : {}), saved: new Date().toISOString() };
		const list = same ? get().list.map((p) => (p.id === same.id ? entry : p)) : [...get().list, entry];
		const saved = await window.kroma.setChannelPresets(list);
		set({ list: saved });
		return saved.find((p) => p.id === entry.id) ?? entry;
	},
	remove: async (id) => set({ list: await window.kroma.setChannelPresets(get().list.filter((p) => p.id !== id)) }),
}));

export const presetById = (id: string | null): ChannelPreset | undefined => (id ? useChannels.getState().list.find((p) => p.id === id) : undefined);
