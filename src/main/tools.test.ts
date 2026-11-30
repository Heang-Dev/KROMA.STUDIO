import { describe, expect, it } from "vitest";
import { run } from "./tools";

describe("running a command", () => {
	it("keeps letters and lines whole when they arrive split across chunks", async () => {
		// Writes "喜羊羊 1\n第二行" with the first character and the second line split across separate writes.
		const script = `
			const b = Buffer.from("喜羊羊 1\\n第二", "utf8");
			process.stdout.write(b.subarray(0, 1));
			setTimeout(() => { process.stdout.write(b.subarray(1)); setTimeout(() => process.stdout.write("行\\n"), 20); }, 20);
		`;
		const lines: string[] = [];
		const out = await run(process.execPath, ["-e", script], { onLine: (l) => lines.push(l) });
		expect(out).toBe("喜羊羊 1\n第二行\n");
		expect(lines).toEqual(["喜羊羊 1", "第二行"]);
	});
});
