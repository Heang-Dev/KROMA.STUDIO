import { memo, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Check, Copy, FileUp, Languages, Loader2, Plus, Replace, Search, Trash2 } from "lucide-react";
import { create } from "zustand";
import { hasWrongScript } from "@shared/languages";
import { translateCues } from "@/lib/actions";
import { Button } from "@/components/ui/button";
import type { CastMember, Cue } from "@shared/types";
import { languageOf } from "@shared/languages";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { castColor } from "@/lib/cast";
import { addCharacter, importSrt, setSpeaker } from "@/lib/actions";
import { cueAt, formatTime, totalDuration, uid } from "@/lib/timeline";
import { useLayout } from "@/state/layout";
import { useEditor } from "@/state/store";
import { FindReplace } from "./FindReplace";
import { ResizeHandle } from "./ResizeHandle";
import { Input } from "@/components/ui/input";
import { IconButton } from "./common";
import { EmptyState } from "@/components/empty/EmptyState";
import { Avatar } from "./Avatar";
import { cn } from "@/lib/utils";
import { t } from "@shared/i18n";
import { EmotionChip, SpeedBadge } from "./VoiceFit";
import { voicedSpeeds } from "@/lib/voicefit";
import { voiceOf } from "@/lib/actions";
import { isKvsVoice } from "@shared/types";

export function SubtitleList() {
	const cues = useEditor((s) => s.project.cues);
	const cast = useEditor((s) => s.project.voice?.cast);
	const language = useEditor((s) => s.project.language);
	const width = useLayout((s) => s.sizes.right);
	const active = useEditor((s) => cueAt(s.project.cues, s.time));
	const playing = useEditor((s) => s.playing);
	const selectedId = useEditor((s) => (s.selection?.kind === "cue" ? s.selection.id : null));
	const [query, setQuery] = useState("");
	const [replacing, setReplacing] = useState(false);
	const listRef = useRef<HTMLDivElement>(null);
	const translated = cues.filter((c) => c.text.trim()).length;
	// Lines whose translation mixes in another script (Chinese left in, Thai letters in Khmer).
	const languageCode = languageOf(language).code;
	const mixed = useMemo(() => new Set(cues.filter((c) => c.text.trim() && hasWrongScript(c.text, languageCode)).map((c) => c.id)), [cues, languageCode]);
	const fixing = useRetranslating((s) => s.ids.size > 0);
	// Each voiced line's speed-up, and whether its voice acts emotions (only the voice engine's voices do).
	const voiceSetup = useEditor((s) => s.project.voice);
	const clips = useEditor((s) => s.project.clips);
	const speeds = useMemo(() => voicedSpeeds(useEditor.getState().project), [cues, voiceSetup, clips]);
	const acting = useMemo(() => new Set(cues.filter((c) => isKvsVoice(voiceOf(useEditor.getState().project, c))).map((c) => c.id)), [cues, voiceSetup]);

	const visible = useMemo(() => {
		const q = query.trim().toLowerCase();
		return q ? cues.filter((c) => c.text.toLowerCase().includes(q) || c.source.toLowerCase().includes(q)) : cues;
	}, [cues, query]);

	// While playing, the list glides continuously toward the line being said (kept in the middle): a small step every
	// frame, never a jump. Scrolling it yourself pauses that for a moment.
	const touched = useRef(0);
	useEffect(() => {
		if (!playing) return;
		let frame = 0;
		const glide = () => {
			frame = requestAnimationFrame(glide);
			const list = listRef.current;
			if (!list || Date.now() - touched.current < 2500) return;
			const el = list.querySelector<HTMLElement>('[data-cue][aria-current="true"]');
			if (!el) return;
			// Like a teleprompter: through each line in step with how far it has played, so the list keeps moving
			// gently instead of hopping a row each time the line changes.
			const start = Number(el.dataset.start);
			const end = Number(el.dataset.end);
			const progress = end > start ? Math.min(1, Math.max(0, (useEditor.getState().time - start) / (end - start))) : 0.5;
			const target = Math.max(0, Math.min(list.scrollHeight - list.clientHeight, el.offsetTop + el.clientHeight * progress - list.clientHeight / 2));
			const gap = target - list.scrollTop;
			if (Math.abs(gap) < 0.5) return;
			list.scrollTop += Math.abs(gap) < 1.5 ? gap : gap * 0.2;
		};
		frame = requestAnimationFrame(glide);
		return () => cancelAnimationFrame(frame);
	}, [playing]);

	// Selecting a cue on the timeline scrolls it into view here.
	useEffect(() => {
		if (!selectedId) return;
		listRef.current?.querySelector<HTMLElement>(`[data-cue="${selectedId}"]`)?.scrollIntoView({ block: "nearest" });
	}, [selectedId]);

	const addLine = () => {
		const { time, update, select } = useEditor.getState();
		const id = uid();
		const end = Math.min(time + 2, totalDuration(useEditor.getState().project.clips));
		if (end - time < 0.3) return;
		update((p) => ({ ...p, cues: [...p.cues, { id, start: time, end, source: "", text: "" }] }));
		select({ kind: "cue", id });
	};

	return (
		<aside className="relative flex shrink-0 flex-col border-l border-border bg-card" style={{ width }}>
			<ResizeHandle panel="right" edge="left" label={t("Resize the subtitles panel")} />
			<header className="flex h-12 shrink-0 items-center justify-between gap-2 border-b border-border px-4">
				<div>
					<h2 className="text-[13px] font-semibold">{t("Subtitles")}</h2>
					<p className="text-[11px] text-muted-foreground">{cues.length ? t("{n} lines · {translated} in {language}", { n: cues.length, translated, language: t(languageOf(language).name) }) : t("None yet")}</p>
				</div>
				<div className="flex">
					<IconButton label={t("Import an .srt file")} onClick={() => void importSrt()}>
						<FileUp className="size-4" />
					</IconButton>
					<IconButton label={t("Find and replace")} onClick={() => setReplacing(true)} disabled={!cues.length}>
						<Replace className="size-4" />
					</IconButton>
					<IconButton label={t("Add a line at the playhead")} onClick={addLine}>
						<Plus className="size-4" />
					</IconButton>
				</div>
			</header>
			{cues.length > 0 && (
				<div className="relative border-b border-border px-3 py-2">
					<Search className="absolute top-1/2 left-5.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
					<Input className="pl-8" aria-label={t("Find in subtitles")} placeholder={t("Find in subtitles")} value={query} onChange={(e) => setQuery(e.target.value)} />
				</div>
			)}
			{mixed.size > 0 && (
				<div className="flex items-center gap-2 border-b border-orange-500/30 bg-orange-500/10 px-4 py-2 text-xs text-orange-600 dark:text-orange-400">
					<AlertTriangle className="size-3.5 shrink-0" />
					<span className="min-w-0 flex-1">{mixed.size === 1 ? t("1 line is mixed with another script") : t("{n} lines are mixed with another script", { n: mixed.size })}</span>
					<Button size="xs" variant="outline" className="shrink-0 border-orange-500/40" disabled={fixing} onClick={() => void retranslate([...mixed])}>
						{fixing ? <Loader2 className="animate-spin" /> : <Languages />} {t("Fix all")}
					</Button>
				</div>
			)}
			<div ref={listRef} className={`relative min-h-0 flex-1 overflow-y-auto ${playing ? "is-playing" : ""}`} onWheel={() => (touched.current = Date.now())} onPointerDown={() => (touched.current = Date.now())}>
				{visible.map((cue) => (
					<CueRow key={cue.id} cue={cue} cast={cast} active={cues[active]?.id === cue.id} selected={selectedId === cue.id} tempo={speeds[cue.id]} acts={acting.has(cue.id)} mixed={mixed.has(cue.id)} />
				))}
				{cues.length === 0 && <EmptyState compact fill={false} scene="subtitles" title={t("No subtitles yet")} description={t(`They appear here after "Make {language} subtitles". You can fix any line by typing in it.`, { language: t(languageOf(language).name) })} />}
			</div>
			<FindReplace open={replacing} onOpenChange={setReplacing} initial={query} />
		</aside>
	);
}

/** Lines being translated again, so their buttons show it and can't be pressed twice. */
const useRetranslating = create<{ ids: Set<string> }>(() => ({ ids: new Set() }));

/** Translates these lines again (Gemini or Claude, with Google Translate fixing any line that comes back mixed). */
async function retranslate(ids: string[]): Promise<void> {
	const busy = useRetranslating.getState().ids;
	const fresh = ids.filter((id) => !busy.has(id));
	if (!fresh.length) return;
	useRetranslating.setState({ ids: new Set([...busy, ...fresh]) });
	try {
		await translateCues(false, fresh);
	} finally {
		const left = new Set(useRetranslating.getState().ids);
		for (const id of fresh) left.delete(id);
		useRetranslating.setState({ ids: left });
	}
}

const CueRow = memo(function CueRow({ cue, cast, active, selected, tempo, acts = false, mixed = false }: { cue: Cue; cast?: CastMember[]; active: boolean; selected: boolean; tempo?: number; acts?: boolean; mixed?: boolean }) {
	const update = useEditor((s) => s.update);
	const busy = useRetranslating((s) => s.ids.has(cue.id));
	const [copied, setCopied] = useState(false);
	const copy = () => {
		void window.kroma.copyText(cue.text.trim() || cue.source).then(() => {
			setCopied(true);
			setTimeout(() => setCopied(false), 1200);
		});
	};
	// The quick actions show on hover, and stay on the selected line.
	const actionClass = "flex size-6 items-center justify-center rounded-sm text-muted-foreground hover:bg-foreground/5 hover:text-foreground";
	const actionsShown = selected || busy;
	const setText = (text: string) => update((p) => ({ ...p, cues: p.cues.map((c) => (c.id === cue.id ? { ...c, text } : c)) }), false);
	const focus = () => {
		const s = useEditor.getState();
		s.checkpoint();
		s.select({ kind: "cue", id: cue.id });
		if (!s.playing) s.seek(cue.start + 0.01);
	};

	const time = (
		<button
			type="button"
			className={`shrink-0 font-mono text-[11px] whitespace-nowrap tabular-nums hover:text-primary ${active ? "text-primary" : "text-muted-foreground"}`}
			onClick={focus}
			title={`${formatTime(cue.start, true)} → ${formatTime(cue.end, true)}`}
		>
			{formatTime(cue.start, true)} <span className="opacity-60">· {(cue.end - cue.start).toFixed(1)}s</span>
		</button>
	);

	return (
		<div
			data-cue={cue.id}
			data-start={cue.start}
			data-end={cue.end}
			className={`cue-row group relative border-b border-border/60 px-4 py-2 transition-[background-color,opacity] duration-300 [.is-playing_&]:opacity-55 [.is-playing_&]:hover:opacity-100 ${active ? "bg-primary/12 shadow-[inset_3px_0_0_var(--primary)] [.is-playing_&]:opacity-100" : ""} ${selected && !active ? "shadow-[inset_3px_0_0_color-mix(in_oklab,var(--primary)_50%,transparent)]" : ""}`}
			aria-current={active ? "true" : undefined}
		>
			{/* The header: who says it (with characters) and the chips on the left, the time on the right. On hover, or on the
			    selected line, the quick actions take the time's place: they never cover the text. */}
			<div className="flex h-6 min-w-0 items-center gap-1.5">
				{cast && cast.length > 0 && <SpeakerAvatar cue={cue} cast={cast} />}
				{cast && cast.length > 0 && <SpeakerName cue={cue} cast={cast} />}
				{!(cast && cast.length > 0) && time}
				{cue.text.trim() && cue.emotion && <EmotionChip cueId={cue.id} emotion={cue.emotion} acts={acts} />}
				<SpeedBadge tempo={tempo} />
				<span className="flex-1" />
				{cast && cast.length > 0 && <span className={actionsShown ? "hidden" : "group-hover:hidden"}>{time}</span>}
				<div className={cn("shrink-0 items-center gap-0.5", actionsShown ? "flex" : "hidden group-hover:flex")}>
					{cue.text.trim() && !cue.emotion && <EmotionChip cueId={cue.id} acts={acts} asAction />}
					{cue.source.trim() && (
						<button type="button" aria-label={t("Re-translate this line")} title={t("Re-translate this line")} className={actionClass} disabled={busy} onClick={() => void retranslate([cue.id])}>
							{busy ? <Loader2 className="size-3.5 animate-spin" /> : <Languages className="size-3.5" />}
						</button>
					)}
					{(cue.text.trim() || cue.source.trim()) && (
						<button type="button" aria-label={cue.text.trim() ? t("Copy the translation") : t("Copy the original")} title={cue.text.trim() ? t("Copy the translation") : t("Copy the original")} className={actionClass} onClick={copy}>
							{copied ? <Check className="size-3.5 text-success" /> : <Copy className="size-3.5" />}
						</button>
					)}
					<button type="button" aria-label={t("Delete line")} title={t("Delete line")} className={`${actionClass} hover:text-destructive`} onClick={() => update((p) => ({ ...p, cues: p.cues.filter((c) => c.id !== cue.id) }))}>
						<Trash2 className="size-3.5" />
					</button>
				</div>
			</div>
			{/* The words use the full width, from the left edge. */}
			<div className="mt-0.5">
			{mixed && (
				<div className="mb-1 flex items-center gap-1.5 text-[11px] text-orange-600 dark:text-orange-400">
					<span className="rounded-sm bg-orange-500/15 px-1.5 py-px font-medium">{t("Mixed script")}</span>
					<span className="min-w-0 flex-1 truncate text-muted-foreground">{t("Letters of another language are mixed in.")}</span>
					<button type="button" disabled={busy} className="shrink-0 font-medium underline-offset-2 hover:underline disabled:opacity-60" onClick={() => void retranslate([cue.id])}>
						{busy ? t("Fixing…") : t("Fix")}
					</button>
				</div>
			)}
			{cue.source && <p className="text-[12.5px] leading-snug text-muted-foreground select-text">{cue.source}</p>}
			<textarea
				rows={1}
				value={cue.text}
				placeholder={cue.source ? t("Not translated yet") : t("Type the translated line")}
				onFocus={focus}
				onChange={(e) => setText(e.target.value)}
				className="-mx-1.5 -mb-1 field-sizing-content w-[calc(100%+0.75rem)] resize-none rounded-md border border-transparent bg-transparent px-1.5 py-0.5 font-khmer text-[15px] leading-relaxed text-foreground placeholder:text-muted-foreground hover:border-border focus:border-primary focus:bg-background focus:outline-none"
			/>
			</div>
		</div>
	);
});

/** Who says the line, and the default voice for lines with no character. */
function useSpeaker(cue: Cue, cast: CastMember[]) {
	const defaultVoice = useEditor((s) => s.project.voice?.voice);
	const index = cast.findIndex((m) => m.name === cue.speaker);
	const member = index >= 0 ? cast[index] : undefined;
	return { index, member, name: member ? member.name : t("Default voice"), voice: member?.voice ?? defaultVoice, color: member ? castColor(index) : "#71717a" };
}

/** The speaker's picture; its menu picks another character. */
function SpeakerAvatar({ cue, cast }: { cue: Cue; cast: CastMember[] }) {
	const who = useSpeaker(cue, cast);
	return (
		<SpeakerMenu cue={cue} cast={cast}>
			<button type="button" className="shrink-0 rounded-[30%] outline-none transition-opacity hover:opacity-85 focus-visible:ring-[3px] focus-visible:ring-ring/50" aria-label={t("Who says this line: {name}", { name: who.name })} title={t("Who says this line: {name}", { name: who.name })}>
				<Avatar seed={who.name} color={who.color} voice={who.voice} className="size-6" />
			</button>
		</SpeakerMenu>
	);
}

/** The speaker's name in their colour, at the start of the line's header (also opens the menu). */
function SpeakerName({ cue, cast }: { cue: Cue; cast: CastMember[] }) {
	const who = useSpeaker(cue, cast);
	return (
		<SpeakerMenu cue={cue} cast={cast}>
			<button type="button" className="max-w-32 truncate rounded-sm text-[12px] font-medium outline-none hover:underline focus-visible:ring-[3px] focus-visible:ring-ring/50" style={{ color: who.member ? who.color : undefined }} title={t("Who says this line: {name}", { name: who.name })}>
				<span className={who.member ? "" : "text-muted-foreground"}>{who.name}</span>
			</button>
		</SpeakerMenu>
	);
}

/** Pick who says the line: a character, the default voice, or a new character. */
function SpeakerMenu({ cue, cast, children }: { cue: Cue; cast: CastMember[]; children: React.ReactNode }) {
	const defaultVoice = useEditor((s) => s.project.voice?.voice);
	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>{children}</DropdownMenuTrigger>
			<DropdownMenuContent align="start" className="min-w-48">
				{cast.map((m, i) => (
					<DropdownMenuItem key={m.name} onClick={() => setSpeaker(cue.id, m.name)}>
						<Avatar seed={m.name} color={castColor(i)} voice={m.voice} className="size-5" /> {m.name}
						{cue.speaker === m.name && <Check className="ml-auto size-3.5" />}
					</DropdownMenuItem>
				))}
				<DropdownMenuItem onClick={() => setSpeaker(cue.id, undefined)}>
					<Avatar seed={t("Default voice")} color="#71717a" voice={defaultVoice} className="size-5" /> {t("Default voice")}
					{!cast.some((m) => m.name === cue.speaker) && <Check className="ml-auto size-3.5" />}
				</DropdownMenuItem>
				<DropdownMenuSeparator />
				<DropdownMenuItem onClick={() => setSpeaker(cue.id, addCharacter())}>
					<Plus /> {t("New character…")}
				</DropdownMenuItem>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
