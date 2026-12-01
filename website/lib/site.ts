// Links and paths for the site. Community links appear only when set (never a fake button).

/** The app's open-source code. */
export const GITHUB_REPO = "Heang-Dev/KROMA.STUDIO";
export const GITHUB_URL = `https://github.com/${GITHUB_REPO}`;

/** The public repository whose Releases hold the installers. */
export const RELEASES_REPO = process.env.NEXT_PUBLIC_RELEASES_REPO || "Heang-Dev/kroma";
export const RELEASES_URL = `https://github.com/${RELEASES_REPO}/releases`;

/** Anonymous analytics (GoatCounter site code) and its public dashboard; empty turns each off. */
export const ANALYTICS = {
	goatcounter: process.env.NEXT_PUBLIC_GOATCOUNTER || "kromastudio",
	publicStats: process.env.NEXT_PUBLIC_STATS_URL || "https://kromastudio.goatcounter.com",
};

/** The totals the hourly stats job publishes (Heang-Dev/kroma, branch "stats"). */
export const STATS_JSON_URL = `https://raw.githubusercontent.com/${RELEASES_REPO}/stats/stats.json`;

/** Community channels: set the link to show the button (here or as NEXT_PUBLIC_DISCORD_URL etc. at build time). */
export const COMMUNITY = {
	discord: process.env.NEXT_PUBLIC_DISCORD_URL || "https://discord.gg/8rDXJB2WXC",
	telegram: process.env.NEXT_PUBLIC_TELEGRAM_URL || "https://t.me/kromastudio_community",
	facebook: process.env.NEXT_PUBLIC_FACEBOOK_URL || "https://www.facebook.com/profile.php?id=61596789763470",
	youtube: process.env.NEXT_PUBLIC_YOUTUBE_URL || "https://www.youtube.com/@KROMASTUDIOOO",
};

/**
 * The desktop app's own link for a channel, when it has one: a Discord invite → discord://-/invite/<code>,
 * a Telegram link → tg://resolve?domain=<name>. Phones open the apps from the normal links by themselves.
 */
export function appUrl(href: string): string | undefined {
	const invite = href.match(/^https?:\/\/(?:www\.)?(?:discord\.gg|discord(?:app)?\.com\/invite)\/([\w-]+)/i)?.[1];
	if (invite) return `discord://-/invite/${invite}`;
	const tg = href.match(/^https?:\/\/(?:www\.)?t\.me\/([\w]+)\/?$/i)?.[1];
	if (tg) return `tg://resolve?domain=${tg}`;
	return undefined;
}

/** Community channels that have a link (Discord, Telegram, Facebook, YouTube). */
export function communityLinks(): { name: "discord" | "telegram" | "facebook" | "youtube"; label: string; href: string; app?: string }[] {
	return (
		[
			{ name: "discord", label: "Discord", href: COMMUNITY.discord },
			{ name: "telegram", label: "Telegram", href: COMMUNITY.telegram },
			{ name: "facebook", label: "Facebook", href: COMMUNITY.facebook },
			{ name: "youtube", label: "YouTube", href: COMMUNITY.youtube },
		] as const
	)
		.filter((c) => c.href)
		.map((c) => ({ ...c, app: appUrl(c.href) }));
}

/** A file in public/, under the site's base path. */
export const asset = (path: string) => `${process.env.NEXT_PUBLIC_BASE_PATH ?? ""}${path}`;
