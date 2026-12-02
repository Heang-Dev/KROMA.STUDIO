import { useMemo, useState } from "react";
import { ChevronRight, Gauge, Loader2, Play, SmilePlus, Sparkles, Wand2 } from "lucide-react";
import { EMOTIONS, FAST_TEMPO, emotionInfo, formatTempo, speedLevel } from "@shared/voicefit";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import { findLineEmotions, fixLongLines, hearEmotion, lineSpeeds, setEmotion, stopHearing } from "@/lib/voicefit";
import { useEditor } from "@/state/store";
import { Card, Row, TaskProgress, useBusy } from "./common";
import { t } from "@shared/i18n";

/** How a line is said: a small chip on the line that opens the emotions (and a box for any other). */
export function EmotionChip({ cueId, emotion, acts, asAction = false }: { cueId: string; emotion?: string; acts: boolean; /** Just the icon, among a line's quick actions (to add one). */ asAction?: boolean }) {
	const [open, setOpen] = useState(false);
	const [custom, setCustom] = useState("");
	// The emotion being made to hear (▶), until it plays.
	const [hearing, setHearing] = useState<string | null>(null);
	const hear = async (value: string) => {
		setHearing(value);
		try {
			await hearEmotion(cueId, value === "neutral" ? undefined : value);
		} finally {
			setHearing(null);
		}
	};
	const known = emotionInfo(emotion);
	const name = emotion ? (known ? t(known.label) : emotion) : t("Neutral");
	const tip = acts
		? t("Emotion: {name}", { name })
		: t("Emotion: {name}. Microsoft's instant voices read every line the same way: choose a Designed or Cloned voice to hear it.", { name });
	const pick = (value: string | undefined) => {
		setEmotion([cueId], value);
		setOpen(false);
		setCustom("");
	};
	return (
		<Popover
			open={open}
			onOpenChange={(next) => {
				setOpen(next);
				if (!next) stopHearing();
			}}
		>
			<Tooltip>
				<TooltipTrigger asChild>
					<PopoverTrigger asChild>
						<button
							type="button"
							aria-label={tip}
							className={cn(
								asAction
									? "flex size-6 shrink-0 items-center justify-center rounded-sm text-muted-foreground hover:bg-foreground/5 hover:text-foreground"
									: "flex h-5 max-w-28 shrink-0 items-center gap-1 rounded-sm px-1 text-[11px] text-foreground hover:bg-accent",
								!asAction && !acts && "opacity-50",
							)}
						>
							{emotion && !asAction ? <span aria-hidden>{known?.emoji ?? "🎭"}</span> : <SmilePlus className="size-3.5" />}
							{emotion && !asAction && <span className={cn("truncate", !acts && "line-through decoration-muted-foreground/60")}>{name}</span>}
						</button>
					</PopoverTrigger>
				</TooltipTrigger>
				<TooltipContent className="max-w-64">{tip}</TooltipContent>
			</Tooltip>
			<PopoverContent align="start" className="w-64 p-2">
				<div className="grid grid-cols-3 gap-1" role="group" aria-label={t("Emotion")}>
					{EMOTIONS.map((e) => {
						const selected = (emotion ?? "neutral") === e.id;
						return (
							<div key={e.id} className="group/emo relative min-w-0">
								<button
									type="button"
									aria-pressed={selected}
									onClick={() => pick(e.id === "neutral" ? undefined : e.id)}
									className={cn("flex w-full min-w-0 flex-col items-center gap-0.5 rounded-md border px-1 py-1.5 text-[11px] leading-tight hover:bg-accent", selected ? "border-primary bg-primary/5" : "border-transparent")}
								>
									<span className="text-base leading-none" aria-hidden>
										{e.emoji}
									</span>
									<span className="w-full truncate text-center">{t(e.label)}</span>
								</button>
								{/* ▶ hears this line said that way before choosing (voice engine voices only). */}
								{acts && (
									<button
										type="button"
										aria-label={t("Hear this line {emotion}", { emotion: t(e.label).toLowerCase() })}
										title={t("Hear this line {emotion}", { emotion: t(e.label).toLowerCase() })}
										disabled={hearing !== null}
										onClick={() => void hear(e.id)}
										className={cn(
											"absolute top-0.5 right-0.5 flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm transition-opacity disabled:cursor-default",
											hearing === e.id ? "opacity-100" : "opacity-0 group-hover/emo:opacity-100 focus-visible:opacity-100",
										)}
									>
										{hearing === e.id ? <Loader2 className="size-3 animate-spin" /> : <Play className="size-2.5 fill-current" />}
									</button>
								)}
							</div>
						);
					})}
				</div>
				<form
					className="mt-2 flex gap-1.5 border-t pt-2"
					onSubmit={(ev) => {
						ev.preventDefault();
						if (custom.trim()) pick(custom);
					}}
				>
					<Input className="h-7 text-xs" aria-label={t("Other emotion")} placeholder={t("Other, e.g. sarcastic")} value={custom} onChange={(ev) => setCustom(ev.target.value)} />
					<Button type="submit" size="xs" variant="outline" disabled={!custom.trim()}>
						{t("Use")}
					</Button>
				</form>
				{acts && <p className="mt-2 text-[11px] leading-snug text-muted-foreground">{t("Point at an emotion and press ▶ to hear this line said that way.")}</p>}
				{!acts && <p className="mt-2 text-[11px] leading-snug text-muted-foreground">{t("This line's voice is an instant voice: it ignores emotions. Designed and Cloned voices act them.")}</p>}
			</PopoverContent>
		</Popover>
	);
}

/** A voiced line's speed-up, e.g. "1.35×": amber when it sounds rushed, red at the limit. */
export function SpeedBadge({ tempo }: { tempo?: number }) {
	if (tempo === undefined || tempo < 1.005) return null;
	const level = speedLevel(tempo);
	const tip =
		level === "limit"
			? t("Sped up {speed} to fit its time: the most Kroma speeds up a line. Shorten it (Voice → Fix long lines).", { speed: formatTempo(tempo) })
			: level === "fast"
				? t("Sped up {speed} to fit its time: it may sound rushed. Shorten it (Voice → Fix long lines).", { speed: formatTempo(tempo) })
				: t("Sped up {speed} to fit its time.", { speed: formatTempo(tempo) });
	return (
		<Tooltip>
			<TooltipTrigger asChild>
				<span
					className={cn(
						"flex h-5 shrink-0 items-center rounded-sm px-1 font-mono text-[10.5px] tabular-nums",
						level === "limit" ? "bg-destructive/10 text-destructive" : level === "fast" ? "bg-warning/10 text-warning" : "text-muted-foreground",
					)}
					aria-label={tip}
				>
					{formatTempo(tempo)}
				</span>
			</TooltipTrigger>
			<TooltipContent className="max-w-64">{tip}</TooltipContent>
		</Tooltip>
	);
}

/** Voice panel: lines that run too fast (and the fix), and the emotions. */
export function VoiceFitSection() {
	const cues = useEditor((s) => s.project.cues);
	const voice = useEditor((s) => s.project.voice);
	const clips = useEditor((s) => s.project.clips);
	const language = useEditor((s) => s.project.language);
	const busy = useBusy("voicefit");
	const speeds = useMemo(() => lineSpeeds(useEditor.getState().project), [cues, voice, clips, language]);
	if (!speeds.length) return null;
	const long = speeds.filter((l) => l.tempo > FAST_TEMPO + 0.005);
	const voicedLong = long.filter((l) => !l.estimated).length;
	const fastest = Math.max(...speeds.filter((l) => !l.estimated).map((l) => l.tempo), 1);
	const withEmotion = cues.filter((c) => c.emotion && c.text.trim()).length;
	// Folded away until wanted (it stays open while it's working); its heading says if something needs attention.
	const summary = long.length ? (long.length === 1 ? t("1 line too fast") : t("{n} lines too fast", { n: long.length })) : t("Every line fits its time");
	return (
		<details className="group px-4 py-3" open={busy || undefined}>
			<summary className="flex cursor-pointer list-none items-center gap-2 rounded-md px-0.5 py-1 text-[13px] font-semibold select-none [&::-webkit-details-marker]:hidden">
				<ChevronRight className="size-3.5 text-muted-foreground transition-transform group-open:rotate-90" />
				{t("Fine-tune: timing and emotion")}
				<span className={`ml-auto text-[11px] font-normal ${long.length ? "text-warning" : "text-muted-foreground"}`}>{summary}</span>
			</summary>
			<div className="space-y-3 pt-2">
			<p className="text-xs leading-relaxed text-muted-foreground">{t("Lines too long for their time are sped up. Shorten them so they sound natural, and choose how each line is said.")}</p>
			<Card>
				<Row
					stack
					label={
						<span className="flex items-center gap-1.5">
							<Gauge className="size-3.5 text-muted-foreground" /> {t("Lines that run fast")}
						</span>
					}
					description={
						long.length
							? `${long.length === 1 ? t("1 line needs more than {speed} speed-up.", { speed: formatTempo(FAST_TEMPO) }) : t("{n} lines need more than {speed} speed-up.", { n: long.length, speed: formatTempo(FAST_TEMPO) })}${long.length > voicedLong ? ` ${t("{n} of them are estimated from their length (not voiced yet).", { n: long.length - voicedLong })}` : ""}`
							: t("Every line fits its time.")
					}
					control={
						<div className="space-y-2">
							{fastest > 1.005 && <p className="text-xs text-muted-foreground">{t("Fastest voiced line: {speed}", { speed: formatTempo(fastest) })}</p>}
							<Button variant="outline" size="sm" className="h-auto min-h-control w-full whitespace-normal py-1.5 leading-snug" disabled={!long.length || busy} onClick={() => void fixLongLines()}>
								<Wand2 /> {long.length === 1 ? t("Fix 1 long line") : long.length ? t("Fix {n} long lines", { n: long.length }) : t("Fix long lines")}
							</Button>
						</div>
					}
				/>
				<Row
					stack
					label={t("Emotions")}
					description={
						withEmotion
							? t("{n} lines have an emotion. Change one from the chip on the line in the subtitle list. Only Designed and Cloned voices act them.", { n: withEmotion })
							: t("Choose a line's emotion from the chip on the line in the subtitle list. Only Designed and Cloned voices act them.")
					}
					control={
						<Button variant="outline" size="sm" className="h-auto min-h-control w-full whitespace-normal py-1.5 leading-snug" disabled={busy} onClick={() => void findLineEmotions()}>
							<Sparkles /> {t("Find emotions")}
						</Button>
					}
				/>
			</Card>
			<TaskProgress prefix="voicefit" />
			</div>
		</details>
	);
}
