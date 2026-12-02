import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ChevronFirst, Clapperboard, FastForward, Pause, Play, Repeat1, Rewind, RotateCcw, SkipBack, SkipForward, Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuCheckboxItem, DropdownMenuContent, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { SPEEDS, keepLooping, replayLine, stepLine, toggleLoop, usePlayback } from "@/lib/playback";
import { ASPECT_SIZE, clipSpeed } from "@shared/types";
import { planVoice } from "@shared/voice";
import { shownCues, speechTimes, voiceCues, voiceSettings } from "@/lib/actions";
import { captionWords, drawCue, ensureFonts } from "@/lib/subtitleRender";
import { motionAt, wordShares } from "@shared/captionMotion";
import { type PlacedClip, cueAt, formatTime, mediaTimeAt, parseTime, placeClips, timelineTimeAt, totalDuration } from "@/lib/timeline";
import { languageOf } from "@shared/languages";
import { useEditor } from "@/state/store";
import { ObjectLayer } from "./ObjectLayer";
import { IconButton } from "./common";

export { mediaUrl } from "@shared/media";
import { mediaUrl } from "@shared/media";
import { type Sponsor, brandParts, sponsorTime } from "@shared/brand";
import { BrandOverlay, type BrandQueue } from "./BrandOverlay";
import { EmptyIllustration } from "@/components/empty/EmptyState";
import { t } from "@shared/i18n";

export function Preview() {
	const project = useEditor((s) => s.project);
	const seekVersion = useEditor((s) => s.seekVersion);
	const playing = useEditor((s) => s.playing);
	const videoRef = useRef<HTMLVideoElement>(null);
	const bgRef = useRef<HTMLCanvasElement>(null);
	const areaRef = useRef<HTMLDivElement>(null);
	const current = useRef<PlacedClip | null>(null);
	// The clip playing now (its reframing changes how the picture is shown).
	const [shownClip, setShownClip] = useState<string | null>(null);
	const switching = useRef(false);
	const [box, setBox] = useState({ width: 0, height: 0 });
	// "With brand": the intro, sponsors and outro playing over the player (BrandOverlay), with the video paused.
	const [brandQueue, setBrandQueue] = useState<BrandQueue | null>(null);
	const brandRef = useRef<BrandQueue | null>(null);
	const showBrand = useCallback((clips: BrandQueue["clips"], after: () => void) => {
		if (!clips.length) return after();
		videoRef.current?.pause();
		const queue: BrandQueue = {
			clips,
			onDone: () => {
				brandRef.current = null;
				setBrandQueue(null);
				after();
			},
		};
		brandRef.current = queue;
		setBrandQueue(queue);
	}, []);

	const output = ASPECT_SIZE[project.aspect];
	const placed = placeClips(project.clips);
	const total = totalDuration(project.clips);

	// Fit the output frame into the available area.
	useLayoutEffect(() => {
		const el = areaRef.current;
		if (!el) return;
		const observer = new ResizeObserver(([entry]) => {
			const { width, height } = entry.contentRect;
			const scale = Math.min(width / output.width, height / output.height);
			setBox({ width: Math.floor(output.width * scale), height: Math.floor(output.height * scale) });
		});
		observer.observe(el);
		return () => observer.disconnect();
	}, [output.width, output.height]);

	const drawBackground = useCallback(() => {
		const video = videoRef.current;
		const canvas = bgRef.current;
		if (!video || !canvas || project.fit !== "blur" || video.readyState < 2) return;
		const ctx = canvas.getContext("2d")!;
		const scale = Math.max(canvas.width / video.videoWidth, canvas.height / video.videoHeight);
		const w = video.videoWidth * scale;
		const h = video.videoHeight * scale;
		ctx.drawImage(video, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
	}, [project.fit]);

	// Switching format or fit makes a fresh background canvas: paint it from the current frame.
	useEffect(() => {
		const frame = requestAnimationFrame(drawBackground);
		return () => cancelAnimationFrame(frame);
	}, [drawBackground, project.aspect, box.width, box.height]);

	/** Points the video element at timeline time t. */
	const loadAt = useCallback(
		(t: number, play: boolean) => {
			const video = videoRef.current;
			if (!video) return;
			const clips = placeClips(useEditor.getState().project.clips);
			const clip = clips.find((c) => t >= c.start && t < c.end) ?? clips[clips.length - 1];
			if (!clip) {
				video.removeAttribute("src");
				video.load();
				current.current = null;
				return;
			}
			const media = useEditor.getState().project.media.find((m) => m.id === clip.mediaId);
			if (!media) return;
			const src = mediaUrl(media.path);
			const target = mediaTimeAt(clip, Math.max(clip.start, Math.min(t, clip.end)));
			current.current = clip;
			setShownClip(clip.id);
			const start = () => {
				video.currentTime = target;
				// The clip's own speed too (the voice-free sound and the voice follow it: dataset.speed).
				video.dataset.speed = String(clipSpeed(clip));
				video.playbackRate = usePlayback.getState().rate * clipSpeed(clip);
				// A start cut short by a pause (the brand preview taking over, a quick seek) isn't a failure.
				if (play) void video.play().catch((err: unknown) => err instanceof DOMException && err.name === "AbortError" ? undefined : useEditor.getState().setPlaying(false));
			};
			if (video.dataset.src !== src) {
				switching.current = true;
				video.dataset.src = src;
				video.src = src;
				video.addEventListener(
					"loadedmetadata",
					() => {
						start();
						switching.current = false;
					},
					{ once: true },
				);
			} else start();
		},
		[],
	);

	// User seeks and timeline edits move the video.
	useEffect(() => {
		loadAt(useEditor.getState().time, useEditor.getState().playing);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [seekVersion, project.clips, loadAt]);

	// Playback loop: follow the video, hop to the next clip at each clip's end.
	useEffect(() => {
		const video = videoRef.current;
		if (!video) return;
		if (!playing) {
			video.pause();
			// Pausing stops a brand clip too.
			brandRef.current = null;
			setBrandQueue(null);
			return;
		}
		const state = useEditor.getState();
		const t0 = state.time >= total - 0.05 ? 0 : state.time;
		if (t0 !== state.time) state.setTime(0);

		// With brand: what plays before the video (from the start), where middle sponsors stop it, and what comes after.
		const withBrand = usePlayback.getState().withBrand;
		const { intro, outro, sponsors } = withBrand ? brandParts(state.project.brand) : { intro: undefined, outro: undefined, sponsors: [] };
		const label = (s: Sponsor) => t("Sponsor {n}", { n: sponsors.indexOf(s) + 1 });
		const before = t0 < 0.05 ? [...(intro ? [{ clip: intro, label: t("Intro") }] : []), ...sponsors.filter((s) => s.place === "start").map((s) => ({ clip: s.clip, label: label(s) }))] : [];
		const after = [...sponsors.filter((s) => s.place === "end").map((s) => ({ clip: s.clip, label: label(s) })), ...(outro ? [{ clip: outro, label: t("Outro") }] : [])];
		const middle = sponsors
			.filter((s) => s.place === "middle")
			.map((s) => ({ s, at: sponsorTime(s, state.project.cues, total) }))
			.filter((m) => m.at > t0 + 0.05);
		const shown = new Set<string>();
		showBrand(before, () => loadAt(t0, true));

		let frame = 0;
		const tick = () => {
			frame = requestAnimationFrame(tick);
			const clip = current.current;
			if (brandRef.current || !clip || switching.current || video.seeking) return;
			const clips = placeClips(useEditor.getState().project.clips);
			if (video.currentTime >= clip.out - 0.03 || video.ended) {
				const next = clips[clips.findIndex((c) => c.id === clip.id) + 1];
				if (!next) {
					useEditor.getState().setTime(clip.end);
					showBrand(after.splice(0), () => useEditor.getState().setPlaying(false));
					return;
				}
				if (next.mediaId === clip.mediaId && Math.abs(next.in - clip.out) < 0.05 && clipSpeed(next) === clipSpeed(clip) && JSON.stringify(next.frame) === JSON.stringify(clip.frame)) current.current = next;
				else loadAt(next.start, true);
				return;
			}
			const now = timelineTimeAt(clip, video.currentTime);
			if (keepLooping(now)) return;
			// A sponsor in the middle: the video stops there, the sponsor plays, then the video carries on.
			const due = middle.find((m) => !shown.has(m.s.id) && now >= m.at);
			if (due) {
				shown.add(due.s.id);
				useEditor.getState().setTime(due.at);
				showBrand([{ clip: due.s.clip, label: label(due.s) }], () => loadAt(due.at, true));
				return;
			}
			useEditor.getState().setTime(now);
			drawBackground();
		};
		frame = requestAnimationFrame(tick);
		return () => cancelAnimationFrame(frame);
	}, [playing, loadAt, drawBackground, total, showBrand]);

	const togglePlay = () => total > 0 && useEditor.getState().setPlaying(!useEditor.getState().playing);

	// Where the picture sits: the whole frame when cropped to fill, else the video's own shape inside it.
	const playingClip = project.clips.find((c) => c.id === shownClip) ?? project.clips[0];
	const frame = playingClip?.frame;
	const media = project.media.find((m) => m.id === playingClip?.mediaId);
	const videoBox = (() => {
		if (project.fit === "fill" || !media?.width || !media.height || !box.width) return { left: 0, top: 0, width: box.width, height: box.height };
		const scale = Math.min(box.width / media.width, box.height / media.height);
		const w = media.width * scale;
		const h = media.height * scale;
		return { left: (box.width - w) / 2, top: (box.height - h) / 2, width: w, height: h };
	})();

	return (
		<div className="flex min-h-0 flex-1 flex-col">
			<div ref={areaRef} className="relative flex min-h-0 flex-1 items-center justify-center p-4">
				{placed.length === 0 ? (
					<EmptyState />
				) : (
					<div data-preview-frame className="relative overflow-hidden bg-black ring-1 ring-border" style={{ width: box.width, height: box.height }} onClick={togglePlay}>
						{project.fit === "blur" && (
							<canvas ref={bgRef} width={64} height={Math.round((64 * output.height) / output.width)} className="absolute inset-0 size-full scale-110 blur-xl brightness-75" />
						)}
						{/* The picture, in its own frame: a reframed clip zooms in around the part you chose, inside it. */}
						<div className="absolute overflow-hidden" style={videoBox}>
							<video
								ref={videoRef}
								className="absolute inset-0 size-full"
								style={{
									objectFit: project.fit === "fill" ? "cover" : "contain",
									objectPosition: frame ? `${((frame.x + 1) / 2) * 100}% ${((frame.y + 1) / 2) * 100}%` : undefined,
									transform: frame && frame.zoom > 1 ? `scale(${frame.zoom})` : undefined,
									transformOrigin: frame ? `${((frame.x + 1) / 2) * 100}% ${((frame.y + 1) / 2) * 100}%` : undefined,
								}}
								playsInline
								onSeeked={drawBackground}
								onLoadedData={drawBackground}
							/>
						</div>
						<ObjectLayer width={box.width} height={box.height} />
						<SubtitleCanvas width={box.width} height={box.height} />
						<VoicePlayer videoRef={videoRef} />
						{brandQueue && <BrandOverlay queue={brandQueue} width={box.width} height={box.height} />}
					</div>
				)}
			</div>
			<Transport total={total} playing={playing} onToggle={togglePlay} />
		</div>
	);
}

function SubtitleCanvas({ width, height }: { width: number; height: number }) {
	const ref = useRef<HTMLCanvasElement>(null);
	const subtitlesOff = usePlayback((s) => s.subtitlesOff);
	const time = useEditor((s) => s.time);
	const project = useEditor((s) => s.project);
	const style = project.style;
	const aspect = project.aspect;
	// The lines as they're shown (following the voice-over when it's on).
	const cues = useMemo(() => shownCues(project), [project]);
	const index = cueAt(cues, time);
	const cue = index >= 0 ? cues[index] : null;
	// Draw again once the subtitle fonts have loaded (a style's font may not be in use anywhere yet).
	const [fontsReady, setFontsReady] = useState(false);
	useEffect(() => {
		void ensureFonts().then(() => setFontsReady(true));
	}, []);

	// An animated caption changes while it's on screen: work out the moment (rounded, so it redraws only when it shows).
	const output = ASPECT_SIZE[aspect];
	const shares = useMemo(() => (cue && style.animation && style.animation !== "none" ? wordShares(captionWords(cue, style, output)) : []), [cue, style, output]);
	// With a voice-over, the words follow the voice line itself (when it starts, how fast it plays, when it ends). A line
	// already shown for exactly its voice's time needs nothing more.
	const speech = useMemo(() => (style.animation && style.animation !== "none" ? speechTimes(project) : new Map<string, { start: number; end: number }>()), [project, style.animation]);
	const said = cue && !cue.following ? speech.get(cue.id) : undefined;
	const motion = cue ? motionAt(style.animation, shares, cue.end - cue.start, time - cue.start, said && { start: said.start - cue.start, end: said.end - cue.start }) : undefined;
	const motionKey = motion ? `${motion.word ?? ""}:${motion.enter === undefined ? "" : Math.round(motion.enter * 20)}` : "";

	useEffect(() => {
		const canvas = ref.current;
		if (!canvas) return;
		const dpr = window.devicePixelRatio || 1;
		canvas.width = Math.round(width * dpr);
		canvas.height = Math.round(height * dpr);
		const ctx = canvas.getContext("2d")!;
		ctx.clearRect(0, 0, canvas.width, canvas.height);
		if (!cue || subtitlesOff) return;
		ctx.scale(canvas.width / output.width, canvas.height / output.height);
		drawCue(ctx, cue, style, output, motion);
		// motion is read through motionKey (it changes only when what's drawn changes).
	}, [cue, style, output, width, height, fontsReady, motionKey, subtitlesOff]);

	return <canvas ref={ref} className="pointer-events-none absolute inset-0 size-full" />;
}

/** Plays the Khmer voice line under the playhead while the timeline plays, with the original sound turned down. */
function VoicePlayer({ videoRef }: { videoRef: React.RefObject<HTMLVideoElement | null> }) {
	const playing = useEditor((s) => s.playing);
	const project = useEditor((s) => s.project);
	// Which voice line is playing now, by the planned timing (a long line may start a little after its subtitle).
	const lines = useMemo(() => voiceCues(project), [project]);
	const plan = useMemo(() => planVoice(lines), [lines]);
	const activeIndex = useEditor((s) => {
		const t = s.time;
		for (let i = 0; i < plan.length; i++) if (t >= plan[i].start && t < plan[i].end) return i;
		return -1;
	});
	const audio = useRef<HTMLAudioElement | null>(null);
	const voice = voiceSettings(project);
	const enabled = voice.enabled && Object.keys(voice.lines).length > 0;

	// With "Remove the original voices", the video is muted and its voice-free background plays in step with it.
	const replacing = voice.enabled && Boolean(voice.removeVoices);
	const background = useRef<HTMLAudioElement | null>(null);
	const { rate, muted, originalOff, voiceOff } = usePlayback();
	useEffect(() => {
		const video = videoRef.current;
		if (!video) return;
		video.muted = replacing || muted || originalOff;
		if (!replacing) video.volume = enabled ? voice.originalVolume : 1;
		const speed = Number(video.dataset.speed || 1);
		video.playbackRate = rate * speed;
		if (background.current) {
			background.current.muted = muted || originalOff;
			background.current.playbackRate = rate * speed;
		}
		if (audio.current) {
			audio.current.muted = muted || voiceOff;
			audio.current.volume = Math.min(1, Math.max(0, voice.voiceVolume ?? 1));
			audio.current.playbackRate = (plan[activeIndex]?.tempo ?? 1) * rate;
		}
	});
	useEffect(() => {
		const video = videoRef.current;
		if (!video || !replacing) {
			background.current?.pause();
			return;
		}
		const sync = () => {
			const src = video.dataset.src ?? "";
			const media = useEditor.getState().project.media.find((m) => mediaUrl(m.path) === src);
			const path = media ? voiceSettings(useEditor.getState().project).backgrounds?.[media.id] : undefined;
			if (!path) return background.current?.pause();
			const el = background.current ?? (background.current = new Audio());
			const url = mediaUrl(path);
			if (el.dataset.src !== url) {
				el.dataset.src = url;
				el.src = url;
			}
			el.volume = Math.min(1, voiceSettings(useEditor.getState().project).backgroundVolume ?? 1);
			el.muted = usePlayback.getState().muted || usePlayback.getState().originalOff;
			el.playbackRate = usePlayback.getState().rate * Number(video.dataset.speed || 1);
			if (Math.abs(el.currentTime - video.currentTime) > 0.25) el.currentTime = video.currentTime;
			if (video.paused) el.pause();
			else if (el.paused) void el.play().catch(() => undefined);
		};
		const events = ["play", "pause", "seeked", "timeupdate", "loadedmetadata"] as const;
		events.forEach((e) => video.addEventListener(e, sync));
		sync();
		return () => {
			events.forEach((e) => video.removeEventListener(e, sync));
			background.current?.pause();
		};
	}, [replacing, videoRef]);

	useEffect(() => {
		if (!playing || !enabled) {
			audio.current?.pause();
			return;
		}
		if (activeIndex < 0) return; // between lines: let the last one finish
		const line = lines[activeIndex];
		const { start, tempo } = plan[activeIndex];
		audio.current?.pause();
		const el = new Audio(mediaUrl(line.path));
		// The line's own speed-up, times the preview's speed; sound off when muted.
		el.playbackRate = tempo * usePlayback.getState().rate;
		el.muted = usePlayback.getState().muted;
		el.currentTime = Math.max(0, useEditor.getState().time - start) * tempo;
		audio.current = el;
		void el.play().catch(() => undefined);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [activeIndex, playing, enabled]);

	useEffect(() => () => audio.current?.pause(), []);
	return null;
}

/** The current time; click it to type a time to go to ("12:30", "1:02:03", "90"). */
function TimeJump({ time, total, onSeek }: { time: number; total: number; onSeek: (t: number) => void }) {
	const [text, setText] = useState<string | null>(null);
	const [bad, setBad] = useState(false);
	const go = () => {
		const t = parseTime(text ?? "");
		if (t === null) return setBad(true);
		onSeek(Math.min(t, total));
		setText(null);
	};
	if (text === null)
		return (
			<button
				type="button"
				disabled={!total}
				onClick={() => {
					setBad(false);
					setText(formatTime(time, true));
				}}
				title={t("Go to a time: click and type it, like 12:30")}
				className="w-28 rounded-sm px-1 text-right font-mono text-xs tabular-nums text-foreground hover:bg-foreground/5 disabled:hover:bg-transparent"
			>
				{formatTime(time, true)}
			</button>
		);
	return (
		<input
			autoFocus
			value={text}
			aria-label={t("Go to a time")}
			placeholder="12:30"
			onFocus={(e) => e.currentTarget.select()}
			onChange={(e) => {
				setText(e.target.value);
				setBad(false);
			}}
			onBlur={() => setText(null)}
			onKeyDown={(e) => {
				if (e.key === "Enter") go();
				else if (e.key === "Escape") setText(null);
			}}
			className={`h-7 w-28 rounded-sm border bg-background px-1.5 text-right font-mono text-xs tabular-nums outline-none ${bad ? "border-destructive" : "border-primary"}`}
		/>
	);
}

function Transport({ total, playing, onToggle }: { total: number; playing: boolean; onToggle: () => void }) {
	const time = useEditor((s) => s.time);
	const seek = useEditor((s) => s.seek);
	const hasLines = useEditor((s) => s.project.cues.length > 0);
	const { rate, muted, loop, withBrand, originalOff, voiceOff, subtitlesOff } = usePlayback();
	const hasVoice = useEditor((s) => Boolean(s.project.voice?.enabled && Object.keys(s.project.voice.lines ?? {}).length));
	const none = !total;
	const hasBrand = useEditor((s) => {
		const b = brandParts(s.project.brand);
		return Boolean(b.intro || b.outro || b.sponsors.length);
	});
	return (
		<div className="grid h-11 shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-2 border-t border-border px-2">
			{/* Left: the time (click to type one). */}
			<div className="flex justify-end">
				<TimeJump time={time} total={total} onSeek={seek} />
			</div>
			{/* Middle: moving around. */}
			<div className="flex items-center gap-0.5">
				<IconButton label={t("Go to the start (Home)")} onClick={() => seek(0)} disabled={none}>
					<ChevronFirst className="size-4" />
				</IconButton>
				<IconButton label={t("Previous line (↑)")} onClick={() => stepLine(-1)} disabled={none || !hasLines}>
					<SkipBack className="size-4" />
				</IconButton>
				<IconButton label={t("Back 5 seconds (Shift + ←)")} onClick={() => seek(time - 5)} disabled={none}>
					<Rewind className="size-4" />
				</IconButton>
				<IconButton label={playing ? t("Pause (Space)") : t("Play (Space)")} onClick={onToggle} disabled={none} className="size-9 text-foreground">
					{playing ? <Pause className="size-5" /> : <Play className="size-5" />}
				</IconButton>
				<IconButton label={t("Forward 5 seconds (Shift + →)")} onClick={() => seek(time + 5)} disabled={none}>
					<FastForward className="size-4" />
				</IconButton>
				<IconButton label={t("Next line (↓)")} onClick={() => stepLine(1)} disabled={none || !hasLines}>
					<SkipForward className="size-4" />
				</IconButton>
			</div>
			{/* Right: the line, speed and sound. */}
			<div className="flex items-center gap-0.5">
				<span className="mr-1 font-mono text-xs tabular-nums text-muted-foreground">{formatTime(total, true)}</span>
				{/* What the preview plays: the original sound, the voice-over, the subtitles (the export keeps them all). */}
				<div className="mr-1 flex items-center gap-0.5 rounded-md border p-0.5" role="group" aria-label={t("What the preview plays")}>
					<Chip on={!originalOff} label={t("Original")} tip={t("The video's own sound (preview only)")} onClick={() => usePlayback.setState({ originalOff: !originalOff })} disabled={none} />
					{hasVoice && <Chip on={!voiceOff} label={t("Voice")} tip={t("The Khmer voice-over (preview only)")} onClick={() => usePlayback.setState({ voiceOff: !voiceOff })} disabled={none} />}
					<Chip on={!subtitlesOff} label="CC" tip={t("Subtitles (preview only)")} onClick={() => usePlayback.setState({ subtitlesOff: !subtitlesOff })} disabled={none} />
				</div>
				{hasBrand && (
					<IconButton
						label={withBrand ? t("Preview without the intro, sponsors and outro") : t("Preview with the intro, sponsors and outro (as exported)")}
						onClick={() => usePlayback.setState({ withBrand: !withBrand })}
						disabled={none}
						aria-pressed={withBrand}
						className={withBrand ? "bg-accent text-primary" : ""}
					>
						<Clapperboard className="size-4" />
					</IconButton>
				)}
				<IconButton label={t("Replay this line (R)")} onClick={replayLine} disabled={none || !hasLines}>
					<RotateCcw className="size-4" />
				</IconButton>
				<IconButton label={loop ? t("Stop repeating the line (L)") : t("Repeat this line (L)")} onClick={toggleLoop} disabled={none || !hasLines} aria-pressed={Boolean(loop)} className={loop ? "bg-accent text-primary" : ""}>
					<Repeat1 className="size-4" />
				</IconButton>
				<DropdownMenu>
					<Tooltip>
						<TooltipTrigger asChild>
							<DropdownMenuTrigger asChild>
								<Button variant="ghost" size="sm" className={`h-8 px-1.5 font-mono text-xs tabular-nums ${rate !== 1 ? "text-primary" : "text-muted-foreground"}`} disabled={none} aria-label={t("Playback speed")}>
									{rate}×
								</Button>
							</DropdownMenuTrigger>
						</TooltipTrigger>
						<TooltipContent>{t("Playback speed")}</TooltipContent>
					</Tooltip>
					<DropdownMenuContent align="end">
						{SPEEDS.map((r) => (
							<DropdownMenuCheckboxItem key={r} checked={rate === r} onCheckedChange={() => usePlayback.setState({ rate: r })}>
								{r}× {r === 1 && <span className="text-muted-foreground">{t("normal")}</span>}
							</DropdownMenuCheckboxItem>
						))}
					</DropdownMenuContent>
				</DropdownMenu>
				<IconButton label={muted ? t("Turn the sound on (M)") : t("Mute (M)")} onClick={() => usePlayback.setState({ muted: !muted })} disabled={none}>
					{muted ? <VolumeX className="size-4" /> : <Volume2 className="size-4" />}
				</IconButton>
			</div>
		</div>
	);
}

function EmptyState() {
	const target = languageOf(useEditor((s) => s.project.language));
	const [before, after] = t("Paste a video link or import a file on the left. Then press {button}.").split("{button}");
	return (
		<div className="flex max-w-sm flex-col items-center text-center">
			<EmptyIllustration scene="video" className="mb-3 h-28" />
			<p className="font-khmer text-2xl font-semibold text-foreground">សូមស្វាគមន៍</p>
			<p className="mt-2 text-sm text-muted-foreground">
				{before}
				<span className="text-primary">{t("Make {language} subtitles", { language: t(target.name) })}</span>
				{after}
			</p>
		</div>
	);
}

/** One of the preview's on/off switches (Original, Voice, CC). */
function Chip({ on, label, tip, onClick, disabled }: { on: boolean; label: string; tip: string; onClick: () => void; disabled?: boolean }) {
	return (
		<Tooltip>
			<TooltipTrigger asChild>
				<button
					type="button"
					aria-pressed={on}
					disabled={disabled}
					onClick={onClick}
					className={`h-6 rounded-sm px-2 text-[11px] whitespace-nowrap transition-colors disabled:opacity-50 ${on ? "bg-accent text-foreground" : "text-muted-foreground line-through decoration-muted-foreground/60 hover:text-foreground"}`}
				>
					{label}
				</button>
			</TooltipTrigger>
			<TooltipContent>{tip}</TooltipContent>
		</Tooltip>
	);
}
