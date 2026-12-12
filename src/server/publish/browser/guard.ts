import { isOverseasOnlyTopic, scanSensitive } from "@/domain/compliance";
import { PLATFORMS, isPlatformKey } from "@/domain/platforms";
import type { Topic } from "@/domain/types";
import type { PrismaClient } from "@/generated/prisma/client";

/**
 * 填表前最后再查一次（执行器和建任务时已经查过，这里是第二道）：
 * - 只填已批准、正在由执行器处理的任务；
 * - 国内平台：主题是修行/玄学，或要填进去的文字命中敏感词，一律不填。
 */
export async function assertCanFill(db: PrismaClient, jobId: string, texts: readonly string[]) {
  const job = await db.publishJob.findUnique({ where: { id: jobId }, include: { source: true } });
  if (!job) throw new Error("找不到这条发布任务");
  if (!["approved", "queued", "uploading"].includes(job.status)) throw new Error("只有已批准的任务才能填表");
  if (job.blockReason) throw new Error("这条任务被合规拦截了，不能发");
  const region = isPlatformKey(job.platform) ? PLATFORMS[job.platform].region : "cn";
  if (region !== "cn") return job;
  if (isOverseasOnlyTopic(job.source.topic as Topic)) throw new Error(`主题「${job.source.topic}」只发海外，国内平台不填`);
  const words = (await db.sensitiveWord.findMany({ select: { word: true } })).map((w) => w.word);
  const hits = scanSensitive(texts.join("\n"), words);
  if (hits.length) throw new Error(`要填的文字里有敏感词：${[...new Set(hits.map((h) => h.word))].join("、")}。国内平台不填`);
  return job;
}
