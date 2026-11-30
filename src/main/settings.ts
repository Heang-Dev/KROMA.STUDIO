import { copyFileSync, existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { app, safeStorage } from "electron";
import { DEFAULT_SETTINGS, type Settings, type SettingsView } from "@shared/types";
import { readMacKeys, useMacKeychain, writeMacKeys } from "./macKeys";

// API keys never sit on the disk in the clear. On a Mac they live in the login keychain (see ./macKeys: no prompt after
// updates); on Windows and Linux they're encrypted with safeStorage (DPAPI, the desktop keyring) inside settings.json.
const file = () => join(app.getPath("userData"), "settings.json");
const SECRET_KEYS = ["anthropicKey", "asrKey", "geminiKey", "kvsToken", "postKey"] as const;

function encrypt(value: string): string {
	if (!value) return "";
	return safeStorage.isEncryptionAvailable() ? `enc:${safeStorage.encryptString(value).toString("base64")}` : value;
}

/** Undefined when the keychain won't open it (a new, differently signed build; access denied). */
function decrypt(value: string): string | undefined {
	if (!value?.startsWith("enc:")) return value ?? "";
	try {
		return safeStorage.decryptString(Buffer.from(value.slice(4), "base64"));
	} catch {
		return undefined;
	}
}

/**
 * Keys the keychain wouldn't open this time, as stored (still encrypted). They're never written over by a save:
 * once the keychain lets Kroma in again (or the person pastes the key again), they work. Losing a key because one
 * build couldn't read it is what this prevents.
 */
const locked = new Map<string, string>();
export const lockedKeys = (): string[] => [...locked.keys()];

/**
 * The Mac keychain's keys, read once and kept (settings are read often). Null when Kroma doesn't use it here, or when
 * the keychain couldn't be read this time: then the keys stay where they were, in settings.json.
 */
let macKeys: Record<string, string> | null | undefined;
function macVault(): Record<string, string> | null {
	if (!useMacKeychain()) return null;
	if (macKeys === undefined) {
		try {
			macKeys = readMacKeys() ?? {};
		} catch (err) {
			console.warn("[settings] keychain unreadable; keys stay in settings.json:", err);
			macKeys = null;
		}
	}
	return macKeys;
}
function storeMacKeys(keys: Record<string, string>): boolean {
	try {
		writeMacKeys(keys);
		macKeys = Object.fromEntries(Object.entries(keys).filter(([, v]) => v));
		return true;
	} catch (err) {
		console.warn("[settings] couldn't write the keychain; keys stay in settings.json:", err);
		return false;
	}
}

/** Writes the settings file whole or not at all (through a temporary file), so a crash mid-write can't leave half of it. */
function writeFile(data: Record<string, unknown>): void {
	const temp = `${file()}.tmp`;
	writeFileSync(temp, JSON.stringify(data, null, "\t"));
	renameSync(temp, file());
}

/** A settings file that couldn't be read is kept beside the new one (settings.broken.json), not lost. */
let keptBroken = false;
function keepBroken(): void {
	if (keptBroken) return;
	keptBroken = true;
	try {
		copyFileSync(file(), join(app.getPath("userData"), "settings.broken.json"));
	} catch {
		// nothing to keep
	}
}

export function loadSettings(): Settings {
	if (!existsSync(file())) {
		// No settings file (first start, or it was removed): a Mac still has its keys in the keychain.
		const vault = macVault();
		return vault ? loadFromMacKeychain({}, { ...DEFAULT_SETTINGS }, vault) : { ...DEFAULT_SETTINGS };
	}
	try {
		const raw = JSON.parse(readFileSync(file(), "utf8")) as Partial<Settings>;
		const merged = { ...DEFAULT_SETTINGS, ...raw };
		const vault = macVault();
		if (vault) return loadFromMacKeychain(raw, merged, vault);
		for (const key of SECRET_KEYS) {
			const stored = merged[key];
			const value = decrypt(stored);
			if (value === undefined) locked.set(key, stored);
			else locked.delete(key);
			merged[key] = value ?? "";
		}
		return merged;
	} catch {
		keepBroken();
		const vault = macVault();
		return vault ? loadFromMacKeychain({}, { ...DEFAULT_SETTINGS }, vault) : { ...DEFAULT_SETTINGS };
	}
}

/**
 * Mac: the keys come from the keychain. Keys still in settings.json (from before, encrypted with safeStorage) move
 * over once: read them (macOS may ask one last time), store them in the keychain, then clear them from the file. A key
 * that can't be read stays in the file as it was (see `locked`), never lost.
 */
function loadFromMacKeychain(raw: Partial<Settings>, merged: Settings, vault: Record<string, string>): Settings {
	const moving: Record<string, string> = {};
	for (const key of SECRET_KEYS) {
		const stored = raw[key] ?? "";
		if (stored) {
			const value = decrypt(stored);
			if (value === undefined) locked.set(key, stored);
			else {
				locked.delete(key);
				if (value && !vault[key]) moving[key] = value;
			}
		} else locked.delete(key);
		merged[key] = vault[key] || moving[key] || "";
	}
	if (Object.keys(moving).length) storeMacKeys({ ...vault, ...moving });
	// Clear from the file every key the keychain now holds (if storing failed, they stay in the file and still work).
	const clearable = SECRET_KEYS.filter((key) => raw[key] && !locked.has(key) && macKeys?.[key]);
	if (clearable.length) {
		const next: Record<string, unknown> = { ...raw };
		for (const key of clearable) next[key] = "";
		writeFile(next);
	}
	return merged;
}

let firstRunAnswer: boolean | undefined;
/**
 * True only the very first time Kroma starts on this computer (no settings yet). The settings file is made then,
 * so the next start — after a restart or an update — goes straight to work instead of to the settings.
 */
export function firstRun(): boolean {
	if (firstRunAnswer === undefined) {
		firstRunAnswer = !existsSync(file());
		if (firstRunAnswer) saveSettings({});
	}
	return firstRunAnswer;
}

/** Saves the given fields. An empty secret field keeps the stored key; pass null to clear it. */
export function saveSettings(patch: Partial<Record<keyof Settings, string | number | boolean | null>>): SettingsView {
	const current = loadSettings();
	const next: Settings = { ...current };
	for (const [key, value] of Object.entries(patch) as [keyof Settings, string | number | boolean | null][]) {
		if ((SECRET_KEYS as readonly string[]).includes(key)) {
			if (value === null) (next as unknown as Record<string, unknown>)[key] = "";
			else if (typeof value === "string" && value.trim()) (next as unknown as Record<string, unknown>)[key] = value.trim();
		} else if (value !== null && value !== undefined) {
			(next as unknown as Record<string, unknown>)[key] = value;
		}
	}
	const stored: Record<string, unknown> = { ...next };
	// Mac: the keys go to the keychain, the file keeps none (only a key that can't be read yet, as it was).
	const vault = macVault();
	if (vault) {
		// Start from what the keychain holds: a key goes only when it's removed on purpose (null), never because this
		// save happened not to know it.
		const keys: Record<string, string> = { ...vault };
		for (const key of SECRET_KEYS) {
			if ((patch as Record<string, unknown>)[key] === null) delete keys[key];
			else if (next[key]) keys[key] = next[key];
		}
		const same = Object.keys(keys).length === Object.keys(vault).length && Object.entries(keys).every(([k, v]) => vault[k] === v);
		if (same || storeMacKeys(keys)) {
			for (const key of SECRET_KEYS) {
				const cleared = (patch as Record<string, unknown>)[key] === null;
				stored[key] = !next[key] && !cleared && locked.has(key) ? locked.get(key) : "";
				if (next[key] || cleared) locked.delete(key);
			}
			writeFile(stored);
			return viewOf({ ...next, ...(keys as Partial<Settings>) });
		}
	}
	for (const key of SECRET_KEYS) {
		const cleared = (patch as Record<string, unknown>)[key] === null;
		// A key this build can't read stays as it was, unless the person pasted a new one or removed it.
		stored[key] = !next[key] && !cleared && locked.has(key) ? locked.get(key) : encrypt(next[key]);
		if (next[key] || cleared) locked.delete(key);
	}
	writeFile(stored);
	return viewOf(next);
}

export function viewOf(settings: Settings): SettingsView {
	const { anthropicKey, asrKey, geminiKey, kvsToken, postKey, ...rest } = settings;
	return {
		...rest,
		hasAnthropicKey: Boolean(anthropicKey),
		hasAsrKey: Boolean(asrKey),
		hasGeminiKey: Boolean(geminiKey),
		hasKvsToken: Boolean(kvsToken),
		hasPostKey: Boolean(postKey),
		lockedKeys: lockedKeys(),
	};
}
