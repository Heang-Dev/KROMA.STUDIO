"use client";

import { ChevronDown } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { communityLinks } from "@/lib/site";
import { cn } from "@/lib/utils";
import { BrandIcon } from "./brand-icons";
import { ChannelLink } from "./channel-link";

export type ChannelHints = Record<"github" | "discord" | "telegram" | "facebook" | "youtube", string>;

/**
 * "Community ▾" in the main nav: Discord, Telegram, Facebook, YouTube, each with its icon and what it's for, so the
 * toolbar stays calm however many channels there are. The phone menu and the footer list them too.
 */
export function CommunityMenu({ label, hints, className }: { label: string; hints: ChannelHints; className?: string }) {
	const links = communityLinks();
	if (!links.length) return null;
	return (
		<DropdownMenu.Root modal={false}>
			<DropdownMenu.Trigger className={cn("group inline-flex cursor-pointer items-center gap-1 whitespace-nowrap text-muted-foreground outline-none transition-colors hover:text-foreground focus-visible:text-foreground data-[state=open]:text-foreground", className)}>
				{label}
				<ChevronDown className="size-3.5 opacity-70 transition-transform group-data-[state=open]:rotate-180" />
			</DropdownMenu.Trigger>
			<DropdownMenu.Portal>
				<DropdownMenu.Content
					align="start"
					sideOffset={10}
					className="z-50 w-64 rounded-xl border bg-popover p-1.5 text-popover-foreground shadow-lg data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
				>
					{links.map((c) => (
						<DropdownMenu.Item key={c.name} asChild>
							<ChannelLink
								href={c.href}
								app={c.app}
								className="flex cursor-pointer items-center gap-3 rounded-lg px-2.5 py-2 text-foreground no-underline outline-none select-none data-[highlighted]:bg-accent"
							>
								<span className="grid size-8 shrink-0 place-items-center rounded-md border bg-background">
									<BrandIcon name={c.name} className="size-4" />
								</span>
								<span className="grid leading-tight">
									<span className="text-[13px] font-medium">{c.label}</span>
									<span className="text-[12px] text-muted-foreground">{hints[c.name]}</span>
								</span>
							</ChannelLink>
						</DropdownMenu.Item>
					))}
				</DropdownMenu.Content>
			</DropdownMenu.Portal>
		</DropdownMenu.Root>
	);
}
