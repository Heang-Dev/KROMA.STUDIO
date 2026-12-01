import { describe, expect, it } from "vitest";
import { afterEach, vi } from "vitest";
import { downloadClick, goatcounterLoader } from "./analytics";

describe("download clicks", () => {
	afterEach(() => vi.unstubAllGlobals());
	it("counts a download event when the link is clicked, even on links rendered after GoatCounter loaded", () => {
		const count = vi.fn();
		vi.stubGlobal("window", { goatcounter: { count } });
		downloadClick("mac", "v0.12.0").onClick();
		expect(count).toHaveBeenCalledWith({ path: "download-mac", title: "Download for mac · v0.12.0", event: true });
	});
	it("does nothing before GoatCounter has loaded (or when it's blocked)", () => {
		vi.stubGlobal("window", {});
		expect(() => downloadClick("deb").onClick()).not.toThrow();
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
