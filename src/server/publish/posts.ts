import fs from "node:fs/promises";
import path from "node:path";
import type { Page } from "playwright-core";
import { derivativeText, JOB_DERIVATIVE, type DerivativeContent } from "@/domain/derivatives";
import type { Article } from "@/domain/longform";
import { PLATFORMS, type PlatformKey } from "@/domain/platforms";
import type { PrismaClient } from "@/generated/prisma/client";
import { deckKey } from "@/domain/card-deck";
import { resolveData } from "@/server/storage";
import { cardDir } from "./cards";
import { browserConnector, exists, fillText, find, StepError, waitFor, type BrowserFlow, type FlowLoader } from "./browser";
import type { PublishConnector } from "./types";

/**
 * B 的图文平台（浏览器半自动）：知乎文章、小红书图文、微博、YouTube 社区帖。
 * 用 C 的框架：清清把文字和图卡填好，停在「发布」按钮前，由你点。绝不点发布。
 * 选择器是按各平台 2026-12 的页面写的候选，平台改版时在这里加新的候选。
 */

// ---------- 从数据库取要填的东西 ----------

type Loaded<K extends DerivativeContent["kind"]> = { content: Extract<DerivativeContent, { kind: K }>; sourceId: string };

/** 找这条任务挂的成品（任务上记了 derivativeId 就用它，否则按种类和平台找） */
export async function jobContent<K extends DerivativeContent["kind"]>(db: PrismaClient, jobId: string, kind: K): Promise<Loaded<K>> {
  const job = await db.publishJob.findUniqueOrThrow({ where: { id: jobId } });
  const der =
    (job.derivativeId && (await db.derivative.findUnique({ where: { id: job.derivativeId } }))) ||
    (await db.derivative.findFirst({ where: { sourceId: job.sourceId, kind, ...(kind === "post" ? { platform: job.platform } : {}) }, orderBy: { createdAt: "desc" } }));
  const c = der?.content as DerivativeContent | null | undefined;
  if (!der || c?.kind !== kind) throw new Error(`没找到这条任务要发的${kind === "post" ? "短帖" : "文章"}，到审核页重新生成一下`);
  return { content: c as Extract<DerivativeContent, { kind: K }>, sourceId: job.sourceId };
}

export async function savedCards(sourceId: string, platform: PlatformKey, c: Extract<DerivativeContent, { kind: "post" }>): Promise<string[]> {
  const dir = resolveData(cardDir(sourceId, platform));
  const saved = await fs.readFile(path.join(dir, "deck.json"), "utf8").catch(() => null);
  if (saved == null) throw new Error("图卡还没存进清清：打开审核页看一眼这条（图卡画好会自动存），再到发布中心点重试");
  if (saved !== deckKey(c)) throw new Error("图卡文字改过但图片是旧的：打开审核页看一眼这条（会自动重存），再到发布中心点重试");
  const files = (await fs.readdir(dir)).filter((f) => /^\d+\.png$/.test(f)).sort();
  if (!files.length) throw new Error("图卡图片不见了：打开审核页看一眼这条，再到发布中心点重试");
  return files.map((f) => path.join(dir, f));
}

const hashTags = (tags: string[] | undefined, wrap: (t: string) => string) => (tags ?? []).map(wrap).join(" ");

// ---------- 填表小工具（框架里没有的） ----------

/** 往富文本编辑器里粘贴 HTML（知乎编辑器认粘贴的标题、引用、加粗） */
export async function pasteHtml(page: Page, selectors: readonly string[], html: string, plain: string) {
  const el = await find(page, selectors);
  await el.click();
  await el.evaluate(
    (node, { html, plain }) => {
      const dt = new DataTransfer();
      dt.setData("text/html", html);
      dt.setData("text/plain", plain);
      node.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
    },
    { html, plain },
  );
  // 编辑器不认模拟的粘贴时，退一步按纯文字输入（小标题、引用格式要你自己补）
  if (!(await el.innerText()).trim()) {
    await page.keyboard.insertText(plain);
    if (!(await el.innerText()).trim()) throw new StepError("编辑器里填不进文字");
  }
}

/** 一次放多张图 */
export async function setFiles(page: Page, selectors: readonly string[], files: string[], timeout?: number) {
  const input = await find(page, selectors, { timeout, state: "attached" });
  await input.setInputFiles(files);
}

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** 知乎用的简洁 HTML：导语和金句用引用，小标题用 h2，不带公众号的配色 */
export function articleToSimpleHtml(a: Article): string {
  const out: string[] = [];
  if (a.lead) out.push(`<blockquote>${esc(a.lead)}</blockquote>`);
  for (const b of a.blocks) {
    if (b.type === "heading") out.push(`<h2>${esc(b.text)}</h2>`);
    else if (b.type === "quote") out.push(`<blockquote><b>${esc(b.text)}</b></blockquote>`);
    else out.push(`<p>${esc(b.text)}</p>`);
  }
  return out.join("");
}

export function articlePlain(a: Article): string {
  return [a.lead, ...a.blocks.map((b) => b.text)].filter(Boolean).join("\n\n");
}

// ---------- 知乎文章 ----------

export type ZhihuInput = { title: string; html: string; plain: string };

export const zhihuFlow: BrowserFlow<ZhihuInput> = {
  platform: "zhihu",
  name: "知乎",
  uploadUrl: "https://zhuanlan.zhihu.com/write",
  isLoggedIn: (p) => exists(p, ["textarea[placeholder*='标题']", ".WriteIndex-titleInput textarea"], 15_000),
  steps: [
    { key: "title", label: "标题", run: (p, i) => fillText(p, ["textarea[placeholder*='标题']", ".WriteIndex-titleInput textarea"], i.title) },
    { key: "body", label: "正文", run: (p, i) => pasteHtml(p, [".public-DraftEditor-content", ".DraftEditor-root [contenteditable=true]", "[contenteditable=true]"], i.html, i.plain) },
  ],
  publishButton: ["button.PublishPanel-triggerButton", "button:has-text('发布')"],
};

export const loadZhihu: FlowLoader<ZhihuInput> = async (db, jobId) => {
  const { content: c } = await jobContent(db, jobId, "zhihu_article");
  const input = { title: c.question, html: articleToSimpleHtml(c.article), plain: articlePlain(c.article) };
  return { input, texts: [derivativeText(c)] };
};

// ---------- 小红书图文 ----------

export type XhsNoteInput = { images: string[]; title: string; text: string };

/** 小红书标题最多 20 个字 */
export const xhsTitle = (s: string) => [...s.trim()].slice(0, 20).join("");

export const xhsNoteFlow: BrowserFlow<XhsNoteInput> = {
  platform: "xhsn",
  name: "小红书图文",
  uploadUrl: "https://creator.xiaohongshu.com/publish/publish?from=menu&target=image",
  // 上传框是隐藏的，只要求它在页面里
  isLoggedIn: async (p) => !p.url().includes("login") && (await find(p, ["input.upload-input", "input[type=file]"], { timeout: 15_000, state: "attached" }).then(() => true, () => false)),
  steps: [
    { key: "images", label: "图卡", run: (p, i) => setFiles(p, ["input.upload-input", "input[type=file][accept*='image']", "input[type=file]"], i.images) },
    { key: "wait", label: "图片上传完", run: (p) => waitFor(p, ["input[placeholder*='标题']", ".titleInput input"], 3 * 60_000, "图片上传完") },
    { key: "title", label: "标题", run: (p, i) => fillText(p, ["input[placeholder*='标题']", ".titleInput input"], i.title) },
    { key: "text", label: "正文和话题", run: (p, i) => fillText(p, ["#post-textarea", ".ql-editor", "div.tiptap[contenteditable=true]", "[contenteditable=true]"], i.text) },
  ],
  publishButton: ["button.publishBtn", "button:has-text('发布')"],
};

export const loadXhsNote: FlowLoader<XhsNoteInput> = async (db, jobId) => {
  const { content: c, sourceId } = await jobContent(db, jobId, "post");
  const images = await savedCards(sourceId, "xhsn", c);
  const text = [c.text, hashTags(c.tags, (t) => `#${t}`)].filter(Boolean).join("\n\n");
  return { input: { images, title: xhsTitle(c.title || c.cover?.title || ""), text }, texts: [derivativeText(c)] };
};

// ---------- 微博 ----------

export type WeiboInput = { text: string };

export const weiboFlow: BrowserFlow<WeiboInput> = {
  platform: "wb",
  name: "微博",
  uploadUrl: "https://weibo.com/",
  isLoggedIn: (p) => exists(p, ["textarea[placeholder*='新鲜事']", "textarea.Form_input_2gtXx", "#homeWrap textarea"], 15_000),
  steps: [{ key: "text", label: "正文和话题", run: (p, i) => fillText(p, ["textarea[placeholder*='新鲜事']", "textarea.Form_input_2gtXx", "#homeWrap textarea"], i.text) }],
  publishButton: ["button:has-text('发送')", "button:has-text('发布')"],
};

export const loadWeibo: FlowLoader<WeiboInput> = async (db, jobId) => {
  const { content: c } = await jobContent(db, jobId, "post");
  // 微博话题是 #话题# 两头带井号
  const text = [c.text, hashTags(c.tags, (t) => `#${t}#`)].filter(Boolean).join(" ");
  return { input: { text }, texts: [derivativeText(c)] };
};

// ---------- YouTube 社区帖 ----------

export type YtPostInput = { text: string };

/** 你频道「帖子」页的网址，比如 https://www.youtube.com/@你的频道/posts。没配时不自动填，留给你手动发 */
export const ytPostsUrl = (env: Record<string, string | undefined> = process.env) => env.YOUTUBE_POSTS_URL?.trim() || "";

export const ytPostFlow: BrowserFlow<YtPostInput> = {
  platform: "ytc",
  name: "YouTube 社区帖",
  get uploadUrl() {
    return ytPostsUrl();
  },
  // 没登录时右上角是「登录」按钮，也看不到发帖框
  isLoggedIn: async (p) =>
    (await exists(p, ["ytd-backstage-post-dialog-renderer", "#commentbox-placeholder"], 15_000)) && !(await exists(p, ["a[href*='ServiceLogin']"], 500)),
  steps: [
    {
      key: "open",
      label: "打开发帖框",
      optional: true,
      run: async (p) => {
        if (await exists(p, ["ytd-backstage-post-dialog-renderer #contenteditable-root"], 1_000)) return;
        await (await find(p, ["#commentbox-placeholder", "ytd-backstage-post-dialog-renderer #placeholder-area"])).click();
      },
    },
    { key: "text", label: "帖子正文", run: (p, i) => fillText(p, ["ytd-backstage-post-dialog-renderer #contenteditable-root", "#contenteditable-root"], i.text) },
  ],
  publishButton: ["ytd-backstage-post-dialog-renderer #submit-button", "#submit-button"],
};

export const loadYtPost: FlowLoader<YtPostInput> = async (db, jobId) => {
  const { content: c } = await jobContent(db, jobId, "post");
  const text = [c.text, hashTags(c.tags, (t) => `#${t.replace(/\s+/g, "")}`)].filter(Boolean).join("\n\n");
  return { input: { text }, texts: [derivativeText(c)] };
};

// ---------- 连接器 ----------

const ytc = browserConnector(ytPostFlow, loadYtPost);

export const postConnectors: PublishConnector[] = [
  browserConnector(zhihuFlow, loadZhihu),
  browserConnector(xhsNoteFlow, loadXhsNote),
  browserConnector(weiboFlow, loadWeibo),
  // 没配频道网址时保持「等你手动发」
  { ...ytc, ready: async () => Boolean(ytPostsUrl()) && ((await ytc.ready?.()) ?? true) },
];

// 每个连接器的平台都必须挂对成品种类
for (const c of postConnectors) {
  if (!JOB_DERIVATIVE[c.platform] || !PLATFORMS[c.platform]) throw new Error(`图文连接器平台不对：${c.platform}`);
}
