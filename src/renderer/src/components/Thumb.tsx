import { useEffect, useState } from "react";
import { FileVideo } from "lucide-react";
import { mediaUrl } from "@shared/media";
import { cn } from "@/lib/utils";

/**
 * A video's small picture: a frame of its file when it's on this computer, else the site's picture. Both are saved on
 * this computer first (main/thumbs); until then, or when there's none, a quiet placeholder.
 */
export function Thumb({
	file,
	url,
	at,
	siteFirst = false,
	className,
	children,
}: {
	file?: string;
	url?: string;
	/** Where in the file the frame is taken, in seconds. */
	at?: number;
	/** The site's picture before a frame of the file (a series' covers name the episode; its frames often show the opening). */
	siteFirst?: boolean;
	className?: string;
	children?: React.ReactNode;
}) {
	const [src, setSrc] = useState<string | null>(null);
	useEffect(() => {
		let live = true;
		setSrc(null);
		const load = async () => {
			const site = () => (url ? window.kroma.siteThumbnail(url).catch(() => null) : Promise.resolve(null));
			const frame = () => (file ? window.kroma.fileThumbnail(file, at).catch(() => null) : Promise.resolve(null));
			const path = siteFirst ? ((await site()) ?? (await frame())) : ((await frame()) ?? (await site()));
			if (live && path) setSrc(mediaUrl(path));
		};
		void load();
		return () => {
			live = false;
		};
	}, [file, url, at, siteFirst]);
	return (
		<div className={cn("relative shrink-0 overflow-hidden rounded-md bg-muted", className)}>
			{src ? (
				<img src={src} alt="" loading="lazy" draggable={false} className="size-full object-cover" onError={() => setSrc(null)} />
			) : (
				<div className="flex size-full items-center justify-center text-muted-foreground/50">
					<FileVideo className="size-1/3 max-h-6 max-w-6" />
				</div>
			)}
			{children}
		</div>
	);
}
