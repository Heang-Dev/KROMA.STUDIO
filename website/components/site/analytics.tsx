"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

declare global {
	interface Window {
		goatcounter?: { count?: (vars: { path: string; title?: string; event?: boolean }) => void };
	}
}

/**
 * GoatCounter counts the page a visitor lands on by itself; moving to another page inside the site doesn't reload
 * it, so each later page is counted here.
 */
export function PageViews() {
	const pathname = usePathname();
	const first = useRef(true);
	useEffect(() => {
		if (first.current) {
			first.current = false;
			return;
		}
		window.goatcounter?.count?.({ path: location.pathname + location.search });
	}, [pathname]);
	return null;
}
