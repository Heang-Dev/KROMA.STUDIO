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

const projectVideos = new Map<string, Promise<{ path?: string; duration?: number }>>();

/** A project's video (its first), read once per project file: rows that only know the project show its picture. */
export function useProjectVideo(projectPath: string): { path?: string; duration?: number } {
	const [video, setVideo] = useState<{ path?: string; duration?: number }>({});
	useEffect(() => {
		let live = true;
		let job = projectVideos.get(projectPath);
		if (!job) {
			job = window.kroma
				.readProject(projectPath)
				.then((p) => ({ path: p.media[0]?.path, duration: p.media[0]?.duration }))
				.catch(() => ({}));
			projectVideos.set(projectPath, job);
		}
		void job.then((v) => live && setVideo(v));
		return () => {
			live = false;
		};
	}, [projectPath]);
	return video;
}

/** A project's picture: a frame of its video, a little way in. */
export function ProjectThumb({ projectPath, className }: { projectPath: string; className?: string }) {
	const video = useProjectVideo(projectPath);
	return <Thumb file={video.path} at={video.duration ? Math.min(60, Math.max(3, video.duration * 0.2)) : undefined} className={className} />;
}
