import { createReadStream, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import type { LibraryPlace } from "@shared/cloud";
import { downloadAsMedia, listDownloads, rememberDownload } from "./mediaLibrary";
import { LIBRARY, intoLibrary, libraryInfo, librarySize, moveLibrary, readStored, restartForLibrary, toStored, writeStored } from "./library";
import { extname, join, sep } from "node:path";
import { Readable } from "node:stream";
import { BrowserWindow, Menu, app, clipboard, dialog, ipcMain, protocol, session, shell, systemPreferences } from "electron";
import { parseSubtitles } from "@shared/srt";
import { type CaptionRequest, type ExportRequest, type MediaItem, type MyStyle, type Project, type PublishPlatform, type PublishRequest, type Settings, type StoryRequest, UI_ZOOM_STEPS, isKvsVoice } from "@shared/types";
import { fallbackCount, findGlossaryTerms, translateToKhmer, writeCaptions, type TranslateLine, translateTitles } from "./ai";
import { lineGenders } from "./pitch";
import { fileThumbnail, siteThumbnail } from "./thumbs";
import { avatarList, chooseAvatar, clearAvatar } from "./avatars";
import { loadGlossary, loadSeriesCast, saveGlossary, saveSeriesCast } from "./glossary";
import type { CastEntry } from "@shared/castVoices";
import { detectBurnedSubtitles } from "./hardsubs";
import { coverFrame, pickCoverTime, saveCover } from "./cover";
import { clearSeriesCover, loadSeriesCover, saveSeriesCover, seriesProjects } from "./seriesCover";
import type { CoverSettings } from "@shared/cover";
import type { GlossaryTerm } from "@shared/glossary";
import { defaultDownloadDir, downloadLink, LIBRARY_DIR } from "./download";

const defaultExportDir = () => join(LIBRARY_DIR, "Exports");
import { exportVideo } from "./export";
import { listGeminiModels } from "./gemini";
import { probe } from "./media";
import { mediaVisuals } from "./visuals";
import { firstRun, loadSettings, saveSettings, viewOf } from "./settings";
import { resolveUiLanguage, setUiLanguage, t, uiLanguage } from "@shared/i18n";
import { loadMyStyles, saveMyStyles } from "./styles";
import { loadPresets, savePresets } from "./channels";
import type { ChannelPreset } from "@shared/channels";
import { findTool, installHint } from "./tools";
import { mediaPath } from "@shared/media";
import { transcribe, transcribeGaps, transcribeWindows } from "./transcribe";
import { cloneVoice, deleteKvsVoice, kvsSamplePath, kvsStatus, listKvsVoices, makePresetVoice, presetVoice, saveRecording, speakWithKvs } from "./kvs";
import { removeVoices, type SeparationQuality } from "./separate";
import { deleteStory, listStories, readStory, tellStory } from "./story";
import { cannotStart, engineLog, engineStartedByKroma, installEngine, installState, isInstalling, isLocalEngine, removeEngine, startEngine, stopEngine } from "./engine";
import { instantSample, synthesizeLines } from "./voice";
import { type CharacterLine, type FoundCharacter, type TimedLine, type VoiceChoice, findCharacters, findCharactersByListening } from "./characters";
import { recapAI, writeRecap } from "./recap";
import type { RecapRequest } from "@shared/recap";
import { checkForUpdates, downloadUpdate, installUpdate, startUpdater, updateState } from "./updater";
import { connectLink, ensureProfile, facebookPages, postAccount, postProfiles, postedBefore, publish } from "./publish";
import { addDownloads, markSentToBatch, importProjects, pickImport, cancelDownload, clearFinished, downloadState, fetchTitles, listLinks, listPlatforms, listSource, removeDownload, retryDownload, retryFailed, setDownloadOptions, setDownloadsPaused, showDownload, startDownloadCenter, stopDownloads } from "./downloads";
import type { DownloadOptions, ListedVideo } from "@shared/downloads";
import type { SystemNotice } from "@shared/notify";
import { notificationsBlocked, openNotificationSettings, playNoticeSound, setUnreadBadge, showNotifyLog, showSystemNotice } from "./notify";
import { batchExportPath, pickProjects, readBatch, writeBatch } from "./batch";
import type { BatchState, PostFormat } from "@shared/batch";
import { applyLookToFiles, listSeries, pickLookProject } from "./look";
import type { Look } from "@shared/look";
import { findEmotions, shortenLines } from "./voicefit";
import type { ShortenLine } from "@shared/voicefit";

// Media files are streamed to the editor through kroma://media/<path>, with Range support so long videos seek instantly.
// The automated smoke test gets its own settings and autosave, so it never touches yours.
if (process.env.KROMA_SMOKE === "1") {
	const dir = join(app.getPath("temp"), "kroma-smoke");
	rmSync(dir, { recursive: true, force: true });
	app.setPath("userData", dir);
} else if (process.env.KROMA_USER_DATA) {
	// Test runs of a development build use their own settings: a differently signed build must never touch the
	// real settings (the keychain won't open its keys for it).
	app.setPath("userData", process.env.KROMA_USER_DATA);
}

protocol.registerSchemesAsPrivileged([{ scheme: "kroma", privileges: { standard: true, secure: true, stream: true, supportFetchAPI: true, corsEnabled: true } }]);

const MIME: Record<string, string> = { ".mp4": "video/mp4", ".m4v": "video/mp4", ".mov": "video/quicktime", ".webm": "video/webm", ".mkv": "video/x-matroska", ".mp3": "audio/mpeg", ".m4a": "audio/mp4", ".wav": "audio/wav", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png", ".webp": "image/webp", ".gif": "image/gif" };

function serveMedia(request: Request): Response {
	const path = mediaPath(new URL(request.url).pathname);
	let size: number;
	try {
		size = statSync(path).size;
	} catch {
		return new Response("Not found", { status: 404 });
	}
	const type = MIME[extname(path).toLowerCase()] ?? "application/octet-stream";
	const range = request.headers.get("range")?.match(/bytes=(\d*)-(\d*)/);
	if (!range) {
		return new Response(Readable.toWeb(createReadStream(path)) as ReadableStream, { headers: { "Content-Type": type, "Content-Length": String(size), "Accept-Ranges": "bytes", "Access-Control-Allow-Origin": "*" } });
	}
	const start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
	const end = range[1] && range[2] ? Math.min(Number(range[2]), size - 1) : size - 1;
	return new Response(Readable.toWeb(createReadStream(path, { start, end })) as ReadableStream, {
		status: 206,
		headers: { "Content-Type": type, "Content-Length": String(end - start + 1), "Content-Range": `bytes ${start}-${end}/${size}`, "Accept-Ranges": "bytes", "Access-Control-Allow-Origin": "*" },
	});
}

const tasks = new Map<string, AbortController>();

// Several windows can be open, each with its own project. Each window has a slot (1, 2, …): slot 1 keeps the usual
// autosave (reopened at launch), other slots autosave to their own file, removed when that window is closed.
const slots = new Map<number, number>();
const slotOf = (sender: Electron.WebContents) => slots.get(sender.id) ?? 1;
const autosavePath = (slot: number) => join(app.getPath("userData"), slot === 1 ? "autosave.json" : `autosave-${slot}.json`);
/** The window a dialog belongs to: the one the user is working in. */
const focused = () => (BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows()[0])!;

function createWindow(): void {
	const used = new Set(slots.values());
	let slot = 1;
	while (used.has(slot)) slot++;
	// A new window opens a little below and right of the one you're in, like other Mac apps.
	const from = BrowserWindow.getFocusedWindow()?.getBounds();
	const win = new BrowserWindow({
		width: from?.width ?? 1500,
		height: from?.height ?? 940,
		...(from ? { x: from.x + 28, y: from.y + 28 } : {}),
		minWidth: 1100,
		minHeight: 700,
		backgroundColor: "#0e0f12",
		...(process.platform === "darwin"
			? // Centred in the 44px title bar, which keeps its size at every interface zoom (see .title-bar in styles.css).
				{ titleBarStyle: "hiddenInset" as const, trafficLightPosition: { x: 16, y: 16 } }
			: // Windows and Linux: Kroma's own title bar, with the system's minimize / maximize / close drawn on the right
				// (recoloured to the theme by the editor, see window:titleBar).
				{ titleBarStyle: "hidden" as const, titleBarOverlay: { color: "#0e0f12", symbolColor: "#e5e5e5", height: 44 }, icon: windowIcon() }),
		show: false,
		// The interface language goes in with the window, so its very first paint is already in that language.
		webPreferences: { preload: join(__dirname, "../preload/index.js"), sandbox: true, contextIsolation: true, additionalArguments: [`--kroma-language=${uiLanguage()}`] },
	});
	// The saved interface size, applied before the window shows and again after every reload.
	const contentsId = win.webContents.id;
	slots.set(contentsId, slot);
	win.webContents.on("did-finish-load", () => win.webContents.setZoomFactor(loadSettings().uiZoom));
	win.once("ready-to-show", () => win.show());
	// Closing an extra window with unsaved work asks first (the editor flags it); its autosave then goes away.
	win.webContents.on("will-prevent-unload", (event) => {
		const choice = dialog.showMessageBoxSync(win, { type: "warning", buttons: [t("Close Window"), t("Cancel")], defaultId: 1, cancelId: 1, message: t("Close this window?"), detail: t("This window's project has changes that aren't saved to a file. Save it first ({shortcut}) to keep them.", { shortcut: process.platform === "darwin" ? "⌘S" : "Ctrl+S" }) });
		if (choice === 0) event.preventDefault();
	});
	win.on("closed", () => {
		slots.delete(contentsId);
		if (slot !== 1) rmSync(autosavePath(slot), { force: true });
	});
	// Full screen hides the traffic lights, so the title bar drops the space it keeps for them.
	win.on("enter-full-screen", () => win.webContents.send("fullscreen:changed", true));
	win.on("leave-full-screen", () => win.webContents.send("fullscreen:changed", false));
	win.webContents.setWindowOpenHandler(({ url }) => {
		void shell.openExternal(url);
		return { action: "deny" };
	});
	if (process.env.ELECTRON_RENDERER_URL) void win.loadURL(process.env.ELECTRON_RENDERER_URL);
	else void win.loadFile(join(__dirname, "../renderer/index.html"));
}

/** Linux shows this in the taskbar (Windows and Mac take the icon from the app itself). */
function windowIcon(): string | undefined {
	if (process.platform !== "linux") return undefined;
	const icon = [join(process.resourcesPath ?? "", "icon.png"), join(__dirname, "../../resources/icon.png")].find((p) => existsSync(p));
	return icon;
}

// ── Interface size (⌘+ / ⌘− / ⌘0, like a browser) ──

function setZoom(zoom: number): number {
	const value = Math.round(Math.min(UI_ZOOM_STEPS[UI_ZOOM_STEPS.length - 1], Math.max(UI_ZOOM_STEPS[0], zoom)) * 100) / 100;
	saveSettings({ uiZoom: value });
	for (const w of BrowserWindow.getAllWindows()) {
		w.webContents.setZoomFactor(value);
		w.webContents.send("zoom:changed", value);
	}
	return value;
}

function stepZoom(direction: 1 | -1 | 0): number {
	if (direction === 0) return setZoom(1);
	const current = loadSettings().uiZoom;
	const steps = [...UI_ZOOM_STEPS];
	const next = direction > 0 ? steps.find((z) => z > current + 0.001) : [...steps].reverse().find((z) => z < current - 0.001);
	return setZoom(next ?? current);
}

/**
 * App menu: the standard macOS menus, with View's zoom items wired to the saved interface size. Every item has its
 * label written out (the roles' own labels follow the computer's language, not Kroma's), and it's built again when
 * the interface language changes.
 */
function buildMenu(): void {
	const zoomItems: Electron.MenuItemConstructorOptions[] = [
		{ label: t("Actual Size"), accelerator: "CmdOrCtrl+0", click: () => stepZoom(0) },
		{ label: t("Zoom In"), accelerator: "CmdOrCtrl+=", click: () => stepZoom(1) },
		{ label: t("Zoom In"), accelerator: "CmdOrCtrl+Plus", visible: false, acceleratorWorksWhenHidden: true, click: () => stepZoom(1) },
		{ label: t("Zoom Out"), accelerator: "CmdOrCtrl+-", click: () => stepZoom(-1) },
	];
	const mac = process.platform === "darwin";
	const name = app.name;
	const sep: Electron.MenuItemConstructorOptions = { type: "separator" };
	const appMenu: Electron.MenuItemConstructorOptions[] = mac
		? [
				{
					label: name,
					submenu: [
						{ role: "about", label: t("About {app}", { app: name }) },
						sep,
						{ role: "services", label: t("Services") },
						sep,
						{ role: "hide", label: t("Hide {app}", { app: name }) },
						{ role: "hideOthers", label: t("Hide Others") },
						{ role: "unhide", label: t("Show All") },
						sep,
						{ role: "quit", label: t("Quit {app}", { app: name }) },
					],
				},
			]
		: [];
	Menu.setApplicationMenu(
		Menu.buildFromTemplate([
			...appMenu,
			{
				label: t("File"),
				submenu: [{ label: t("New Window"), accelerator: "CmdOrCtrl+Shift+N", click: () => createWindow() }, sep, { role: "close", label: t("Close Window") }, ...(mac ? [] : ([{ role: "quit", label: t("Exit") }] as Electron.MenuItemConstructorOptions[]))],
			},
			{
				label: t("Edit"),
				submenu: [
					{ role: "undo", label: t("Undo") },
					{ role: "redo", label: t("Redo") },
					sep,
					{ role: "cut", label: t("Cut") },
					{ role: "copy", label: t("Copy") },
					{ role: "paste", label: t("Paste") },
					...(mac ? ([{ role: "pasteAndMatchStyle", label: t("Paste and Match Style") }] as Electron.MenuItemConstructorOptions[]) : []),
					{ role: "delete", label: t("Delete") },
					{ role: "selectAll", label: t("Select All") },
				],
			},
			{ label: t("View"), submenu: [...zoomItems, sep, { role: "togglefullscreen", label: t("Toggle Full Screen") }, ...(app.isPackaged ? [] : ([sep, { role: "reload" }, { role: "toggleDevTools" }] as Electron.MenuItemConstructorOptions[]))] },
			{
				label: t("Window"),
				role: "window",
				submenu: [{ role: "minimize", label: t("Minimize") }, { role: "zoom", label: t("Zoom") }, ...(mac ? ([sep, { role: "front", label: t("Bring All to Front") }] as Electron.MenuItemConstructorOptions[]) : ([{ role: "close", label: t("Close") }] as Electron.MenuItemConstructorOptions[]))],
			},
		]),
	);
	buildDockMenu();
}

/** Right-click the Dock icon (Mac) or the taskbar button (Windows) → New Window. */
function buildDockMenu(): void {
	app.dock?.setMenu(Menu.buildFromTemplate([{ label: t("New Window"), click: () => createWindow() }]));
	if (process.platform === "win32") app.setUserTasks([{ program: process.execPath, arguments: "--new-window", iconPath: process.execPath, iconIndex: 0, title: t("New Window"), description: t("Open another Kroma window") }]);
}

/** Runs a long task with progress events and cancellation by task id. */
function task<T>(taskId: string, work: (progress: (p: number, m: string) => void, signal: AbortSignal, partial: (data: unknown) => void) => Promise<T>): Promise<T> {
	const controller = new AbortController();
	tasks.set(taskId, controller);
	// Every window hears it; only the one that started the task (it knows the id) shows it.
	const progress = (p: number, message: string) => {
		for (const w of BrowserWindow.getAllWindows()) w.webContents.send("task:progress", { taskId, progress: p, message });
	};
	// Results that come in before the task ends (translated lines, batch by batch).
	const partial = (data: unknown) => {
		for (const w of BrowserWindow.getAllWindows()) w.webContents.send("task:partial", { taskId, data });
	};
	return work(progress, controller.signal, partial).finally(() => tasks.delete(taskId));
}

/** Named when the dialog opens, so the name follows the interface language. */
const videoFilters = () => [{ name: t("Video"), extensions: ["mp4", "mov", "m4v", "mkv", "webm", "avi", "flv", "ts"] }];

/** Writes a file whole or not at all (through a temporary file), so a crash mid-save can't leave half a project. */
function writeWhole(target: string, content: string): void {
	const temp = `${target}.saving`;
	writeFileSync(temp, content);
	renameSync(temp, target);
}

function registerIpc(): void {
	ipcMain.handle("app:info", (e) => ({
		slot: slotOf(e.sender),
		tools: { ffmpeg: Boolean(findTool("ffmpeg")), ffprobe: Boolean(findTool("ffprobe")), ytdlp: Boolean(findTool("yt-dlp")), uv: Boolean(findTool("uvx")) },
		platform: process.platform,
		installHints: { ffmpeg: installHint("ffmpeg"), ytdlp: installHint("yt-dlp"), uv: installHint("uvx") },
		libraryDir: LIBRARY_DIR,
		version: app.getVersion(),
		smoke: process.env.KROMA_SMOKE === "1" || process.env.KROMA_E2E === "1",
		// End-to-end runs use the real settings (your keys) but must not touch your autosaved project.
		e2e: process.env.KROMA_E2E === "1",
		firstRun: firstRun(),
	}));

	ipcMain.handle("settings:get", () => viewOf(loadSettings()));
	ipcMain.handle("styles:get", () => loadMyStyles());
	ipcMain.handle("styles:set", (_e, list: MyStyle[]) => saveMyStyles(list));
	ipcMain.handle("channels:get", () => loadPresets());
	ipcMain.handle("channels:set", (_e, list: ChannelPreset[]) => savePresets(list));
	ipcMain.handle("gemini:models", () => {
		const key = loadSettings().geminiKey;
		return key ? listGeminiModels(key) : [];
	});
	ipcMain.handle("zoom:set", (_e, zoom: number) => setZoom(zoom));
	ipcMain.handle("settings:save", (_e, patch: Partial<Record<keyof Settings, string | number | boolean | null>>) => {
		const view = saveSettings(patch);
		// A new interface language: the menus and messages from here on, and every window, switch at once.
		if ("uiLanguage" in patch) applyUiLanguage();
		return view;
	});
	ipcMain.handle("ui:language", () => uiLanguage());

	ipcMain.handle("media:open", async () => {
		const res = await dialog.showOpenDialog(focused(), { properties: ["openFile", "multiSelections"], filters: videoFilters() });
		if (res.canceled) return [];
		// In a cloud library, files from elsewhere are copied in (./library), so the project opens on any computer.
		return Promise.all(res.filePaths.map(async (p) => probe(await intoLibrary(p))));
	});
	// Media → Your downloads (./mediaLibrary): every downloaded video, and adding one to the project.
	ipcMain.handle("media:downloads", () => listDownloads());
	ipcMain.handle("media:fromDownload", (_e, path: string) => downloadAsMedia(path));
	ipcMain.handle("media:remember", (_e, path: string, info: { title?: string; titleTranslated?: string; sourceUrl?: string }) => rememberDownload(path, info));
	ipcMain.handle("media:probe", async (_e, path: string) => probe(await intoLibrary(path)));
	ipcMain.handle("media:visuals", (_e, path: string, duration: number) => mediaVisuals(path, duration));
	ipcMain.handle("media:readSubtitles", (_e, path: string) => parseSubtitles(readFileSync(path, "utf8")));

	ipcMain.handle("task:cancel", (_e, taskId: string) => tasks.get(taskId)?.abort());
	ipcMain.handle("task:download", (_e, taskId: string, url: string) => task(taskId, (p, s) => downloadLink(url, loadSettings().cookiesBrowser, loadSettings().downloadDir, p, s)));
	ipcMain.handle("task:voice", (_e, taskId: string, lines: { id: string; text: string; style?: string }[], voice: string, rate: number) =>
		task(taskId, async (p, s) => {
			if (!isKvsVoice(voice)) return synthesizeLines(lines, voice, rate, p, s);
			// A template without its saved sample gets one first, so every line (now and later) sounds the same.
			const name = voice.startsWith("kvs-design:") ? voice.slice("kvs-design:".length) : null;
			if (name && !presetVoice(name)) await makePresetVoice(loadSettings(), name, (v, m) => p(-1, `Preparing the voice "${name}" (once): ${m.replace(/^Voice engine: /, "")}`), s);
			return speakWithKvs(loadSettings(), lines, voice, p, s);
		}),
	);
	ipcMain.handle("voice:sample", (_e, voice: string, rate: number) => (isKvsVoice(voice) ? kvsSamplePath(voice) : instantSample(voice, rate)));
	ipcMain.handle("task:presetVoice", (_e, taskId: string, name: string) => task(taskId, (p, s) => (presetVoice(name) ? Promise.resolve(presetVoice(name)) : makePresetVoice(loadSettings(), name, p, s))));
	ipcMain.handle("kvs:status", async () => {
		const settings = loadSettings();
		return {
			...(await kvsStatus(settings)),
			local: isLocalEngine(settings.kvsUrl),
			cannotStart: cannotStart(settings),
			startedByKroma: engineStartedByKroma(),
			installed: installState(),
			installing: isInstalling(),
		};
	});
	ipcMain.handle("kvs:start", () => startEngine(loadSettings()));
	ipcMain.handle("kvs:stop", () => stopEngine());
	ipcMain.handle("kvs:engineLog", () => shell.showItemInFolder(engineLog()));
	ipcMain.handle("kvs:voices", () => listKvsVoices());
	// The voice engine itself (src/main/engine.ts): install once, then start / stop.
	ipcMain.handle("task:installEngine", (_e, taskId: string) => task(taskId, (p, s) => installEngine(p, s)));
	ipcMain.handle("kvs:removeEngine", () => removeEngine());
	ipcMain.handle("kvs:delete", (_e, id: string) => deleteKvsVoice(id));
	ipcMain.handle("kvs:pickRecording", async () => {
		const res = await dialog.showOpenDialog(focused(), { properties: ["openFile"], filters: [{ name: t("Recording"), extensions: ["wav", "mp3", "m4a", "aac", "ogg", "flac", "mp4", "mov", "webm"] }] });
		return res.canceled ? null : res.filePaths[0];
	});
	ipcMain.handle("task:separate", (_e, taskId: string, path: string, duration: number, quality: SeparationQuality) => task(taskId, (p, s) => removeVoices(path, duration, quality, p, s)));
	// Story studio (src/main/story.ts).
	ipcMain.handle("task:story", (_e, taskId: string, request: StoryRequest) => task(taskId, (p, s) => tellStory(loadSettings(), request, p, s)));
	ipcMain.handle("task:storyRedo", (_e, taskId: string, id: string, line: number) =>
		task(taskId, (p, s) => {
			const old = readStory(id);
			if (!old) throw new Error(t("That story is gone."));
			return tellStory(loadSettings(), old, p, s, { from: id, line });
		}),
	);
	ipcMain.handle("story:list", () => listStories());
	ipcMain.handle("story:delete", (_e, id: string) => deleteStory(id));
	ipcMain.handle("story:show", (_e, id: string) => {
		const story = readStory(id);
		if (story?.audio) shell.showItemInFolder(story.audio);
	});
	/** Saves the story's audio (MP3, or WAV) where you choose, with its subtitles (.srt) next to it. */
	ipcMain.handle("story:saveAs", async (_e, id: string) => {
		const story = readStory(id);
		if (!story?.audio) throw new Error(t("This story has no audio."));
		const ext = extname(story.audio).slice(1);
		const res = await dialog.showSaveDialog(focused(), { defaultPath: `${story.title.replace(/[\\/:*?"<>|]+/g, " ").trim() || "Story"}.${ext}`, filters: [{ name: t("Audio"), extensions: [ext] }] });
		if (res.canceled || !res.filePath) return null;
		writeFileSync(res.filePath, readFileSync(story.audio));
		if (story.srt) writeFileSync(res.filePath.replace(/\.[^.\\/]+$/, "") + ".srt", readFileSync(story.srt));
		return res.filePath;
	});
	ipcMain.handle("task:clone", (_e, taskId: string, name: string, recording: string, transcript?: string) => task(taskId, (p, s) => cloneVoice(loadSettings(), name, recording, p, s, transcript)));
	ipcMain.handle("recording:save", (_e, bytes: Uint8Array) => saveRecording(bytes));
	// macOS asks once for the microphone; afterwards it's on/off in System Settings → Privacy → Microphone.
	ipcMain.handle("mic:access", async () => {
		if (process.platform !== "darwin" || process.env.KROMA_SMOKE === "1") return "granted"; // tests use a fake microphone
		const status = systemPreferences.getMediaAccessStatus("microphone");
		if (status === "not-determined") return (await systemPreferences.askForMediaAccess("microphone")) ? "granted" : "denied";
		return status;
	});
	// Copying text (works whether or not the window has focus, unlike the browser's clipboard).
	ipcMain.handle("clipboard:write", (_e, text: string) => clipboard.writeText(String(text)));
	ipcMain.handle("mic:settings", () => shell.openExternal("x-apple.systempreferences:com.apple.preference.security?Privacy_Microphone"));
	ipcMain.handle("task:transcribe", (_e, taskId: string, path: string, duration: number, language: string) =>
		task(taskId, (p, s) => transcribe(path, duration, language, loadSettings(), p, s)),
	);
	ipcMain.handle("task:transcribeGaps", (_e, taskId: string, path: string, duration: number, gaps: { start: number; end: number }[], language: string) =>
		task(taskId, (p, s) => transcribeGaps(path, duration, gaps, language, loadSettings(), p, s)),
	);
	ipcMain.handle("task:listenWindows", (_e, taskId: string, path: string, windows: { start: number; end: number }[], language: string) =>
		task(taskId, (p, s) => transcribeWindows(path, windows, language, loadSettings(), p, s)),
	);
	// A video title in the subtitles' language (empty when the translator isn't set up or fails).
	ipcMain.handle("title:translate", async (_e, title: string, language?: string) => {
		try {
			return (await translateTitles([title], language ?? "km", loadSettings()))[0] ?? "";
		} catch {
			return "";
		}
	});
	ipcMain.handle("task:translate", (_e, taskId: string, lines: TranslateLine[], notes: string, language?: string, projectPath?: string | null) =>
		task(taskId, async (p, s, partial) => {
			const translations = await translateToKhmer(lines, notes, loadSettings(), p, s, language, false, loadGlossary(projectPath), (batch) => partial(batch));
			return { translations, fallback: fallbackCount.get(lines) ?? 0 };
		}),
	);
	// Episode covers: a frame, a good moment, and saving next to the exports.
	ipcMain.handle("cover:frame", (_e, path: string, seconds: number) => coverFrame(path, seconds));
	ipcMain.handle("cover:pickTime", (_e, path: string, duration: number) => pickCoverTime(path, duration));
	ipcMain.handle("seriesCover:get", (_e, projectPath: string | null) => loadSeriesCover(projectPath));
	ipcMain.handle("seriesCover:set", (_e, projectPath: string, design: Partial<CoverSettings>, jpg?: Uint8Array) => saveSeriesCover(projectPath, design, jpg));
	ipcMain.handle("seriesCover:clear", (_e, projectPath: string) => clearSeriesCover(projectPath));
	ipcMain.handle("seriesCover:projects", (_e, projectPath: string) => seriesProjects(projectPath));
	ipcMain.handle("cover:save", (_e, projectPath: string | null, name: string, format: PostFormat, jpg: Uint8Array) => saveCover(projectPath, name, format, jpg));
	// Burned-in subtitles: where they are in a video, to cover them.
	ipcMain.handle("task:findHardsubs", (_e, taskId: string, path: string, duration: number) => task(taskId, (p, s) => detectBurnedSubtitles(path, duration, (f) => p(f, "Looking for burned-in subtitles"), s)));
	// The series glossary (shared by the projects in a folder), and finding names for it.
	ipcMain.handle("glossary:get", (_e, projectPath: string | null) => loadGlossary(projectPath));
	ipcMain.handle("glossary:set", (_e, projectPath: string, terms: GlossaryTerm[]) => saveGlossary(projectPath, terms));
	ipcMain.handle("cast:get", (_e, projectPath: string | null) => loadSeriesCast(projectPath));
	ipcMain.handle("cast:set", (_e, projectPath: string | null, cast: CastEntry[]) => saveSeriesCast(projectPath, cast));
	ipcMain.handle("task:glossaryFind", (_e, taskId: string, pairs: { source: string; text: string }[], language?: string) => task(taskId, (_p, s) => findGlossaryTerms(pairs, language, loadSettings(), s)));
	// Man or woman for each line by the voice's pitch: no AI, no key (./pitch).
	ipcMain.handle("task:genders", (_e, taskId: string, mediaPath: string, lines: { id: string; start: number; end: number }[], backgroundPath?: string) => task(taskId, (p, s) => lineGenders(mediaPath, backgroundPath, lines, p, s)));
	ipcMain.handle("task:charactersListen", (_e, taskId: string, mediaPath: string, lines: TimedLine[], voices: VoiceChoice[], notes: string, existing?: FoundCharacter[], fixed?: Record<string, string>) =>
		task(taskId, (p, s) => findCharactersByListening(mediaPath, lines, voices, notes, loadSettings(), p, s, existing ?? [], fixed ?? {})),
	);
	ipcMain.handle("task:characters", (_e, taskId: string, lines: CharacterLine[], voices: VoiceChoice[], notes: string, existing?: FoundCharacter[], fixed?: Record<string, string>) =>
		task(taskId, (p, s) => findCharacters(lines, voices, notes, loadSettings(), p, s, existing ?? [], fixed ?? {})),
	);
	// Recap narration: frames + subtitles → one narrator's lines (names from the series glossary).
	ipcMain.handle("task:recap", (_e, taskId: string, request: RecapRequest) => task(taskId, async (p, s) => writeRecap(request, loadGlossary(request.projectPath), recapAI(loadSettings()), p, s)));
	// Voice fit: shorter lines for lines that run too fast, and an emotion per line (Gemini or Claude).
	ipcMain.handle("task:shortenLines", (_e, taskId: string, lines: ShortenLine[], notes: string, language?: string, projectPath?: string | null) =>
		task(taskId, (p, s) => shortenLines(lines, notes, language, loadGlossary(projectPath), loadSettings(), p, s)),
	);
	ipcMain.handle("task:findEmotions", (_e, taskId: string, lines: { id: string; source: string; text: string }[], notes: string) => task(taskId, (p, s) => findEmotions(lines, notes, loadSettings(), p, s)));
	// Posting through Upload-Post (key and profile from Settings → Posting).
	ipcMain.handle("post:account", () => postAccount(loadSettings().postKey));
	ipcMain.handle("post:profiles", () => postProfiles(loadSettings().postKey));
	ipcMain.handle("post:connect", async () => {
		const s = loadSettings();
		const profile = await ensureProfile(s.postKey, s.postProfile);
		if (profile !== s.postProfile) saveSettings({ postProfile: profile });
		await shell.openExternal(await connectLink(s.postKey, profile));
		return profile;
	});
	ipcMain.handle("post:facebookPages", () => {
		const s = loadSettings();
		return s.postProfile ? facebookPages(s.postKey, s.postProfile) : [];
	});
	ipcMain.handle("post:postedBefore", (_e, wanted: { platform: PublishPlatform; title: string }[]) => {
		const s = loadSettings();
		return postedBefore(s.postKey, s.postProfile, wanted);
	});
	// A question with its own buttons (the renderer's confirm() only has OK and Cancel). Answers the button's index.
	ipcMain.handle("dialog:ask", async (e, q: { message: string; detail?: string; buttons: string[]; cancelId: number }) => {
		const win = BrowserWindow.fromWebContents(e.sender);
		const opts = { type: "question" as const, message: q.message, detail: q.detail, buttons: q.buttons, cancelId: q.cancelId, defaultId: 0, noLink: true };
		return (win ? await dialog.showMessageBox(win, opts) : await dialog.showMessageBox(opts)).response;
	});
	ipcMain.handle("task:publish", (_e, taskId: string, req: PublishRequest) => task(taskId, (p, s) => publish(loadSettings().postKey, req, p, s)));
	ipcMain.handle("task:captions", (_e, taskId: string, req: CaptionRequest) => task(taskId, (_p, s) => writeCaptions(req, loadSettings(), s)));
	ipcMain.handle("task:export", (_e, taskId: string, req: ExportRequest) => task(taskId, (p, s) => exportVideo(req, p, s)));

	// Exports go straight into the export folder (a free name, never overwriting), or through the Save dialog when asked.
	const exportTarget = async (name: string, ext: "mp4" | "srt"): Promise<string | null> => {
		const settings = loadSettings();
		const dir = settings.exportDir || defaultExportDir();
		mkdirSync(dir, { recursive: true });
		const safe = name.replace(/[/\\:*?"<>|]+/g, " ").replace(/\s+/g, " ").trim() || "Kroma export";
		if (settings.askExportPath) {
			const filters = ext === "mp4" ? [{ name: t("MP4 video"), extensions: ["mp4"] }] : [{ name: t("SubRip subtitles"), extensions: ["srt"] }];
			const res = await dialog.showSaveDialog(focused(), { defaultPath: join(dir, `${safe}.${ext}`), filters });
			return res.canceled || !res.filePath ? null : res.filePath;
		}
		let target = join(dir, `${safe}.${ext}`);
		for (let n = 2; existsSync(target); n++) target = join(dir, `${safe} (${n}).${ext}`);
		return target;
	};
	ipcMain.handle("dialog:saveVideo", (_e, name: string) => exportTarget(name, "mp4"));
	ipcMain.handle("dialog:pickImage", async () => {
		const res = await dialog.showOpenDialog(focused(), { properties: ["openFile"], filters: [{ name: t("Image"), extensions: ["png", "jpg", "jpeg", "webp", "gif"] }] });
		return res.canceled ? null : intoLibrary(res.filePaths[0]);
	});
	ipcMain.handle("dialog:chooseFolder", async (_e, current: string) => {
		const res = await dialog.showOpenDialog(focused(), { defaultPath: current || app.getPath("videos"), properties: ["openDirectory", "createDirectory"] });
		return res.canceled ? null : res.filePaths[0];
	});
	// Where Kroma keeps your work (./library): the clouds on this computer, moving the library, restarting into it.
	ipcMain.handle("library:info", () => libraryInfo());
	ipcMain.handle("library:size", () => librarySize());
	ipcMain.handle("task:moveLibrary", (_e, taskId: string, place: LibraryPlace, customDir?: string) =>
		task(taskId, async (p, s) => {
			const from = LIBRARY.dir;
			const to = await moveLibrary(place, customDir, p, s);
			// Folders chosen inside the old library follow it.
			const settings = loadSettings();
			const moved = (dir: string) => (dir && (dir === from || dir.startsWith(from + sep)) ? join(to, dir.slice(from.length + 1)) : null);
			const patch: Record<string, string> = {};
			const exportDir = moved(settings.exportDir);
			const downloadDir = moved(settings.downloadDir);
			if (exportDir) patch.exportDir = exportDir;
			if (downloadDir) patch.downloadDir = downloadDir;
			if (Object.keys(patch).length) saveSettings(patch);
			return to;
		}),
	);
	ipcMain.handle("library:restart", () => restartForLibrary());
	ipcMain.handle("folders:defaults", () => ({ exportDir: defaultExportDir(), downloadDir: defaultDownloadDir(), libraryDir: LIBRARY_DIR, cloudLibrary: LIBRARY.place !== "local" }));
	ipcMain.handle("shell:openFolder", (_e, dir: string) => {
		mkdirSync(dir, { recursive: true });
		void shell.openPath(dir);
	});
	ipcMain.handle("srt:import", async () => {
		const res = await dialog.showOpenDialog(focused(), { properties: ["openFile"], filters: [{ name: t("Subtitles"), extensions: ["srt", "vtt"] }] });
		return res.canceled ? null : parseSubtitles(readFileSync(res.filePaths[0], "utf8"));
	});
	ipcMain.handle("srt:export", async (_e, name: string, content: string) => {
		const target = await exportTarget(name, "srt");
		if (!target) return null;
		writeFileSync(target, content);
		return target;
	});

	ipcMain.handle("project:save", async (_e, project: Project, path: string | null) => {
		let target = path;
		if (!target) {
			const res = await dialog.showSaveDialog(focused(), { defaultPath: join(LIBRARY_DIR, `${project.name}.kroma`), filters: [{ name: t("Kroma project"), extensions: ["kroma"] }] });
			if (res.canceled || !res.filePath) return null;
			target = res.filePath;
		}
		writeStored(target, project);
		return target;
	});
	// Opens a project by its path (the Download Center's "Open project").
	ipcMain.handle("project:read", (_e, path: string) => readStored<Project>(path));
	// Download Center (src/main/downloads.ts).
	ipcMain.handle("downloads:list", (_e, text: string) => listLinks(text));
	ipcMain.handle("downloads:listMore", (_e, url: string, start: number) => listSource(url, start));
	ipcMain.handle("downloads:titles", (_e, urls: string[]) => fetchTitles(urls));
	ipcMain.handle("avatars:list", () => avatarList());
	ipcMain.handle("avatars:choose", (e, voice: string) => chooseAvatar(BrowserWindow.fromWebContents(e.sender) ?? focused(), String(voice)));
	ipcMain.handle("avatars:clear", (_e, voice: string) => clearAvatar(String(voice)));
	ipcMain.handle("thumb:site", (_e, url: string) => siteThumbnail(String(url)));
	ipcMain.handle("thumb:file", (_e, path: string, at?: number) => fileThumbnail(String(path), typeof at === "number" ? at : undefined));
	ipcMain.handle("downloads:add", (_e, videos: ListedVideo[], group: string, groupSize: number | undefined) => addDownloads(videos, group, groupSize));
	ipcMain.handle("downloads:state", () => downloadState());
	ipcMain.handle("downloads:retry", (_e, id: string) => retryDownload(id));
	ipcMain.handle("downloads:retryFailed", () => retryFailed());
	ipcMain.handle("downloads:cancel", (_e, id: string) => cancelDownload(id));
	ipcMain.handle("downloads:remove", (_e, id: string) => removeDownload(id));
	ipcMain.handle("downloads:clearFinished", () => clearFinished());
	ipcMain.handle("downloads:sentToBatch", (_e, ids: string[]) => markSentToBatch(ids));
	ipcMain.handle("downloads:setOptions", (_e, options: Partial<DownloadOptions>) => setDownloadOptions(options));
	ipcMain.handle("downloads:pause", (_e, paused: boolean) => setDownloadsPaused(paused));
	ipcMain.handle("downloads:show", (_e, id: string) => showDownload(id));
	ipcMain.handle("downloads:platforms", () => listPlatforms());
	ipcMain.handle("downloads:pickImport", (_e, kind: "files" | "folder") => pickImport(focused(), kind));
	// In a cloud library, imported files are copied in (./library), so their projects open on any computer.
	ipcMain.handle("downloads:import", async (_e, files: { media: MediaItem; index: number }[], group: string, groupSize: number) =>
		importProjects(await Promise.all(files.map(async (f) => ({ ...f, media: { ...f.media, path: await intoLibrary(f.media.path) } }))), group, groupSize),
	);
	// Batch (src/main/batch.ts): the list, picking projects, and where exports go.
	ipcMain.handle("batch:read", () => readBatch());
	ipcMain.handle("batch:write", (_e, state: BatchState) => writeBatch(state));
	ipcMain.handle("batch:pickProjects", () => pickProjects(focused()));
	ipcMain.handle("batch:exportPath", (_e, projectPath: string, format: PostFormat) => batchExportPath(projectPath, format));
	// The series' look (src/main/look.ts): the other episodes in the project's folder, and giving them the look.
	ipcMain.handle("look:series", (_e, projectPath: string, look: Look) => listSeries(projectPath, look));
	ipcMain.handle("look:apply", (_e, paths: string[], look: Look, openPath: string | null) => applyLookToFiles(paths, look, openPath));
	ipcMain.handle("look:pickProject", (_e, current?: string) => pickLookProject(focused(), current));
	ipcMain.handle("project:open", async () => {
		const res = await dialog.showOpenDialog(focused(), { properties: ["openFile"], defaultPath: LIBRARY_DIR, filters: [{ name: t("Kroma project"), extensions: ["kroma"] }] });
		if (res.canceled) return null;
		const project = readStored<Project>(res.filePaths[0]);
		return { project, path: res.filePaths[0] };
	});

	// Autosave: the editor writes the open project here a moment after every change, and reopens it at launch.
	// Each window has its own autosave file (see slots).
	ipcMain.handle("autosave:write", (e, project: Project, path: string | null) => writeWhole(autosavePath(slotOf(e.sender)), JSON.stringify(toStored({ project, path }))));
	ipcMain.handle("autosave:read", (e) => {
		try {
			return readStored<{ project: Project; path: string | null }>(autosavePath(slotOf(e.sender)));
		} catch {
			return null;
		}
	});

	// The window buttons on Windows and Linux follow the light / dark theme.
	ipcMain.handle("window:titleBar", (e, color: string, symbolColor: string) => {
		if (process.platform === "darwin") return;
		BrowserWindow.fromWebContents(e.sender)?.setTitleBarOverlay({ color, symbolColor, height: 44 });
	});
	// Updates (see updater.ts).
	ipcMain.handle("update:get", () => updateState());
	// A check from the buttons follows "Update automatically": off means it only says a new version is out (Download is yours to press).
	ipcMain.handle("update:check", () => checkForUpdates(loadSettings().autoUpdate));
	ipcMain.handle("update:download", () => downloadUpdate());
	ipcMain.handle("update:install", () => installUpdate());
	// Notifications (see notify.ts): the window decides when (in the background, or a failure); the settings decide whether.
	ipcMain.handle("notify:system", (e, notice: SystemNotice) => showSystemNotice(notice, BrowserWindow.fromWebContents(e.sender)));
	ipcMain.handle("notify:sound", (_e, name: string) => playNoticeSound(String(name)));
	ipcMain.handle("notify:badge", (_e, count: number) => setUnreadBadge(Number(count) || 0));
	ipcMain.handle("notify:showLog", () => showNotifyLog());
	ipcMain.handle("notify:blocked", () => notificationsBlocked());
	ipcMain.handle("notify:openSystemSettings", () => openNotificationSettings());
	ipcMain.handle("file:exists", (_e, path: string) => existsSync(path));
	ipcMain.handle("shell:show", (_e, path: string) => shell.showItemInFolder(path));
	ipcMain.handle("shell:open", (_e, url: string) => {
		if (/^https:\/\//.test(url)) void shell.openExternal(url);
	});
}

// One Kroma at a time: opening it again (or "New Window" from the Windows taskbar) opens a window in the running app,
// so two copies never write the same autosave. Test runs start their own copy.
const testRun = process.env.KROMA_SMOKE === "1" || process.env.KROMA_E2E === "1";
const firstCopy = testRun || app.requestSingleInstanceLock();
if (!firstCopy) app.quit();
app.on("second-instance", (_e, argv) => {
	const existing = BrowserWindow.getAllWindows()[0];
	if (argv.includes("--new-window") || !existing) return createWindow();
	if (existing.isMinimized()) existing.restore();
	existing.focus();
});
if (process.platform === "win32") app.setAppUserModelId("kh.kroma.studio");

/** Sets the interface language from the settings (and the computer's locale), and tells the windows and menus. */
function applyUiLanguage(): void {
	const language = resolveUiLanguage(loadSettings().uiLanguage, app.getLocale());
	const changed = language !== uiLanguage();
	setUiLanguage(language);
	if (!changed) return;
	buildMenu();
	for (const w of BrowserWindow.getAllWindows()) w.webContents.send("ui:language", language);
}

app.whenReady().then(() => {
	setUiLanguage(resolveUiLanguage(loadSettings().uiLanguage, app.getLocale()));
	if (!firstCopy) return;
	protocol.handle("kroma", serveMedia);
	// The editor may use the microphone (recording a voice to clone); nothing else (camera, screen, …).
	const audioOnly = (permission: string, mediaTypes?: string[]) => permission === "media" && (mediaTypes ?? ["audio"]).every((t) => t === "audio");
	session.defaultSession.setPermissionRequestHandler((_wc, permission, callback, details) => callback(audioOnly(permission, (details as { mediaTypes?: string[] }).mediaTypes)));
	session.defaultSession.setPermissionCheckHandler((_wc, permission) => permission === "media");
	registerIpc();
	// The download queue carries on from last time (not in the smoke test, which must stay offline).
	startDownloadCenter(process.env.KROMA_SMOKE !== "1");
	buildMenu();
	createWindow();
	startUpdater(() => loadSettings().autoUpdate);
	// "Start the engine with Kroma" (Settings → Voice Engine): quietly, so a missing setup never gets in the way.
	if (loadSettings().kvsAutoStart && !testRun) void startEngine(loadSettings()).catch(() => undefined);
	// From source (bun run dev) the Dock would show Electron's own icon; the installed app has Kroma's in its bundle.
	if (!app.isPackaged && process.platform === "darwin") {
		const icon = join(__dirname, "../../resources/icon.png");
		if (existsSync(icon)) app.dock?.setIcon(icon);
	}
	app.on("activate", () => {
		if (BrowserWindow.getAllWindows().length === 0) createWindow();
	});
});

// An engine Kroma started stops with Kroma.
app.on("will-quit", () => {
	stopEngine();
	stopDownloads();
});

app.on("window-all-closed", () => {
	if (process.platform !== "darwin") app.quit();
});
