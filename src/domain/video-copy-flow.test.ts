import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { DerivativeContent } from "./derivatives";
import { sourceService } from "@/server/sources";
import { makeTestDb } from "../../tests/helpers/test-db";

let database: ReturnType<typeof makeTestDb>;
beforeAll(() => { database = makeTestDb(); });
afterAll(async () => { await database?.cleanup(); });

async function setup() {
  const source = await database.prisma.source.create({ data: { kind: "video", orient: "v", type: "talk", title: "原题", topic: "生活", status: "review", regions: ["cn", "os"], platforms: ["dy", "xhs", "yts"], text: "不可改变的原稿", originalName: "原片.mp4", filePath: "original.mp4", mimeType: "video/mp4" } });
  const content: DerivativeContent = { kind: "video_copy", title: "原题", desc: "简介", tags: ["生活"], titles: ["原题", "新题", "另一角度"], recommended: 0, tagGroups: { broad: ["生活"], category: ["观察"], niche: ["练习"] } };
  const copies = await Promise.all(["dy", "xhs", "yts"].map((platform) => database.prisma.derivative.create({ data: { sourceId: source.id, kind: "video_copy", platform, content } })));
  const cover = await database.prisma.derivative.create({ data: { sourceId: source.id, kind: "cover", content: { kind: "cover", title: "原题", frames: ["frame.jpg"], orient: "v", png: "old-cover.jpg" } } });
  const manuscript = await database.prisma.derivative.create({ data: { sourceId: source.id, kind: "video_manuscript", templateKey: "polish", templateVersion: 6, content: { kind: "video_manuscript", text: "原底稿", warnings: [] } } });
  const service = sourceService({ db: database.prisma });
  await service.syncJobs(source.id);
  return { source, copies, cover, manuscript, service, content };
}

describe("视频文案与底稿保存", () => {
  it("标题同步全部平台和封面，清除旧发布封面，候选元数据保留，源素材不变", async () => {
    const context = await setup();
    await context.service.updateDerivative(context.copies[0]!.id, { ...context.content, title: "新题" });
    const rows = await database.prisma.derivative.findMany({ where: { sourceId: context.source.id, kind: { in: ["video_copy", "cover"] } } });
    for (const row of rows) expect((row.content as { title: string }).title).toBe("新题");
    expect((rows.find((row) => row.kind === "cover")!.content as { png?: string }).png).toBeUndefined();
    expect((rows.find((row) => row.kind === "video_copy")!.content as { titles: string[] }).titles).toHaveLength(3);
    expect(await database.prisma.source.findUnique({ where: { id: context.source.id } })).toEqual(context.source);
  });
  it("底稿可改并重新扫敏感词，批准后禁止改", async () => {
    const context = await setup();
    await database.prisma.sensitiveWord.upsert({ where: { word: "算命" }, create: { word: "算命" }, update: {} });
    const updated = await context.service.updateDerivative(context.manuscript.id, { kind: "video_manuscript", text: "新增算命内容", warnings: ["伪造元数据"] });
    expect(updated.templateKey).toBe("polish");
    expect((updated.content as { warnings: string[] }).warnings).toEqual([]);
    const jobs = await database.prisma.publishJob.findMany({ where: { sourceId: context.source.id } });
    expect(jobs.filter((job) => job.platform !== "yts").every((job) => job.status === "compliance_blocked")).toBe(true);
    expect(jobs.find((job) => job.platform === "yts")!.status).toBe("pending_review");
    await context.service.approve(context.source.id, new Date());
    await expect(context.service.updateDerivative(context.manuscript.id, { kind: "video_manuscript", text: "又改" })).rejects.toThrow("已批准");
  });
  it("只改标签仍扫描合规，保留候选列表，不接受空底稿", async () => {
    const context = await setup();
    const updated = await context.service.updateDerivative(context.copies[0]!.id, { ...context.content, tags: ["算命"] });
    expect((updated.content as { titles: string[] }).titles).toEqual(["原题", "新题", "另一角度"]);
    await expect(context.service.updateDerivative(context.manuscript.id, { kind: "video_manuscript", text: " " })).rejects.toThrow("不能为空");
  });
});
