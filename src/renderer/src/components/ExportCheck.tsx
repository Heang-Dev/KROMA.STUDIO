import { useState } from "react";
import { AlertTriangle, CheckCircle2, Loader2, Upload } from "lucide-react";
import { t } from "@shared/i18n";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { exportVideo } from "@/lib/actions";
import { type Problem, exportProblems, useExportCheck } from "@/lib/exportCheck";
import { useEditor } from "@/state/store";

/** "Before you export": what's still wrong, each with its fix, and Export anyway. Updates as things are fixed. */
export function ExportCheckDialog() {
	const quality = useExportCheck((s) => s.quality);
	const project = useEditor((s) => s.project);
	const [fixing, setFixing] = useState<Problem["key"] | null>(null);
	const open = quality !== null;
	const problems = open ? exportProblems(project) : [];
	const close = () => useExportCheck.setState({ quality: null });
	const go = () => {
		if (!quality) return;
		close();
		void exportVideo(quality);
	};
	const fix = async (problem: Problem) => {
		setFixing(problem.key);
		try {
			await problem.fix.run();
		} finally {
			setFixing(null);
		}
	};
	return (
		<Dialog open={open} onOpenChange={(v) => !v && close()}>
			<DialogContent className="sm:max-w-lg">
				<DialogHeader>
					<DialogTitle>{problems.length ? t("Before you export") : t("Ready to export")}</DialogTitle>
					<DialogDescription>{problems.length ? t("A few things could still be better. Fix them here, or export anyway.") : t("Everything looks right.")}</DialogDescription>
				</DialogHeader>
				{problems.length > 0 ? (
					<ul className="divide-y rounded-lg border">
						{problems.map((p) => (
							<li key={p.key} className="flex items-center gap-3 px-3 py-2.5">
								<AlertTriangle className="size-4 shrink-0 text-warning" />
								<div className="min-w-0 flex-1">
									<p className="text-[13px] font-medium">{p.title}</p>
									<p className="text-xs text-muted-foreground">{p.detail}</p>
								</div>
								<Button size="sm" variant="outline" className="shrink-0" disabled={fixing !== null} onClick={() => void fix(p)}>
									{fixing === p.key && <Loader2 className="animate-spin" />} {p.fix.label}
								</Button>
							</li>
						))}
					</ul>
				) : (
					<p className="flex items-center gap-2 rounded-lg border px-3 py-3 text-[13px] text-success">
						<CheckCircle2 className="size-4" /> {t("Every line is translated, voiced and timed.")}
					</p>
				)}
				<DialogFooter>
					<Button variant="ghost" onClick={close}>
						{t("Cancel")}
					</Button>
					<Button variant={problems.length ? "outline" : "default"} disabled={fixing !== null} onClick={go}>
						<Upload /> {problems.length ? t("Export anyway") : t("Export")}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
}
