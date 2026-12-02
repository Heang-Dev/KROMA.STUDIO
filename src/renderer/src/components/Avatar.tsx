import { useEffect } from "react";
import { create } from "zustand";
import { ImageUp, RotateCcw } from "lucide-react";
import { t } from "@shared/i18n";
import { mediaUrl } from "@shared/media";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { seedColor } from "@/lib/cast";
import { cn } from "@/lib/utils";
import { useEditor } from "@/state/store";

/** Voices' own pictures (voice → path on this computer), read once and refreshed when one changes. */
const useAvatars = create<{ list: Record<string, string>; loaded: boolean }>(() => ({ list: {}, loaded: false }));
const loadAvatars = () => void window.kroma.avatarList().then((list) => useAvatars.setState({ list, loaded: true }));

/**
 * A face for a voice or a character: the voice's own picture when one was chosen, else Kroma's avatar
 * (resources/AVATAR.svg) on a colour. A character's colour is its colour in the cast (the same as its lines); anything
 * else gets one from its name. `editable`: clicking it changes the voice's picture.
 */
export function Avatar({ seed, color, voice, editable = false, className, title }: { seed: string; color?: string; voice?: string; editable?: boolean; className?: string; title?: string }) {
	const loaded = useAvatars((s) => s.loaded);
	const picture = useAvatars((s) => (voice ? s.list[voice] : undefined));
	useEffect(() => {
		if (!loaded) loadAvatars();
	}, [loaded]);

	const face = picture ? (
		<img src={mediaUrl(picture)} alt={title ?? seed} draggable={false} className={cn("size-8 shrink-0 rounded-[30%] object-cover", className)} />
	) : (
		<svg viewBox="0 0 100 100" role="img" aria-label={title ?? seed} className={cn("size-8 shrink-0 overflow-hidden rounded-[30%]", className)}>
			<rect width="100" height="100" fill={color ?? seedColor(seed)} />
			<circle cx="78" cy="48" r="4" fill="black" />
			<circle cx="60" cy="48" r="4" fill="black" />
			<path d="M73 59C72.5 59.8449 70.9 61.4079 68.5 60.901C66.1 60.3941 64.5 59.4224 64 59" strokeWidth="2" strokeLinecap="round" stroke="black" fill="none" />
		</svg>
	);
	if (!editable || !voice) return face;

	const choose = () =>
		void window.kroma
			.chooseAvatar(voice)
			.then((path) => path && loadAvatars())
			.catch((e: unknown) => useEditor.getState().showToast(t("Couldn't use that picture"), "error", e instanceof Error ? e.message : String(e)));
	return (
		<DropdownMenu>
			<DropdownMenuTrigger asChild>
				<button type="button" className="shrink-0 self-start rounded-[30%] outline-none transition-opacity hover:opacity-85 focus-visible:ring-[3px] focus-visible:ring-ring/50" aria-label={t("Change the picture for {name}", { name: title ?? seed })} title={t("Change the picture")}>
					{face}
				</button>
			</DropdownMenuTrigger>
			<DropdownMenuContent align="start">
				<DropdownMenuItem onClick={choose}>
					<ImageUp /> {t("Change picture…")}
				</DropdownMenuItem>
				{picture && (
					<DropdownMenuItem onClick={() => void window.kroma.clearAvatar(voice).then(loadAvatars)}>
						<RotateCcw /> {t("Use the default")}
					</DropdownMenuItem>
				)}
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
