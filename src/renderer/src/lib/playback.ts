// How the preview plays: its speed, sound on or off, and a line to repeat while you work on it. A view preference
// (not saved in the project), shared by the player's buttons, the keyboard shortcuts and the playback loop.

import { create } from "zustand";
import { cueAt } from "./timeline";
import { neighbourCue } from "./cueEdit";
import { useEditor } from "@/state/store";

export const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2] as const;

interface Playback {
	/** Playback speed (the voice-over follows it). */
	rate: number;
	muted: boolean;
	/** The line played over and over, or null. */
	loop: string | null;
	/** Plays the intro, sponsors and outro too (Style → Brand), where the export puts them. */
	withBrand: boolean;
	/** The preview's switches (the export isn't affected): the original sound, the voice-over, the subtitles. */
	originalOff: boolean;
	voiceOff: boolean;
	subtitlesOff: boolean;
}

export const usePlayback = create<Playback>(() => ({ rate: 1, muted: false, loop: null, withBrand: false, originalOff: false, voiceOff: false, subtitlesOff: false }));

/** The line under the playhead, or the one just before it (between lines). */
export function currentLineId(): string | null {
	const { project, time } = useEditor.getState();
	const cues = project.cues;
	const i = cueAt(cues, time);
	if (i >= 0) return cues[i].id;
	return neighbourCue(cues, time, -1)?.id ?? null;
}

/** Plays the current line again from its start. */
export function replayLine(): void {
	const id = currentLineId();
	const cue = useEditor.getState().project.cues.find((c) => c.id === id);
	if (!cue) return;
	const s = useEditor.getState();
	s.seek(cue.start);
	s.select({ kind: "cue", id: cue.id });
	if (!s.playing) s.setPlaying(true);
}

/** Repeats the current line until turned off (or off when it's on). */
export function toggleLoop(): void {
	const { loop } = usePlayback.getState();
	if (loop) return usePlayback.setState({ loop: null });
	const id = currentLineId();
	if (!id) return;
	usePlayback.setState({ loop: id });
	replayLine();
}

/** Goes to the previous or next line, selected. */
export function stepLine(dir: 1 | -1): void {
	const s = useEditor.getState();
	const cue = neighbourCue(s.project.cues, s.time, dir);
	if (!cue) return;
	s.seek(cue.start);
	s.select({ kind: "cue", id: cue.id });
}

/** While looping, the playhead going past the line's end goes back to its start. Called on every playback frame. */
export function keepLooping(time: number): boolean {
	const { loop } = usePlayback.getState();
	if (!loop) return false;
	const cue = useEditor.getState().project.cues.find((c) => c.id === loop);
	if (!cue) {
		usePlayback.setState({ loop: null });
		return false;
	}
	if (time < cue.end && time >= cue.start - 0.5) return false;
	useEditor.getState().seek(cue.start);
	return true;
}
