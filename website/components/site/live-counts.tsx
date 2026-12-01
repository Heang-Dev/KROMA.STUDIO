"use client";

import { useEffect, useState } from "react";
import { type Lang, messages } from "@/lib/i18n";
import { STATS_JSON_URL } from "@/lib/site";
import { publicCounts } from "@/lib/stats";
import { cn } from "@/lib/utils";

/**
 * "270+ downloads · people in 12 countries", from the hourly stats.json. The line keeps its height while loading and
 * stays empty when the numbers are missing, broken or still small, so nothing below it moves.
 */
export function LiveCounts({ lang, className }: { lang: Lang; className?: string }) {
	const t = messages[lang].stats;
	const [counts, setCounts] = useState<ReturnType<typeof publicCounts>>(null);
	useEffect(() => {
		fetch(STATS_JSON_URL)
			.then((r) => (r.ok ? r.json() : null))
			.then((json) => setCounts(publicCounts(json)))
			.catch(() => setCounts(null));
	}, []);
	return (
		<p aria-live="polite" className={cn("flex min-h-10 flex-wrap items-center justify-center gap-x-1.5 sm:min-h-5 text-[12.5px] text-muted-foreground transition-opacity duration-500", counts ? "opacity-100" : "opacity-0", className)}>
			{counts && (
				<>
					<span className="size-1.5 rounded-full bg-brand" aria-hidden />
					<span className="font-medium text-foreground tabular-nums">{t.downloads.replace("{n}", counts.downloads)}</span>
					{counts.countries > 1 && <span>· {t.countries.replace("{n}", String(counts.countries))}</span>}
				</>
			)}
		</p>
	);
}
