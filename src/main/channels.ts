import { existsSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { app } from "electron";
import { type ChannelPreset, cleanPresets } from "@shared/channels";
import { fromStored, toStored } from "./library";

// Channel presets (shared/channels): a channel's whole setup, saved once and used for any project or batch.
const file = () => join(app.getPath("userData"), "channels.json");

export function loadPresets(): ChannelPreset[] {
	if (!existsSync(file())) return [];
	try {
		return cleanPresets(fromStored(JSON.parse(readFileSync(file(), "utf8"))));
	} catch {
		return [];
	}
}

export function savePresets(list: ChannelPreset[]): ChannelPreset[] {
	const clean = cleanPresets(list);
	// A temporary file first, so a crash never leaves half a file.
	const tmp = `${file()}.${process.pid}.tmp`;
	try {
		writeFileSync(tmp, JSON.stringify(toStored(clean), null, "\t"));
		renameSync(tmp, file());
	} catch (err) {
		rmSync(tmp, { force: true });
		throw err;
	}
	return clean;
}
