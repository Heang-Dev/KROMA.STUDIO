import { afterEach, describe, expect, it, vi } from "vitest";

vi.stubGlobal("window", { kroma: { getSettings: async () => ({ autoRetry: 2 }), cancel: async () => undefined, notifySystem: async () => undefined, playSound: async () => undefined } });
const { runTask, isLasting } = await import("./store");

describe("trying again automatically", () => {
	afterEach(() => vi.useRealTimers());

	it("tries again after a passing failure, and tells only when it keeps failing", async () => {
		vi.useFakeTimers();
		let calls = 0;
		const running = runTask("t1", "Voice-over", async () => {
			calls += 1;
			if (calls < 3) throw new Error("The voice engine is busy (503)");
			return "ok";
		}, { retry: () => undefined, done: false });
		await vi.advanceTimersByTimeAsync(20_000);
		expect(await running).toBe("ok");
		expect(calls).toBe(3);
	});

	it("doesn't try again when trying can't help", async () => {
		let calls = 0;
		const result = await runTask("t2", "Translate", async () => {
			calls += 1;
			throw new Error("Add your free Gemini key in Settings → Translation");
		}, { retry: () => undefined });
		expect(result).toBeNull();
		expect(calls).toBe(1);
		expect(isLasting("The speech-to-text API key was refused. Check it in Settings.")).toBe(true);
		expect(isLasting("fetch failed: ECONNRESET")).toBe(false);
	});
});
