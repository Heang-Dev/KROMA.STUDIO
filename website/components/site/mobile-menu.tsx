"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Download, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { type Brand, BrandIcon } from "./brand-icons";
import { ChannelLink } from "./channel-link";

type NavLink = { href: string; label: string };
type Channel = { name: Brand; label: string; href: string; hint: string; app?: string };

/**
 * The nav below 1024 px: a menu button that opens a full-height sheet under the header, in three groups: the
 * pages, Download (the main action), and Community as icon tiles (GitHub, Discord, Telegram, Facebook, YouTube).
 * The page behind doesn't scroll while it's open; Escape, a link or the button closes it. The sheet is rendered at
 * the end of <body>: the header's backdrop blur would otherwise pin it to the 60 px header instead of the window.
 */
export function MobileMenu({
	links,
	download,
	channels,
	labels,
}: {
	links: NavLink[];
	download: NavLink;
	channels: Channel[];
	labels: { open: string; close: string; community: string };
}) {
	const [open, setOpen] = useState(false);
	const pathname = usePathname();

	useEffect(() => setOpen(false), [pathname]);
	useEffect(() => {
		if (!open) return;
		const close = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
		const overflow = document.body.style.overflow;
		document.body.style.overflow = "hidden";
		window.addEventListener("keydown", close);
		return () => {
			document.body.style.overflow = overflow;
			window.removeEventListener("keydown", close);
		};
	}, [open]);

	const sheet = (
		<div className="fixed inset-x-0 top-[61px] bottom-0 z-30 overflow-y-auto bg-background animate-in fade-in-0 lg:hidden">
			<div className="mx-auto grid w-[min(560px,100%-32px)] gap-6 py-5">
				<nav aria-label="Menu" className="grid">
					{links.map((l) => {
						const on = !l.href.includes("#") && pathname.startsWith(l.href);
						return (
							<Link
								key={l.href}
								href={l.href}
								onClick={() => setOpen(false)}
								aria-current={on ? "page" : undefined}
								className={cn("border-b py-3.5 text-[15px] no-underline", on ? "font-medium text-brand" : "text-foreground")}
							>
								{l.label}
							</Link>
						);
					})}
				</nav>

				<Button asChild size="lg" className="w-full">
					<Link href={download.href} onClick={() => setOpen(false)}>
						<Download /> {download.label}
					</Link>
				</Button>

				<section aria-label={labels.community} className="grid gap-3">
					<p className="text-[12px] font-medium tracking-wide text-muted-foreground uppercase">{labels.community}</p>
					<div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
						{channels.map((c) => (
							<ChannelLink key={c.name} href={c.href} app={c.app} className="flex items-center gap-3 rounded-lg border px-3 py-2.5 no-underline hover:bg-accent">
								<BrandIcon name={c.name} className="size-4 shrink-0" />
								<span className="grid min-w-0 leading-tight">
									<span className="truncate text-[13px] font-medium text-foreground">{c.label}</span>
									<span className="truncate text-[11.5px] text-muted-foreground">{c.hint}</span>
								</span>
							</ChannelLink>
						))}
					</div>
				</section>
			</div>
		</div>
	);

	return (
		<div className="lg:hidden">
			<Button variant="ghost" size="icon-sm" aria-label={open ? labels.close : labels.open} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
				{open ? <X /> : <Menu />}
			</Button>
			{open && createPortal(sheet, document.body)}
		</div>
	);
}
