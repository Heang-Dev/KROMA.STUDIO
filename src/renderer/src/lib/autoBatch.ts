// "Then process them in Batch": each download added with that option goes to Batch as soon as it's finished, and
// Batch starts (or the video joins the run that's going). Batch runs in this window, so this listens here; the
// download queue remembers which videos were handed over, so a restart neither loses nor repeats any.

import { readyForBatch, type DownloadCenterState } from "@shared/downloads";
import { t } from "@shared/i18n";
import { useEditor } from "@/state/store";
import { addToBatch, loadBatch, startBatch } from "./batch";

let handing = false;
/** The newest state that came while handing over: looked at again right after. */
let later: DownloadCenterState | null = null;

async function handOver(state: DownloadCenterState): Promise<void> {
	if (handing) {
		later = state;
		return;
	}
	const ready = readyForBatch(state.items);
	if (!ready.length) return;
	handing = true;
	try {
		await loadBatch();
		const added = addToBatch(ready.map((i) => i.projectPath!));
		await window.kroma.markSentToBatch(ready.map((i) => i.id));
		startBatch();
		if (added) useEditor.getState().showToast(added === 1 ? t("{n} downloaded video went to Batch", { n: added }) : t("{n} downloaded videos went to Batch", { n: added }), "info", t("Batch runs its steps on them now."));
	} finally {
		handing = false;
		const next = later;
		later = null;
		if (next) void handOver(next);
	}
}

/** Starts listening (once, from App). Returns the stop function. */
export function startAutoBatch(): () => void {
	void window.kroma.downloadState().then(handOver).catch(() => undefined);
	return window.kroma.onDownloads((state) => void handOver(state));
}
