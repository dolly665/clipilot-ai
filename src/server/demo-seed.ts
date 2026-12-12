import fs from "node:fs/promises";
import path from "node:path";
import zlib from "node:zlib";
import { scanSensitive } from "@/domain/compliance";
import { derivativeText, type DerivativeContent } from "@/domain/derivatives";
import { assembleArticle, splitParagraphs, type Article, type LayoutPlan } from "@/domain/longform";
import type { PlatformKey } from "@/domain/platforms";
import { detectCuts, keepSegments, remapTranscript, totalLength } from "@/domain/roughcut";
import { buildCues, toSrt } from "@/domain/subtitles";
import { transcriptFromSpec, transcriptText, type Transcript } from "@/domain/transcript";
import type { ContentType, Orient, Region, Topic } from "@/domain/types";
import type { Prisma, PrismaClient } from "@/generated/prisma/client";
import { SILENT_MP3, VIDEO_H_MP4, VIDEO_V_MP4 } from "./demo-assets";
import { dataDir } from "./env";
import { AWAITING_CLICK, MANUAL_FALLBACK } from "./publish/runner";
import { sourceService, type Prefill, type RoughCutState } from "./sources";
import { derivativePath, removeSourceFiles, resolveData, saveOriginal } from "./storage";
import { polishText, videoCopy } from "./ai/tasks";
import { createFakeProvider } from "./ai/providers/fake";

/**
 * 演示数据：用户第一次打开清清时，每个页面都有像样的内容可看。
 *
 * - 所有演示内容的 Source.id 都以 `demo-` 开头（cuid 不会这样开头），删除只认这个标记，绝不碰用户自己的数据。
 * - 成品挂在源头 Source 上（sourceId），文字类成品记着模板和版本。
 * - 发布任务用正式的 syncJobs 按合规规则算出来：修行主题只发海外，国内平台全部拦截；
 *   只有被批准的内容才有「排队 / 等你点发布 / 失败 / 已发布」这些状态。
 * - 不联网、不需要 ffmpeg：成片和播客是内嵌的几 KB 占位文件，封面帧用纯 Node 画的渐变 PNG。
 */

export const DEMO_ID_PREFIX = "demo-";
export const isDemoId = (id: string) => id.startsWith(DEMO_ID_PREFIX);

type Deps = { root?: string; now?: Date };
type Prompt = { name: string; version: number };
const P = {
  understand: { name: "understand", version: 2 },
  polish: { name: "polish", version: 6 },
  longform: { name: "longform", version: 1 },
  zhihu: { name: "zhihu", version: 1 },
  shortPosts: { name: "short-posts", version: 3 },
  spoken: { name: "spoken-article", version: 2 },
  shownotes: { name: "shownotes", version: 2 },
  videoCopy: { name: "video-copy", version: 1 },
} satisfies Record<string, Prompt>;

const json = (v: unknown) => v as Prisma.InputJsonValue;

// ───────────────────────── 演示内容 ─────────────────────────

type Posts = Record<"gzhp" | "xhsn" | "wb" | "ytc", Extract<DerivativeContent, { kind: "post" }>>;

type TextDemo = {
  id: string;
  name: string;
  hoursAgo: number;
  raw: string;
  manuscript: string;
  /** 你改过的那一版（存成 v2） */
  edited?: string;
  title: string;
  titleAlts: [string, string];
  topic: Topic;
  plan: Omit<LayoutPlan, "title">;
  question: string;
  idea: string;
  posts: Posts;
};

const BOUNDARY: TextDemo = {
  id: "demo-text-boundary",
  name: "边界感-录音转写.txt",
  hoursAgo: 20,
  raw:
    "嗯今天想聊一个，就是说，很多人都会遇到的问题，就是不好意思拒绝别人。然后我自己以前也是这样，别人找我帮忙，我嘴上说好，心里其实，其实挺委屈的。\n" +
    "后来我慢慢想明白了，那个，拒绝不是关系变差的开始，反而是关系变清楚的开始。你一直说好，对方根本不知道你的底线在哪。\n" +
    "然后我想分享一个小方法，三句话。第一句先说感谢，谢谢你想到我。第二句说你的难处，这周我真的排不开。第三句给一个替代，下周二我可以帮你看半小时。\n" +
    "嗯就这么简单。你试一次就会发现，对方没有你想的那么在意，真正在意的是你自己。",
  manuscript:
    "今天想聊一个很多人都会遇到的问题：不好意思拒绝别人。\n\n" +
    "我以前也是这样。别人找我帮忙，我嘴上说好，心里其实挺委屈的。\n\n" +
    "后来慢慢想明白了：拒绝不是关系变差的开始，反而是关系变清楚的开始。你一直说好，对方根本不知道你的底线在哪。\n\n" +
    "分享一个小方法，三句话。\n\n" +
    "第一句，先说感谢：谢谢你想到我。\n\n" +
    "第二句，说你的难处：这周我真的排不开。\n\n" +
    "第三句，给一个替代：下周二我可以帮你看半小时。\n\n" +
    "就这么简单。你试一次就会发现，对方没有你想的那么在意，真正在意的是你自己。",
  edited:
    "今天想聊一个很多人都会遇到的问题：不好意思拒绝别人。\n\n" +
    "我以前也是这样。别人找我帮忙，我嘴上说好，心里其实挺委屈的。\n\n" +
    "后来慢慢想明白了：拒绝不是关系变差的开始，反而是关系变清楚的开始。你一直说好，对方根本不知道你的底线在哪。\n\n" +
    "分享一个我自己在用的小方法，三句话。\n\n" +
    "第一句，先说感谢：谢谢你想到我。\n\n" +
    "第二句，说你的难处：这周我真的排不开。\n\n" +
    "第三句，给一个替代：下周二我可以帮你看半小时。\n\n" +
    "就这么简单。你试一次就会发现，对方没有你想的那么在意，真正在意的是你自己。",
  title: "拒绝别人，不必内疚：三句话守住边界",
  titleAlts: ["不好意思拒绝？试试这三句话", "边界感不是冷漠，是让关系更清楚"],
  topic: "心理学",
  plan: {
    lead: "拒绝不是关系变差的开始，而是关系变清楚的开始。",
    headings: [
      { before: 0, text: "为什么我们不敢拒绝" },
      { before: 3, text: "三句话，守住边界" },
      { before: 7, text: "试一次就知道" },
    ],
    quotes: ["拒绝不是关系变差的开始，反而是关系变清楚的开始。"],
  },
  question: "不好意思拒绝别人，怎么开口才不伤关系？",
  idea: "以前别人找我帮忙，我嘴上说好、心里委屈。后来才明白：拒绝不是关系变差的开始，而是关系变清楚的开始。我现在用三句话：先谢谢对方想到我，再说清楚自己的难处，最后给一个我做得到的替代。试一次就会发现，对方没有你想的那么在意。",
  posts: {
    gzhp: {
      kind: "post",
      title: "拒绝别人，三句话就够了",
      text: "不好意思拒绝，往往是怕关系变差。其实拒绝不是关系变差的开始，而是关系变清楚的开始。三句话：先感谢，再说难处，最后给一个替代。",
      cover: { title: "三句话守住边界", subtitle: "拒绝，不必内疚" },
      cards: [
        { title: "为什么不敢拒绝", body: "怕关系变差，怕对方失望。可一直说好，对方根本不知道你的底线在哪。" },
        { title: "第一句：先感谢", body: "谢谢你想到我。先接住对方的好意，再谈别的。" },
        { title: "第二句：说难处", body: "这周我真的排不开。说事实，不用编理由，也不用道歉。" },
        { title: "第三句：给替代", body: "下周二我可以帮你看半小时。给一个你真的做得到的小承诺。" },
      ],
    },
    xhsn: {
      kind: "post",
      title: "不好意思拒绝？我用这三句话",
      text: "以前别人找我帮忙，我嘴上说好，心里委屈。\n\n后来想明白：拒绝不是关系变差的开始，而是关系变清楚的开始。\n\n三句话，亲测好用：\n1️⃣ 先感谢：谢谢你想到我\n2️⃣ 说难处：这周我真的排不开\n3️⃣ 给替代：下周二可以帮你看半小时\n\n试一次你就会发现，对方没有你想的那么在意。",
      tags: ["边界感", "人际关系", "自我成长", "允安"],
      cover: { title: "三句话守住边界", subtitle: "拒绝，不必内疚" },
      cards: [
        { title: "为什么不敢拒绝", body: "怕关系变差。可一直说好，对方根本不知道你的底线在哪。" },
        { title: "先感谢", body: "谢谢你想到我。" },
        { title: "说难处", body: "这周我真的排不开。只说事实，不用道歉。" },
        { title: "给替代", body: "下周二我可以帮你看半小时。" },
      ],
    },
    wb: {
      kind: "post",
      text: "拒绝不是关系变差的开始，而是关系变清楚的开始。三句话：先感谢，再说难处，最后给一个替代。试一次你会发现，对方没那么在意，真正在意的是你自己。",
    },
    ytc: {
      kind: "post",
      text: "不好意思拒绝别人？我现在用三句话：谢谢你想到我；这周我真的排不开；下周二我可以帮你看半小时。拒绝不是关系变差的开始，而是关系变清楚的开始。你最难拒绝的是谁？评论区聊聊。",
    },
  },
};

const MEDITATION: TextDemo = {
  id: "demo-text-meditation",
  name: "打坐二十分钟.md",
  hoursAgo: 8,
  raw:
    "每天早上打坐二十分钟，坚持到今天是第一百天。\n\n" +
    "刚开始的时候，坐下来脑子里全是事：今天要回的消息，昨天没说完的话。我总想把念头赶走，越赶越多。\n\n" +
    "后来一位老师说，不用赶，看着它来，看着它走，就像坐在河边看水。\n\n" +
    "我照着做了一个月，发现念头还是那么多，但我不再被它拖着跑了。\n\n" +
    "修行不是让心里什么都没有，而是知道心里有什么。\n\n" +
    "如果你也想试试，从每天五分钟开始，坐直，闭眼，数呼吸，数到十再从一开始。",
  manuscript: "",
  title: "打坐一百天：我学会了不追念头",
  titleAlts: ["坐在河边看水：我的打坐笔记", "修行不是心里什么都没有"],
  topic: "修行",
  plan: {
    lead: "修行不是让心里什么都没有，而是知道心里有什么。",
    headings: [
      { before: 1, text: "越赶越多" },
      { before: 2, text: "坐在河边看水" },
      { before: 5, text: "从五分钟开始" },
    ],
    quotes: ["修行不是让心里什么都没有，而是知道心里有什么。"],
  },
  question: "坚持打坐一百天是什么体验？",
  idea: "打坐第一百天。刚开始总想把念头赶走，越赶越多；后来老师说，看着它来，看着它走，像坐在河边看水。念头没有变少，但我不再被它拖着跑了。修行不是让心里什么都没有，而是知道心里有什么。",
  posts: {
    gzhp: {
      kind: "post",
      title: "打坐一百天",
      text: "念头没有变少，但我不再被它拖着跑了。",
      cover: { title: "打坐一百天", subtitle: "看着念头来，看着它走" },
      cards: [
        { title: "越赶越多", body: "刚开始总想把念头赶走，结果越赶越多。" },
        { title: "坐在河边看水", body: "不用赶，看着它来，看着它走。" },
        { title: "从五分钟开始", body: "坐直，闭眼，数呼吸，数到十再从一开始。" },
      ],
    },
    xhsn: {
      kind: "post",
      title: "打坐一百天，我学会了不追念头",
      text: "念头没有变少，但我不再被它拖着跑了。从每天五分钟开始，坐直、闭眼、数呼吸。",
      tags: ["打坐", "冥想", "修行"],
      cover: { title: "打坐一百天", subtitle: "看着念头来，看着它走" },
      cards: [{ title: "从五分钟开始", body: "坐直，闭眼，数呼吸，数到十再从一开始。" }],
    },
    wb: { kind: "post", text: "打坐第一百天。修行不是让心里什么都没有，而是知道心里有什么。" },
    ytc: {
      kind: "post",
      text: "Day 100 of sitting meditation 打坐第一百天。刚开始总想把念头赶走，越赶越多；后来学会像坐在河边看水，看着它来、看着它走。修行不是让心里什么都没有，而是知道心里有什么。想试的话，从每天五分钟、数呼吸开始。",
    },
  },
};
MEDITATION.manuscript = MEDITATION.raw;

const DINNER_RAW =
  "嗯那个，今天聊聊饭局上怎么接领导的话，这个其实，其实很多刚工作的人都头疼。\n" +
  "我刚上班那会儿，领导在饭桌上问我，小王你觉得我们这个项目怎么样，我就，我就特别实在地说了一堆问题，然后整个桌子都安静了。\n" +
  "后来一个老同事跟我说，饭局上领导问你意见，他要的不是答案，是态度。你先接住，说这个项目大家都很投入，然后再说一个小建议，点到为止，真正的问题第二天单独找他说。\n" +
  "然后还有一个，就是敬酒的时候不用说太多，一句具体的感谢就够了，比如说谢谢您上次帮我改方案，比什么祝您身体健康都管用。\n" +
  "嗯差不多就这些，大家有什么饭局上的尴尬事，可以留言跟我说说。";
const DINNER_POLISHED =
  "今天聊聊饭局上怎么接领导的话，这其实是很多刚工作的人都头疼的事。\n\n" +
  "我刚上班那会儿，领导在饭桌上问我：小王，你觉得我们这个项目怎么样？\n\n" +
  "我特别实在地说了一堆问题，整个桌子都安静了。\n\n" +
  "后来一个老同事跟我说：饭局上领导问你意见，他要的不是答案，是态度。\n\n" +
  "你先接住，说这个项目大家都很投入，再说一个小建议，点到为止。真正的问题，第二天单独找他说。\n\n" +
  "还有一个：敬酒的时候不用说太多，一句具体的感谢就够了。比如「谢谢您上次帮我改方案」，比什么祝福都管用。\n\n" +
  "大家有什么饭局上的尴尬事，可以留言跟我说说。";

const NOTES_TEXT =
  "用 AI 整理会议纪要，我现在固定走三步。\n\n" +
  "第一步，录音转文字。手机自带的录音就够用，开会前打开，结束后导出文字稿。\n\n" +
  "第二步，让 AI 只做一件事：按议题分段，每段列出结论和待办，待办写清楚谁、做什么、什么时候。\n\n" +
  "第三步，自己花五分钟核对。AI 最容易错的是人名和数字，这两样一定要对着原稿看一遍。\n\n" +
  "这样一场一小时的会，纪要十分钟就能发出去，比以前手打快多了。";

// 视频口播（逐字稿标记："/" 停顿 1 秒，"_" 小停顿，"[那个]" 多字词，"。" 句末）
const PARENTS_SPEC =
  "/大家好，我是时予清。/今天聊一个。今天聊一个很多人都回避的话题，怎么跟父母聊钱。" +
  "三十岁以后我发现，_[那个]_父母最担心的不是你挣多少，是你心里有没有数。/" +
  "所以我我_我现在每个季度跟爸妈吃一顿饭，主动说说这三个月的收支。不报具体数字，只说大方向。" +
  "第一，有没有存下钱。第二，有没有大的开销计划。第三，有没有需要他们帮忙的地方。/" +
  "说了三次以后，我妈再也没在电话里问过我工资。/信任是聊出来的，不是瞒出来的。" +
  "你跟父母聊过钱吗？评论区告诉我。我们下期见。//";

const MORNING_SPEC =
  "/早上六点起床，我坚持了一个月。/说说真实的变化。" +
  "第一，晚上十一点前自然就困了，[那个]_熬夜的习惯没了。/" +
  "第二，早上多出来的一小时，我用来写字和散步，一天的心情都不一样。" +
  "第三，也有不好的地方，周末想睡懒觉，生物钟不让。/" +
  "我的建议是，别一下子提前两小时，每周提前一刻钟就好。/你几点起床？//";

const EMOTION_SPEC =
  "/一分钟讲清楚，什么是情绪价值。/情绪价值不是哄人开心，是让对方觉得被理解。" +
  "_[那个]_最简单的做法，是先复述对方的感受，再说你的看法。/比如你今天是不是特别累，然后再说我们点个外卖吧。//";

// ───────────────────────── 小工具 ─────────────────────────

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff]! ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

/** 纯 Node 画一张对角渐变 PNG（封面候选帧占位，标题在页面上叠） */
export function gradientPng(w: number, h: number, from: [number, number, number], to: [number, number, number]): Buffer {
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    const row = y * (w * 3 + 1);
    raw[row] = 0;
    for (let x = 0; x < w; x++) {
      const t = (x / w + y / h) / 2;
      const o = row + 1 + x * 3;
      for (let i = 0; i < 3; i++) raw[o + i] = Math.round(from[i]! + (to[i]! - from[i]!) * t);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // 位深
  ihdr[9] = 2; // RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", zlib.deflateSync(raw)),
    pngChunk("IEND", Buffer.alloc(0)),
  ]);
}

const PALETTES: [number, number, number][][] = [
  [[14, 116, 144], [94, 200, 214]],
  [[30, 41, 59], [14, 116, 144]],
  [[120, 113, 108], [214, 211, 209]],
];

function hoursAgo(now: Date, h: number) {
  return new Date(now.getTime() - h * 3600_000);
}

function eveningOf(now: Date, dayOffset: number) {
  const t = new Date(now);
  t.setDate(t.getDate() + dayOffset);
  t.setHours(20, 0, 0, 0);
  return t;
}

// ───────────────────────── 写入 ─────────────────────────

export async function hasDemo(db: PrismaClient) {
  return (await db.source.count({ where: { id: { startsWith: DEMO_ID_PREFIX } } })) > 0;
}

/** 删掉全部演示内容（只认 demo- 开头的 ID）和它们在数据目录里的文件。返回删了几条。 */
export async function removeDemo(db: PrismaClient, { root = dataDir() }: Deps = {}) {
  const list = await db.source.findMany({ where: { id: { startsWith: DEMO_ID_PREFIX } }, select: { id: true } });
  for (const { id } of list) {
    if (!isDemoId(id)) continue; // 双保险
    await db.source.delete({ where: { id } }); // 底稿、成品、发布任务级联删除
    await removeSourceFiles(id, root);
  }
  return list.length;
}

/**
 * 写入演示内容。已经有演示内容就跳过（返回 created: false）。
 * 要先跑过默认 seed（敏感词库），合规命中才算得准。
 */
export async function seedDemo(db: PrismaClient, { root = dataDir(), now = new Date() }: Deps = {}) {
  if (await hasDemo(db)) return { created: false, sources: 0 };
  const words = (await db.sensitiveWord.findMany({ select: { word: true } })).map((w) => w.word);
  const svc = sourceService({ db, root });

  async function writeFile(rel: string, data: Buffer | string) {
    const abs = resolveData(rel, root);
    await fs.mkdir(path.dirname(abs), { recursive: true });
    await fs.writeFile(abs, data);
  }

  const videoPackages = new Map<string, Awaited<ReturnType<typeof videoCopy>>>();
  async function addDer(sourceId: string, platform: PlatformKey | null, content: DerivativeContent, prompt: Prompt | null, filePath?: string) {
    const pack = videoPackages.get(sourceId);
    if (content.kind === "video_copy" && pack && platform) {
      const copy = pack.data.platforms[platform as keyof typeof pack.data.platforms];
      if (copy) {
        content = { kind: "video_copy", ...copy, titles: pack.data.titles, recommended: pack.data.recommended, tagGroups: pack.data.tagGroups };
        prompt = pack.prompt;
      }
    }
    if (content.kind === "cover" && pack) content = { ...content, title: pack.data.titles[pack.data.recommended]! };
    return db.derivative.create({
      data: {
        sourceId,
        kind: content.kind,
        platform,
        content: json(content),
        filePath: filePath ?? null,
        templateKey: prompt?.name ?? null,
        templateVersion: prompt?.version ?? null,
        hits: json(scanSensitive(derivativeText(content), words)),
      },
    });
  }

  function prefillOf(o: { title: string; titleAlts: string[]; type: ContentType; topic: Topic; regions: Region[]; platforms: PlatformKey[]; why: string }): Prefill {
    return {
      understand: {
        title: o.title,
        titleAlts: o.titleAlts,
        type: o.type,
        topic: o.topic,
        reasons: { title: "取自开头点题的一句，压到 20 字内", type: "按素材种类判断", topic: o.why },
      },
      prompt: P.understand,
      regions: o.regions,
      platforms: o.platforms,
    };
  }

  const TEXT_PLATFORMS: PlatformKey[] = ["gzh", "zhihu", "gzhp", "xhsn", "wb", "ytc"];
  const regionsFor = (topic: Topic, text: string): Region[] =>
    topic === "修行" || topic === "玄学·法界" || scanSensitive(text, words).length > 0 ? ["os"] : ["cn", "os"];

  /** 文本：已生成全部成品，状态 review */
  async function textInReview(d: TextDemo) {
    const body = d.edited ?? d.manuscript;
    const regions = regionsFor(d.topic, body);
    const s = await db.source.create({
      data: {
        id: d.id,
        kind: "text",
        type: "text",
        originalName: d.name,
        filePath: "",
        mimeType: "text/markdown",
        text: d.raw,
        textMode: d.manuscript === d.raw ? "layout" : "polish",
        textModeReason: d.manuscript === d.raw ? "段落和标点规范，像写好的文章" : "有口头词和重复，标点少，像录音转写",
        title: d.title,
        titleAlts: json(d.titleAlts),
        topic: d.topic,
        regions: json(regions),
        platforms: json(TEXT_PLATFORMS),
        prefill: json(prefillOf({ ...d, type: "text", regions, platforms: TEXT_PLATFORMS, why: `讲的是${d.topic}相关的体会` })),
        hits: json(scanSensitive(body, words)),
        status: "review",
        createdAt: hoursAgo(now, d.hoursAgo),
      },
    });
    const file = await saveOriginal(s.id, d.name, d.raw, root);
    await db.source.update({ where: { id: s.id }, data: { filePath: file.rel, sizeBytes: file.size } });
    const polished = d.manuscript !== d.raw;
    await db.manuscript.create({
      data: { sourceId: s.id, version: 1, body: d.manuscript, origin: polished ? "ai" : "original", templateKey: polished ? P.polish.name : null, templateVersion: polished ? P.polish.version : null, createdAt: hoursAgo(now, d.hoursAgo - 0.1) },
    });
    if (d.edited) await db.manuscript.create({ data: { sourceId: s.id, version: 2, body: d.edited, origin: "user", createdAt: hoursAgo(now, d.hoursAgo - 0.3) } });

    const article: Article = assembleArticle(splitParagraphs(body), { ...d.plan, title: d.title });
    await addDer(s.id, "gzh", { kind: "longform", article }, P.longform);
    await addDer(s.id, "zhihu", { kind: "zhihu_article", question: d.question, article }, P.zhihu);
    await addDer(s.id, "zhihu", { kind: "zhihu_idea", text: d.idea }, P.zhihu);
    for (const k of ["gzhp", "xhsn", "wb", "ytc"] as const) await addDer(s.id, k, d.posts[k], P.shortPosts);
    await svc.syncJobs(s.id);
    return s.id;
  }

  /** 视频共用：原件（占位）、逐字稿、粗剪 */
  async function videoSource(o: {
    id: string;
    name: string;
    orient: Orient;
    spec: string;
    title: string;
    titleAlts: [string, string];
    topic: Topic;
    platforms: PlatformKey[];
    status: "generating" | "review";
    stage?: string;
    hoursAgo: number;
  }) {
    const t = transcriptFromSpec(o.spec, { charSec: 0.22 });
    const text = transcriptText(t);
    const regions = regionsFor(o.topic, text);
    const cuts = detectCuts(t, "standard");
    const keep = keepSegments(t.duration, cuts);
    const rc: RoughCutState = { level: "standard", cuts, restored: [], version: 1, rendered: { version: 1, path: derivativePath(o.id, "podcast-v1.mp3"), duration: totalLength(keep) } };
    await db.source.create({
      data: {
        id: o.id,
        kind: "video",
        orient: o.orient,
        type: "talk",
        originalName: o.name,
        filePath: "",
        mimeType: "video",
        durationSec: t.duration,
        text,
        transcript: json(t),
        roughCut: json(rc),
        roughCutLevel: "standard",
        title: o.title,
        titleAlts: json(o.titleAlts),
        topic: o.topic,
        regions: json(regions),
        platforms: json(o.platforms),
        prefill: json(prefillOf({ ...o, type: "talk", regions, why: `讲的是${o.topic}` })),
        hits: json(scanSensitive(text, words)),
        status: o.status,
        stage: o.stage ?? null,
        createdAt: hoursAgo(now, o.hoursAgo),
      },
    });
    const file = await saveOriginal(o.id, o.name, Buffer.from(o.orient === "h" ? VIDEO_H_MP4 : VIDEO_V_MP4, "base64"), root);
    await db.source.update({ where: { id: o.id }, data: { filePath: file.rel, sizeBytes: file.size } });
    await writeFile(rc.rendered!.path, Buffer.from(SILENT_MP3, "base64"));
    const cleaned: Transcript = remapTranscript(t, keep);
    const provider = createFakeProvider();
    videoPackages.set(o.id, await videoCopy({ transcript: cleaned, title: o.title, topic: o.topic, orient: o.orient, platforms: o.platforms.filter((key) => ["bili", "sph", "dy", "xhs", "yt", "yts"].includes(key)) }, { provider }));
    const manuscript = await polishText(text, { provider });
    await addDer(o.id, null, { kind: "video_manuscript", text: manuscript.text, warnings: manuscript.warnings }, manuscript.prompt);
    return { cleaned, rc };
  }

  /** 视频成品：成片（无字幕 / 烧字幕）、字幕、封面帧 */
  async function videoFiles(id: string, orient: Orient, cleaned: Transcript, burned: boolean, title: string, palette: number) {
    const clip = Buffer.from(orient === "h" ? VIDEO_H_MP4 : VIDEO_V_MP4, "base64");
    const clean = derivativePath(id, "video-v1.mp4");
    await writeFile(clean, clip);
    await addDer(id, null, { kind: "video", variant: "clean", orient, durationSec: cleaned.duration }, null, clean);
    const cues = buildCues(cleaned, orient);
    const srt = derivativePath(id, "subtitles-v1.srt");
    await writeFile(srt, toSrt(cues));
    await addDer(id, null, { kind: "subtitle", cues: cues.length }, null, srt);
    if (burned) {
      const b = derivativePath(id, "video-v1-subtitled.mp4");
      await writeFile(b, clip);
      await addDer(id, null, { kind: "video", variant: "burned", orient, durationSec: cleaned.duration }, null, b);
    }
    const [w, h] = orient === "h" ? [640, 360] : [360, 640];
    const frames: string[] = [];
    for (let i = 0; i < 3; i++) {
      const rel = derivativePath(id, `cover/frame-${i + 1}.png`);
      const [a, b] = PALETTES[(palette + i) % PALETTES.length]!;
      await writeFile(rel, gradientPng(w, h, a!, b!));
      frames.push(rel);
    }
    await addDer(id, null, { kind: "cover", frames, title, orient }, null, frames[0]);
  }

  async function setJob(sourceId: string, platform: PlatformKey, data: Prisma.PublishJobUpdateInput) {
    await db.publishJob.update({ where: { sourceId_platform: { sourceId, platform } }, data });
  }

  // 1. 底稿待确认（录音转写，AI 已润色）
  {
    const id = "demo-text-dinner";
    await db.source.create({
      data: {
        id,
        kind: "text",
        type: "text",
        originalName: "饭局上怎么接领导的话-录音转写.txt",
        filePath: "",
        mimeType: "text/markdown",
        text: DINNER_RAW,
        textMode: "polish",
        textModeReason: "有 9 处口头词和重复，像录音转写",
        hits: json(scanSensitive(DINNER_POLISHED, words)),
        status: "drafting",
        createdAt: hoursAgo(now, 1.5),
      },
    });
    const file = await saveOriginal(id, "dinner.txt", DINNER_RAW, root);
    await db.source.update({ where: { id }, data: { filePath: file.rel, sizeBytes: file.size } });
    await db.manuscript.create({
      data: { sourceId: id, version: 1, body: DINNER_POLISHED, origin: "ai", templateKey: P.polish.name, templateVersion: P.polish.version, warnings: json(["第 2 段删掉了一处重复的「我就」，看一下语气对不对"]) },
    });
  }

  // 2. 发布信息待确认（写好的文章，原样保留）
  {
    const id = "demo-text-notes";
    const title = "用 AI 整理会议纪要，我固定走三步";
    const regions = regionsFor("AI 实操", NOTES_TEXT);
    await db.source.create({
      data: {
        id,
        kind: "text",
        type: "text",
        originalName: "AI会议纪要三步.md",
        filePath: "",
        mimeType: "text/markdown",
        text: NOTES_TEXT,
        textMode: "layout",
        textModeReason: "段落和标点规范，像写好的文章",
        title,
        titleAlts: json(["十分钟发出会议纪要的方法", "AI 写纪要，最容易错的两样东西"]),
        topic: "AI 实操",
        regions: json(regions),
        platforms: json(TEXT_PLATFORMS),
        prefill: json(prefillOf({ title, titleAlts: ["十分钟发出会议纪要的方法", "AI 写纪要，最容易错的两样东西"], type: "text", topic: "AI 实操", regions, platforms: TEXT_PLATFORMS, why: "讲的是用 AI 整理会议纪要的具体步骤" })),
        hits: json(scanSensitive(NOTES_TEXT, words)),
        status: "prefilled",
        createdAt: hoursAgo(now, 3),
      },
    });
    const file = await saveOriginal(id, "notes.md", NOTES_TEXT, root);
    await db.source.update({ where: { id }, data: { filePath: file.rel, sizeBytes: file.size } });
    await db.manuscript.create({ data: { sourceId: id, version: 1, body: NOTES_TEXT, origin: "original" } });
  }

  // 3. 待审核：国内合规通过
  await textInReview(BOUNDARY);
  // 4. 待审核：主题「修行」，只发海外，国内平台全部拦截
  await textInReview(MEDITATION);

  // 5. 横屏视频，已批准：发布任务有等你点发布、失败、已发布、排队、等你手动发
  {
    const id = "demo-video-parents";
    const title = "三十岁以后，我怎么跟父母聊钱";
    const platforms: PlatformKey[] = ["bili", "sph", "yt", "gzh", "xyz", "xmly"];
    const { cleaned, rc } = await videoSource({
      id, name: "1205-跟父母聊钱-横屏.mp4", orient: "h", spec: PARENTS_SPEC, title, titleAlts: ["父母最担心的不是你挣多少", "每季度一顿饭，和父母聊聊钱"],
      topic: "人情世故", platforms, status: "review", hoursAgo: 52,
    });
    await videoFiles(id, "h", cleaned, true, title, 0);
    const copy = (t: string, desc: string, tags: string[]): DerivativeContent => ({ kind: "video_copy", title: t, desc, tags });
    await addDer(id, "bili", copy("三十岁以后，我怎么跟父母聊钱", "父母最担心的不是你挣多少，是你心里有没有数。每个季度一顿饭，只聊三件事：存没存下钱、有没有大开销、要不要他们帮忙。\n\n00:00 开场\n00:20 父母到底担心什么\n00:45 每季度聊的三件事", ["家庭", "理财", "沟通", "成长"]), P.videoCopy);
    await addDer(id, "sph", copy("父母最担心的，不是你挣多少", "信任是聊出来的，不是瞒出来的。", ["家庭", "沟通"]), P.videoCopy);
    await addDer(id, "yt", copy("How I Talk About Money with My Parents｜三十岁以后怎么跟父母聊钱", "父母最担心的不是你挣多少，而是你心里有没有数。我每季度跟爸妈吃一顿饭，聊三件事。\n\n00:00 开场\n00:45 每季度聊的三件事", ["家庭", "理财", "时予清"]), P.videoCopy);
    await addDer(id, null, { kind: "podcast", title, shownotes: "三十岁以后，怎么跟父母聊钱？这期说说我每个季度和爸妈吃的那顿饭。\n\n时间轴\n00:00 开场\n00:20 父母到底担心什么\n00:45 每季度聊的三件事", durationSec: rc.rendered!.duration }, P.shownotes, rc.rendered!.path);
    const article: Article = {
      title,
      lead: "信任是聊出来的，不是瞒出来的。",
      blocks: [
        { type: "heading", text: "父母到底担心什么" },
        { type: "paragraph", text: "三十岁以后我发现，父母最担心的不是你挣多少，是你心里有没有数。" },
        { type: "heading", text: "每季度一顿饭" },
        { type: "paragraph", text: "我现在每个季度跟爸妈吃一顿饭，主动说说这三个月的收支。不报具体数字，只说大方向：有没有存下钱，有没有大的开销计划，有没有需要他们帮忙的地方。" },
        { type: "paragraph", text: "说了三次以后，我妈再也没在电话里问过我工资。" },
        { type: "quote", text: "信任是聊出来的，不是瞒出来的。" },
      ],
    };
    await addDer(id, "gzh", { kind: "longform", article }, P.spoken);
    await addDer(id, "zhihu", { kind: "zhihu_article", question: "成年后怎么跟父母聊钱，才不会变成吵架？", article }, P.zhihu);
    await addDer(id, "zhihu", { kind: "zhihu_idea", text: "父母最担心的不是你挣多少，是你心里有没有数。我每季度跟爸妈吃一顿饭，只聊三件事。说了三次以后，我妈再也没问过我工资。" }, P.zhihu);
    await svc.syncJobs(id);
    await svc.approve(id, eveningOf(now, -1));
    const at = (h: number) => hoursAgo(now, h);
    await db.publishJob.updateMany({ where: { sourceId: id }, data: { approvedAt: at(30) } });
    await setJob(id, "yt", { status: "published", error: null });
    await setJob(id, "bili", { status: "awaiting_click", error: AWAITING_CLICK });
    await setJob(id, "gzh", { status: "awaiting_click", error: "公众号草稿已进草稿箱：个人订阅号要你在手机上点群发，发完回这里确认" });
    await setJob(id, "sph", { status: "failed", error: `视频号登录已过期，请在打开的浏览器里重新扫码登录后点「重试」。${MANUAL_FALLBACK}` });
    await setJob(id, "xyz", { status: "queued", scheduledAt: eveningOf(now, 0) });
    await setJob(id, "xmly", { scheduledAt: eveningOf(now, 0) }); // 保持「已批准」：还没接自动发布，等你手动发
  }

  // 6. 竖屏视频，待审核：可编辑标题、分层标签和视频底稿
  {
    const id = "demo-video-morning";
    const title = "早上六点起床一个月，我的真实变化";
    const platforms: PlatformKey[] = ["dy", "xhs", "sph", "yts"];
    const { cleaned } = await videoSource({
      id, name: "1201-六点起床-竖屏.mp4", orient: "v", spec: MORNING_SPEC, title, titleAlts: ["六点起床一个月", "早起一个月，好的坏的都说说"],
      topic: "生活", platforms, status: "review", hoursAgo: 96,
    });
    await videoFiles(id, "v", cleaned, true, title, 1);
    const tags = ["早起", "自律", "生活方式"];
    await addDer(id, "dy", { kind: "video_copy", title: "六点起床一个月，好的坏的都说说", desc: "别一下子提前两小时，每周提前一刻钟就好。你几点起床？", tags }, P.videoCopy);
    await addDer(id, "xhs", { kind: "video_copy", title: "早起一个月｜我的真实变化", desc: "多出来的一小时用来写字和散步。建议：每周提前一刻钟。", tags: [...tags, "允安"] }, P.videoCopy);
    await addDer(id, "sph", { kind: "video_copy", title: "早上六点起床一个月", desc: "一天的心情都不一样。", tags }, P.videoCopy);
    await addDer(id, "yts", { kind: "video_copy", title: "I Woke Up at 6AM for a Month #Shorts", desc: "早上六点起床一个月的真实变化。", tags: ["早起", "时予清"] }, P.videoCopy);
    await svc.syncJobs(id);
  }

  // 7. 竖屏视频，生成中（正在烧字幕）
  await videoSource({
    id: "demo-video-emotion", name: "1208-情绪价值-竖屏.mp4", orient: "v", spec: EMOTION_SPEC, title: "一分钟讲清楚：什么是情绪价值",
    titleAlts: ["情绪价值不是哄人开心", "让人觉得被理解的一句话"], topic: "心理学", platforms: ["dy", "xhs", "sph", "yts"],
    status: "generating", stage: "burn_subtitles", hoursAgo: 0.5,
  });

  // 8. 音频，处理中（语音识别）
  {
    const id = "demo-audio-podcast";
    await db.source.create({
      data: { id, kind: "audio", type: "audio", orient: "h", originalName: "播客第12期-慢下来的勇气.mp3", filePath: "", mimeType: "audio", durationSec: 1268, status: "processing", stage: "asr", createdAt: hoursAgo(now, 0.2) },
    });
    const file = await saveOriginal(id, "podcast.mp3", Buffer.from(SILENT_MP3, "base64"), root);
    await db.source.update({ where: { id }, data: { filePath: file.rel, sizeBytes: file.size } });
  }

  return { created: true, sources: await db.source.count({ where: { id: { startsWith: DEMO_ID_PREFIX } } }) };
}
