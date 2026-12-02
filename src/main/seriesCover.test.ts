import { existsSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";
import { describe, expect, it } from "vitest";
import { clearSeriesCover, loadSeriesCover, saveSeriesCover, seriesProjects } from "./seriesCover";

describe("a series' cover", () => {
	const root = mkdtempSync(join(tmpdir(), "kroma-series-"));
	const series = join(root, "奶龙儿童科普系列");
	const loose = join(root, "Single videos");
	mkdirSync(series);
	mkdirSync(loose);
	for (const n of ["01 - a.kroma", "02 - b.kroma", "03 - c.kroma"]) writeFileSync(join(series, n), "{}");
	const ep1 = join(series, "01 - a.kroma");

	it("keeps one design and picture for the series, without an episode's own number or frame", () => {
		expect(saveSeriesCover(ep1, { template: "banner", color: "#000", time: 12, episode: 1 }, new Uint8Array([1, 2, 3]))).toBe(true);
		const found = loadSeriesCover(join(series, "02 - b.kroma"));
		expect(found?.design).toEqual({ template: "banner", color: "#000" });
		expect(found?.picture).toBe(join(series, "series-cover.jpg"));
	});

	it("lists the other episodes, and goes back to each episode's own cover", () => {
		expect(seriesProjects(ep1).map((p) => basename(p))).toEqual(["02 - b.kroma", "03 - c.kroma"]);
		clearSeriesCover(ep1);
		expect(loadSeriesCover(ep1)).toBeNull();
		expect(existsSync(join(series, "series-cover.jpg"))).toBe(false);
	});

	it("isn't for a folder of loose videos", () => {
		writeFileSync(join(loose, "x.kroma"), "{}");
		expect(saveSeriesCover(join(loose, "x.kroma"), { template: "badge" })).toBe(false);
		expect(loadSeriesCover(join(loose, "x.kroma"))).toBeNull();
	});
});
