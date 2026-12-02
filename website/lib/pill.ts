import type { Release } from "./github";

// The home page's announcement pill, from the releases (read when the site is built): the latest minor version and
// the one-line summary that opens its release notes (the first line of its section in CHANGELOG.md, or
// CHANGELOG.km.md for the Khmer pages). It follows each release on its own when the site is republished.

const versionOf = (tag: string) => tag.replace(/^v/, "").split(".").map(Number);

/** The latest minor (e.g. "0.12"), its summary line without the final full stop, and the release it comes from. */
export function heroPill(releases: Release[]): { version: string; summary: string; tag: string } | null {
	if (!releases.length) return null;
	const [major, minor] = versionOf(releases[0].tag);
	const sameMinor = releases.filter((r) => {
		const [a, b] = versionOf(r.tag);
		return a === major && b === minor;
	});
	// The minor's first release (x.y.0) carries its highlights; patches after it are fixes.
	const first = sameMinor[sameMinor.length - 1];
	const summary = first.body
		.split("\n")
		.map((l) => l.trim())
		.find((l) => l && !/^[-*#>]/.test(l))
		?.replace(/[.។]$/, "");
	return summary ? { version: `${major}.${minor}`, summary, tag: first.tag } : null;
}

/** The summary as it reads after "New in 0.12:": a sentence-start capital becomes lower case ("Works" → "works"), an acronym ("AI") stays. */
export function afterColon(summary: string): string {
	return /^[A-Z][a-z]/.test(summary) ? summary[0].toLowerCase() + summary.slice(1) : summary;
}
