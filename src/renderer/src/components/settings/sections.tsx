import { useEffect, useState, type ComponentType } from "react";
import { AudioLines, Bell, Play, CircleCheck, CircleX, Download, Loader2, Power, RefreshCw, Trash2, ExternalLink, FolderOpen, HardDrive, Info, Keyboard, Languages, type LucideIcon, Mic, Palette, Send } from "lucide-react";
import { type Appearance, type KvsStatus, type PostAccount, type PostProfile, type PublishPlatform, type Settings, type SettingsView, type TranslateProvider, UI_ZOOM_STEPS, isFreePostPlan } from "@shared/types";
import { usageText } from "../PostPanel";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
import { keyCaps } from "@/lib/platform";
import { applyAppearance } from "@/lib/appearance";
import { cn } from "@/lib/utils";
import { runTask, useEditor } from "@/state/store";
import { notify, playSound, setNotifyPrefs, useNotificationsBlocked } from "@/lib/notify";
import { MAC_SOUNDS } from "@shared/notify";
import { useNotifications } from "@/state/notifications";
import { t, UI_LANGUAGES, type UiLanguageSetting } from "@shared/i18n";
import { switchUiLanguage } from "@/lib/i18n";
import { useUpdateState } from "../UpdateButton";
import { LibraryPlaceGroup } from "./LibraryPlace";
import { refreshEngineStatus } from "../EngineStatus";
import { AppSelect, Card, ChoiceTiles, Group, Row, Segmented, SwitchRow, TaskProgress, useBusy } from "../common";

// The settings registry. Each entry is one page in the settings nav; add a page by adding an entry here.

export type SettingsPatch = Partial<Record<keyof Settings, string | number | boolean | null>>;

export interface SectionProps {
	settings: SettingsView;
	save: (patch: SettingsPatch) => Promise<void>;
}

export interface SettingsSectionDef {
	id: string;
	/** The group and title are English; they're shown through t(). */
	group: string;
	title: string;
	icon: LucideIcon;
	/** Extra words the settings search matches. */
	keywords: string;
	component: ComponentType<SectionProps>;
}

export const SETTINGS_SECTIONS: SettingsSectionDef[] = [
	{ id: "translation", group: "AI services", title: "Translation", icon: Languages, keywords: "gemini google translate free claude anthropic api key model khmer translate opus sonnet haiku flash", component: TranslationSection },
	{ id: "speech", group: "AI services", title: "Speech to Text", icon: Mic, keywords: "gemini groq openai whisper transcribe speech api key endpoint", component: SpeechSection },
	{ id: "voice-engine", group: "AI services", title: "Voice Engine", icon: AudioLines, keywords: "kvs khmer voice studio clone design voxcpm colab gpu token engine", component: VoiceEngineSection },
	{ id: "posting", group: "Social", title: "Posting", icon: Send, keywords: "upload post youtube facebook tiktok social connect accounts api key publish auto", component: PostingSection },
	{ id: "downloads", group: "Media", title: "Downloads", icon: Download, keywords: "yt-dlp cookies browser login bilibili douyin youtube 1080p", component: DownloadsSection },
	{ id: "folders", group: "Media", title: "Folders", icon: HardDrive, keywords: "export folder save location downloads library finder path google drive onedrive icloud dropbox cloud", component: FoldersSection },
	{ id: "appearance", group: "Interface", title: "Appearance", icon: Palette, keywords: "theme dark light system mac zoom size scale bigger smaller interface", component: AppearanceSection },
	{ id: "notifications", group: "Interface", title: "Notifications", icon: Bell, keywords: "notify notification alert background finished failed sound bell banner", component: NotificationsSection },
	{ id: "shortcuts", group: "Interface", title: "Shortcuts", icon: Keyboard, keywords: "keyboard keys split undo play", component: ShortcutsSection },
	{ id: "about", group: "Kroma", title: "About", icon: Info, keywords: "version ffmpeg yt-dlp tools", component: AboutSection },
];

/** A list of choices in the interface language (their English text is the key; the Khmer is in i18n/km/app.ts). */
const translated = <T extends { label: string; description?: string }>(list: T[]): T[] => list.map((o) => ({ ...o, label: t(o.label), description: o.description && t(o.description) }));

// ── Sections ──

const MODELS = [
	{ value: "claude-opus-5-5", label: "Opus 5.5 · best Khmer" },
	{ value: "claude-sonnet-5-5", label: "Sonnet 5.5 · cheaper" },
	{ value: "claude-haiku-5-5", label: "Haiku 5.5 · cheapest" },
];

const PROVIDERS: { value: TranslateProvider; label: string; description: string }[] = [
	{ value: "gemini", label: "Gemini", description: "Free tier · good Khmer" },
	{ value: "google", label: "Google Translate", description: "Free · no key · basic" },
	{ value: "claude", label: "Claude", description: "Paid · best Khmer" },
];

function TranslationSection({ settings, save }: SectionProps) {
	const provider = settings.translateProvider;
	return (
		<>
			<Group title={t("Translator")} description={t("Who turns the subtitles into Khmer. Gemini and Claude also write the social posts.")}>
				<ChoiceTiles label={t("Translator")} columns={3} value={provider} options={translated(PROVIDERS)} onChange={(v) => void save({ translateProvider: v })} />
			</Group>

			{provider === "gemini" && (
				<Group title="Gemini" description={t("Free from Google AI Studio, no card needed. The free tier limits requests per minute (Kroma waits when it has to) and Google may use free-tier requests to improve its models.")}>
					<Card>
						<KeyRow locked={settings.lockedKeys?.includes("geminiKey")} label={t("API key")} saved={settings.hasGeminiKey} placeholder="AIza…" keyUrl="https://aistudio.google.com/apikey" onSave={(v) => save({ geminiKey: v })} />
						<Row label={t("Model")} description={t("Flash models are fast and free; Pro is better but has a smaller free limit.")} control={<GeminiModelSelect settings={settings} save={save} />} />
					</Card>
				</Group>
			)}

			{provider === "google" && (
				<Group title="Google Translate" description={t("Works straight away with no key. Translations are literal and don't use your notes or the earlier lines, so names and politeness may be off. Social posts need Gemini or Claude.")}>
					<Card>
						<Row label={t("Ready to use")} description={t("Nothing to set up.")} control={<CircleCheck className="size-4 text-success" />} />
					</Card>
				</Group>
			)}

			{provider === "claude" && (
				<Group title="Claude" description={t("Paid by use (Anthropic API). The most natural Khmer, best with names and tone.")}>
					<Card>
						<KeyRow locked={settings.lockedKeys?.includes("anthropicKey")} label={t("API key")} saved={settings.hasAnthropicKey} placeholder="sk-ant-…" keyUrl="https://platform.claude.com/settings/keys" onSave={(v) => save({ anthropicKey: v })} />
						<Row label={t("Model")} control={<AppSelect label={t("Model")} className="w-56" value={settings.translateModel} options={translated(MODELS)} onChange={(v) => void save({ translateModel: v })} />} />
					</Card>
				</Group>
			)}

			<Group title={t("Speed")}>
				<Card>
					<Row
						label={t("Parallel requests")}
						description={t("How many batches run at once, for translation and speech to text. Lower it if a service says you're sending too much.")}
						control={<Segmented label={t("Parallel requests")} size="sm" value={String(settings.concurrency)} options={["2", "4", "6", "8"].map((v) => ({ value: v, label: v }))} onChange={(v) => void save({ concurrency: Number(v) })} />}
					/>
				</Card>
			</Group>
		</>
	);
}

/** Gemini models from the key's live list (new versions appear by themselves); the saved one stays listed. */
function GeminiModelSelect({ settings, save }: SectionProps) {
	const [models, setModels] = useState<{ value: string; label: string }[]>([]);
	useEffect(() => {
		if (!settings.hasGeminiKey) return setModels([]);
		window.kroma
			.geminiModels()
			.then((list) => setModels(list.map((m) => ({ value: m.id, label: m.label }))))
			.catch(() => setModels([]));
	}, [settings.hasGeminiKey]);
	const options = models.some((m) => m.value === settings.geminiModel) ? models : [{ value: settings.geminiModel, label: settings.geminiModel }, ...models];
	return <AppSelect label={t("Gemini model")} className="w-56" value={settings.geminiModel} options={options} onChange={(v) => void save({ geminiModel: v })} />;
}

const ASR_PRESETS = [
	{ value: "https://api.groq.com/openai/v1", label: "Groq", description: "Fast, free to start", model: "whisper-large-v3", keyUrl: "https://console.groq.com/keys" },
	{ value: "https://api.openai.com/v1", label: "OpenAI", description: "Whisper", model: "whisper-1", keyUrl: "https://platform.openai.com/api-keys" },
];

const SPEECH_SERVICES = [
	{ value: "local", label: "On this computer", description: "No key · private · slower" },
	{ value: "gemini", label: "Gemini", description: "Your Gemini key · accurate" },
	{ value: "https://api.groq.com/openai/v1", label: "Groq", description: "Free key · fastest" },
	{ value: "https://api.openai.com/v1", label: "OpenAI", description: "Paid · Whisper" },
];

function SpeechSection({ settings, save }: SectionProps) {
	const choice = settings.asrProvider === "gemini" || settings.asrProvider === "local" ? settings.asrProvider : (ASR_PRESETS.find((p) => p.value === settings.asrBaseUrl)?.value ?? "custom");
	const preset = ASR_PRESETS.find((p) => p.value === settings.asrBaseUrl);
	return (
		<>
			<Group title={t("Service")} description={t("Turns the video's speech into timed lines when the site has no subtitles: on this computer with no key, or in the cloud (faster, several parts at once).")}>
				<ChoiceTiles
					label={t("Speech-to-text service")}
					columns={2}
					value={choice}
					options={translated(SPEECH_SERVICES)}
					onChange={(v) => void (v === "gemini" || v === "local" ? save({ asrProvider: v }) : save({ asrProvider: "whisper", asrBaseUrl: v, asrModel: ASR_PRESETS.find((p) => p.value === v)?.model ?? settings.asrModel }))}
				/>
			</Group>

			{settings.asrProvider === "local" ? (
				<Group title={t("On this computer")} description={t("Whisper runs on your computer: no key, nothing sent online, free. The first time it downloads the tool and the model once. Slower than the cloud on older computers.")}>
					<Card>
						<Row
							stack
							label={t("Model")}
							description={t("Bigger is more accurate, and slower. Good suits most videos.")}
							control={
								<Segmented
									label={t("Model")}
									equalWidth
									value={settings.localAsrModel ?? "good"}
									options={[
										{ value: "fast", label: t("Fast · 150 MB") },
										{ value: "good", label: t("Good · 500 MB") },
										{ value: "best", label: t("Best · 1.5 GB") },
									]}
									onChange={(v) => void save({ localAsrModel: v })}
								/>
							}
						/>
					</Card>
				</Group>
			) : settings.asrProvider === "gemini" ? (
				<Group title="Gemini" description={t("Uses the Gemini key from Settings → Translation, so there's nothing else to set up. Very accurate, with punctuation; about a minute per 2 minutes of speech, so for long movies Groq is faster.")}>
					<Card>
						<Row
							label={t("Gemini key")}
							description={settings.hasGeminiKey ? t("Ready.") : t("Add it in Settings → Translation.")}
							control={
								settings.hasGeminiKey ? (
									<CircleCheck className="size-4 text-success" />
								) : (
									<Button variant="outline" size="sm" onClick={() => useEditor.getState().openSettings("translation")}>
										{t("Add key")}
									</Button>
								)
							}
						/>
					</Card>
				</Group>
			) : (
				<>
					<Group title={preset?.label ?? t("Whisper service")} description={preset?.label === "Groq" ? t("Whisper large-v3 on Groq's servers: a whole movie in about a minute. Free key.") : t("Any OpenAI-compatible transcription endpoint.")}>
						<Card>
							<KeyRow locked={settings.lockedKeys?.includes("asrKey")} label={t("API key")} saved={settings.hasAsrKey} placeholder={preset?.label === "OpenAI" ? "sk-…" : "gsk_…"} keyUrl={preset?.keyUrl} onSave={(v) => save({ asrKey: v })} />
						</Card>
					</Group>
					<Group title={t("Advanced")}>
						<Card>
							<Row label={t("Endpoint")} control={<DraftInput className="w-72" value={settings.asrBaseUrl} onCommit={(v) => void save({ asrBaseUrl: v })} />} />
							<Row label={t("Model")} control={<DraftInput className="w-72" value={settings.asrModel} onCommit={(v) => void save({ asrModel: v })} />} />
						</Card>
					</Group>
				</>
			)}
		</>
	);
}

const LOCAL_ENGINE = "http://127.0.0.1:7861";
const COLAB_URL = "https://colab.research.google.com/github/Heang-Dev/KROMA.STUDIO/blob/main/engine/colab/Kroma_Voice_Engine.ipynb";
const isLocal = (url: string) => /^https?:\/\/(127\.0\.0\.1|localhost|\[::1\])(:\d+)?\/?$/i.test(url.trim());
/** Colab chosen but no address pasted yet. */
const noAddress = (url: string) => !/^https?:\/\/[^/\s]+/i.test(url.trim());
const deviceName = (device?: string) => (device === "cuda" ? t("a GPU") : device === "mps" ? t("this Mac's Apple GPU") : device === "cpu" ? t("this computer's processor (slow)") : (device ?? t("unknown")));
const cleanError = (e: unknown) => (e instanceof Error ? e.message : String(e)).replace(/^Error invoking remote method '[^']+': (Error: )?/, "");

/** A numbered step in a how-to list. */
function Step({ n, title, children }: { n: number; title: string; children?: React.ReactNode }) {
	return (
		<div className="flex gap-3 py-3">
			<span className="flex size-5 shrink-0 items-center justify-center rounded-full border text-[11px] font-medium tabular-nums">{n}</span>
			<div className="min-w-0 flex-1 space-y-1.5">
				<p className="text-[13px]">{title}</p>
				{children && <div className="text-xs leading-relaxed text-muted-foreground">{children}</div>}
			</div>
		</div>
	);
}

/**
 * Kroma's voice engine: what it is, whether it's installed and on, and how to turn it on — installed and started on
 * this computer by Kroma (src/main/engine.ts), or on a free Colab GPU.
 */
function VoiceEngineSection({ settings, save }: SectionProps) {
	const [status, setStatus] = useState<KvsStatus | null>(null);
	const [checking, setChecking] = useState(false);
	const [starting, setStarting] = useState(false);
	const [startError, setStartError] = useState<string | null>(null);
	const installing = useBusy("engine-install-") || Boolean(status?.installing);
	const local = isLocal(settings.kvsUrl);
	const check = () => {
		setChecking(true);
		void refreshEngineStatus();
		void window.kroma
			.kvsStatus()
			.then(setStatus)
			.finally(() => setChecking(false));
	};
	useEffect(check, [settings.kvsUrl, settings.hasKvsToken]);

	const install = async () => {
		setStartError(null);
		await runTask(`engine-install-${Date.now()}`, t("Install the voice engine"), (id) => window.kroma.installEngine(id), {
			kind: "voices",
			done: () => ({ tone: "success", title: t("The voice engine is installed"), detail: t("Press Start to turn it on. The first start downloads the voice model (about 5 GB)."), action: { kind: "view", view: "settings", section: "voice-engine" } }),
			failed: t("Couldn't install the voice engine"),
			retry: () => install(),
		});
		check();
	};
	const start = async () => {
		setStarting(true);
		setStartError(null);
		try {
			await window.kroma.kvsStart();
			notify({ kind: "voices", tone: "success", title: t("The voice engine is on") });
		} catch (e) {
			setStartError(cleanError(e));
			notify({ kind: "voices", tone: "error", title: t("Couldn't start the voice engine"), detail: cleanError(e), action: { kind: "view", view: "settings", section: "voice-engine" } });
		} finally {
			setStarting(false);
			check();
		}
	};
	const stop = async () => {
		await window.kroma.kvsStop();
		setTimeout(check, 800);
	};
	const remove = async () => {
		if (!window.confirm(t("Remove the voice engine from this computer? It frees about 2 GB. You can install it again any time."))) return;
		try {
			await window.kroma.removeEngine();
			useEditor.getState().showToast(t("The voice engine was removed"));
		} catch (e) {
			useEditor.getState().showToast(t("Couldn't remove the voice engine"), "error", cleanError(e));
		}
		check();
	};

	const online = status?.online ?? false;
	const installed = status?.installed ?? "missing";
	const state = status === null ? "checking" : installing ? "installing" : starting ? "starting" : online ? "on" : local && installed === "missing" ? "missing" : "off";
	const headline = t({ checking: "Checking…", installing: "Installing…", starting: "Starting…", on: "On", missing: "Not installed", off: "Off" }[state]);
	const detail = {
		checking: "",
		installing: t("Setting up Python and the engine's packages (about 2 GB). Keep Kroma open; it takes a few minutes."),
		starting: t("Loading the voice model. The first start downloads it (about 5 GB) and can take a while."),
		on: [
			t("Running on {device}", { device: deviceName(status?.device) }),
			t("{n} preset voices", { n: status?.presets.length ?? 0 }),
			status?.busy ? t("{n} job(s) running", { n: status.busy }) : "",
			status?.startedByKroma ? t("stops when Kroma quits") : "",
		]
			.filter(Boolean)
			.join(" · "),
		missing: t("Install it once (about 2 GB, a few minutes) to make cloned voices, preset voices and stories on this computer."),
		off: local
			? t("Installed. Press Start to turn it on.")
			: noAddress(settings.kvsUrl)
				? t("Paste the address your Colab notebook printed (step 3 below).")
				: t("Kroma can't reach your Colab engine. Check that the notebook is still running, and its address and token below."),
	}[state];

	return (
		<>
			<Group title={t("Voice engine")} description={t("Makes Kroma's Khmer voices: your cloned voices, the preset voices (storyteller, news anchor, children…) and Story studio. It runs on this computer, or on a free Google Colab GPU when you want more speed.")}>
				<Card>
					<div className="flex flex-wrap items-center gap-3 py-3.5">
						<span
							aria-hidden
							className={cn("size-2.5 shrink-0 rounded-full", state === "on" ? "bg-success" : state === "off" ? "bg-destructive" : state === "missing" ? "bg-muted-foreground/50" : "animate-pulse bg-warning")}
						/>
						<div className="min-w-0 flex-1">
							<p className="text-[13px] font-medium">{headline}</p>
							{detail && <p className="text-xs leading-relaxed text-muted-foreground">{detail}</p>}
						</div>
						<span className="flex shrink-0 gap-2">
							{local && state === "missing" && (
								<Button size="sm" onClick={() => void install()}>
									<Download /> {t("Install voice engine")}
								</Button>
							)}
							{local && state === "off" && (
								<Button variant="outline" size="sm" disabled={Boolean(status?.cannotStart)} onClick={() => void start()} title={status?.cannotStart ?? undefined}>
									<Power /> {t("Start engine")}
								</Button>
							)}
							{state === "on" && status?.startedByKroma && (
								<Button variant="outline" size="sm" onClick={() => void stop()}>
									<Power /> {t("Stop")}
								</Button>
							)}
							{state !== "missing" && state !== "installing" && (
								<Button variant="outline" size="sm" disabled={checking || starting} onClick={check}>
									<RefreshCw className={checking ? "animate-spin" : ""} /> {t("Check")}
								</Button>
							)}
						</span>
					</div>
					{installing && (
						<div className="py-3">
							<TaskProgress prefix="engine-install-" />
						</div>
					)}
					{local && installed === "outdated" && !installing && (
						<div className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs">
							<span className="text-muted-foreground">{t("This version of Kroma has a newer engine. Update it to get the latest voices and fixes.")}</span>
							<Button variant="outline" size="sm" onClick={() => void install()}>
								<Download /> {t("Update")}
							</Button>
						</div>
					)}
					{startError && (
						<p className="flex flex-wrap items-center gap-2 py-3 text-xs text-destructive">
							{startError}
							<Button variant="outline" size="xs" onClick={() => void window.kroma.kvsShowLog()}>
								{t("Show the log")}
							</Button>
						</p>
					)}
				</Card>
			</Group>

			<Group title={t("Where it runs")}>
				<Segmented
					label={t("Where the engine runs")}
					equalWidth
					value={local ? "here" : "colab"}
					options={[
						{ value: "here", label: t("This computer") },
						{ value: "colab", label: t("Google Colab (free GPU)") },
					]}
					onChange={(where) => {
						if (where === "here" && !local) void save({ kvsUrl: LOCAL_ENGINE });
						if (where === "colab" && local) void save({ kvsUrl: "" });
					}}
				/>
				{local ? (
					<Card>
						<SwitchRow label={t("Start the engine with Kroma")} description={t("Turns the engine on each time you open Kroma, so voices are ready when you need them.")} checked={settings.kvsAutoStart} onChange={(v) => void save({ kvsAutoStart: v })} />
						<Row
							label={t("Good to know")}
							description={t("On a Mac the engine uses the Apple GPU: fine for short lines, slower for long stories (Colab is several times faster). The first start downloads the voice model, about 5 GB. An engine Kroma starts stops when Kroma quits.")}
						/>
						{installed !== "missing" && !installing && (
							<Row
								label={t("Installed engine")}
								description={t("Python and the engine's packages, in Kroma's own folder (about 2 GB).")}
								control={
									<Button variant="outline" size="sm" onClick={() => void remove()}>
										<Trash2 /> {t("Remove")}
									</Button>
								}
							/>
						)}
					</Card>
				) : (
					<Card>
						<Step n={1} title={t("Open Kroma's engine in Google Colab")}>
							<Button variant="outline" size="sm" className="mt-0.5" onClick={() => void window.kroma.openExternal(COLAB_URL)}>
								<ExternalLink /> {t("Open in Colab")}
							</Button>
						</Step>
						<Step n={2} title={t("Choose a GPU and run it")}>
							{t("Runtime → Change runtime type → T4 GPU, then Runtime → Run all. The last cell prints an address and a token (the first run takes about 5 minutes).")}
						</Step>
						<Step n={3} title={t("Paste the address here")}>
							<div className="pt-1">
								<DraftInput className="w-full" placeholder="https://….trycloudflare.com" value={settings.kvsUrl} onCommit={(v) => void save({ kvsUrl: v })} />
							</div>
						</Step>
						<KeyRow locked={settings.lockedKeys?.includes("kvsToken")} label={t("Token")} saved={settings.hasKvsToken} placeholder={t("The token Colab printed")} onSave={(v) => save({ kvsToken: v })} />
					</Card>
				)}
			</Group>
		</>
	);
}

const PLATFORMS: { id: PublishPlatform; name: string }[] = [
	{ id: "youtube", name: "YouTube" },
	{ id: "facebook", name: "Facebook" },
	{ id: "tiktok", name: "TikTok" },
];

/** Upload-Post: connect YouTube, Facebook and TikTok once, then the Post panel posts to them in one click. */
function PostingSection({ settings, save }: SectionProps) {
	const [account, setAccount] = useState<PostAccount | null>(null);
	const [profiles, setProfiles] = useState<PostProfile[]>([]);
	const [pages, setPages] = useState<{ id: string; name: string }[]>([]);
	const [error, setError] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);
	const clean = (e: unknown) => (e instanceof Error ? e.message : String(e)).replace(/^Error invoking remote method '[^']+': (Error: )?/, "");

	const refresh = () => {
		if (!settings.hasPostKey) return;
		setBusy(true);
		setError(null);
		void Promise.all([window.kroma.postAccount(), window.kroma.postProfiles()])
			.then(([a, p]) => {
				setAccount(a);
				setProfiles(p);
				if (!settings.postProfile && p[0]) void save({ postProfile: p[0].username });
			})
			.catch((e) => setError(clean(e)))
			.finally(() => setBusy(false));
		void window.kroma.facebookPages().then(setPages).catch(() => setPages([]));
	};
	useEffect(refresh, [settings.hasPostKey, settings.postProfile]);
	// Coming back from the browser after connecting: show the new accounts.
	useEffect(() => {
		window.addEventListener("focus", refresh);
		return () => window.removeEventListener("focus", refresh);
	});

	const profile = profiles.find((p) => p.username === settings.postProfile) ?? profiles[0];
	return (
		<>
			<Group
				title="Upload-Post"
				description={t("Kroma posts through Upload-Post (upload-post.com), which is already approved by YouTube, Facebook and TikTok, so your posts go out publicly. Connect your accounts once; after that the Post panel posts in one click.")}
			>
				<Card>
					<KeyRow locked={settings.lockedKeys?.includes("postKey")} label={t("API key")} saved={settings.hasPostKey} placeholder={t("From app.upload-post.com → API Keys")} keyUrl="https://app.upload-post.com/api-keys" onSave={(v) => save({ postKey: v })} />
					{settings.hasPostKey && (
						<Row
							label={t("Account")}
							description={error ?? (account ? [account.email, account.plan && t("{plan} plan", { plan: account.plan }), usageText(account), isFreePostPlan(account) && t("TikTok needs a paid plan")].filter(Boolean).join(" · ") : busy ? t("Checking…") : "")}
							control={
								<span className="flex items-center gap-2">
									{account && !error ? <CircleCheck className="size-4 text-success" /> : error ? <CircleX className="size-4 text-destructive" /> : null}
									<Button variant="outline" size="sm" disabled={busy} onClick={refresh}>
										<RefreshCw className={busy ? "animate-spin" : ""} /> {t("Check")}
									</Button>
								</span>
							}
						/>
					)}
				</Card>
			</Group>

			{settings.hasPostKey && !error && (
				<Group title={t("Your accounts")} description={t("Press Connect, sign in to each platform in your browser and allow access, then come back here.")}>
					<Card>
						{profiles.length > 1 && (
							<Row
								label={t("Profile")}
								description={t("Each Upload-Post profile has its own set of accounts.")}
								control={<AppSelect label={t("Profile")} value={profile?.username ?? ""} options={profiles.map((p) => ({ value: p.username, label: p.displayName }))} onChange={(v) => void save({ postProfile: v })} />}
							/>
						)}
						{PLATFORMS.map((pl) => {
							const a = profile?.accounts[pl.id];
							return (
								<Row
									key={pl.id}
									label={pl.name}
									description={a ? `${a.name}${a.handle && a.handle !== a.name ? ` (@${a.handle.replace(/^@/, "")})` : ""}${a.needsReconnect ? ` · ${t("sign-in expired: press Connect")}` : ""}` : t("Not connected")}
									control={a && !a.needsReconnect ? <CircleCheck className="size-4 text-success" /> : <CircleX className="size-4 text-muted-foreground" />}
								/>
							);
						})}
						{profile?.accounts.facebook && (
							<Row
								label={t("Facebook Page")}
								description={t("Videos are posted to this Page (Facebook doesn't allow apps to post to personal profiles).")}
								control={
									pages.length ? (
										<AppSelect
											label={t("Facebook Page")}
											// Only a Page that's saved (or the only one there is) shows as chosen: that's the one posts go to.
											value={pages.some((p) => p.id === settings.facebookPageId) ? settings.facebookPageId : pages.length === 1 ? pages[0].id : ""}
											placeholder={t("Choose a Page")}
											options={pages.map((p) => ({ value: p.id, label: p.name }))}
											onChange={(v) => void save({ facebookPageId: v })}
										/>
									) : (
										<span className="text-xs text-muted-foreground">{t("No Pages found")}</span>
									)
								}
							/>
						)}
						{profile?.accounts.youtube && (
							<SwitchRow
								label={t("YouTube long videos are on")}
								description={t("YouTube removes videos over 15 minutes unless the channel has long videos turned on: verify it at youtube.com/verify, then check YouTube Studio → Settings → Channel → Feature eligibility. Until this is on, Kroma asks before posting a long video.")}
								checked={settings.youtubeLongVideos}
								onChange={(v) => void save({ youtubeLongVideos: v })}
							/>
						)}
						<Row
							label={t("Connect accounts")}
							description={t("Opens a secure Upload-Post page in your browser. TikTok needs Upload-Post's Basic plan; YouTube and Facebook work on the free plan (10 posts a month).")}
							control={
								<Button
									size="sm"
									disabled={busy}
									onClick={() =>
										void window.kroma
											.postConnect()
											.then((p) => {
												if (p !== settings.postProfile) void save({ postProfile: p });
											})
											.catch((e) => setError(clean(e)))
									}
								>
									<ExternalLink /> {t("Connect")}
								</Button>
							}
						/>
					</Card>
				</Group>
			)}

			{!settings.hasPostKey && (
				<Group title={t("Getting started")}>
					<Card>
						<Row label={t("1. Make a free account")} description={t("Sign up at upload-post.com.")} control={<Button variant="outline" size="sm" onClick={() => void window.kroma.openExternal("https://app.upload-post.com/")}><ExternalLink /> {t("Open")}</Button>} />
						<Row label={t("2. Copy your API key")} description={t("In Upload-Post: API Keys → create a key, then paste it above.")} />
						<Row label={t("3. Connect your accounts")} description={t("Press Connect here, and sign in to YouTube, Facebook and TikTok.")} />
					</Card>
				</Group>
			)}
		</>
	);
}

const BROWSERS = [
	{ value: "", label: "None · public videos only" },
	{ value: "chrome", label: "Chrome" },
	{ value: "safari", label: "Safari" },
	{ value: "firefox", label: "Firefox" },
	{ value: "edge", label: "Edge" },
	{ value: "brave", label: "Brave" },
];

function DownloadsSection({ settings, save }: SectionProps) {
	return (
		<>
		<Group title={t("Titles")} description={t("Video titles in another language, translated for you.")}>
			<Card>
				<SwitchRow label={t("Translate video titles")} description={t("Chinese (and other) titles get a Khmer translation, shown with the original: in the Download Center, the media list and on covers. Uses your translator.")} checked={settings.translateTitles !== false} onChange={(v) => void save({ translateTitles: v })} />
			</Card>
		</Group>
		<Group title={t("Logins")} description={t("Sites like Bilibili only give 1080p, and some videos only play, when you're signed in.")}>
			<Card>
				<Row
					label={t("Use my logins from")}
					description={t("Sign in to the site in that browser first. Your system may ask to allow access; Safari also needs Full Disk Access.")}
					control={<AppSelect label={t("Browser logins")} className="w-64" value={settings.cookiesBrowser} options={translated(BROWSERS)} onChange={(v) => void save({ cookiesBrowser: v })} />}
				/>
			</Card>
		</Group>
		</>
	);
}

function FoldersSection({ settings, save }: SectionProps) {
	const [defaults, setDefaults] = useState<{ exportDir: string; downloadDir: string; libraryDir: string; cloudLibrary?: boolean } | null>(null);
	useEffect(() => {
		void window.kroma.folderDefaults().then(setDefaults);
	}, []);
	if (!defaults) return null;
	const exportDir = settings.exportDir || defaults.exportDir;
	const downloadDir = settings.downloadDir || defaults.downloadDir;
	const choose = async (key: "exportDir" | "downloadDir", current: string) => {
		const picked = await window.kroma.chooseFolder(current);
		if (picked) await save({ [key]: picked });
	};

	return (
		<>
			<LibraryPlaceGroup />
			<Group title={t("Exports")} description={t("Finished videos and subtitle files.")}>
				<Card>
					<FolderRow label={t("Export folder")} path={exportDir} isDefault={!settings.exportDir} onChoose={() => void choose("exportDir", exportDir)} onReset={() => void save({ exportDir: "" })} />
					<SwitchRow label={t("Ask where to save each time")} description={t("Off: Export saves straight into the folder (a new name, never overwriting) and shows the file.")} checked={settings.askExportPath} onChange={(v) => void save({ askExportPath: v })} />
				</Card>
			</Group>
			<Group title={t("Downloads")} description={t("Videos downloaded from links, each in its own folder with the site's subtitles.")}>
				<Card>
					<FolderRow label={t("Download folder")} path={downloadDir} isDefault={!settings.downloadDir} onChoose={() => void choose("downloadDir", downloadDir)} onReset={() => void save({ downloadDir: "" })} />
					{/* A cloud library keeps everything in it; a download folder elsewhere stays on this computer. */}
					{settings.downloadDir && !settings.downloadDir.startsWith(defaults.libraryDir) && defaults.cloudLibrary && (
						<p className="py-2 text-xs leading-relaxed text-warning">{t("This folder isn't in your library, so videos downloaded there stay on this computer and their projects won't open on another one. Reset it to keep them in your library.")}</p>
					)}
				</Card>
			</Group>
		</>
	);
}

function FolderRow({ label, path, isDefault, onChoose, onReset }: { label: string; path: string; isDefault: boolean; onChoose?: () => void; onReset?: () => void }) {
	return (
		<Row
			label={label}
			description={
				<span className="block font-mono break-all">
					{path.replace(/^\/Users\/[^/]+/, "~")}
					{isDefault && onChoose && <span className="font-sans text-muted-foreground"> · {t("default")}</span>}
				</span>
			}
			control={
				<span className="flex gap-1.5">
					<Button variant="outline" size="sm" onClick={() => void window.kroma.openFolder(path)}>
						<FolderOpen /> {t("Open")}
					</Button>
					{onChoose && (
						<Button variant="outline" size="sm" onClick={onChoose}>
							{t("Change…")}
						</Button>
					)}
					{onReset && !isDefault && (
						<Button variant="ghost" size="sm" onClick={onReset}>
							{t("Reset")}
						</Button>
					)}
				</span>
			}
		/>
	);
}

const APPEARANCES: { value: Appearance; label: string }[] = [
	{ value: "dark", label: "Dark" },
	{ value: "light", label: "Light" },
	{ value: "system", label: "System" },
];

const NOTIFY_KINDS: { key: "notifyDownloads" | "notifySubtitles" | "notifyVoices" | "notifyExport" | "notifyUpdates"; label: string; description: string }[] = [
	{ key: "notifyDownloads", label: "Downloads", description: "A video from a link, and every video in the Download Center." },
	{ key: "notifySubtitles", label: "Subtitles & translation", description: "Speech to text and translation." },
	{ key: "notifyVoices", label: "Voices & stories", description: "Voice-overs, characters, removing voices, stories, cloned voices, samples, and the voice engine." },
	{ key: "notifyExport", label: "Export & posting", description: "Exported videos, written posts, and posting to YouTube, Facebook and TikTok." },
	{ key: "notifyUpdates", label: "Updates", description: "A new version of Kroma is ready to install." },
];

const isMac = navigator.userAgent.includes("Mac");

/** One notification sound: on the Mac, a choice of its system sounds with a preview; elsewhere a preview only. */
function SoundRow({ label, tone, value, onChange }: { label: string; tone: "success" | "error"; value: string; onChange: (v: string) => void }) {
	const preview = (name: string) => playSound(name, tone);
	return (
		<Row
			label={label}
			description={isMac ? undefined : t("Your system's notification sound outside Kroma; a short chime in Kroma.")}
			control={
				<div className="flex items-center gap-1.5">
					{isMac && (
						<AppSelect
							label={label}
							className="w-40"
							value={value}
							options={MAC_SOUNDS.map((name) => ({ value: name, label: name }))}
							onChange={(v) => {
								onChange(v);
								preview(v);
							}}
						/>
					)}
					<Button variant="outline" size="sm" aria-label={t("Play the sound for {what}", { what: label.toLowerCase() })} onClick={() => preview(value)}>
						<Play /> {t("Play")}
					</Button>
				</div>
			}
		/>
	);
}

function NotificationsSection({ settings, save }: SectionProps) {
	const blocked = useNotificationsBlocked((s) => s.blocked);
	const history = useNotifications((s) => s.entries.length);
	// notify() follows these settings in this window straight away.
	useEffect(() => setNotifyPrefs(settings), [settings]);
	const test = () =>
		notify({
			tone: "success",
			title: t("Notifications work"),
			detail: settings.notifySystem ? t("This is how Kroma tells you work is done.") : t("System notifications are off, so this only shows in Kroma."),
			force: true,
		});
	return (
		<>
			{blocked && (
				<div role="alert" className="flex items-start gap-2.5 rounded-lg border border-destructive/40 bg-destructive/5 p-3">
					<CircleX className="mt-0.5 size-4 shrink-0 text-destructive" />
					<div className="min-w-0 flex-1 space-y-1">
						<p className="text-[13px] font-medium">{isMac ? t("Your Mac isn't showing Kroma's notifications") : t("Your computer isn't showing Kroma's notifications")}</p>
						<p className="text-xs leading-relaxed text-muted-foreground">
							{isMac
								? t("macOS said Kroma Studio isn't allowed to. In System Settings → Notifications → Kroma Studio, turn on Allow notifications and choose Banners. Then press Send test.")
								: t("Your system said Kroma Studio isn't allowed to. Allow it in your notification settings, then press Send test.")}
						</p>
					</div>
					<Button variant="outline" size="sm" className="shrink-0" onClick={() => void window.kroma.openNotificationSettings()}>
						<ExternalLink /> {t("Open settings")}
					</Button>
				</div>
			)}
			<Group title={t("Notifications")} description={t("When long work finishes or fails: a notice in Kroma, and a system notification while you're in another app. Everything also goes into the bell in the title bar.")}>
				<Card>
					<SwitchRow label={t("Notify me when Kroma is in the background")} description={t("System notifications. Failures show one even while you're in Kroma.")} checked={settings.notifySystem} onChange={(v) => void save({ notifySystem: v })} />
					<SwitchRow label={t("Play a sound")} description={t("When work finishes or fails, in Kroma and in system notifications.")} checked={settings.notifySound} onChange={(v) => void save({ notifySound: v })} />
					{settings.notifySound && <SoundRow label={t("When work is done")} tone="success" value={settings.notifySoundDone} onChange={(v) => void save({ notifySoundDone: v })} />}
					{settings.notifySound && <SoundRow label={t("When something fails")} tone="error" value={settings.notifySoundFailed} onChange={(v) => void save({ notifySoundFailed: v })} />}
					<Row
						label={t("Try again automatically")}
						description={t("When a voice-over, translation or download fails for a passing reason (busy, a dropped connection), Kroma tries again before telling you. A missing key or setting is told straight away.")}
						control={
							<Segmented
								label={t("Try again automatically")}
								size="sm"
								value={String(settings.autoRetry ?? 2) as "0" | "1" | "2" | "3"}
								options={[
									{ value: "0", label: t("Off") },
									{ value: "1", label: t("Once") },
									{ value: "2", label: t("Twice") },
									{ value: "3", label: t("3 times") },
								]}
								onChange={(v) => void save({ autoRetry: Number(v) })}
							/>
						}
					/>
					<SwitchRow label={t("Only when something fails")} description={t("Finished work then shows in the bell only, without a system notification.")} checked={settings.notifyOnlyErrors} onChange={(v) => void save({ notifyOnlyErrors: v })} />
					<Row
						label={t("Send a test notification")}
						description={t("Shows a system notification now, and adds it to the bell.")}
						control={
							<Button variant="outline" size="sm" onClick={test}>
								<Bell /> {t("Send test")}
							</Button>
						}
					/>
				</Card>
			</Group>
			<Group
				title={t("Not seeing them?")}
				description={t("Your computer decides whether a notification pops up, or only plays its sound and waits in Notification Center. Kroma also shows the number of unread notifications on its Dock icon, and bounces it once when something fails while you're in another app.")}
			>
				<Card>
					<Row
						label={isMac ? t("System Settings → Notifications → Kroma Studio") : t("Your system's notification settings")}
						description={
							isMac
								? t("Turn on Allow notifications, set the alert style to Banners (they go away by themselves) or Alerts (they stay until you close them), and turn on Play sound for notifications. A sound with no banner means the style is None, or a Focus is on.")
								: t("Allow notifications from Kroma Studio.")
						}
						control={
							<Button variant="outline" size="sm" onClick={() => void window.kroma.openNotificationSettings()}>
								<ExternalLink /> {t("Open")}
							</Button>
						}
					/>
				</Card>
			</Group>
			<Group title={t("Notification log")} description={t("When a notification didn't show: the last notifications Kroma sent and whether your computer showed them.")}>
				<Card>
					<Row
						label="notify.log"
						description={t("In Kroma's settings folder. Send it along if notifications still don't show.")}
						control={
							<Button variant="outline" size="sm" onClick={() => void window.kroma.showNotifyLog()}>
								<FolderOpen /> {t("Show")}
							</Button>
						}
					/>
				</Card>
			</Group>
			<Group title={t("What to notify about")} description={t("Switched off: no system notification, and no notice in Kroma when it worked (failures still show). It's still kept in the bell.")}>
				<Card>
					{NOTIFY_KINDS.map((k) => (
						<SwitchRow key={k.key} label={t(k.label)} description={t(k.description)} checked={settings[k.key] !== false} onChange={(v) => void save({ [k.key]: v })} />
					))}
				</Card>
			</Group>
			<Group title={t("History")}>
				<Card>
					<Row
						label={t("Notification history")}
						description={history ? (history === 1 ? t("1 notification in the bell (the last 100 are kept).") : t("{n} notifications in the bell (the last 100 are kept).", { n: history })) : t("Nothing in the bell yet.")}
						control={
							<Button variant="outline" size="sm" disabled={!history} onClick={() => useNotifications.getState().clear()}>
								<Trash2 /> {t("Clear history")}
							</Button>
						}
					/>
				</Card>
			</Group>
		</>
	);
}

function AppearanceSection({ settings, save }: SectionProps) {
	return (
		<>
		<Group title={t("Language")}>
			<Card>
				<Row
					stack
					label={t("Interface language")}
					description={t("The language of Kroma's menus, buttons and messages. Your subtitles and voices don't change.")}
					control={
						<AppSelect<UiLanguageSetting>
							label={t("Interface language")}
							value={settings.uiLanguage ?? "auto"}
							options={UI_LANGUAGES.map((o) => ({ value: o.value, label: o.value === "auto" ? t("Automatic") : o.label, description: o.value === "auto" ? t("Like your computer: ខ្មែរ if it's set to Khmer, otherwise English") : o.description }))}
							onChange={async (uiLanguage) => {
								await save({ uiLanguage });
								switchUiLanguage(await window.kroma.uiLanguage());
							}}
						/>
					}
				/>
			</Card>
		</Group>
		<Group title={t("Size")}>
			<Card>
				<Row
					label={t("Interface size")}
					description={
						<>
							{t("Like zooming a web page. Also")} <Kbd>⌘</Kbd> <Kbd>+</Kbd> / <Kbd>⌘</Kbd> <Kbd>−</Kbd>, {t("and")} <Kbd>⌘</Kbd> <Kbd>0</Kbd> {t("for 100%.")}
						</>
					}
					control={
						<Segmented
							label={t("Interface size")}
							size="sm"
							value={String(settings.uiZoom)}
							options={UI_ZOOM_STEPS.map((z) => ({ value: String(z), label: `${Math.round(z * 100)}%` }))}
							onChange={(v) => void window.kroma.setZoom(Number(v))}
						/>
					}
				/>
			</Card>
		</Group>
		<Group title={t("Theme")}>
			<Card>
				<Row
					label={t("Theme")}
					description={t("System follows your computer's setting.")}
					control={
						<Segmented
							label={t("Theme")}
							value={settings.theme}
							options={translated(APPEARANCES)}
							onChange={(v) => {
								applyAppearance(v);
								void save({ theme: v });
							}}
						/>
					}
				/>
			</Card>
		</Group>
		</>
	);
}

const SHORTCUTS: [string, string[]][] = [
	["Play / pause", ["Space"]],
	["Split clip at the playhead", ["S"]],
	["Delete the selection", ["⌫"]],
	["Step one frame", ["←", "→"]],
	["Jump 5 seconds", ["⇧", "← →"]],
	["Undo", ["⌘", "Z"]],
	["Redo", ["⇧", "⌘", "Z"]],
	["New project", ["⌘", "N"]],
	["Open project", ["⌘", "O"]],
	["Save project", ["⌘", "S"]],
	["Save as a new file", ["⇧", "⌘", "S"]],
	["New window", ["⇧", "⌘", "N"]],
	["Settings", ["⌘", ","]],
	["Bigger interface", ["⌘", "+"]],
	["Smaller interface", ["⌘", "−"]],
	["Interface at 100%", ["⌘", "0"]],
	["Zoom the timeline", ["⌘", "scroll"]],
];

function ShortcutsSection() {
	return (
		<Group title={t("Editor")}>
			<Card>
				{SHORTCUTS.map(([label, keys]) => (
					<Row
						key={label}
						label={t(label)}
						control={
							<span className="flex gap-1">
								{keyCaps(keys.map((k) => (k === "scroll" ? t("scroll") : k))).map((k) => (
									<Kbd key={k}>{k}</Kbd>
								))}
							</span>
						}
					/>
				))}
			</Card>
		</Group>
	);
}

/** Settings → About → Updates: the version, a check button, and automatic updates on or off. */
function UpdatesGroup() {
	const state = useUpdateState();
	const [auto, setAuto] = useState<boolean | null>(null);
	useEffect(() => {
		void window.kroma.getSettings().then((s) => setAuto(s.autoUpdate));
	}, []);
	const status = !state
		? ""
		: state.status === "checking"
			? t("Checking…")
			: state.status === "none"
				? t("You have the latest version ({version}).", { version: state.current })
				: state.status === "available"
					? t("Kroma {version} is available.", { version: state.version ?? "" })
					: state.status === "downloading"
						? `${t("Downloading Kroma {version}", { version: state.version ?? "" })}${state.progress !== undefined ? ` · ${Math.round(state.progress * 100)}%` : ""}`
						: state.status === "ready"
							? t("Kroma {version} is ready: press “Restart to update” on the card in the bottom-right corner (or in the status bar at the bottom).", { version: state.version ?? "" })
							: state.status === "error"
								? (state.error ?? t("Couldn't check for updates."))
								: t("Version {version}. Kroma checks for updates on start and every few hours.", { version: state.current });
	return (
		<Group title={t("Updates")} description={t("New versions come from GitHub Releases. Kroma downloads them in the background; you choose when to restart.")}>
			<Card>
				<Row
					label={t("Check for updates")}
					description={status}
					control={
						<Button variant="outline" size="sm" disabled={state?.status === "checking" || state?.status === "downloading"} onClick={() => void window.kroma.checkForUpdates()}>
							<RefreshCw className={state?.status === "checking" ? "animate-spin" : ""} /> {t("Check now")}
						</Button>
					}
				/>
				{auto !== null && (
					<SwitchRow
						label={t("Update automatically")}
						description={t("Download new versions in the background. Off: Kroma only tells you a new version is out.")}
						checked={auto}
						onChange={(v) => {
							setAuto(v);
							void window.kroma.saveSettings({ autoUpdate: v });
						}}
					/>
				)}
				<Row label={t("What's new")} control={<Button variant="ghost" size="sm" onClick={() => void window.kroma.openExternal("https://heang-dev.github.io/kroma/changelog/")}><ExternalLink /> {t("Changelog")}</Button>} />
			</Card>
		</Group>
	);
}

function AboutSection() {
	const [info, setInfo] = useState<Awaited<ReturnType<typeof window.kroma.info>> | null>(null);
	useEffect(() => {
		void window.kroma.info().then(setInfo);
	}, []);
	if (!info) return null;
	const tools: [string, boolean, string][] = [
		["FFmpeg", info.tools.ffmpeg && info.tools.ffprobe, info.installHints.ffmpeg],
		["yt-dlp", info.tools.ytdlp, info.installHints.ytdlp],
		[t("uv (for removing voices)"), info.tools.uv, info.installHints.uv],
	];
	return (
		<>
			<Group title={t("About")}>
				<Card>
					<Row label={`Kroma Studio ${info.version}`} description={t("Turns online videos into Khmer (and Thai, Vietnamese, Lao…) videos with subtitles and voices, posted to YouTube, Facebook and TikTok.")} />
				</Card>
			</Group>
			<UpdatesGroup />
			<Group title={t("Tools")} description={info.platform === "darwin" ? t("Installed with Homebrew; Kroma finds them on its own.") : t("FFmpeg and yt-dlp come with Kroma. uv is only needed for removing the original voices.")}>
				<Card>
					{tools.map(([name, ok, install]) => (
						<Row
							key={name}
							label={name}
							description={ok ? undefined : <span className="font-mono">{install}</span>}
							control={
								ok ? (
									<Badge variant="secondary" className="gap-1">
										<CircleCheck className="text-success" /> {t("Installed")}
									</Badge>
								) : (
									<Badge variant="destructive" className="gap-1">
										<CircleX /> {t("Missing")}
									</Badge>
								)
							}
						/>
					))}
				</Card>
			</Group>
		</>
	);
}

// ── Controls ──

/** An API key row: never shows the saved key; type a new one and save, or remove it. */
function KeyRow({ label, saved, locked, placeholder, keyUrl, onSave }: { label: string; saved: boolean; locked?: boolean; placeholder: string; keyUrl?: string; onSave: (value: string | null) => Promise<void> }) {
	const [draft, setDraft] = useState("");
	const [editing, setEditing] = useState(!saved);
	useEffect(() => setEditing(!saved), [saved]);
	return (
		<Row
			label={
				<span className="flex items-center gap-2">
					{label}
					{saved && (
						<Badge variant="secondary" className="gap-1 text-[10px]">
							<CircleCheck className="text-success" /> {t("Saved")}
						</Badge>
					)}
				</span>
			}
			description={
				<>
					{locked && !saved && (
						<span className="block text-warning">
							{t("A key is saved, but this version of Kroma can't read it from the keychain. Paste it again (or reopen Kroma and choose Always Allow when the Mac asks).")}
						</span>
					)}
					{keyUrl && (
						<button type="button" className="inline-flex items-center gap-1 underline-offset-2 hover:text-foreground hover:underline" onClick={() => void window.kroma.openExternal(keyUrl)}>
							{t("Get a key")} <ExternalLink className="size-3" />
						</button>
					)}
				</>
			}
			control={
				editing ? (
					<form
						className="flex gap-1.5"
						onSubmit={(e) => {
							e.preventDefault();
							if (!draft.trim()) return;
							void onSave(draft.trim()).then(() => setDraft(""));
						}}
					>
						<Input type="password" className="w-56 text-xs" placeholder={placeholder} value={draft} onChange={(e) => setDraft(e.target.value)} aria-label={label} autoComplete="off" />
						<Button type="submit" size="sm" disabled={!draft.trim()}>
							{t("Save")}
						</Button>
						{saved && (
							<Button type="button" variant="ghost" size="sm" onClick={() => setEditing(false)}>
								{t("Cancel")}
							</Button>
						)}
					</form>
				) : (
					<span className="flex gap-1.5">
						<Button variant="outline" size="sm" onClick={() => setEditing(true)}>
							{t("Replace")}
						</Button>
						<Button variant="ghost" size="sm" className="text-destructive hover:text-destructive" onClick={() => void onSave(null)}>
							{t("Remove")}
						</Button>
					</span>
				)
			}
		/>
	);
}

/** A text field that saves when you leave it or press Enter. */
function DraftInput({ value, onCommit, className, placeholder }: { value: string; onCommit: (v: string) => void; className?: string; placeholder?: string }) {
	const [draft, setDraft] = useState(value);
	useEffect(() => setDraft(value), [value]);
	const commit = () => draft.trim() && draft !== value && onCommit(draft.trim());
	return <Input className={`text-xs ${className ?? ""}`} placeholder={placeholder} value={draft} onChange={(e) => setDraft(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === "Enter" && commit()} />;
}
