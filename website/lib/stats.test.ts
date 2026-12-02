import { describe, expect, it } from "vitest";
import { displayCount, publicCounts } from "./stats";

describe("displayCount", () => {
	it("rounds down to two significant digits with a plus", () => {
		expect(displayCount(274)).toBe("270+");
		expect(displayCount(2140)).toBe("2,100+");
		expect(displayCount(100)).toBe("100+");
		expect(displayCount(99999)).toBe("99,000+");
		expect(displayCount(1_250_000)).toBe("1,200,000+");
	});
});

describe("publicCounts", () => {
	it("counts real downloads from the site, not GitHub's total (bots and app updates)", () => {
		expect(publicCounts({ downloads: { total: 274 }, siteDownloads: { total: 5 }, countries: 4 })).toBeNull();
		expect(publicCounts({ downloads: { total: 20 }, siteDownloads: { total: 154 }, countries: 4 })).toEqual({ downloads: "150+", countries: 4 });
	});
	it("hides the counter under 100 site downloads", () => {
		expect(publicCounts({ siteDownloads: { total: 99 }, countries: 4 })).toBeNull();
	});
	it("hides it for missing or broken data", () => {
		expect(publicCounts(null)).toBeNull();
		expect(publicCounts("nope")).toBeNull();
		expect(publicCounts({})).toBeNull();
		expect(publicCounts({ siteDownloads: { total: "x" } })).toBeNull();
		expect(publicCounts({ siteDownloads: { total: Number.NaN } })).toBeNull();
	});
	it("treats missing or broken countries as none", () => {
		expect(publicCounts({ siteDownloads: { total: 274 } })).toEqual({ downloads: "270+", countries: 0 });
		expect(publicCounts({ siteDownloads: { total: 274 }, countries: -2 })).toEqual({ downloads: "270+", countries: 0 });
	});
});
