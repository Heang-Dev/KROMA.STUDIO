// Where Kroma keeps your work (its library): a cloud folder that syncs (Google Drive by default, OneDrive, iCloud
// Drive, Dropbox), this computer, or any folder. The pure rules live here: finding each cloud's folder on the
// computer, and writing paths so a project opens on any computer that syncs the same library.

export type LibraryPlace = "gdrive" | "onedrive" | "icloud" | "dropbox" | "local" | "custom";

export interface CloudInfo {
	id: Exclude<LibraryPlace, "local" | "custom">;
	name: string;
	/** Free space with a free account. */
	free: string;
	/** Where to get its desktop app. */
	getUrl: string;
	/** The systems it has a desktop app for. */
	platforms: string[];
}

/** The clouds, in the order they're offered: Google Drive first (the default). */
export const CLOUDS: CloudInfo[] = [
	{ id: "gdrive", name: "Google Drive", free: "15 GB", getUrl: "https://www.google.com/drive/download/", platforms: ["darwin", "win32"] },
	{ id: "onedrive", name: "OneDrive", free: "5 GB", getUrl: "https://www.microsoft.com/microsoft-365/onedrive/download", platforms: ["darwin", "win32"] },
	{ id: "icloud", name: "iCloud Drive", free: "5 GB", getUrl: "https://support.apple.com/guide/mac-help/use-icloud-drive-mchle5a61431/mac", platforms: ["darwin"] },
	{ id: "dropbox", name: "Dropbox", free: "2 GB", getUrl: "https://www.dropbox.com/install", platforms: ["darwin", "win32", "linux"] },
];

export interface LibraryState {
	dir: string;
	place: LibraryPlace;
	/** The chosen cloud folder isn't on this computer now (signed out, or its app was removed): this computer's library is used meanwhile. */
	missing?: string;
}

export interface LibraryOption {
	place: LibraryPlace;
	/** Where the library would be (or is): <cloud folder>/Kroma Studio. Missing for a cloud that isn't installed. */
	dir?: string;
	current: boolean;
	/** It already holds a Kroma library (another computer keeps its work there): a move adds to it, replacing nothing. */
	hasLibrary?: boolean;
}

export interface LibraryInfo {
	current: LibraryState;
	options: LibraryOption[];
	/** The Kroma Studio folder on this computer still has work in it (after a move it stays until you delete it). */
	computerHasWork: boolean;
}

/** The library's own folder inside a cloud (or any) folder. */
export const LIBRARY_NAME = "Kroma Studio";

/** What the finder needs from the computer (so it can be tested without one). */
export interface FolderSystem {
	platform: string;
	home: string;
	env: Record<string, string | undefined>;
	/** The names in a folder ([] when it doesn't exist). */
	list: (dir: string) => string[];
	isDir: (path: string) => boolean;
	join: (...parts: string[]) => string;
}

/**
 * The folder each installed cloud syncs (its root, e.g. ".../GoogleDrive-me@gmail.com/My Drive"), by cloud. Clouds
 * whose app isn't on this computer are left out.
 */
export function findClouds(fs: FolderSystem): Partial<Record<CloudInfo["id"], string>> {
	const found: Partial<Record<CloudInfo["id"], string>> = {};
	const first = (paths: (string | undefined)[]) => paths.find((p): p is string => Boolean(p) && fs.isDir(p as string));
	const storage = fs.join(fs.home, "Library", "CloudStorage");
	const inStorage = (prefix: string) =>
		fs
			.list(storage)
			.filter((n) => n.startsWith(prefix))
			.sort()
			.map((n) => fs.join(storage, n));

	// Google Drive: the "My Drive" folder (its name follows the system's language, so: the folder that isn't
	// "Shared drives" or hidden).
	const myDrive = (account: string) => {
		const names = fs.list(account).filter((n) => !n.startsWith(".") && !/^(Shared drives|Other computers|Computers)$/i.test(n) && fs.isDir(fs.join(account, n)));
		const mine = names.find((n) => n === "My Drive") ?? names[0];
		return mine ? fs.join(account, mine) : undefined;
	};
	if (fs.platform === "darwin") {
		found.gdrive = first([...inStorage("GoogleDrive-").map(myDrive), fs.join(fs.home, "Google Drive", "My Drive"), fs.join(fs.home, "Google Drive")]);
		// Personal OneDrive before a work one.
		const onedrives = inStorage("OneDrive-");
		found.onedrive = first([...onedrives.filter((p) => /OneDrive-Personal$/.test(p)), ...onedrives, fs.join(fs.home, "OneDrive")]);
		found.icloud = first([fs.join(fs.home, "Library", "Mobile Documents", "com~apple~CloudDocs")]);
		found.dropbox = first([...inStorage("Dropbox"), fs.join(fs.home, "Dropbox")]);
	} else if (fs.platform === "win32") {
		// Google Drive for desktop shows up as a drive (G:) with "My Drive" in it.
		const letters = "GHIJKLMNOPQRSTUVWXYZDEF".split("").map((l) => `${l}:\\`);
		found.gdrive = first([...letters.map((root) => myDrive(root)).filter((p) => p && /My Drive$/i.test(p)), fs.join(fs.home, "Google Drive", "My Drive"), fs.join(fs.home, "Google Drive")]);
		found.onedrive = first([fs.env.OneDriveConsumer, fs.env.OneDrive, fs.env.OneDriveCommercial, fs.join(fs.home, "OneDrive")]);
		found.dropbox = first([fs.join(fs.home, "Dropbox")]);
	} else {
		found.dropbox = first([fs.join(fs.home, "Dropbox")]);
	}
	for (const key of Object.keys(found) as CloudInfo["id"][]) if (!found[key]) delete found[key];
	return found;
}

/** How a path inside the library is written in Kroma's files: relative to the library, so any computer finds it. */
export const LIBRARY_PREFIX = "@library/";

/** `value` with every path inside `root` written as "@library/…" (deep: any string anywhere in it). */
export function toLibraryPaths<T>(value: T, root: string): T {
	const roots = [root, root.replace(/\\/g, "/")].map((r) => r.replace(/[\\/]+$/, ""));
	const map = (text: string): string => {
		for (const r of roots) {
			if (text.length > r.length && (text[r.length] === "/" || text[r.length] === "\\") && sameStart(text, r)) {
				return LIBRARY_PREFIX + text.slice(r.length + 1).replace(/\\/g, "/");
			}
		}
		return text;
	};
	return deepMap(value, map);
}

/** `value` with every "@library/…" path made a full path in `root` (written with `join`). */
export function fromLibraryPaths<T>(value: T, root: string, join: (...parts: string[]) => string): T {
	return deepMap(value, (text) => (text.startsWith(LIBRARY_PREFIX) ? join(root, ...text.slice(LIBRARY_PREFIX.length).split("/")) : text));
}

/** Windows and macOS paths ignore case; Linux's don't (a wrong guess there only means a path stays full). */
function sameStart(text: string, root: string): boolean {
	const start = text.slice(0, root.length);
	return /^[a-zA-Z]:[\\/]/.test(root) || root.startsWith("/Users/") ? start.toLowerCase() === root.toLowerCase() : start === root;
}

function deepMap<T>(value: T, map: (text: string) => string): T {
	if (typeof value === "string") return map(value) as T;
	if (Array.isArray(value)) return value.map((v) => deepMap(v, map)) as T;
	if (value && typeof value === "object") {
		const out: Record<string, unknown> = {};
		for (const [k, v] of Object.entries(value)) out[k] = deepMap(v, map);
		return out as T;
	}
	return value;
}
