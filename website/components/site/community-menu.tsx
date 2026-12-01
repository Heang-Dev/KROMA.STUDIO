"use client";

import { ChevronDown, UsersRound } from "lucide-react";
import { DropdownMenu } from "radix-ui";
import { Button } from "@/components/ui/button";
import { communityLinks } from "@/lib/site";
import { cn } from "@/lib/utils";
import { BrandIcon } from "./brand-icons";

/**
 * Discord, Telegram, Facebook, YouTube… behind one button in the header, so the toolbar stays calm however many
 * channels there are. Built like the language switcher. The home page and the footer list them in full.
 */
export function CommunityMenu({ label, className }: { label: string; className?: string }) {
	const links = communityLinks();
	if (!links.length) return null;
	return (
		<DropdownMenu.Root modal={false}>
			<DropdownMenu.Trigger asChild>
				<Button variant="ghost" size="sm" aria-label={label} title={label} className={cn("gap-1 px-1.5", className)}>
					<UsersRound />
					<ChevronDown className="size-3! opacity-60" />
				</Button>
			</DropdownMenu.Trigger>
			<DropdownMenu.Portal>
				<DropdownMenu.Content
					align="end"
					sideOffset={6}
					className="z-50 min-w-44 rounded-lg border bg-popover p-1 text-popover-foreground shadow-lg data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95"
				>
					<DropdownMenu.Label className="px-2.5 pt-1 pb-1.5 text-[11px] font-medium tracking-wide text-muted-foreground uppercase">{label}</DropdownMenu.Label>
					{links.map((c) => (
						<DropdownMenu.Item key={c.name} asChild>
							<a
								href={c.href}
								target="_blank"
								rel="noreferrer"
								className="flex cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-1.5 text-[13px] text-foreground no-underline outline-none select-none data-[highlighted]:bg-accent"
							>
								<BrandIcon name={c.name} className="size-4 text-muted-foreground" />
								{c.label}
							</a>
						</DropdownMenu.Item>
					))}
				</DropdownMenu.Content>
			</DropdownMenu.Portal>
		</DropdownMenu.Root>
	);
}
