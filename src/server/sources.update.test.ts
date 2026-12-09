import { beforeEach, describe, expect, it } from "vitest";
import { decidePlatforms } from "@/domain/compliance";
import type { DerivativeContent } from "@/domain/derivatives";
import type { PrismaClient } from "@/generated/prisma/client";
import { readHits, sourceService } from "./sources";

/**
 * 就地改成品（updateDerivative）的测试。用内存里的假数据库，只实现这条路径用到的几个查询，
 * 不连真库、不调 AI。
 */

type Row = Record<string, unknown> & { id: string };
type Where = Record<string, unknown>;

function matches(row: Row, where: Where = {}): boolean {
  return Object.entries(where).every(([k, v]) => {
    if (v && typeof v === "object" && "in" in v) return (v.in as unknown[]).includes(row[k]);
    return row[k] === v;
  });
}

function table(rows: Row[] = []) {
  let n = 0;
  return {
    rows,
    findUnique: async ({ where }: { where: Where }) => rows.find((r) => matches(r, where)) ?? null,
    findUniqueOrThrow: async ({ where }: { where: Where }) => {
      const r = rows.find((x) => matches(x, where));
      if (!r) throw new Error("not found");
      return r;
    },
    findMany: async ({ where }: { where?: Where } = {}) => rows.filter((r) => matches(r, where)),
    count: async ({ where }: { where?: Where } = {}) => rows.filter((r) => matches(r, where)).length,
    update: async ({ where, data }: { where: Where; data: Record<string, unknown> }) => {
      const r = rows.find((x) => matches(x, where));
      if (!r) throw new Error("not found");
      Object.assign(r, data);
      return r;
    },
    create: async ({ data }: { data: Record<string, unknown> }) => {
      const r = { id: `new${++n}`, ...data } as Row;
      rows.push(r);
      return r;
    },
    deleteMany: async ({ where }: { where?: Where } = {}) => {
      const keep = rows.filter((r) => !matches(r, where));
      const count = rows.length - keep.length;
      rows.splice(0, rows.length, ...keep);
      return { count };
    },
  };
}

const ALL = ["gzh", "zhihu", "gzhp", "xhsn", "wb", "ytc"];
const CN = ["gzh", "zhihu", "gzhp", "xhsn", "wb"];

function setup(opts: { topic?: string; status?: string; jobStatus?: string } = {}) {
  const source: Row = {
    id: "src1",
    kind: "text",
    orient: "h",
    type: "text",
    topic: opts.topic ?? "生活",
    regions: ["cn", "os"],
    platforms: ALL,
    title: "标题",
    hits: [],
    status: opts.status ?? "review",
    filePath: "originals/src1/原文.md",
    text: "原文一个字不改",
  };
  const idea: DerivativeContent = { kind: "zhihu_idea", text: "今天聊聊生活" };
  const ders: Row[] = [
    { id: "d-idea", sourceId: "src1", kind: "zhihu_idea", platform: "zhihu", content: idea, filePath: null, templateKey: "zhihu", templateVersion: 1, hits: [] },
    { id: "d-wb", sourceId: "src1", kind: "post", platform: "wb", content: { kind: "post", text: "微博正文" }, filePath: null, templateKey: "posts", templateVersion: 1, hits: [] },
    { id: "d-video", sourceId: "src1", kind: "video", platform: null, content: { kind: "video", variant: "clean", orient: "h", durationSec: 5 }, filePath: "derivatives/src1/clean.mp4", templateKey: null, templateVersion: null, hits: [] },
  ];
  const db = {
    source: table([source]),
    derivative: table(ders),
    publishJob: table(),
    sensitiveWord: table([{ id: "w1", word: "玄学" }, { id: "w2", word: "算命" }]),
  };
  const svc = sourceService({ db: db as unknown as PrismaClient, root: "/nonexistent" });
  return { db, svc, source };
}

const jobs = (db: ReturnType<typeof setup>["db"]) =>
  Object.fromEntries(db.publishJob.rows.map((j) => [j.platform as string, { status: j.status, blockReason: j.blockReason }]));

describe("updateDerivative", () => {
  let t: ReturnType<typeof setup>;
  beforeEach(async () => {
    t = setup();
    await t.svc.syncJobs("src1");
  });

  it("正常保存：只换文字，源头 ID、种类、文件路径、模板不变，原始素材不动", async () => {
    const before = structuredClone(t.source);
    const r = await t.svc.updateDerivative("d-idea", { kind: "zhihu_idea", text: "改过的想法" });
    expect(r.sourceId).toBe("src1");
    const d = t.db.derivative.rows.find((x) => x.id === "d-idea")!;
    expect(d).toMatchObject({ sourceId: "src1", kind: "zhihu_idea", platform: "zhihu", filePath: null, templateKey: "zhihu", templateVersion: 1 });
    expect(d.content).toEqual({ kind: "zhihu_idea", text: "改过的想法" });
    expect(t.source).toEqual(before);
    expect(Object.values(jobs(t.db)).every((j) => j.status === "pending_review")).toBe(true);
  });

  it("校验失败：给中文错误，库里不变", async () => {
    await expect(t.svc.updateDerivative("d-idea", { kind: "zhihu_idea", text: "" })).rejects.toThrow("想法正文不能为空");
    await expect(t.svc.updateDerivative("d-idea", { kind: "post", text: "x" })).rejects.toThrow("成品种类不能改");
    await expect(t.svc.updateDerivative("d-video", { kind: "video", variant: "burned", orient: "v", durationSec: 1 })).rejects.toThrow("不能就地改");
    await expect(t.svc.updateDerivative("nope", { kind: "zhihu_idea", text: "x" })).rejects.toThrow("没有这件成品");
    expect(t.db.derivative.rows.find((x) => x.id === "d-idea")!.content).toEqual({ kind: "zhihu_idea", text: "今天聊聊生活" });
  });

  it("锁定：已批准、有任务在发布、还没到审核的都拒绝", async () => {
    t.source.status = "approved";
    await expect(t.svc.updateDerivative("d-idea", { kind: "zhihu_idea", text: "x" })).rejects.toThrow("已批准的内容不能再改");

    t.source.status = "review";
    t.db.publishJob.rows[0]!.status = "published";
    await expect(t.svc.updateDerivative("d-idea", { kind: "zhihu_idea", text: "x" })).rejects.toThrow("这条内容已经在发布了，不能再改");
    t.db.publishJob.rows[0]!.status = "awaiting_click";
    await expect(t.svc.updateDerivative("d-idea", { kind: "zhihu_idea", text: "x" })).rejects.toThrow("已经在发布");

    t.db.publishJob.rows[0]!.status = "pending_review";
    t.source.status = "generating";
    await expect(t.svc.updateDerivative("d-idea", { kind: "zhihu_idea", text: "x" })).rejects.toThrow("只有待审核的内容可以修改");
    expect(t.db.derivative.rows.find((x) => x.id === "d-idea")!.content).toEqual({ kind: "zhihu_idea", text: "今天聊聊生活" });
  });

  it("加入敏感词后国内全部拦截，去掉后恢复；和生成流程算出来的一致", async () => {
    await t.svc.updateDerivative("d-wb", { kind: "post", text: "聊聊算命这件事" });
    const d = t.db.derivative.rows.find((x) => x.id === "d-wb")!;
    expect(readHits(d.hits as never)).toEqual([{ word: "算命", start: 2, end: 4 }]);
    const j = jobs(t.db);
    for (const k of CN) expect(j[k]).toEqual({ status: "compliance_blocked", blockReason: "sensitive" });
    expect(j.ytc).toEqual({ status: "pending_review", blockReason: null });

    // 和生成时用的 decidePlatforms 结果一致
    const expected = decidePlatforms({ topic: "生活", regions: ["cn", "os"], selected: ALL as never, available: ALL as never, hits: readHits(d.hits as never) });
    for (const e of expected) expect(j[e.key]!.status).toBe(e.state === "blocked" ? "compliance_blocked" : "pending_review");

    await t.svc.updateDerivative("d-wb", { kind: "post", text: "聊聊生活这件事" });
    expect(t.db.derivative.rows.find((x) => x.id === "d-wb")!.hits).toEqual([]);
    expect(Object.values(jobs(t.db)).every((x) => x.status === "pending_review" && x.blockReason === null)).toBe(true);
  });

  it("修行主题：去掉敏感词也不解锁国内", async () => {
    t = setup({ topic: "修行" });
    await t.svc.syncJobs("src1");
    await t.svc.updateDerivative("d-wb", { kind: "post", text: "聊聊玄学" });
    await t.svc.updateDerivative("d-wb", { kind: "post", text: "干干净净" });
    const j = jobs(t.db);
    for (const k of CN) expect(j[k]).toEqual({ status: "compliance_blocked", blockReason: "topic" });
    expect(j.ytc!.status).toBe("pending_review");
  });

  it("发布任务挂回原来那件成品", async () => {
    await t.svc.updateDerivative("d-wb", { kind: "post", text: "新的微博" });
    expect(t.db.publishJob.rows.find((x) => x.platform === "wb")!.derivativeId).toBe("d-wb");
  });
});
