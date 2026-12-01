import { describe, expect, it } from "vitest";
import { gendersFromPitches, speakersByGender, voicePitch } from "./pitch";

/** A voice-like sound: a tone with a few harmonics at `hz`, for `seconds`. */
function voice(hz: number, seconds = 1, rate = 8000): Float32Array {
	const out = new Float32Array(Math.floor(seconds * rate));
	for (let i = 0; i < out.length; i++) {
		const t = i / rate;
		out[i] = 0.3 * Math.sin(2 * Math.PI * hz * t) + 0.15 * Math.sin(4 * Math.PI * hz * t) + 0.08 * Math.sin(6 * Math.PI * hz * t);
	}
	return out;
}

describe("voice pitch", () => {
	it("hears a low voice as a man's and a high one as a woman's", () => {
		const man = voicePitch(voice(120), 8000);
		expect(man.gender).toBe("male");
		expect(Math.abs((man.hz ?? 0) - 120)).toBeLessThan(5);
		expect(voicePitch(voice(220), 8000).gender).toBe("female");
	});

	it("can't tell from silence or a pitch in between", () => {
		expect(voicePitch(new Float32Array(8000), 8000).gender).toBeNull();
		expect(voicePitch(voice(168), 8000).gender).toBeNull();
	});

	it("gives lines it can't tell to whoever spoke before", () => {
		const out = speakersByGender(["a", "b", "c", "d"], { a: null, b: "female", c: null, d: "male" }, { man: "Man", woman: "Woman" });
		expect(out).toEqual({ a: "Woman", b: "Woman", c: "Woman", d: "Man" });
	});

	it("splits a video's voices into a low and a high group", () => {
		// A man around 120 Hz and a woman around 170 Hz (a low woman's voice, still clearly higher).
		const out = gendersFromPitches({ a: 118, b: 172, c: 125, d: 168, e: null, f: 121 });
		expect(out).toEqual({ a: "male", b: "female", c: "male", d: "female", e: null, f: "male" });
		// One voice only: the fixed line.
		expect(gendersFromPitches({ a: 210, b: 220, c: 215, d: 205 })).toEqual({ a: "female", b: "female", c: "female", d: "female" });
	});
});
