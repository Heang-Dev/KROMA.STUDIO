import { describe, expect, it } from "vitest";
import { downloadEvent, goatcounterLoader } from "./analytics";

describe("download events", () => {
	it("names the event by platform and counts every click", () => {
		expect(downloadEvent("mac", "v0.12.0")).toEqual({ "data-goatcounter-click": "download-mac", "data-goatcounter-title": "Download for mac · v0.12.0", "data-goatcounter-no-session": "1" });
		expect(downloadEvent("deb")["data-goatcounter-click"]).toBe("download-deb");
		expect(downloadEvent("deb")["data-goatcounter-title"]).toBe("Download for deb");
	});
});

describe("loader", () => {
	it("loads count.js only on the real site, for the given code", () => {
		const js = goatcounterLoader("kroma");
		expect(js).toContain('location.hostname==="heang-dev.github.io"');
		expect(js).toContain("https://kroma.goatcounter.com/count");
		expect(js).toContain("https://gc.zgo.at/count.js");
	});
	it("refuses a code that could break out of the script", () => {
		expect(goatcounterLoader('x"</script>')).toBe("");
	});
});
