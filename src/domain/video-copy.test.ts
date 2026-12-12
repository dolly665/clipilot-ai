import { describe, expect, it } from "vitest";
import { videoChapters } from "./chapters";
import { derivativeText } from "./derivatives";
import { keepSegments, remapTranscript } from "./roughcut";
import { transcriptFromSpec, type Transcript } from "./transcript";
import { videoCopy } from "@/server/ai/tasks";
import { createFakeProvider } from "@/server/ai/providers/fake";

const transcript: Transcript = {
  duration: 65, words: [], sentences: [0, 10.8, 20.4, 35, 50, 60].map((start, index) => ({ start, end: start + 4, text: `第${index}个内容。`, from: 0, to: 0 })),
};

describe("视频章节", () => {
  it("拒绝不存在的句子、过密和不足十秒的尾章，并从零开始", () => {
    expect(videoChapters(transcript, [{ sentence: 99, title: "虚构" }, { sentence: 1, title: "话题一" }, { sentence: 2, title: "话题二" }, { sentence: 2, title: "重复" }, { sentence: 5, title: "尾章" }])).toBe("00:00 开场\n00:10 话题一\n00:20 话题二");
  });
  it("短视频没有足够真实句子时不伪造三章", () => {
    expect(videoChapters({ ...transcript, duration: 20 }, [])).toBe("");
  });
  it("模型遗漏章节时从真实句子补足", () => {
    expect(videoChapters(transcript, [])).toContain("00:20 第2个内容。");
  });
  it("使用粗剪后的时间，不使用原始时间", () => {
    const original = transcriptFromSpec("第一部分内容。//////////第二部分内容。//////////第三部分内容。//////////第四部分内容。", { charSec: 1 });
    const segments = keepSegments(original.duration, [{ id: "cut", start: 7, end: 17, reason: "pause" }], []);
    const cleaned = remapTranscript(original, segments);
    const result = videoChapters(cleaned, cleaned.sentences.map((sentence, index) => ({ sentence: index, title: sentence.text })));
    expect(cleaned.sentences[1]!.start).toBeLessThan(original.sentences[1]!.start);
    expect(result).not.toContain("00:17");
  });
});

describe("视频文案包（fake）", () => {
  it("生成候选标题、分层标签、横屏章节，各平台共用推荐标题", async () => {
    const result = await videoCopy({ transcript, title: "日常观察", topic: "生活", orient: "h", platforms: ["bili", "yt", "sph"] }, { provider: createFakeProvider() });
    expect(result.prompt.version).toBe(2);
    expect(result.data.titles).toHaveLength(3);
    expect(Object.values(result.data.tagGroups).flat()).toHaveLength(12);
    expect(result.data.platforms.bili!.desc).toContain("00:00 开场");
    expect(result.data.platforms.yt!.desc).toContain("00:20");
    expect(result.data.platforms.sph!.desc).not.toContain("时间轴");
    expect(new Set(Object.values(result.data.platforms).map((copy) => copy.title)).size).toBe(1);
  });
  it("竖屏不加章节，修行内容不生成国内平台文案", async () => {
    const result = await videoCopy({ transcript, title: "观察念头", topic: "修行", orient: "v", platforms: ["dy", "yts"] }, { provider: createFakeProvider() });
    expect(result.data.platforms.dy).toBeUndefined();
    expect(result.data.platforms.yts!.desc).not.toContain("时间轴");
  });
  it("底稿正文参加合规检查", () => {
    expect(derivativeText({ kind: "video_manuscript", text: "底稿正文", warnings: [] })).toBe("底稿正文");
  });
});
