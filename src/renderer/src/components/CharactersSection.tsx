import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Avatar } from "./Avatar";
import { Info, Loader2, Plus, Trash2, Users } from "lucide-react";
import { languageOf } from "@shared/languages";
import { KVS_TEMPLATES, type KvsVoice, groupTemplates } from "@shared/types";
import { Button } from "@/components/ui/button";
import { addCharacter, findCharacters, removeCharacter, renameCharacter, setCharacterVoice, voiceSettings } from "@/lib/actions";
import { castColor } from "@/lib/cast";
import { useEditor } from "@/state/store";
import { SearchSelect, type SearchSelectOption } from "./SearchSelect";
import { Card, Section, TaskProgress, useBusy } from "./common";
import { t } from "@shared/i18n";

// Characters: who speaks in the video, and the voice for each. The subtitles say who says each line.

export function CharactersSection({ clones, sample }: { clones: KvsVoice[]; sample: (voice: string) => React.ReactNode }) {
	const project = useEditor((s) => s.project);
	const cast = voiceSettings(project).cast ?? [];
	const busy = useBusy("characters");
	const hasLines = project.cues.some((c) => (c.source || c.text).trim());
	const count = (name: string) => project.cues.filter((c) => c.speaker === name).length;
	const unassigned = project.cues.filter((c) => c.text.trim() && !cast.some((m) => m.name === c.speaker)).length;

	return (
		<Section
			title={t("Characters")}
			hint={
				cast.length
					? t("Each character speaks with their own voice. To change who says a line, click the coloured name on that line in the subtitles.")
					: t("Optional: a different voice for each person who speaks.")
			}
		>
			<div className="grid grid-cols-1 gap-1.5 @[17rem]:grid-cols-2">
				<Button variant="outline" size="sm" disabled={!hasLines || busy} onClick={() => void findCharacters()}>
					{busy ? <Loader2 className="animate-spin" /> : <Users />} {cast.length ? t("Find again") : t("Find characters")}
				</Button>
				<Button variant="outline" size="sm" disabled={!hasLines || busy} onClick={() => addCharacter()}>
					<Plus /> {t("Add manually")}
				</Button>
			</div>
			<TaskProgress prefix="characters" />
			{!hasLines && <p className="text-xs text-muted-foreground">{t("Make the subtitles first.")}</p>}
			{cast.length > 0 && (
				<Card className="px-0">
					{cast.map((m, i) => (
						<div key={m.name} className="flex gap-3 px-3 py-2.5">
							{/* As tall as the name row and the voice together (1.5rem + the gap + a control): no empty corner. */}
							<Avatar seed={m.name} color={castColor(i)} voice={m.voice} editable title={m.name} className="size-[calc(1.5rem+0.375rem+var(--spacing-control))]" />
							<div className="min-w-0 flex-1 space-y-1.5">
							<div className="flex h-6 items-center gap-2">
								<input
									defaultValue={m.name}
									key={m.name}
									aria-label={t("Character name")}
									title={m.name}
									onBlur={(e) => renameCharacter(m.name, e.target.value)}
									onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
									className="-ml-1 min-w-0 flex-1 truncate rounded-sm border border-transparent bg-transparent px-1 py-0.5 text-[13px] font-medium hover:border-border focus:border-ring focus:outline-none"
								/>
								{m.description && (
									<Tooltip>
										<TooltipTrigger asChild>
											<button type="button" className="-ml-1 flex size-5 shrink-0 items-center justify-center rounded-sm text-muted-foreground/70 outline-none hover:text-foreground focus-visible:ring-[3px] focus-visible:ring-ring/50" aria-label={t("About {name}", { name: m.name })}>
												<Info className="size-3.5" />
											</button>
										</TooltipTrigger>
										<TooltipContent side="top" className="max-w-60 text-xs leading-snug">
											{m.description}
										</TooltipContent>
									</Tooltip>
								)}
								<span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">{t("{n} lines", { n: count(m.name) })}</span>
								<Button variant="ghost" size="icon-xs" className="-mr-1" aria-label={t("Remove {name}", { name: m.name })} title={t("Remove (their lines use the default voice)")} onClick={() => removeCharacter(m.name)}>
									<Trash2 />
								</Button>
							</div>
							<div className="space-y-1.5">
								{count(m.name) === 0 && <p className="text-[11px] leading-snug text-warning">{t("No lines yet: click the coloured name on a line in the subtitles and choose {name}.", { name: m.name })}</p>}
								<div className="flex items-center gap-1">
									<VoiceSelect value={m.voice} clones={clones} onChange={(v) => setCharacterVoice(m.name, v)} label={t("Voice for {name}", { name: m.name })} preview={sample} />
									{sample(m.voice)}
								</div>
							</div>
						</div>
						</div>
					))}
				</Card>
			)}
			{cast.length > 0 && unassigned > 0 && <p className="text-xs text-muted-foreground">{t("{n} lines have no character: the default voice speaks them.", { n: unassigned })}</p>}
		</Section>
	);
}

export function VoiceSelect({ value, clones, onChange, label, preview }: { value: string; clones: KvsVoice[]; onChange: (v: string) => void; label: string; preview?: (voice: string) => React.ReactNode }) {
	const lang = languageOf(useEditor((s) => s.project.language));
	return <SearchSelect label={label} value={value} onChange={onChange} options={voiceChoices(clones, lang)} searchPlaceholder={t("Find a voice (king, girl, narrator…)")} className="min-w-0 flex-1" trailing={preview} />;
}

/** Every voice to pick from, grouped: your cloned voices, the preset groups (with what each sounds like), instant voices. */
export function voiceChoices(clones: KvsVoice[], lang: ReturnType<typeof languageOf>, templates: { name: string; description: string }[] = KVS_TEMPLATES): SearchSelectOption[] {
	return [
		...clones.map((c) => ({ value: `kvs-clone:${c.id}`, label: c.name, description: t("Your cloned voice"), group: t("Your voices"), leading: <Avatar seed={c.name} voice={`kvs-clone:${c.id}`} className="size-5" /> })),
		...groupTemplates(templates).flatMap((g) => g.items.map((tpl) => ({ value: `kvs-design:${tpl.name}`, label: t(tpl.name), description: t(tpl.description), group: t(g.title), leading: <Avatar seed={tpl.name} voice={`kvs-design:${tpl.name}`} className="size-5" /> }))),
		...lang.voices.map((v) => ({ value: v.id, label: v.label, description: t("Instant · ready in seconds"), group: t("Instant · {language}", { language: t(lang.name) }), leading: <Avatar seed={v.label} voice={v.id} className="size-5" /> })),
	];
}
