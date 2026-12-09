import type { PlatformKey } from "@/domain/platforms";
import type { PrismaClient } from "@/generated/prisma/client";

/**
 * 一个平台的自动发布连接器（A 负责写，放在 src/server/publish/<平台>.ts）。
 * 只管把已批准任务的成品发到平台上：不改 PublishJob 的状态（执行器来改），
 * 出错直接抛错，错误信息是给用户看的中文。
 */
export type PublishOutcome = { url: string | null; warnings: string[]; awaitingClick?: boolean };

export type PublishConnector = {
  platform: PlatformKey;
  /** true：批准后马上上传，由平台自己按排期时间公开（比如 YouTube 的 publishAt）；false：到排期时间才发 */
  uploadEarly?: boolean;
  /** 这个平台现在能不能自动发（比如已经连接了账号）。返回 false 时任务留着给用户手动发，不算失败 */
  ready?(): Promise<boolean>;
  /**
   * awaitingClick：浏览器半自动的平台（抖音等）填好了、停在「发布」按钮前，等用户自己点。
   * 执行器把任务置为 awaiting_click（不是 published），用户点完后在发布中心确认。
   */
  publish(db: PrismaClient, jobId: string, opts: { now: Date }): Promise<PublishOutcome>;
};
