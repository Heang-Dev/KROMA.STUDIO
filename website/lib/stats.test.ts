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
	it("hides the counter under 100 downloads", () => {
		expect(publicCounts({ downloads: { total: 99 }, countries: 4 })).toBeNull();
	});
	it("hides it for missing or broken data", () => {
		expect(publicCounts(null)).toBeNull();
		expect(publicCounts("nope")).toBeNull();
		expect(publicCounts({})).toBeNull();
		expect(publicCounts({ downloads: { total: "x" } })).toBeNull();
		expect(publicCounts({ downloads: { total: Number.NaN } })).toBeNull();
	});
	it("gives the rounded downloads and the countries", () => {
		expect(publicCounts({ downloads: { total: 274 }, countries: 3 })).toEqual({ downloads: "270+", countries: 3 });
	});
	it("treats missing or broken countries as none", () => {
		expect(publicCounts({ downloads: { total: 274 } })).toEqual({ downloads: "270+", countries: 0 });
		expect(publicCounts({ downloads: { total: 274 }, countries: -2 })).toEqual({ downloads: "270+", countries: 0 });
	});
});
