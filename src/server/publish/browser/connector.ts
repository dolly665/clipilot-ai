import type { PrismaClient } from "@/generated/prisma/client";
import type { PublishConnector } from "../types";
import { browserConfig } from "./config";
import { runBrowserFlow, type BrowserFlow, type FlowReport } from "./flow";
import { assertCanFill } from "./guard";

/**
 * 把一个平台的 BrowserFlow 包成执行器认识的连接器。
 * load 负责从数据库取出要填的东西（文件路径、文字），texts 是会填进平台的全部文字，用来做合规复查。
 * 填好后返回 awaitingClick，执行器把任务置为「等你点发布」。
 */
export type FlowLoader<I> = (db: PrismaClient, jobId: string) => Promise<{ input: I; texts: string[] }>;

export function browserConnector<I>(
  flow: BrowserFlow<I>,
  load: FlowLoader<I>,
  opts: { uploadEarly?: boolean; run?: (flow: BrowserFlow<I>, input: I) => Promise<FlowReport> } = {},
): PublishConnector {
  const run = opts.run ?? runBrowserFlow;
  return {
    platform: flow.platform,
    uploadEarly: opts.uploadEarly,
    // BROWSER_PUBLISH=off 时不填，任务留着给你手动发
    ready: async () => browserConfig().enabled,
    async publish(db, jobId) {
      const { input, texts } = await load(db, jobId);
      await assertCanFill(db, jobId, texts);
      const report = await run(flow, input);
      return { url: null, warnings: flowWarnings(report), awaitingClick: true };
    },
  };
}

export function flowWarnings(r: FlowReport): string[] {
  const w = r.missed.map((s) => `「${s.label}」没填上：${s.error ?? "原因不明"}，请在浏览器里自己补`);
  if (!r.publishButtonFound) w.push("没找到「发布」按钮的位置，请在页面上自己找一下");
  return w;
}
