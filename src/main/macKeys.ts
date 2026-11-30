// API keys on a Mac, in the login keychain through macOS's own `security` tool.
//
// Why not Electron's safeStorage here: the keychain trusts the exact build that made an item (its code hash) unless
// the app is signed with a paid Apple Developer ID. Every Kroma update is a new build, so macOS asked "Kroma Studio
// wants to use your confidential information" after each one. `/usr/bin/security` is part of macOS and never changes,
// so an item it made stays readable by it without a prompt (the GitHub CLI keeps its token the same way). The cost:
// any program running as this user could also read the keys through that tool without asking.
//
// Windows (DPAPI, tied to the Windows login) and Linux (the desktop keyring, by app name) don't depend on the build,
// so they keep safeStorage.

import { execFileSync } from "node:child_process";

const SECURITY = "/usr/bin/security";
const SERVICE = "Kroma Studio Keys";
const ACCOUNT = "api-keys";
/** `security` exits with this when there is no such item. */
const NOT_FOUND = 44;

/**
 * Mac, and not a test: unit tests (VITEST) and test runs with their own settings folder (KROMA_USER_DATA) must never
 * read or write the person's real keys.
 */
export const useMacKeychain = (): boolean =>
	process.platform === "darwin" && !process.env.VITEST && !process.env.KROMA_USER_DATA && process.env.KROMA_SMOKE !== "1" && process.env.KROMA_E2E !== "1" && process.env.KROMA_KEYCHAIN !== "off";

/** The stored keys, or null when there's no item yet. Throws when the keychain can't be read at all. */
export function readMacKeys(): Record<string, string> | null {
	try {
		const out = execFileSync(SECURITY, ["find-generic-password", "-s", SERVICE, "-a", ACCOUNT, "-w"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 10_000 });
		const parsed = JSON.parse(Buffer.from(out.trim(), "base64").toString("utf8")) as unknown;
		if (!parsed || typeof parsed !== "object") return {};
		return Object.fromEntries(Object.entries(parsed as Record<string, unknown>).filter(([, v]) => typeof v === "string" && v)) as Record<string, string>;
	} catch (err) {
		if ((err as { status?: number }).status === NOT_FOUND) return null;
		throw err;
	}
}

/**
 * Stores the keys (replacing what was there). The secret goes in through standard input as hex, never on a command
 * line where other programs could see it.
 */
export function writeMacKeys(keys: Record<string, string>): void {
	const clean = Object.fromEntries(Object.entries(keys).filter(([, v]) => v));
	const hex = Buffer.from(Buffer.from(JSON.stringify(clean), "utf8").toString("base64"), "utf8").toString("hex");
	const command = `add-generic-password -U -s "${SERVICE}" -a "${ACCOUNT}" -l "${SERVICE}" -D "application password" -X ${hex}\n`;
	execFileSync(SECURITY, ["-i"], { input: command, stdio: ["pipe", "ignore", "pipe"], timeout: 10_000 });
	// `security -i` exits 0 even when a command fails: read it back to be sure it's there.
	const back = readMacKeys();
	if (!back || Object.keys(clean).some((k) => back[k] !== clean[k])) throw new Error("The keychain didn't keep the keys.");
}
