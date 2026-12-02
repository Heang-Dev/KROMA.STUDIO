import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { afterColon, heroPill } from "./pill";

const rel = (tag: string, body: string) => ({ tag, name: tag, date: "2026-12-01", url: `https://x/${tag}`, body });
const list = [
	rel("v0.12.1", "Speech to text is much faster on Apple-chip Macs.\n\n- **Faster.** …"),
	rel("v0.12.0", "Works with no key, keeps every voice the same, and adds a one-click job.\n\n- **Same voice.** …"),
	rel("v0.11.1", "Older patch.\n\n- x"),
];

describe("hero pill", () => {
	it("announces the latest minor version with its release's one-line summary", () => {
		expect(heroPill(list)).toEqual({ version: "0.12", summary: "Works with no key, keeps every voice the same, and adds a one-click job", tag: "v0.12.0" });
	});
	it("uses the newest release of the minor when its .0 isn't on GitHub", () => {
		expect(heroPill([rel("v1.3.2", "Two.\n\n- a"), rel("v1.3.1", "One.\n\n- b")])).toEqual({ version: "1.3", summary: "One", tag: "v1.3.1" });
	});
	it("shows nothing without releases or without a summary line", () => {
		expect(heroPill([])).toBeNull();
		expect(heroPill([rel("v2.0.0", "- only bullets")])).toBeNull();
	});
	it("every minor's summary in both changelogs fits the pill (120 characters)", () => {
		for (const file of ["CHANGELOG.md", "CHANGELOG.km.md"]) {
			const text = readFileSync(join(__dirname, "..", "..", file), "utf8");
			const latestMinor = text.match(/^## (\d+\.\d+)\.0 /m)?.[1];
			const section = text.split(new RegExp(`^## ${latestMinor?.replace(".", "\\.")}\\.0 .*$`, "m"))[1] ?? "";
			const summary = section.trim().split("\n")[0].replace(/\.$|។$/, "");
			expect(summary.length, `${file} ${latestMinor}.0: "${summary}"`).toBeLessThanOrEqual(120);
		}
	});
	it("continues after the colon in lower case, except acronyms and names", () => {
		expect(afterColon("Works with no key")).toBe("works with no key");
		expect(afterColon("AI voices for everyone")).toBe("AI voices for everyone");
		expect(afterColon("ដំណើរការដោយគ្មាន key")).toBe("ដំណើរការដោយគ្មាន key");
	});
});
