// Anonymous site analytics through GoatCounter (no cookies): page views, and a click event for each download link.
// The hourly stats job in Heang-Dev/kroma reads them through GoatCounter's API.

export type DownloadPlatform = "mac" | "windows" | "appimage" | "deb";

/** The attributes that make GoatCounter count a click on a download link (every click, not once per visit). */
export function downloadEvent(platform: DownloadPlatform, version?: string): Record<string, string> {
	return {
		"data-goatcounter-click": `download-${platform}`,
		"data-goatcounter-title": `Download for ${platform}${version ? ` · ${version}` : ""}`,
		"data-goatcounter-no-session": "1",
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
