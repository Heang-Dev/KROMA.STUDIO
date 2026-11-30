import { t } from "@shared/i18n";
import { type LookResult, lookOf } from "@shared/look";
import { useEditor } from "@/state/store";
import { notify } from "./notify";

// Style → "Use this look for other episodes…": the editor's side. The main process (src/main/look.ts) reads and
// writes the other episodes' files; the open project is never written by it.

const fileName = (path: string) => (path.split(/[\\/]/).pop() ?? path).replace(/\.kroma$/i, "");

/** Gives the chosen episodes the open project's look (as it is now, saved or not) and says how it went. */
export async function giveLookTo(paths: string[]): Promise<LookResult | null> {
	const { project, projectPath } = useEditor.getState();
	let result: LookResult;
	try {
		result = await window.kroma.applyLook(paths, lookOf(project), projectPath);
	} catch (err) {
		notify({ tone: "error", title: t("Couldn't give the episodes this look"), detail: err instanceof Error ? err.message : String(err) });
		return null;
	}
	const done = result.done.length;
	const failed = result.failed.map((f) => `${fileName(f.path)}: ${f.reason}`).join("\n");
	notify({
		tone: result.failed.length ? "error" : "success",
		title: done === 1 ? t("Gave {n} episode this look", { n: done }) : t("Gave {n} episodes this look", { n: done }),
		detail: result.failed.length ? `${t("Skipped {n} that couldn't be changed:", { n: result.failed.length })}\n${failed}` : undefined,
	});
	return result;
}
