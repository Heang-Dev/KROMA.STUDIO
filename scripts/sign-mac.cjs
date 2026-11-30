// electron-builder afterSign hook (Mac): signs Kroma Studio.app with the "Kroma Studio Local Signing" certificate
// when this Mac has it in its keychain. Every release is then signed by the same identity, so the keychain keeps
// trusting Kroma across updates (no "wants to use your confidential information" prompt after each update) and
// macOS keeps its notification permission. Without the certificate (CI, other machines) the app stays ad-hoc signed.
// The certificate is self-signed and lives only in the release Mac's login keychain; it's not an Apple Developer ID.

const { execFileSync } = require("node:child_process");
const { join } = require("node:path");

const IDENTITY = "Kroma Studio Local Signing";

exports.default = async function signMac(context) {
	if (context.electronPlatformName !== "darwin") return;
	let identities = "";
	try {
		identities = execFileSync("security", ["find-identity", "-v", "-p", "codesigning"], { encoding: "utf8" });
	} catch {
		// no keychain access: keep the ad-hoc signature
	}
	if (!identities.includes(`"${IDENTITY}"`)) {
		console.log(`  • sign-mac: "${IDENTITY}" isn't in this keychain; the app stays ad-hoc signed`);
		return;
	}
	const app = join(context.appOutDir, `${context.packager.appInfo.productFilename}.app`);
	execFileSync("codesign", ["--force", "--deep", "--sign", IDENTITY, app], { stdio: "inherit" });
	execFileSync("codesign", ["--verify", "--deep", "--strict", app], { stdio: "inherit" });
	console.log(`  • sign-mac: signed with "${IDENTITY}"`);
};
