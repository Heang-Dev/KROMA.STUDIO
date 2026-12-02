import { describe, expect, it } from "vitest";
import { bestDouyinFile, douyinPageUrl, isDouyinVideo } from "./douyin";

const rate = (format: string, h265: number, width: number, height: number, url: string, bit = 1000) => ({ format, is_h265: h265, bit_rate: bit, play_addr: { width, height, url_list: [url] } });
const detail = (bit_rate: unknown[], extra = {}) => ({ aweme_detail: { aweme_id: "7688258894568690533", desc: "奶龙  又吃撑咯\n#畅意", duration: 61280, video: { play_addr: { url_list: ["https://player"] }, bit_rate }, ...extra } }) as never;

describe("Douyin links", () => {
	it("knows a video's links from a profile's", () => {
		expect(isDouyinVideo("https://v.douyin.com/PCRFbqnkI4I/")).toBe(true);
		expect(isDouyinVideo("https://www.douyin.com/video/7688258894568690533")).toBe(true);
		expect(isDouyinVideo("https://www.iesdouyin.com/share/video/7688258894568690533/")).toBe(true);
		expect(isDouyinVideo("https://v.douyin.com/tg-iZXS_Q_k/")).toBe(true);
		expect(isDouyinVideo("https://www.douyin.com/jingxuan?modal_id=7712279099120944360")).toBe(true);
		expect(isDouyinVideo("https://www.douyin.com/user/MS4wLjABAAAA")).toBe(false);
		expect(isDouyinVideo("https://www.douyin.com/jingxuan")).toBe(false);
		expect(isDouyinVideo("https://www.tiktok.com/@a/video/1")).toBe(false);
	});

	it("opens the video page for a video link, and a share link as it is", () => {
		expect(douyinPageUrl("https://www.iesdouyin.com/share/video/123/?x=1")).toBe("https://www.douyin.com/video/123");
		expect(douyinPageUrl("https://www.douyin.com/jingxuan?modal_id=7712279099120944360")).toBe("https://www.douyin.com/video/7712279099120944360");
		expect(douyinPageUrl("https://v.douyin.com/PCRFbqnkI4I/")).toBe("https://v.douyin.com/PCRFbqnkI4I/");
	});
});

describe("the file to download", () => {
	const files = [rate("mp4", 0, 1920, 1080, "h264-1080"), rate("dash", 0, 1920, 1080, "dash-1080", 2000), rate("mp4", 0, 1024, 576, "h264-576"), rate("mp4", 1, 1920, 1080, "h265-1080", 3000)];

	it("takes the sharpest single H.264 file", () => {
		expect(bestDouyinFile(detail(files))).toEqual({ id: "7688258894568690533", title: "奶龙 又吃撑咯 #畅意", duration: 61.28, url: "h264-1080", height: 1080 });
	});

	it("stays within the chosen quality, measured on the short side (tall videos too)", () => {
		expect(bestDouyinFile(detail(files), 720)?.url).toBe("h264-576");
		expect(bestDouyinFile(detail([rate("mp4", 0, 1080, 1920, "tall-1080"), rate("mp4", 0, 720, 1280, "tall-720")]), 720)?.url).toBe("tall-720");
	});

	it("takes the smallest when none fits, and the player's address when there's no list", () => {
		expect(bestDouyinFile(detail(files), 480)?.url).toBe("h264-576");
		expect(bestDouyinFile(detail([]))?.url).toBe("https://player");
	});

	it("names an untitled video by its number, and gives up on a missing video", () => {
		expect(bestDouyinFile(detail(files, { desc: "  " }))?.title).toBe("Douyin 7688258894568690533");
		expect(bestDouyinFile({ aweme_detail: null })).toBeNull();
	});
});
