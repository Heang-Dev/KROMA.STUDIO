import { BrowserWindow, session } from "electron";
import { bestDouyinFile, collectionVideos, type DouyinDetail, type DouyinFile, douyinCollectionUrl, douyinPageUrl, douyinVideoId, type RawEpisode } from "@shared/douyin";
import { t } from "@shared/i18n";

// Reads a Douyin video's details the way a visitor's browser does (shared/douyin explains why): the video page opens
// in a hidden, muted window with its own cookies (never your browser's, no account), and the details the page asks
// for are read as they arrive. The window closes as soon as they're in.

const DETAIL = "/aweme/v1/web/aweme/detail/";
const TIMEOUT = 45_000;
const PARTITION = "persist:kroma-douyin";

/** Details read in the last few minutes, so listing a link and then downloading it opens the page once. */
const recent = new Map<string, { file: DouyinFile; at: number }>();
const FRESH = 10 * 60_000;

export async function readDouyinVideo(url: string, maxHeight = 1080, signal?: AbortSignal): Promise<DouyinFile> {
	const key = `${url} ${maxHeight}`;
	const known = recent.get(key);
	if (known && Date.now() - known.at < FRESH) return known.file;
	const detail = await pageDetail(douyinPageUrl(await opened(url, signal)), signal);
	const file = bestDouyinFile(detail, maxHeight);
	if (!file) throw new Error(t("This Douyin video isn't available (removed, private, or the link is wrong)."));
	recent.set(key, { file, at: Date.now() });
	return file;
}

/**
 * Where a share link leads (…/video/<number>). Asked plainly, not in the page: a browser seeing Douyin for the first
 * time can be sent to a recommended video instead.
 */
async function opened(url: string, signal?: AbortSignal): Promise<string> {
	if (douyinVideoId(url)) return url;
	try {
		const response = await fetch(url, { redirect: "follow", signal, headers: { "User-Agent": CHROME } });
		void response.body?.cancel();
		return response.url || url;
	} catch {
		if (signal?.aborted) throw new Error("Cancelled");
		throw new Error(t("Couldn't reach Douyin. Check your connection and try again."));
	}
}

const CHROME = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";

/**
 * A collection's (合集) episodes. Its link opens its first episode's page; the list is then asked for from inside the
 * page, so Douyin's own scripts sign each request, a page of 20 at a time.
 */
export async function readDouyinCollection(url: string, signal?: AbortSignal): Promise<{ title: string; videos: ReturnType<typeof collectionVideos> }> {
	const id = url.match(/collection\/(\d+)/)?.[1];
	if (!id) throw new Error(t("This Douyin collection isn't available (removed, private, or the link is wrong)."));
	const { detail, list } = await pageDetail(douyinCollectionUrl(id), signal, async (detail, win) => ({ detail, list: (await win.webContents.executeJavaScript(listScript(id))) as { name?: string; episodes: RawEpisode[] } }));
	const videos = collectionVideos(list.episodes);
	if (!videos.length) throw new Error(t("This Douyin collection isn't available (removed, private, or the link is wrong)."));
	const title = list.name?.trim() || bestDouyinFile(detail)?.collection?.title || `Douyin ${id}`;
	return { title, videos };
}

/** Runs in the page: every page of the collection's list (at most 1,000 videos), cut down to what Kroma needs. */
const listScript = (id: string) => `(async () => {
	const episodes = [];
	let name;
	let cursor = 0;
	for (let page = 0; page < 50; page++) {
		const response = await fetch("/aweme/v1/web/mix/aweme/?device_platform=webapp&aid=6383&channel=channel_pc_web&mix_id=${id}&count=20&cursor=" + cursor, { credentials: "include" });
		const json = await response.json();
		for (const a of json.aweme_list || []) {
			name = name || (a.mix_info && a.mix_info.mix_name);
			episodes.push({ id: a.aweme_id, desc: a.desc, duration: a.duration, episode: a.mix_info && a.mix_info.statis && a.mix_info.statis.current_episode, cover: a.video && a.video.cover && a.video.cover.url_list && a.video.cover.url_list[0] });
		}
		if (!json.has_more || !(json.aweme_list || []).length) break;
		cursor = json.cursor;
	}
	return { name, episodes };
})()`;

function pageDetail(pageUrl: string, signal?: AbortSignal): Promise<DouyinDetail>;
function pageDetail<T>(pageUrl: string, signal: AbortSignal | undefined, use: (detail: DouyinDetail, win: BrowserWindow) => Promise<T>): Promise<T>;
function pageDetail<T>(pageUrl: string, signal?: AbortSignal, use?: (detail: DouyinDetail, win: BrowserWindow) => Promise<T>): Promise<T | DouyinDetail> {
	const pageSession = session.fromPartition(PARTITION);
	// A plain Chrome, as Douyin expects (Electron's own name in it gets a different page).
	const agent = pageSession.getUserAgent().replace(/\s(Electron|kroma-studio|Kroma Studio)\/\S+/gi, "");
	const win = new BrowserWindow({
		show: false,
		width: 1280,
		height: 800,
		webPreferences: { partition: PARTITION, sandbox: true, contextIsolation: true, nodeIntegration: false, backgroundThrottling: false },
	});
	win.webContents.setAudioMuted(true);
	// Nothing on the page may open other windows.
	win.webContents.setWindowOpenHandler(() => ({ action: "deny" }));

	return new Promise<T | DouyinDetail>((resolve, reject) => {
		const requests = new Set<string>();
		let done = false;
		const finish = (error: Error | null, detail?: DouyinDetail) => {
			if (done) return;
			done = true;
			clearTimeout(timer);
			signal?.removeEventListener("abort", onAbort);
			try {
				win.webContents.debugger.detach();
			} catch {
				// Already detached.
			}
			const close = () => !win.isDestroyed() && win.destroy();
			if (error) {
				close();
				reject(error);
			} else if (use) {
				// Still in the page (the window closes after): what else is needed from it.
				const late = setTimeout(close, TIMEOUT);
				use(detail!, win)
					.then(resolve, (e: unknown) => reject(signal?.aborted ? new Error("Cancelled") : e instanceof Error ? e : new Error(String(e))))
					.finally(() => {
						clearTimeout(late);
						close();
					});
			} else {
				close();
				resolve(detail!);
			}
		};
		const onAbort = () => finish(new Error("Cancelled"));
		const seen: string[] = [];
		let returns = 0;
		const timer = setTimeout(() => {
			if (!win.isDestroyed()) console.warn(`Douyin page timed out at ${win.webContents.getURL()} ("${win.webContents.getTitle()}"); saw: ${seen.join(", ") || "nothing"}`);
			// Sent away from the video, or Douyin's robot check loaded: it's holding videos back from this computer.
			const checking = returns > 0 || seen.some((r) => /verifycenter|captcha/.test(r));
			finish(new Error(checking ? t("Douyin is checking for robots and holding videos back for now. Wait a few minutes, then try again.") : t("Douyin didn't send the video's details in time. Check your connection and try again.")));
		}, TIMEOUT);
		signal?.addEventListener("abort", onAbort);

		const devtools = win.webContents.debugger;
		try {
			devtools.attach("1.3");
		} catch (error) {
			finish(error instanceof Error ? error : new Error(String(error)));
			return;
		}
		devtools.on("message", (_event, method, params) => {
			if (method === "Network.responseReceived" && /\/aweme\/v1\/web\/|verifycenter|captcha/.test(params.response?.url ?? "")) seen.push(`${params.response.url.split("?")[0].replace(/^https:\/\/[^/]+/, "")} ${params.response.status}`);
			// The page also asks for other videos' details (what to watch next): only this video's count.
			if (method === "Network.responseReceived" && params.response?.url?.includes(DETAIL)) {
				const asked = new URL(params.response.url).searchParams.get("aweme_id");
				const showing = douyinVideoId(pageUrl) ?? douyinVideoId(win.webContents.getURL());
				if (asked && asked === showing) requests.add(params.requestId);
			}
			else if (method === "Network.loadingFinished" && requests.has(params.requestId)) {
				requests.delete(params.requestId);
				devtools
					.sendCommand("Network.getResponseBody", { requestId: params.requestId })
					.then(({ body, base64Encoded }: { body: string; base64Encoded: boolean }) => {
						const detail = JSON.parse(base64Encoded ? Buffer.from(body, "base64").toString("utf8") : body) as DouyinDetail;
						// The page may ask more than once (an empty answer first): wait for one with the video.
						if (detail.aweme_detail !== undefined) finish(null, detail);
					})
					.catch(() => undefined);
			}
		});
		// Douyin sometimes sends a page elsewhere (a feed with another video over it, …/jingxuan?modal_id=…): back to
		// this video's page, twice at most. A link that only showed its number once opened goes to that video's page.
		win.webContents.on("did-navigate", (_event, address) => {
			if (done) return;
			const wanted = douyinVideoId(pageUrl);
			const showing = address.match(/\/video\/(\d+)/)?.[1];
			const target = wanted ? (showing === wanted ? null : pageUrl) : showing ? null : douyinPageUrl(address);
			if (target && target !== address && returns++ < 2) void win.webContents.loadURL(target, { userAgent: agent }).catch(() => undefined);
		});
		// Not waited for: on a window with no page yet the answer only comes once something loads.
		void devtools.sendCommand("Network.enable").catch(() => undefined);
		win.webContents.loadURL(pageUrl, { userAgent: agent }).catch((error: Error) => {
			// A page that keeps loading still sends the details; only a failed start is an error.
			if (!done && /ERR_(NAME|INTERNET|CONNECTION|ADDRESS|NETWORK)/.test(error.message)) finish(new Error(t("Couldn't reach Douyin. Check your connection and try again.")));
		});
	});
}
