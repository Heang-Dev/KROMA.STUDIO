"use client";

import type { ComponentProps, MouseEvent } from "react";

/** Phones and tablets open Discord and Telegram links in their apps by themselves (universal / app links). */
const handheld = () => /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform));

/**
 * On a computer, a Discord or Telegram link opens the desktop app (`app`, e.g. discord://-/invite/…) instead of the
 * website. If the app doesn't take over within a moment (not installed, or the browser's prompt was dismissed),
 * the normal page opens in a new tab, so the link always leads somewhere.
 */
export function openChannel(e: MouseEvent<HTMLAnchorElement>, href: string, app?: string) {
	if (!app || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || handheld()) return;
	e.preventDefault();
	let left = false;
	const away = () => {
		left = true;
	};
	window.addEventListener("blur", away);
	document.addEventListener("visibilitychange", away);
	window.location.href = app;
	window.setTimeout(() => {
		window.removeEventListener("blur", away);
		document.removeEventListener("visibilitychange", away);
		if (left || document.visibilityState !== "visible" || !document.hasFocus()) return;
		const tab = window.open(href, "_blank");
		if (tab) tab.opener = null;
		else window.location.href = href; // a blocked pop-up: open it here instead
	}, 1600);
}

/** An <a> to a community channel: the web link for everyone, the desktop app first on a computer (see openChannel). */
export function ChannelLink({ href, app, onClick, ...rest }: ComponentProps<"a"> & { href: string; app?: string }) {
	return (
		<a
			href={href}
			target="_blank"
			rel="noreferrer"
			{...rest}
			onClick={(e) => {
				onClick?.(e);
				openChannel(e, href, app);
			}}
		/>
	);
}
