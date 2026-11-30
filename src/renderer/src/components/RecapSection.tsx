import { useEffect, useState } from "react";
import { BookOpenText, Settings, Sparkles } from "lucide-react";
import { languageOf } from "@shared/languages";
import { DEFAULT_FRAME_EVERY, RECAP_FRAME_CHOICES, RECAP_TONES, type RecapTone, defaultNarrator, frameTimes } from "@shared/recap";
import { KVS_TEMPLATES, type KvsVoice } from "@shared/types";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { writeRecapNarration } from "@/lib/recap";
import { totalDuration } from "@/lib/timeline";
import { useEditor } from "@/state/store";
import { VoiceSelect } from "./CharactersSection";
import { AppSelect, Card, ChoiceTiles, Row, Section, Segmented, SliderField, TaskProgress, useBusy } from "./common";
import { t } from "@shared/i18n";

// Recap narration (សម្រាយរឿង), in the Translate panel: one narrator retells the video, timed to the picture.

export function RecapSection() {
	const hasVideo = useEditor((s) => s.project.clips.length > 0);
	const language = t(languageOf(useEditor((s) => s.project.language)).name);
	const busy = useBusy("recap");
	const [open, setOpen] = useState(false);
	return (
		<Section title={t("Recap narration")} hint={t("Turns the video into a story recap: Kroma watches it, reads the subtitles and writes a {language} narration for one narrator, timed to the picture.", { language })}>
			<Button variant="outline" className="h-auto min-h-control w-full whitespace-normal py-2 leading-snug" disabled={!hasVideo || busy} onClick={() => setOpen(true)}>
				<BookOpenText /> {t("Write a recap…")}
			</Button>
			{!hasVideo && <p className="text-xs text-muted-foreground">{t("Add a video to the timeline first.")}</p>}
			<TaskProgress prefix="recap" />
			{open && <RecapDialog open={open} onOpenChange={setOpen} />}
		</Section>
	);
}

function RecapDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
	const project = useEditor((s) => s.project);
	const lang = languageOf(project.language);
	const [clones, setClones] = useState<KvsVoice[]>([]);
	const [hasAI, setHasAI] = useState(true);
	const [tone, setTone] = useState<RecapTone>("dramatic");
	const [nonstop, setNonstop] = useState(true);
	const [frameEvery, setFrameEvery] = useState(DEFAULT_FRAME_EVERY);
	const [narrator, setNarrator] = useState(() => defaultNarrator(project.language, KVS_TEMPLATES));
	const [originalVolume, setOriginalVolume] = useState(0.15);
	const [removeVoices, setRemoveVoices] = useState(true);

	useEffect(() => {
		void window.kroma.kvsVoices().then((v) => setClones(v.filter((x) => !x.preset)));
		void window.kroma.getSettings().then((s) => setHasAI(s.hasGeminiKey || s.hasAnthropicKey));
	}, []);

	const duration = totalDuration(project.clips);
	const lines = project.cues.filter((c) => (c.source || c.text).trim()).length;
	const frames = frameTimes(0, duration, frameEvery).length;
	const chooseMode = (next: boolean) => {
		setNonstop(next);
		// Nonstop narration covers the dialogue; between the dialogue the original voices stay.
		setOriginalVolume(next ? 0.15 : 0.6);
		setRemoveVoices(next);
	};
	const start = () => {
		onOpenChange(false);
		void writeRecapNarration({ tone, nonstop, frameEvery, language: lang.code, narrator, originalVolume, removeVoices });
	};

	return (
		<Dialog open={open} onOpenChange={onOpenChange}>
			<DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
				<DialogHeader>
					<DialogTitle>{t("Recap narration")}</DialogTitle>
					<DialogDescription>{t("Kroma looks at the video and reads its subtitles, then writes what a narrator says in {language}, timed to the picture. The narration replaces the subtitles; undo brings them back.", { language: t(lang.name) })}</DialogDescription>
				</DialogHeader>
				<div className="@container space-y-4">
					<div className="space-y-2">
						<p className="text-[13px]">{t("Tone")}</p>
						<ChoiceTiles<RecapTone> label={t("Tone")} value={tone} onChange={setTone} options={RECAP_TONES.map((o) => ({ value: o.value, label: t(o.label), description: `${t(o.description)} · “${o.example}”` }))} />
					</div>
					<div className="space-y-2">
						<p className="text-[13px]">{t("Narration")}</p>
						<Segmented<"nonstop" | "gaps">
							equalWidth
							label={t("Narration")}
							value={nonstop ? "nonstop" : "gaps"}
							options={[
								{ value: "nonstop", label: t("Nonstop") },
								{ value: "gaps", label: t("Between the dialogue") },
							]}
							onChange={(v) => chooseMode(v === "nonstop")}
						/>
						<p className="text-xs leading-relaxed text-muted-foreground">{nonstop ? t("The narrator tells the whole story from start to end, over the original dialogue.") : t("The narrator only speaks where nobody talks in the video; the dialogue plays as it is.")}</p>
					</div>
					<Card>
						<Row
							label={t("Look at the video every")}
							description={t("{frames} pictures and {lines} subtitle lines go to the AI. More pictures follow the action better but take longer.", { frames, lines })}
							control={<AppSelect label={t("Look at the video every")} className="w-24" value={String(frameEvery)} options={RECAP_FRAME_CHOICES.map((n) => ({ value: String(n), label: t("{n} s", { n }) }))} onChange={(v) => setFrameEvery(Number(v))} />}
						/>
						<Row stack label={t("Narrator voice")} control={<VoiceSelect value={narrator} clones={clones} onChange={setNarrator} label={t("Narrator voice")} />} />
						<label className="flex items-start gap-2.5 py-3 text-[13px] leading-relaxed">
							<Checkbox checked={removeVoices} onCheckedChange={(v) => setRemoveVoices(v === true)} className="mt-0.5" />
							<span>
								{t("Remove the original voices")}
								<span className="block text-xs text-muted-foreground">{t("Keeps the music and sound effects under the narrator.")}</span>
							</span>
						</label>
						{!removeVoices && <SliderField label={t("Original sound")} value={originalVolume} min={0} max={1} step={0.05} format={(v) => `${Math.round(v * 100)}%`} onChange={setOriginalVolume} />}
					</Card>
					{!hasAI && (
						<div className="flex items-start justify-between gap-3 rounded-lg border border-destructive/30 bg-destructive/10 p-2.5 text-xs leading-relaxed text-destructive">
							<span>{t("Writing a recap needs Gemini or Claude: add a key in Settings → Translation.")}</span>
							<Button
								variant="outline"
								size="xs"
								onClick={() => {
									onOpenChange(false);
									useEditor.getState().openSettings("translation");
								}}
							>
								<Settings /> {t("Settings")}
							</Button>
						</div>
					)}
				</div>
				<DialogFooter>
					<Button variant="outline" onClick={() => onOpenChange(false)}>
						{t("Cancel")}
					</Button>
					<Button disabled={!hasAI} onClick={start}>
						<Sparkles /> {t("Write the recap")}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
