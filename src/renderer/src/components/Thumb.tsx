import { useEffect, useState } from "react";
import { FileVideo } from "lucide-react";
import { mediaUrl } from "@shared/media";
import { cn } from "@/lib/utils";

/**
 * A video's small picture: a frame of its file when it's on this computer, else the site's picture. Both are saved on
 * this computer first (main/thumbs); until then, or when there's none, a quiet placeholder.
 */
export function Thumb({ file, url, className, children }: { file?: string; url?: string; className?: string; children?: React.ReactNode }) {
	const [src, setSrc] = useState<string | null>(null);
	useEffect(() => {
		let live = true;
		setSrc(null);
		const load = async () => {
			const local = file ? await window.kroma.fileThumbnail(file).catch(() => null) : null;
			const path = local ?? (url ? await window.kroma.siteThumbnail(url).catch(() => null) : null);
			if (live && path) setSrc(mediaUrl(path));
		};
		void load();
		return () => {
			live = false;
		};
	}, [file, url]);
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
