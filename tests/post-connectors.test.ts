import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Page } from "playwright-core";
import { deckKey } from "@/domain/card-deck";
import type { DerivativeContent } from "@/domain/derivatives";
import { closeBrowser, openTab } from "@/server/publish/browser/session";
import { runBrowserFlow, type BrowserFlow } from "@/server/publish/browser/flow";
import { cardDir } from "@/server/publish/cards";
import {
  articleToSimpleHtml,
  loadWeibo,
  loadXhsNote,
  loadYtPost,
  loadZhihu,
  postConnectors,
  weiboFlow,
  xhsNoteFlow,
  xhsTitle,
  ytPostFlow,
  ytPostsUrl,
  zhihuFlow,
} from "@/server/publish/posts";
import { CONNECTORS } from "@/server/publish/registry";
import { resolveData } from "@/server/storage";
import { makeTestDb } from "./helpers/test-db";

/**
 * B 的图文平台连接器：取内容（loader）用临时库测；填表用本地假页面 + 无头 Chromium 测，不连真实平台。
 * 假页面只模仿各平台的关键元素，真实平台的选择器要在你电脑上第一次跑时确认。
 */
const CANDIDATES = [process.env.BROWSER_EXECUTABLE_PATH, "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"].filter(Boolean) as string[];
const EXE = CANDIDATES.find((p) => fs.existsSync(p));

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "qq-posts-"));
const oldDataDir = process.env.DATA_DIR;
let db: ReturnType<typeof makeTestDb>;

const article = { title: "原标题", lead: "导语<一句>", blocks: [{ type: "heading" as const, text: "先说结论" }, { type: "paragraph" as const, text: "第一段。" }, { type: "quote" as const, text: "金句" }] };
const post = (extra: Partial<Extract<DerivativeContent, { kind: "post" }>> = {}): DerivativeContent => ({ kind: "post", text: "正文一段", tags: ["心理学", "边界 感"], ...extra });
const deck = { cover: { title: "拒绝别人，不必内疚", subtitle: "三句话" }, cards: [{ title: "第一句", body: "谢谢你想到我" }] };

async function makeJob(platform: string, content: DerivativeContent, topic = "心理学") {
  const s = await db.prisma.source.create({ data: { kind: "text", topic, status: "approved", originalName: "a.txt", filePath: "a.txt", mimeType: "text/plain" } });
  const kind = content.kind;
  const d = await db.prisma.derivative.create({ data: { sourceId: s.id, kind, platform: kind === "post" ? platform : null, content } });
  return db.prisma.publishJob.create({ data: { sourceId: s.id, platform, derivativeId: d.id, status: "approved" } });
}

beforeAll(() => {
  process.env.DATA_DIR = tmp;
  db = makeTestDb();
});
afterAll(async () => {
  await closeBrowser();
  await db.cleanup();
  if (oldDataDir === undefined) delete process.env.DATA_DIR;
  else process.env.DATA_DIR = oldDataDir;
  fs.rmSync(tmp, { recursive: true, force: true });
});

describe("登记", () => {
  it("四个图文平台都登记了，都只填不发", () => {
    expect(postConnectors.map((c) => c.platform)).toEqual(["zhihu", "xhsn", "wb", "ytc"]);
    for (const p of ["zhihu", "xhsn", "wb", "ytc"]) expect(CONNECTORS.some((c) => c.platform === p)).toBe(true);
  });

  it("YouTube 社区帖没配频道网址时不自动填", async () => {
    expect(ytPostsUrl({})).toBe("");
    expect(ytPostsUrl({ YOUTUBE_POSTS_URL: " https://www.youtube.com/@x/posts " })).toBe("https://www.youtube.com/@x/posts");
    const old = process.env.YOUTUBE_POSTS_URL;
    delete process.env.YOUTUBE_POSTS_URL;
    expect(await postConnectors.find((c) => c.platform === "ytc")!.ready!()).toBe(false);
    if (old !== undefined) process.env.YOUTUBE_POSTS_URL = old;
  });
});

describe("取内容", () => {
  it("知乎：问题当标题，正文是简洁 HTML（转义），合规文字包含标题和正文", async () => {
    const job = await makeJob("zhihu", { kind: "zhihu_article", question: "为什么越努力越焦虑？", article });
    const { input, texts } = await loadZhihu(db.prisma, job.id);
    expect(input.title).toBe("为什么越努力越焦虑？");
    expect(input.html).toBe("<blockquote>导语&lt;一句&gt;</blockquote><h2>先说结论</h2><p>第一段。</p><blockquote><b>金句</b></blockquote>");
    expect(input.html).toBe(articleToSimpleHtml(article));
    expect(texts.join()).toContain("为什么越努力越焦虑？");
    expect(texts.join()).toContain("第一段。");
  });

  it("微博话题两头带井号，YouTube 话题去空格", async () => {
    const wb = await loadWeibo(db.prisma, (await makeJob("wb", post())).id);
    expect(wb.input.text).toBe("正文一段 #心理学# #边界 感#");
    const yt = await loadYtPost(db.prisma, (await makeJob("ytc", post())).id);
    expect(yt.input.text).toBe("正文一段\n\n#心理学 #边界感");
  });

  it("小红书图文：没存图卡、图卡是旧的都报清楚；存好了按顺序给图；图上的字也做合规复查", async () => {
    const job = await makeJob("xhsn", post({ title: "这是一个超过二十个字的小红书标题一定会被截断的", ...deck }));
    await expect(loadXhsNote(db.prisma, job.id)).rejects.toThrow(/图卡还没存进清清/);

    const dir = resolveData(cardDir(job.sourceId, "xhsn"));
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, "02.png"), "b");
    fs.writeFileSync(path.join(dir, "01.png"), "a");
    fs.writeFileSync(path.join(dir, "deck.json"), deckKey({ ...deck, cards: [] }));
    await expect(loadXhsNote(db.prisma, job.id)).rejects.toThrow(/图卡文字改过/);

    fs.writeFileSync(path.join(dir, "deck.json"), deckKey(deck));
    const { input, texts } = await loadXhsNote(db.prisma, job.id);
    expect(input.images.map((f) => path.basename(f))).toEqual(["01.png", "02.png"]);
    expect([...input.title].length).toBe(20);
    expect(input.text).toBe("正文一段\n\n#心理学 #边界 感");
    expect(texts.join()).toContain("谢谢你想到我");
  });

  it("标题按字截断，不切坏表情", () => {
    expect(xhsTitle("  🙂".padEnd(30, "字"))).toBe("🙂" + "字".repeat(19));
  });
});

// ---------- 假平台页面 ----------

const PAGES: Record<string, string> = {
  "/zhihu": `<div class="WriteIndex-titleInput"><textarea placeholder="请输入标题"></textarea></div>
    <div class="DraftEditor-root"><div class="public-DraftEditor-content" contenteditable="true" style="min-height:40px"></div></div>
    <script>
      // 模仿 Draft.js：自己处理粘贴，读剪贴板里的 HTML
      document.querySelector(".public-DraftEditor-content").addEventListener("paste", (e) => {
        e.preventDefault(); e.currentTarget.innerHTML = e.clipboardData.getData("text/html");
      });
    </script>
    <button class="PublishPanel-triggerButton" onclick="window.__published=1">发布</button>`,
  "/zhihu-plain": `<textarea placeholder="请输入标题"></textarea><div class="public-DraftEditor-content" contenteditable="true" style="min-height:40px"></div><button onclick="window.__published=1">发布</button>`,
  "/xhs": `<input class="upload-input" type="file" multiple accept="image/*" style="display:none">
    <div id="after"></div>
    <script>
      document.querySelector(".upload-input").addEventListener("change", (e) => {
        window.__files = [...e.target.files].map((f) => f.name);
        document.getElementById("after").innerHTML = '<div class="titleInput"><input placeholder="填写标题会有更多赞哦"></div><div id="post-textarea" contenteditable="true" style="min-height:40px"></div>';
      });
    </script>
    <button class="publishBtn" onclick="window.__published=1">发布</button>`,
  "/weibo": `<div id="homeWrap"><textarea placeholder="有什么新鲜事想分享给大家？"></textarea></div><button onclick="window.__published=1">发送</button>`,
  "/yt": `<div id="commentbox-placeholder" onclick="document.getElementById('box').innerHTML='<ytd-backstage-post-dialog-renderer><div id=contenteditable-root contenteditable=true style=min-height:30px></div><button id=submit-button onclick=window.__published=1>发帖</button></ytd-backstage-post-dialog-renderer>'">创建帖子</div><div id="box"></div>`,
};

describe.skipIf(!EXE)("填表（假平台页面）", () => {
  let server: http.Server;
  let base = "";
  let lastPage: Page | null = null;
  const deps = { openTab: async (url: string) => (lastPage = await openTab(url)) };
  const at = <I,>(flow: BrowserFlow<I>, p: string): BrowserFlow<I> => ({ ...flow, uploadUrl: base + p });
  const published = () => lastPage!.evaluate(() => (window as unknown as { __published?: number }).__published);

  beforeAll(async () => {
    process.env.BROWSER_HEADLESS = "1";
    process.env.BROWSER_EXECUTABLE_PATH = EXE;
    process.env.BROWSER_PROFILE_DIR = path.join(tmp, "profile");
    server = http.createServer((req, res) => {
      res.setHeader("Content-Type", "text/html; charset=utf-8");
      res.end(`<!doctype html><meta charset="utf-8"><body>${PAGES[req.url ?? ""] ?? "404"}</body>`);
    });
    await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
    base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
  });
  afterAll(() => { server.close(); });

  it("知乎：填标题，粘贴带格式的正文，标出发布按钮，不点", async () => {
    const r = await runBrowserFlow(at(zhihuFlow, "/zhihu"), { title: "问题？", html: articleToSimpleHtml(article), plain: "导语\n\n第一段。" }, deps);
    expect(r.missed).toEqual([]);
    expect(r.publishButtonFound).toBe(true);
    expect(await lastPage!.locator("textarea").inputValue()).toBe("问题？");
    expect(await lastPage!.locator(".public-DraftEditor-content h2").innerText()).toBe("先说结论");
    expect(await published()).toBeUndefined();
  });

  it("知乎：编辑器不认粘贴时退回纯文字", async () => {
    await runBrowserFlow(at(zhihuFlow, "/zhihu-plain"), { title: "问题？", html: "<p>x</p>", plain: "第一段。" }, deps);
    expect(await lastPage!.locator(".public-DraftEditor-content").innerText()).toBe("第一段。");
    expect(await published()).toBeUndefined();
  });

  it("小红书图文：一次放好所有图卡，等出现标题框再填标题和正文", async () => {
    const a = path.join(tmp, "01.png");
    const b = path.join(tmp, "02.png");
    fs.writeFileSync(a, "a");
    fs.writeFileSync(b, "b");
    const r = await runBrowserFlow(at(xhsNoteFlow, "/xhs"), { images: [a, b], title: "标题", text: "正文 #心理学" }, deps);
    expect(r.missed).toEqual([]);
    expect(await lastPage!.evaluate(() => (window as unknown as { __files: string[] }).__files)).toEqual(["01.png", "02.png"]);
    expect(await lastPage!.locator(".titleInput input").inputValue()).toBe("标题");
    expect(await lastPage!.locator("#post-textarea").innerText()).toBe("正文 #心理学");
    expect(await published()).toBeUndefined();
  });

  it("微博：填正文，标出「发送」，不点", async () => {
    const r = await runBrowserFlow(at(weiboFlow, "/weibo"), { text: "正文 #心理学#" }, deps);
    expect(r.publishButtonFound).toBe(true);
    expect(await lastPage!.locator("textarea").inputValue()).toBe("正文 #心理学#");
    expect(await published()).toBeUndefined();
  });

  it("YouTube 社区帖：先点开发帖框再填", async () => {
    const r = await runBrowserFlow(at(ytPostFlow, "/yt"), { text: "hello #mind" }, deps);
    expect(r.missed).toEqual([]);
    expect(r.publishButtonFound).toBe(true);
    expect(await lastPage!.locator("#contenteditable-root").innerText()).toBe("hello #mind");
    expect(await published()).toBeUndefined();
  });
});
