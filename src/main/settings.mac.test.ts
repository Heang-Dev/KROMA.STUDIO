import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

// A Mac: the keys go to the keychain through macOS's `security` tool (faked here), and old keys move over once.
const dir = mkdtempSync(join(tmpdir(), "kroma-settings-mac-"));
const vault: { keys: Record<string, string> | null; readable: boolean; writable: boolean; reads: number } = { keys: null, readable: true, writable: true, reads: 0 };
const safe = { open: true, decrypts: 0 };
vi.mock("electron", () => ({
	app: { getPath: () => dir },
	safeStorage: {
		isEncryptionAvailable: () => true,
		encryptString: (v: string) => Buffer.from(`sealed:${v}`),
		decryptString: (b: Buffer) => {
			safe.decrypts++;
			if (!safe.open) throw new Error("keychain locked");
			return b.toString().replace(/^sealed:/, "");
		},
	},
}));
vi.mock("./macKeys", () => ({
	useMacKeychain: () => true,
	readMacKeys: () => {
		vault.reads++;
		if (!vault.readable) throw new Error("no keychain");
		return vault.keys ? { ...vault.keys } : null;
	},
	writeMacKeys: (keys: Record<string, string>) => {
		if (!vault.writable) throw new Error("denied");
		vault.keys = Object.fromEntries(Object.entries(keys).filter(([, v]) => v));
	},
}));
const sealed = (v: string) => `enc:${Buffer.from(`sealed:${v}`).toString("base64")}`;
const file = join(dir, "settings.json");
const stored = () => JSON.parse(readFileSync(file, "utf8")) as Record<string, string>;

async function fresh() {
	vi.resetModules();
	return import("./settings");
}

describe("API keys on a Mac", () => {
	beforeEach(() => {
		Object.assign(vault, { keys: null, readable: true, writable: true, reads: 0 });
		Object.assign(safe, { open: true, decrypts: 0 });
		writeFileSync(file, "{}");
	});
	afterAll(() => rmSync(dir, { recursive: true, force: true }));

	it("keeps new keys in the keychain, never in settings.json", async () => {
		const { saveSettings, loadSettings } = await fresh();
		saveSettings({ geminiKey: " AIza-1 ", theme: "light" });
		expect(vault.keys).toEqual({ geminiKey: "AIza-1" });
		expect(stored().geminiKey).toBe("");
		expect(stored().theme).toBe("light");
		expect(loadSettings().geminiKey).toBe("AIza-1");
		saveSettings({ geminiKey: null });
		expect(vault.keys).toEqual({});
		expect(loadSettings().geminiKey).toBe("");
	});

	it("moves old encrypted keys over once, then reads only the keychain", async () => {
		writeFileSync(file, JSON.stringify({ geminiKey: sealed("old-gemini"), kvsToken: sealed("tok"), theme: "dark" }));
		const { loadSettings } = await fresh();
		expect(loadSettings()).toMatchObject({ geminiKey: "old-gemini", kvsToken: "tok", theme: "dark" });
		expect(vault.keys).toEqual({ geminiKey: "old-gemini", kvsToken: "tok" });
		expect(stored()).toMatchObject({ geminiKey: "", kvsToken: "", theme: "dark" });
		const before = safe.decrypts;
		expect(loadSettings().geminiKey).toBe("old-gemini");
		expect(safe.decrypts).toBe(before); // no more safeStorage (no more prompts)
		expect(vault.reads).toBe(1); // read once, then kept
	});

	it("never loses a key it can't read yet", async () => {
		writeFileSync(file, JSON.stringify({ geminiKey: sealed("locked-one") }));
		safe.open = false;
		const { loadSettings, saveSettings, lockedKeys } = await fresh();
		expect(loadSettings().geminiKey).toBe("");
		expect(lockedKeys()).toContain("geminiKey");
		saveSettings({ theme: "light", kvsToken: "t" });
		expect(stored().geminiKey).toBe(sealed("locked-one"));
		safe.open = true;
		expect(loadSettings().geminiKey).toBe("locked-one");
		expect(vault.keys).toEqual({ kvsToken: "t", geminiKey: "locked-one" });
		expect(stored().geminiKey).toBe("");
	});

	it("keeps keys in settings.json when the keychain can't be used", async () => {
		vault.writable = false;
		writeFileSync(file, JSON.stringify({ geminiKey: sealed("g") }));
		const { loadSettings, saveSettings } = await fresh();
		expect(loadSettings().geminiKey).toBe("g");
		expect(stored().geminiKey).toBe(sealed("g"));
		saveSettings({ postKey: "p" });
		expect(stored().postKey).toBe(sealed("p"));
		expect(loadSettings().postKey).toBe("p");
	});

	it("falls back to settings.json when the keychain can't be read", async () => {
		vault.readable = false;
		const { loadSettings, saveSettings } = await fresh();
		saveSettings({ geminiKey: "g" });
		expect(stored().geminiKey).toBe(sealed("g"));
		expect(loadSettings().geminiKey).toBe("g");
	});

	it("never wipes the keychain when settings.json is missing (a first start, a new settings folder)", async () => {
		vault.keys = { geminiKey: "AIza-real", asrKey: "gsk-real" };
		rmSync(file, { force: true });
		const { loadSettings, firstRun, saveSettings } = await fresh();
		expect(loadSettings()).toMatchObject({ geminiKey: "AIza-real", asrKey: "gsk-real" });
		expect(firstRun()).toBe(true);
		expect(vault.keys).toEqual({ geminiKey: "AIza-real", asrKey: "gsk-real" });
		saveSettings({ theme: "light" });
		expect(vault.keys).toEqual({ geminiKey: "AIza-real", asrKey: "gsk-real" });
		expect(stored().geminiKey).toBe("");
	});

	it("never wipes the keychain when settings.json can't be read, and keeps the broken file", async () => {
		vault.keys = { geminiKey: "AIza-real" };
		writeFileSync(file, "{ not json");
		const { loadSettings, saveSettings } = await fresh();
		expect(loadSettings().geminiKey).toBe("AIza-real");
		saveSettings({ theme: "dark" });
		expect(vault.keys).toEqual({ geminiKey: "AIza-real" });
		expect(readFileSync(file.replace("settings.json", "settings.broken.json"), "utf8")).toBe("{ not json");
		expect(stored().theme).toBe("dark");
		expect(existsSync(`${file}.tmp`)).toBe(false);
	});

	it("removes only the key you remove", async () => {
		vault.keys = { geminiKey: "g", asrKey: "a" };
		const { saveSettings } = await fresh();
		saveSettings({ asrKey: null });
		expect(vault.keys).toEqual({ geminiKey: "g" });
	});
});
