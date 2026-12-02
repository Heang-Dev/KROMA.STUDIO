import { useEffect, useState } from "react";
import { FileVideo } from "lucide-react";
import { mediaUrl } from "@shared/media";
import { projectDisplayTitle } from "@shared/batch";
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
	version = 0,
	className,
	children,
}: {
	file?: string;
	url?: string;
	/** Where in the file the frame is taken, in seconds. */
	at?: number;
	/** The site's picture before a frame of the file (a series' covers name the episode; its frames often show the opening). */
	siteFirst?: boolean;
	/** Changes when the picture file was made again under the same name (a remade cover): shown fresh. */
	version?: number;
	className?: string;
	children?: React.ReactNode;
}) {
	const [src, setSrc] = useState<string | null>(null);
	useEffect(() => {
		let live = true;
		setSrc(null);
		const load = async () => {
			const site = () => (url ? window.kroma.siteThumbnail(url).catch(() => null) : Promise.resolve(null));
			// A picture (a cover) is shown as it is; a video gets a frame.
			const frame = () => (file ? (/\.(png|jpe?g|webp|gif)$/i.test(file) ? Promise.resolve(file) : window.kroma.fileThumbnail(file, at).catch(() => null)) : Promise.resolve(null));
			const path = siteFirst ? ((await site()) ?? (await frame())) : ((await frame()) ?? (await site()));
			// A picture file can be made again under its name (a cover): asking with the time keeps it from the cache.
			if (live && path) setSrc(`${mediaUrl(path)}?v=${version || Date.now()}`);
		};
		void load();
		return () => {
			live = false;
		};
	}, [file, url, at, siteFirst, version]);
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

type ProjectVideo = { path?: string; duration?: number; titleTranslated?: string; cover?: string };
const projectVideos = new Map<string, Promise<ProjectVideo>>();

/** A project's video (its first), read once per project file: rows that only know the project show its picture. */
export function useProjectVideo(projectPath: string): ProjectVideo {
	const [video, setVideo] = useState<ProjectVideo>({});
	useEffect(() => {
		let live = true;
		let job = projectVideos.get(projectPath);
		if (!job) {
			job = window.kroma
				.readProject(projectPath)
				.then((p) => ({ path: p.media[0]?.path, duration: p.media[0]?.duration, titleTranslated: projectDisplayTitle(p) !== p.name ? projectDisplayTitle(p) : undefined, cover: p.covers?.["16:9"] ?? p.covers?.["9:16"] }))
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

/** A project's picture: its cover when it has one, else a frame of its video a little way in. */
export function ProjectThumb({ projectPath, className }: { projectPath: string; className?: string }) {
	const video = useProjectVideo(projectPath);
	return <Thumb file={video.cover ?? video.path} at={video.duration ? Math.min(60, Math.max(3, video.duration * 0.2)) : undefined} className={className} />;
}

/** Forgets what was read of a project (its cover changed): rows read it again. */
export const forgetProjectVideo = (projectPath: string) => projectVideos.delete(projectPath);
