// Anonymous site analytics through GoatCounter (no cookies): page views, and a click event for each download link.
// The hourly stats job in Heang-Dev/kroma reads them through GoatCounter's API.

export type DownloadPlatform = "mac" | "windows" | "appimage" | "deb";

/**
 * Counts a click on a download link as a GoatCounter event (download-mac, -windows, -appimage, -deb). Done on click,
 * not with data-goatcounter-click attributes, because GoatCounter only binds those to links that exist when it
 * loads: the hero button appears after the visitor's system is detected, and the Download page is often reached
 * without a page load.
 */
export function downloadClick(platform: DownloadPlatform, version?: string): { onClick: () => void } {
	return {
		onClick: () => {
			window.goatcounter?.count?.({ path: `download-${platform}`, title: `Download for ${platform}${version ? ` · ${version}` : ""}`, event: true });
		},
	};
}

/**
 * The inline script that loads GoatCounter for the site `code`, only on the published site (never on localhost,
 * previews or forks). Empty for a code that isn't a plain GoatCounter code.
 */
export function goatcounterLoader(code: string): string {
	if (!/^[a-z0-9-]+$/i.test(code)) return "";
	return `if(location.hostname==="heang-dev.github.io"){var s=document.createElement("script");s.async=true;s.src="https://gc.zgo.at/count.js";s.setAttribute("data-goatcounter","https://${code}.goatcounter.com/count");document.head.appendChild(s)}`;
}
