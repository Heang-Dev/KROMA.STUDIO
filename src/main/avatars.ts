import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { extname, join } from "node:path";
import { type BrowserWindow, dialog } from "electron";
import { LIBRARY_DIR } from "./download";
import { t } from "@shared/i18n";

// Pictures for voices: Kroma's avatar on a colour by default, or a picture you choose that matches the voice. Kept in
// the library (avatars/, with avatars.json saying which voice has which), so they follow your projects to the cloud.

const dir = () => join(LIBRARY_DIR, "avatars");
const index = () => join(dir(), "avatars.json");
const IMAGE = /^\.(png|jpe?g|webp|gif)$/i;

function read(): Record<string, string> {
	try {
		return JSON.parse(readFileSync(index(), "utf8")) as Record<string, string>;
	} catch {
		return {};
	}
}

function write(all: Record<string, string>): void {
	mkdirSync(dir(), { recursive: true });
	writeFileSync(`${index()}.part`, JSON.stringify(all, null, "\t"));
	renameSync(`${index()}.part`, index());
}

/** Every voice with its own picture: voice → the picture's path on this computer. */
export function avatarList(): Record<string, string> {
	const out: Record<string, string> = {};
	for (const [voice, name] of Object.entries(read())) {
		const path = join(dir(), name);
		if (existsSync(path)) out[voice] = path;
	}
	return out;
}

/** Asks for a picture and keeps a copy as this voice's. Null when nothing was chosen. */
export async function chooseAvatar(window: BrowserWindow, voice: string): Promise<string | null> {
	const res = await dialog.showOpenDialog(window, { title: t("A picture for this voice"), properties: ["openFile"], filters: [{ name: t("Image"), extensions: ["png", "jpg", "jpeg", "webp", "gif"] }] });
	const file = res.filePaths[0];
	if (res.canceled || !file || !IMAGE.test(extname(file))) return null;
	if (statSync(file).size > 10_000_000) throw new Error(t("That picture is too big (over 10 MB). Choose a smaller one."));
	const all = read();
	// A new name each time, so a changed picture is never the old one from a cache.
	const name = `${createHash("sha1").update(`${voice}|${Date.now()}`).digest("hex").slice(0, 12)}${extname(file).toLowerCase()}`;
	mkdirSync(dir(), { recursive: true });
	copyFileSync(file, join(dir(), name));
	if (all[voice]) rmSync(join(dir(), all[voice]), { force: true });
	all[voice] = name;
	write(all);
	return join(dir(), name);
}

/** Back to Kroma's avatar for this voice. */
export function clearAvatar(voice: string): void {
	const all = read();
	if (!all[voice]) return;
	rmSync(join(dir(), all[voice]), { force: true });
	delete all[voice];
	write(all);
}
