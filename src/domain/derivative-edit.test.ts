import { describe, expect, it } from "vitest";
import { applyDerivativeEdit } from "./derivative-edit";
import type { DerivativeContent } from "./derivatives";

const longform: DerivativeContent = {
  kind: "longform",
  article: {
    title: "旧标题",
    lead: "导语",
    blocks: [
      { type: "heading", text: "小标题" },
      { type: "paragraph", text: "第一段" },
      { type: "quote", text: "金句" },
    ],
  },
};

describe("applyDerivativeEdit", () => {
  it("改长文每段的文字，段落结构不变", () => {
    const r = applyDerivativeEdit(longform, {
      kind: "longform",
      article: { title: "新标题", lead: "", blocks: [{ type: "heading", text: "新小标题" }, { type: "paragraph", text: "新第一段" }, { type: "quote", text: "新金句" }] },
    });
    expect(r).toEqual({
      ok: true,
      content: { kind: "longform", article: { title: "新标题", lead: "", blocks: [{ type: "heading", text: "新小标题" }, { type: "paragraph", text: "新第一段" }, { type: "quote", text: "新金句" }] } },
    });
  });

  it("增删段落、改段落类型都拒绝", () => {
    const fewer = applyDerivativeEdit(longform, { kind: "longform", article: { title: "t", lead: "", blocks: [{ type: "paragraph", text: "x" }] } });
    expect(fewer.ok).toBe(false);
    const retyped = applyDerivativeEdit(longform, {
      kind: "longform",
      article: { title: "t", lead: "", blocks: [{ type: "paragraph", text: "a" }, { type: "paragraph", text: "b" }, { type: "quote", text: "c" }] },
    });
    expect(retyped).toMatchObject({ ok: false, error: expect.stringContaining("类型") });
  });

  it("种类不能改，成片 / 字幕 / 封面不能就地改", () => {
    expect(applyDerivativeEdit(longform, { kind: "zhihu_idea", text: "x" })).toEqual({ ok: false, error: "成品种类不能改" });
    const cover: DerivativeContent = { kind: "cover", frames: ["a.jpg"], title: "封面", orient: "h" };
    expect(applyDerivativeEdit(cover, { ...cover, title: "新" }).ok).toBe(false);
    const video: DerivativeContent = { kind: "video", variant: "clean", orient: "h", durationSec: 10 };
    expect(applyDerivativeEdit(video, video).ok).toBe(false);
  });

  it("必填文字为空时给中文错误", () => {
    const r = applyDerivativeEdit({ kind: "zhihu_idea", text: "旧" }, { kind: "zhihu_idea", text: "   " });
    expect(r).toEqual({ ok: false, error: "想法正文不能为空" });
    expect(applyDerivativeEdit({ kind: "zhihu_idea", text: "旧" }, null)).toEqual({ ok: false, error: "成品种类不能改" });
  });

  it("播客只改标题和说明，时长沿用原来的", () => {
    const r = applyDerivativeEdit({ kind: "podcast", title: "t", shownotes: "s", durationSec: 99 }, { kind: "podcast", title: "新", shownotes: "新说明", durationSec: 1 });
    expect(r).toEqual({ ok: true, content: { kind: "podcast", title: "新", shownotes: "新说明", durationSec: 99 } });
  });

  it("短帖：标签去掉 #，图卡沿用原来的结构", () => {
    const old: DerivativeContent = { kind: "post", title: "t", text: "正文", tags: ["a"], cover: { title: "c", subtitle: "" }, cards: [{ title: "k", body: "b" }] };
    const r = applyDerivativeEdit(old, { kind: "post", title: "新", text: "新正文", tags: ["#读书", " ", "生活"] });
    expect(r).toEqual({ ok: true, content: { kind: "post", title: "新", text: "新正文", tags: ["读书", "生活"], cover: { title: "c", subtitle: "" }, cards: [{ title: "k", body: "b" }] } });
    const bad = applyDerivativeEdit(old, { ...old, cards: [] });
    expect(bad.ok).toBe(false);
  });

  it("视频文案：多余字段丢掉", () => {
    const r = applyDerivativeEdit({ kind: "video_copy", title: "t", desc: "d", tags: [] }, { kind: "video_copy", title: "新", desc: "", tags: ["x"], filePath: "/etc/passwd" });
    expect(r).toEqual({ ok: true, content: { kind: "video_copy", title: "新", desc: "", tags: ["x"] } });
  });
});
