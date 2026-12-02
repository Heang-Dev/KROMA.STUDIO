// The site's live counter: totals from stats.json (written hourly by the stats job in Heang-Dev/kroma).
// It counts download clicks on this site (real visitors), never GitHub's release total: that one is mostly bots that
// fetch every file of every release, and installed apps downloading their updates.

/** Below this many downloads the counter stays hidden, so the site never advertises a tiny number. */
export const SHOW_FROM = 100;

/** A count as a milestone, never a meter: rounded down to two significant digits, with a plus (274 → "270+"). */
export function displayCount(n: number): string {
	const step = 10 ** Math.max(0, Math.floor(Math.log10(n)) - 1);
	return `${(Math.floor(n / step) * step).toLocaleString("en-US")}+`;
}

/** What the counter shows, or null to show nothing (missing, broken or too small data). */
export function publicCounts(raw: unknown): { downloads: string; countries: number } | null {
	if (!raw || typeof raw !== "object") return null;
	const s = raw as { siteDownloads?: { total?: unknown }; countries?: unknown };
	const total = s.siteDownloads?.total;
	if (typeof total !== "number" || !Number.isFinite(total) || total < SHOW_FROM) return null;
	const countries = typeof s.countries === "number" && Number.isFinite(s.countries) && s.countries > 0 ? Math.floor(s.countries) : 0;
	return { downloads: displayCount(total), countries };
}
