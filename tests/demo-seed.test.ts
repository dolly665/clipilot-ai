import fs from "node:fs";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PLATFORMS, isPlatformKey } from "@/domain/platforms";
import { removeDemo, seedDemo } from "@/server/demo-seed";
import { seed } from "@/server/seed";
import { makeTestDb } from "./helpers/test-db";

let db: ReturnType<typeof makeTestDb>;
beforeAll(async () => {
  db = makeTestDb();
  await seed(db.prisma);
});
afterAll(async () => { await db.cleanup(); });

const LIVE = ["approved", "queued", "uploading", "awaiting_click", "published", "failed"];

describe("演示数据", () => {
  it("写入 5–8 条，覆盖各种状态，重复执行跳过", async () => {
    const r = await seedDemo(db.prisma, { root: db.dir });
    expect(r.created).toBe(true);
    expect(r.sources).toBeGreaterThanOrEqual(5);
    expect(r.sources).toBeLessThanOrEqual(8);
    const again = await seedDemo(db.prisma, { root: db.dir });
    expect(again.created).toBe(false);

    const sources = await db.prisma.source.findMany();
    const statuses = new Set(sources.map((s) => s.status));
    for (const st of ["processing", "generating", "drafting", "prefilled", "review", "approved"]) expect(statuses).toContain(st);
    expect(sources.some((s) => s.kind === "video" && s.orient === "h")).toBe(true);
    expect(sources.some((s) => s.kind === "video" && s.orient === "v")).toBe(true);
    expect(sources.some((s) => s.kind === "text")).toBe(true);

    const jobs = await db.prisma.publishJob.findMany();
    const jobStatuses = new Set(jobs.map((j) => j.status));
    for (const st of ["pending_review", "compliance_blocked", "queued", "awaiting_click", "failed", "published", "approved"]) expect(jobStatuses).toContain(st);
    expect(jobs.find((j) => j.status === "failed")?.error).toMatch(/登录/);
  });

  it("成品种类齐全，每件都挂在源头上，文件都在", async () => {
    const ders = await db.prisma.derivative.findMany({ include: { source: true } });
    const kinds = new Set(ders.map((d) => d.kind));
    for (const k of ["longform", "zhihu_article", "zhihu_idea", "post", "podcast", "video", "subtitle", "cover", "video_copy"]) expect(kinds).toContain(k);
    for (const d of ders) {
      expect(d.source.id).toBe(d.sourceId);
      if (d.filePath) expect(fs.existsSync(path.join(db.dir, d.filePath)), d.filePath).toBe(true);
      const c = d.content as { kind: string; frames?: string[] };
      for (const f of c.frames ?? []) expect(fs.existsSync(path.join(db.dir, f))).toBe(true);
      if (!["video", "subtitle", "cover"].includes(d.kind)) expect(d.templateKey && d.templateVersion).toBeTruthy();
    }
    // 原件只读
    for (const s of await db.prisma.source.findMany()) {
      const st = fs.statSync(path.join(db.dir, s.filePath));
      expect(st.mode & 0o222).toBe(0);
    }
  });

  it("守规矩：修行只发海外；国内任务都没有敏感词命中；只有批准过的内容才有发布状态", async () => {
    const sources = await db.prisma.source.findMany({ include: { jobs: true, derivatives: true } });
    const xiuxing = sources.filter((s) => s.topic === "修行" || s.topic === "玄学·法界");
    expect(xiuxing.length).toBeGreaterThan(0);
    for (const s of xiuxing) {
      expect(s.regions).toEqual(["os"]);
      for (const j of s.jobs) {
        if (isPlatformKey(j.platform) && PLATFORMS[j.platform].region === "cn") {
          expect(j.status).toBe("compliance_blocked");
          expect(j.blockReason).toBe("topic");
        }
      }
    }
    for (const s of sources) {
      const cnLive = s.jobs.filter((j) => isPlatformKey(j.platform) && PLATFORMS[j.platform].region === "cn" && j.status !== "compliance_blocked");
      if (cnLive.length) {
        expect(s.hits).toEqual([]);
        expect(s.derivatives.every((d) => Array.isArray(d.hits) && d.hits.length === 0)).toBe(true);
      }
      const live = s.jobs.filter((j) => LIVE.includes(j.status));
      if (live.length) {
        expect(s.status).toBe("approved");
        expect(live.every((j) => j.approvedAt)).toBe(true);
      }
      for (const j of s.jobs) if (j.derivativeId) expect(s.derivatives.some((d) => d.id === j.derivativeId)).toBe(true);
    }
  });

  it("reset 只删演示内容，不碰用户自己的数据", async () => {
    const mine = await db.prisma.source.create({ data: { kind: "text", originalName: "我的.md", filePath: "sources/x/a.md", mimeType: "text/markdown" } });
    await db.prisma.publishJob.create({ data: { sourceId: mine.id, platform: "gzh", status: "published" } });
    const n = await removeDemo(db.prisma, { root: db.dir });
    expect(n).toBeGreaterThanOrEqual(5);
    const left = await db.prisma.source.findMany();
    expect(left.map((s) => s.id)).toEqual([mine.id]);
    expect(await db.prisma.publishJob.count()).toBe(1);
    expect(fs.existsSync(path.join(db.dir, "sources", "demo-text-boundary"))).toBe(false);
    const r = await seedDemo(db.prisma, { root: db.dir });
    expect(r.created).toBe(true);
  });
});
