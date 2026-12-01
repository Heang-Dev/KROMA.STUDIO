import { posix, win32 } from "node:path";
import { describe, expect, it } from "vitest";
import { type FolderSystem, findClouds, fromLibraryPaths, toLibraryPaths } from "./cloud";

/** A pretend computer with these folders. */
function computer(platform: string, home: string, dirs: string[], env: Record<string, string> = {}): FolderSystem {
	const path = platform === "win32" ? win32 : posix;
	const set = new Set(dirs.map((d) => path.normalize(d)));
	return {
		platform,
		home,
		env,
		join: (...parts) => path.join(...parts),
		isDir: (p) => set.has(path.normalize(p)),
		list: (dir) => {
			const base = path.normalize(dir).replace(/[\\/]+$/, "") + path.sep;
			return [...new Set([...set].filter((d) => d.startsWith(base)).map((d) => d.slice(base.length).split(path.sep)[0]))];
		},
	};
}

describe("finding cloud folders", () => {
	it("finds Google Drive, OneDrive, iCloud and Dropbox on a Mac", () => {
		const home = "/Users/me";
		const found = findClouds(
			computer("darwin", home, [
				`${home}/Library/CloudStorage/GoogleDrive-me@gmail.com/My Drive`,
				`${home}/Library/CloudStorage/GoogleDrive-me@gmail.com/Shared drives`,
				`${home}/Library/CloudStorage/OneDrive-SchoolName`,
				`${home}/Library/CloudStorage/OneDrive-Personal`,
				`${home}/Library/Mobile Documents/com~apple~CloudDocs`,
				`${home}/Library/CloudStorage/Dropbox`,
			]),
		);
		expect(found.gdrive).toBe(`${home}/Library/CloudStorage/GoogleDrive-me@gmail.com/My Drive`);
		expect(found.onedrive).toBe(`${home}/Library/CloudStorage/OneDrive-Personal`);
		expect(found.icloud).toBe(`${home}/Library/Mobile Documents/com~apple~CloudDocs`);
		expect(found.dropbox).toBe(`${home}/Library/CloudStorage/Dropbox`);
	});

	it("finds My Drive under its own language's name", () => {
		const home = "/Users/me";
		const found = findClouds(computer("darwin", home, [`${home}/Library/CloudStorage/GoogleDrive-me@gmail.com/Mon Drive`, `${home}/Library/CloudStorage/GoogleDrive-me@gmail.com/.Encrypted`]));
		expect(found.gdrive).toBe(`${home}/Library/CloudStorage/GoogleDrive-me@gmail.com/Mon Drive`);
	});

	it("finds Google Drive's drive letter and OneDrive's folder on Windows", () => {
		const home = "C:\\Users\\me";
		const found = findClouds(computer("win32", home, ["G:\\My Drive", "C:\\Users\\me\\OneDrive"], { OneDrive: "C:\\Users\\me\\OneDrive" }));
		expect(found.gdrive).toBe("G:\\My Drive");
		expect(found.onedrive).toBe("C:\\Users\\me\\OneDrive");
		expect(found.icloud).toBeUndefined();
	});

	it("leaves out what isn't installed", () => {
		expect(findClouds(computer("darwin", "/Users/me", []))).toEqual({});
		expect(findClouds(computer("linux", "/home/me", ["/home/me/Dropbox"]))).toEqual({ dropbox: "/home/me/Dropbox" });
	});
});

describe("library paths", () => {
	const mac = "/Users/me/Library/CloudStorage/GoogleDrive-me@gmail.com/My Drive/Kroma Studio";
	const project = {
		media: [{ path: `${mac}/downloads/Drama/01 - EP1.mp4`, siteSubtitles: { zh: `${mac}/downloads/Drama/01.zh.srt` } }],
		voice: { lines: { c1: { path: `${mac}/voice-cache/kvs-abc.wav`, text: "សួស្តី" } } },
		objects: [{ path: "/Users/me/Desktop/logo.png" }],
		name: "EP1",
		count: 3,
	};

	it("writes paths inside the library relative to it, and leaves others", () => {
		const stored = toLibraryPaths(project, mac);
		expect(stored.media[0].path).toBe("@library/downloads/Drama/01 - EP1.mp4");
		expect(stored.media[0].siteSubtitles.zh).toBe("@library/downloads/Drama/01.zh.srt");
		expect(stored.voice.lines.c1.path).toBe("@library/voice-cache/kvs-abc.wav");
		expect(stored.objects[0].path).toBe("/Users/me/Desktop/logo.png");
		expect(stored.name).toBe("EP1");
		expect(stored.count).toBe(3);
	});

	it("opens on another computer, where the library is somewhere else", () => {
		const stored = toLibraryPaths(project, mac);
		const onWindows = fromLibraryPaths(stored, "G:\\My Drive\\Kroma Studio", win32.join);
		expect(onWindows.media[0].path).toBe("G:\\My Drive\\Kroma Studio\\downloads\\Drama\\01 - EP1.mp4");
		const back = fromLibraryPaths(stored, mac, posix.join);
		expect(back).toEqual(project);
	});

	it("doesn't take a folder that only starts with the library's name", () => {
		expect(toLibraryPaths(`${mac} old/x.mp4`, mac)).toBe(`${mac} old/x.mp4`);
		expect(toLibraryPaths(mac, mac)).toBe(mac);
	});

	it("reads Windows paths in either slash and case", () => {
		expect(toLibraryPaths("g:\\my drive\\kroma studio\\projects\\a.kroma", "G:\\My Drive\\Kroma Studio")).toBe("@library/projects/a.kroma");
	});
});
