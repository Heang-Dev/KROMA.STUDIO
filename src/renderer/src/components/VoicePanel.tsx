import { useCallback, useEffect, useRef, useState } from "react";
import { FileAudio, Loader2, Play, Plus, Square, Volume2, Wand2 } from "lucide-react";
import { type KvsStatus, type KvsVoice, isKvsVoice } from "@shared/types";
import { languageOf } from "@shared/languages";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { linesNeedingVoice, makeVoiceOver, removeOriginalVoices, setVoice, voiceSettings } from "@/lib/actions";
import { runTask, useEditor } from "@/state/store";
import { CharactersSection, VoiceSelect } from "./CharactersSection";
import { Switch } from "@/components/ui/switch";
import { VoiceRecorder } from "./VoiceRecorder";
import { VoiceFitSection } from "./VoiceFit";
import { startEngine } from "./EngineStatus";
import { mediaUrl } from "./Preview";
import { Card, ProgressBar, Row, Section, Segmented, SliderField, SwitchRow, TaskProgress, useBusy } from "./common";
import { t } from "@shared/i18n";

type Source = "microsoft" | "designed" | "cloned";

const sourceOf = (voice: string): Source => (voice.startsWith("kvs-design:") ? "designed" : voice.startsWith("kvs-clone:") ? "cloned" : "microsoft");

/** The voice engine's status and the cloned voices on this computer, refreshed on demand. */
function useKvs() {
	const [status, setStatus] = useState<KvsStatus | null>(null);
	const [voices, setVoices] = useState<KvsVoice[]>([]);
	const refresh = useCallback(() => {
		void window.kroma.kvsStatus().then(setStatus);
		void window.kroma.kvsVoices().then(setVoices);
	}, []);
	useEffect(refresh, [refresh]);
	return { status, voices, refresh };
}

export function VoicePanel() {
	const project = useEditor((s) => s.project);
	const voice = voiceSettings(project);
	const lang = languageOf(project.language);
	const langName = t(lang.name);
	const busy = useBusy("voice");
	const kvs = useKvs();
	const player = usePlayer();
	const [cloneOpen, setCloneOpen] = useState(false);
	const translated = project.cues.filter((c) => c.text.trim()).length;
	const missing = linesNeedingVoice(project).length;
	const voiced = translated - missing;
	const source = sourceOf(voice.voice);
	const sample = useRef<HTMLAudioElement | null>(null);
	const removing = useBusy("separate");
	const [quality, setQuality] = useState<"fast" | "best">(voice.separation ?? "fast");

	const playSample = () => {
		const first = project.cues.find((c) => voice.lines[c.id]?.text === c.text.trim());
		if (!first) return;
		sample.current?.pause();
		sample.current = new Audio(mediaUrl(voice.lines[first.id].path));
		void sample.current.play();
	};

	const engineOffline = kvs.status !== null && !kvs.status.online;

	const clones = kvs.voices.filter((v) => !v.preset);
	/** ▶ for a voice: plays its sample, or makes it first (a designed voice that has none yet). */
	const sampleFor = (id: string) => {
		const preset = id.startsWith("kvs-design:") ? id.slice("kvs-design:".length) : null;
		if (preset && !kvs.voices.some((v) => v.preset === preset)) return <MakeSample name={preset} onMade={kvs.refresh} disabled={engineOffline} />;
		return <PlaySample voice={id} rate={source === "microsoft" && id === voice.voice ? voice.rate : 0} player={player} />;
	};

	return (
		<>
			<Section
				title={voice.cast?.length ? t("Default voice") : t("{language} voice-over", { language: langName })}
				hint={t("Reads the {language} subtitles aloud, timed to each line, over the original sound turned down.", { language: langName })}
				action={<Switch checked={voice.enabled} onCheckedChange={(on) => setVoice({ enabled: on })} aria-label={t("Use the voice-over")} title={voice.enabled ? t("The voice-over is on (preview and export)") : t("The voice-over is off")} />}
			>
				{/* One picker for every voice (yours, designed, instant), searchable, with ▶ on each to hear it first. */}
				<div className="flex items-center gap-1">
					<VoiceSelect value={voice.voice} clones={clones} onChange={(v) => setVoice({ voice: v })} label={t("Voice")} preview={sampleFor} />
					{sampleFor(voice.voice)}
				</div>
				<div className="flex items-center justify-between text-xs">
					<button type="button" className="text-muted-foreground underline-offset-2 hover:text-foreground hover:underline" onClick={() => useEditor.getState().openVoices()}>
						{t("Browse all voices →")}
					</button>
					<button type="button" className="flex items-center gap-1 text-muted-foreground underline-offset-2 hover:text-foreground hover:underline disabled:opacity-50" disabled={engineOffline} onClick={() => setCloneOpen(true)}>
						<Plus className="size-3.5" /> {t("Clone a voice")}
					</button>
				</div>

				{source === "microsoft" && (
					<Card>
						<SliderField label={t("Speed")} value={voice.rate} min={-30} max={50} step={5} format={(v) => `${v > 0 ? "+" : ""}${v}%`} onChange={(v) => setVoice({ rate: v })} />
					</Card>
				)}
				{source !== "microsoft" && lang.code !== "km" && (
					<p className="rounded-md border border-dashed p-2.5 text-xs leading-relaxed text-muted-foreground">
						{t("These voices are made for Khmer. For {language}, the Instant voices sound right; these may read {language} with a Khmer accent.", { language: langName })}
					</p>
				)}
				{source !== "microsoft" && engineOffline && (
					<div className="rounded-lg border border-destructive/30 bg-destructive/10 p-2.5 text-xs leading-relaxed text-destructive">
						{kvs.status?.local && kvs.status.installed === "missing"
							? t("These voices need the voice engine. Install it once in Settings (about 2 GB).")
							: kvs.status?.local
								? t("The voice engine is off.")
								: t("Kroma can't reach your Colab voice engine. {error}", { error: kvs.status?.error ?? "" })}
						<div className="mt-2 flex gap-1.5">
							{kvs.status?.local && kvs.status.installed !== "missing" && !kvs.status.cannotStart ? (
								<Button size="xs" variant="outline" onClick={() => void startEngine().then(kvs.refresh)}>
									{t("Start engine")}
								</Button>
							) : (
								<Button size="xs" variant="outline" onClick={() => useEditor.getState().openSettings("voice-engine")}>
									{kvs.status?.local && kvs.status.installed === "missing" ? t("Install the engine") : t("Set up the engine")}
								</Button>
							)}
							<Button size="xs" variant="ghost" onClick={kvs.refresh}>
								{t("Try again")}
							</Button>
						</div>
					</div>
				)}

				<Button className="h-auto min-h-control w-full whitespace-normal py-2 leading-snug" disabled={!translated || busy || (isKvsVoice(voice.voice) && engineOffline)} onClick={() => void makeVoiceOver()}>
					<Volume2 /> {voiced && missing ? t("Voice the {n} new lines", { n: missing }) : t("Make voice-over")}
				</Button>
				{/* No characters yet: Make voice-over can find them first, so each gets their own voice. */}
				{!voice.cast?.length && translated > 0 && (
					<label className="flex cursor-pointer items-start gap-2 text-xs leading-snug">
						<Checkbox className="mt-0.5" checked={voice.findCharactersFirst !== false} onCheckedChange={(on) => setVoice({ findCharactersFirst: on === true ? undefined : false })} />
						<span>
							{t("Find the characters first")}
							<span className="block text-muted-foreground">{t("Each character gets their own voice. Off: one voice reads every line.")}</span>
						</span>
					</label>
				)}
				{translated > 0 ? (
					<div className="space-y-2">
						<div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
							<span className="whitespace-nowrap text-muted-foreground">
								{t("Lines voiced")} <span className="text-foreground tabular-nums">{voiced} / {translated}</span>
							</span>
							<span className="flex-1" />
							{voiced > 0 && (
								<Button variant="ghost" size="xs" className="h-6 gap-1 px-1.5 text-xs" onClick={playSample}>
									<Play className="size-3" /> {t("Hear the first line")}
								</Button>
							)}
						</div>
						<ProgressBar value={voiced / translated} />
					</div>
				) : (
					<p className="text-xs text-muted-foreground">{t("Make the {language} subtitles first.", { language: langName })}</p>
				)}
				<TaskProgress prefix="voice" />
			</Section>

			<CharactersSection clones={clones} sample={sampleFor} />

			{voice.enabled && (
				<Section title={t("Mix")}>
					<Card>
						<SwitchRow
							label={t("Subtitles follow the voice")}
							description={t("Each subtitle shows while its voice-over line plays, and hides when it stops, so nothing stays on screen while nobody speaks.")}
							checked={voice.subtitlesFollowVoice !== false}
							onChange={(on) => setVoice({ subtitlesFollowVoice: on })}
						/>
						<SwitchRow
							label={t("Remove the original voices")}
							description={
								removing
									? t("Removing…")
									: voice.removeVoices === undefined
										? t("On: done automatically with the voice-over (or at export). Keeps the music and sound effects, drops the original speech.")
										: t("Keeps the music and sound effects, drops the original speech. Runs on this computer: about 40 s per 5 minutes on a recent Mac or PC.")
							}
							checked={voice.removeVoices !== false}
							onChange={(on) => {
								if (!on) return setVoice({ removeVoices: false });
								const ready = project.clips.every((c) => voice.backgrounds?.[c.mediaId] && voice.separation === quality);
								if (ready) setVoice({ removeVoices: true, enabled: true });
								else void removeOriginalVoices(quality);
							}}
						/>
						{voice.removeVoices !== false || removing ? (
							<>
								<Row
									stack
									label={t("Quality")}
									description={quality === "best" ? t("Cleanest, but slower than the video's length without a strong GPU.") : t("Fast and removes speech well.")}
									control={
										<Segmented<"fast" | "best">
											equalWidth
											label={t("Voice removal quality")}
											size="sm"
											value={quality}
											options={[
												{ value: "fast", label: t("Fast") },
												{ value: "best", label: t("Best") },
											]}
											onChange={(q) => {
												setQuality(q);
												if (voice.removeVoices && q !== voice.separation) void removeOriginalVoices(q);
											}}
										/>
									}
								/>
								<SliderField label={t("Music & effects")} value={voice.backgroundVolume ?? 1} min={0} max={1} step={0.05} format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => setVoice({ backgroundVolume: v })} />
							</>
						) : (
							<SliderField label={t("Original sound")} value={voice.originalVolume} min={0} max={1} step={0.05} format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => setVoice({ originalVolume: v })} />
						)}
						<SliderField label={t("Voice-over")} value={voice.voiceVolume ?? 1} min={0} max={1} step={0.05} format={(v) => `${Math.round(v * 100)}%`} onChange={(v) => setVoice({ voiceVolume: v })} />
					</Card>
					<TaskProgress prefix="separate" />
				</Section>
			)}

			<VoiceFitSection />

			<CloneDialog
				open={cloneOpen}
				onOpenChange={setCloneOpen}
				onCloned={(v) => {
					kvs.refresh();
					setVoice({ voice: `kvs-clone:${v.id}` });
				}}
			/>
		</>
	);
}

/** One shared audio player: one sample at a time, the button shows loading / playing. */
function usePlayer() {
	const audio = useRef<HTMLAudioElement | null>(null);
	const [state, setState] = useState<{ voice: string; status: "loading" | "playing" } | null>(null);
	useEffect(() => () => audio.current?.pause(), []);
	const stop = useCallback(() => {
		audio.current?.pause();
		setState(null);
	}, []);
	const play = useCallback(
		async (voice: string, rate: number) => {
			if (state?.voice === voice) return stop();
			audio.current?.pause();
			setState({ voice, status: "loading" });
			try {
				const path = await window.kroma.voiceSample(voice, rate);
				if (!path) throw new Error(t("This voice has no sample yet."));
				const el = new Audio(mediaUrl(path));
				audio.current = el;
				el.onended = () => setState((s) => (s?.voice === voice ? null : s));
				await el.play();
				setState({ voice, status: "playing" });
			} catch (err) {
				setState(null);
				useEditor.getState().showToast(t("Couldn't play the sample"), "error", err instanceof Error ? err.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, "") : String(err));
			}
		},
		[state, stop],
	);
	return { state, play };
}

type Player = ReturnType<typeof usePlayer>;

function PlaySample({ voice, rate, player }: { voice: string; rate: number; player: Player }) {
	const status = player.state?.voice === voice ? player.state.status : null;
	return (
		<Button variant="ghost" size="icon-xs" aria-label={status === "playing" ? t("Stop the sample") : t("Hear a sample")} title={status === "playing" ? t("Stop") : t("Hear a sample")} onClick={(e) => (e.stopPropagation(), void player.play(voice, rate))}>
			{status === "loading" ? <Loader2 className="animate-spin" /> : status === "playing" ? <Square className="fill-current" /> : <Play className="fill-current" />}
		</Button>
	);
}

/** Designs a template once into its saved sample (pitch-checked), then it can be played and used. */
function MakeSample({ name, onMade, disabled }: { name: string; onMade: () => void; disabled?: boolean }) {
	const [busy, setBusy] = useState(false);
	return (
		<Button
			variant="outline"
			size="icon-xs"
			aria-label={t("Make a sample of {name}", { name })}
			disabled={busy || disabled}
			title={disabled ? t("Start the voice engine to make samples") : t("Make a sample to hear (once, about a minute)")}
			onClick={async (e) => {
				e.stopPropagation();
				setBusy(true);
				const made = await runTask(`preset-${Date.now()}`, t(`Make "{name}" sample`, { name }), (id) => window.kroma.makePresetVoice(id, name), {
					kind: "voices",
					done: () => ({ tone: "success", title: t(`"{name}" sample is ready`, { name }), detail: t("Press ▶ to hear it.") }),
					failed: t(`Couldn't make the "{name}" sample`, { name }),
				});
				setBusy(false);
				if (made) onMade();
			}}
		>
			{busy ? <Loader2 className="animate-spin" /> : <Wand2 />}
		</Button>
	);
}

/** Make a cloned voice from a 5–20 s recording, with the speaker's consent. */
export function CloneDialog({ open, onOpenChange, onCloned }: { open: boolean; onOpenChange: (open: boolean) => void; onCloned: (voice: KvsVoice) => void }) {
	const [name, setName] = useState("");
	const [file, setFile] = useState<string | null>(null);
	const [recorded, setRecorded] = useState<{ path: string; transcript: string } | null>(null);
	const [mode, setMode] = useState<"record" | "file">("record");
	const [consent, setConsent] = useState(false);
	const cloning = useBusy("clone");

	useEffect(() => {
		if (open) {
			setName("");
			setFile(null);
			setRecorded(null);
			setConsent(false);
		}
	}, [open]);

	// A recording made here knows its text; a file is written down by the engine.
	const source = mode === "record" ? recorded : file ? { path: file, transcript: undefined } : null;

	const clone = async () => {
		if (!source) return;
		const voice = await runTask(`clone-${Date.now()}`, t("Clone voice"), (id) => window.kroma.cloneVoice(id, name, source.path, source.transcript), {
			kind: "voices",
			done: (v) => ({ tone: "success", title: t(`Voice "{name}" is ready`, { name: v.name }), action: { kind: "view", view: "voices" } }),
			failed: t(`Couldn't clone "{name}"`, { name }),
		});
		if (voice) {
			onCloned(voice);
			onOpenChange(false);
		}
	};

	return (
		<Dialog open={open} onOpenChange={(next) => !cloning && onOpenChange(next)}>
			<DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
				<DialogHeader>
					<DialogTitle>{t("Clone a voice")}</DialogTitle>
					<DialogDescription>{t("Record yourself reading a short text, or use 5–20 seconds of one person speaking clearly in Khmer, with no music.")}</DialogDescription>
				</DialogHeader>
				<div className="space-y-4">
					<div className="space-y-1.5">
						<Label htmlFor="clone-name">{t("Name")}</Label>
						<Input id="clone-name" placeholder={t("e.g. My voice")} value={name} onChange={(e) => setName(e.target.value)} />
					</div>
					<div className="space-y-2">
						<Segmented<"record" | "file">
							label={t("Recording")}
							equalWidth
							value={mode}
							options={[
								{ value: "record", label: t("Record now") },
								{ value: "file", label: t("Use a file") },
							]}
							onChange={setMode}
						/>
						{mode === "record" ? (
							<VoiceRecorder onChange={setRecorded} />
						) : (
							<Button variant="outline" className="w-full justify-start" onClick={() => void window.kroma.kvsPickRecording().then((p) => p && setFile(p))}>
								<FileAudio /> <span className="truncate">{file ? file.split("/").pop() : t("Choose an audio or video file…")}</span>
							</Button>
						)}
					</div>
					<label className="flex items-start gap-2.5 text-xs leading-relaxed">
						<Checkbox checked={consent} onCheckedChange={(v) => setConsent(v === true)} className="mt-0.5" />
						<span>{t("This is my voice, or I have the speaker's permission to clone it. I won't use it to pretend to be someone or to mislead people.")}</span>
					</label>
					<TaskProgress prefix="clone" />
				</div>
				<DialogFooter>
					<Button variant="outline" disabled={cloning} onClick={() => onOpenChange(false)}>
						{t("Cancel")}
					</Button>
					<Button disabled={!source || !consent || cloning} onClick={() => void clone()}>
						{cloning ? t("Cloning…") : t("Clone voice")}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
