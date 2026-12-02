import { type ReactNode, useState } from "react";
import { FolderOpen } from "lucide-react";
import { t } from "@shared/i18n";
import { mediaUrl } from "@shared/media";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import { Segmented } from "./common";

/**
 * Plays a video on this computer over the page: an export before it's posted, a download before it's opened. Several
 * versions (16:9 and 9:16 exports) get a switch. A tall video gets a narrow player, found from the video itself.
 */
export function VideoPreview<K extends string>({
	title,
	versions,
	value,
	onValue,
	onClose,
	actions,
}: {
	title: string;
	versions: { key: K; label: string; path: string }[];
	value: K;
	onValue?: (key: K) => void;
	onClose: () => void;
	/** More buttons next to Show in Finder (Open project…). */
	actions?: ReactNode;
}) {
	const path = versions.find((v) => v.key === value)?.path ?? versions[0]?.path;
	const [tall, setTall] = useState<Record<string, boolean>>({});
	const isTall = path ? (tall[path] ?? value === "9:16") : false;
	return (
		<Dialog open onOpenChange={(on) => !on && onClose()}>
			<DialogContent className={cn("gap-3 p-4 [&>*]:min-w-0", isTall ? "sm:max-w-[min(440px,calc(100vw-2rem))]" : "sm:max-w-[min(960px,calc(100vw-2rem))]")}>
				<DialogHeader>
					<DialogTitle className="truncate pr-6 text-sm" title={title}>
						{title}
					</DialogTitle>
					<DialogDescription className="sr-only">{t("Watch the video")}</DialogDescription>
				</DialogHeader>
				{path && (
					<video
						key={path}
						src={mediaUrl(path)}
						controls
						autoPlay
						onLoadedMetadata={(e) => {
							const v = e.currentTarget;
							if (v.videoWidth && v.videoHeight) setTall((m) => ({ ...m, [path]: v.videoHeight > v.videoWidth }));
						}}
						className={cn("mx-auto block rounded-md bg-black", isTall ? "aspect-[9/16] h-[70vh] max-w-full" : "aspect-video max-h-[70vh] w-full")}
					/>
				)}
				<div className="flex flex-wrap items-center gap-2">
					{versions.length > 1 && onValue && <Segmented label={t("Format")} size="sm" value={value} options={versions.map((v) => ({ value: v.key, label: v.label }))} onChange={onValue} />}
					<span className="min-w-0 flex-1 truncate text-[11px] text-muted-foreground" title={path}>
						{path?.split(/[\\/]/).pop()}
					</span>
					{path && (
						<Button variant="outline" size="xs" onClick={() => void window.kroma.showInFolder(path)}>
							<FolderOpen /> {t("Show in Finder")}
						</Button>
					)}
					{actions}
				</div>
			</DialogContent>
		</Dialog>
	);
}
