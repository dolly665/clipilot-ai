import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Page } from "playwright-core";
import { browserConfig } from "@/server/publish/browser/config";
import { closeBrowser, openTab } from "@/server/publish/browser/session";
import { fillText, setFile } from "@/server/publish/browser/dom";
import { checkLogin, NotLoggedInError, runBrowserFlow, type BrowserFlow } from "@/server/publish/browser/flow";
import { browserConnector } from "@/server/publish/browser/connector";
import { publishRunner } from "@/server/publish/runner";
import { makeTestDb } from "./helpers/test-db";

/**
 * 用一个本地假平台页面和真的（无头）Chromium 测框架。不连任何真实平台。
 * 本机没有 Chromium 时跳过浏览器部分（BROWSER_EXECUTABLE_PATH 可指定）。
 */
const CANDIDATES = [process.env.BROWSER_EXECUTABLE_PATH, "/opt/pw-browsers/chromium-1243/chrome-linux64/chrome"].filter(Boolean) as string[];
const EXE = CANDIDATES.find((p) => fs.existsSync(p));

const UPLOAD_PAGE = `<!doctype html><meta charset="utf-8"><title>假平台 · 发布</title>
<body>
  <div id="user">已登录：允安顺缘</div>
  <input type="file" id="file" style="display:none">
  <div id="desc" contenteditable="true" style="min-height:40px;border:1px solid #ccc"></div>
  <input id="title" placeholder="标题">
  <button id="publish" onclick="window.__published = true">发布</button>
</body>`;
const LOGIN_PAGE = `<!doctype html><meta charset="utf-8"><title>登录</title><body><button id="login">扫码登录</button></body>`;

let server: http.Server;
let base = "";
let loggedIn = true;
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "qq-browser-"));
const video = path.join(tmp, "clip.mp4");
fs.writeFileSync(video, Buffer.alloc(1024, 1));

type Input = { file: string; desc: string; title: string };
const flow: BrowserFlow<Input> = {
  platform: "dy",
  name: "假平台",
  get uploadUrl() { return `${base}/upload`; },
  isLoggedIn: async (page) => (await page.locator("#user").count()) > 0,
  steps: [
    { key: "video", label: "视频", run: (p, i) => setFile(p, ["#file"], i.file) },
    { key: "desc", label: "作品描述", run: (p, i) => fillText(p, ["#nope", "#desc"], i.desc) },
    { key: "title", label: "标题", run: (p, i) => fillText(p, ["#title"], i.title) },
    { key: "cover", label: "封面", optional: true, run: (p) => setFile(p, ["#cover-input"], video, 500) },
  ],
  publishButton: ["#publish"],
};

beforeAll(async () => {
  process.env.BROWSER_HEADLESS = "1";
  if (EXE) process.env.BROWSER_EXECUTABLE_PATH = EXE;
  process.env.BROWSER_PROFILE_DIR = path.join(tmp, "profile");
  server = http.createServer((req, res) => {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.end(loggedIn ? UPLOAD_PAGE : LOGIN_PAGE);
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  base = `http://127.0.0.1:${(server.address() as { port: number }).port}`;
});
afterAll(async () => {
  await closeBrowser();
  server.close();
  fs.rmSync(tmp, { recursive: true, force: true });
});
beforeEach(() => { loggedIn = true; });

let lastPage: Page | null = null;
const deps = { openTab: async (url: string) => (lastPage = await openTab(url)) };

describe("浏览器设置", () => {
  it("默认用 Chrome、清清专用资料目录，可以关掉", () => {
    const c = browserConfig({}, "/data");
    expect(c).toMatchObject({ enabled: true, channel: "chrome", headless: false });
    expect(c.profileDir).toBe(path.resolve("/data/browser/profile"));
    expect(browserConfig({ BROWSER_CHANNEL: "msedge" }, "/d").channel).toBe("msedge");
    expect(browserConfig({ BROWSER_EXECUTABLE_PATH: "/x/chrome" }, "/d").channel).toBeUndefined();
    expect(browserConfig({ BROWSER_PUBLISH: "off" }, "/d").enabled).toBe(false);
  });
});

describe.skipIf(!EXE)("浏览器半自动流程（假平台页面）", () => {
  it("填好每一项，标出发布按钮，但绝不点", async () => {
    const r = await runBrowserFlow(flow, { file: video, desc: "为什么越努力越焦虑 #心理学", title: "标题一" }, deps);
    expect(r.filled.map((s) => s.label)).toEqual(["视频", "作品描述", "标题"]);
    expect(r.missed).toEqual([{ key: "cover", label: "封面", error: expect.stringContaining("没找到") }]);
    expect(r.publishButtonFound).toBe(true);
    const page = lastPage!;
    expect(await page.locator("#desc").innerText()).toBe("为什么越努力越焦虑 #心理学");
    expect(await page.locator("#title").inputValue()).toBe("标题一");
    expect(await page.locator("#file").evaluate((n) => (n as HTMLInputElement).files?.[0]?.name)).toBe("clip.mp4");
    expect(await page.evaluate(() => (window as unknown as { __published?: boolean }).__published)).toBeUndefined();
    expect(await page.locator("#qingqing-overlay").innerText()).toContain("没填上：封面");
    expect(await page.locator("#publish").evaluate((n) => (n as HTMLElement).style.outline)).toContain("solid");
  });

  it("没登录：停下来提示登录，抛 NotLoggedInError", async () => {
    loggedIn = false;
    await expect(runBrowserFlow(flow, { file: video, desc: "x", title: "y" }, deps)).rejects.toBeInstanceOf(NotLoggedInError);
    expect(await lastPage!.locator("#qingqing-overlay").innerText()).toContain("请先在这个窗口登录假平台");
    expect(await checkLogin(flow, deps)).toBe(false);
    loggedIn = true;
    expect(await checkLogin(flow, deps)).toBe(true);
  });

  it("必填项没填上：报出是哪一项、已填好哪些，页面留着给你手动接着填", async () => {
    const broken: BrowserFlow<Input> = { ...flow, steps: [flow.steps[0]!, { key: "title", label: "标题", run: (p) => fillText(p, ["#missing"], "x", { timeout: 500 }) }] };
    await expect(runBrowserFlow(broken, { file: video, desc: "", title: "" }, deps)).rejects.toThrow(/「标题」没填上.*已填好：视频/);
    expect(lastPage!.isClosed()).toBe(false);
    expect(await lastPage!.locator("#qingqing-overlay").innerText()).toContain("剩下的可以在这个页面自己填完");
  });
});

describe("连接器：合规复查和执行器状态", () => {
  let db: ReturnType<typeof makeTestDb>;
  beforeAll(() => { db = makeTestDb(); });
  afterAll(async () => { await db.cleanup(); });

  const fakeRun = async () => ({ filled: [{ key: "video", label: "视频" }], missed: [{ key: "cover", label: "封面", error: "没找到" }], skipped: [], publishButtonFound: true });
  const connector = (desc: string) =>
    browserConnector(flow, async () => ({ input: { file: video, desc, title: "t" }, texts: [desc] }), { run: fakeRun });

  async function makeJob(topic: string) {
    const s = await db.prisma.source.create({ data: { kind: "video", topic, status: "approved", originalName: "a.mp4", filePath: "a.mp4", mimeType: "video/mp4" } });
    return db.prisma.publishJob.create({ data: { sourceId: s.id, platform: "dy", status: "approved", scheduledAt: new Date("2026-01-01") } });
  }

  it("填好后任务进入「等你点发布」，没填上的写进提醒", async () => {
    const job = await makeJob("心理学");
    const res = await publishRunner(db.prisma, [connector("普通内容")]).runJob(job.id);
    expect(res.status).not.toBe("failed");
    const after = await db.prisma.publishJob.findUniqueOrThrow({ where: { id: job.id } });
    expect(after.status).toBe("awaiting_click");
    expect(after.error).toContain("「封面」没填上");
  });

  it("修行/玄学主题：国内平台一律不填", async () => {
    const job = await makeJob("修行");
    await publishRunner(db.prisma, [connector("普通内容")]).runJob(job.id);
    const after = await db.prisma.publishJob.findUniqueOrThrow({ where: { id: job.id } });
    expect(after.status).toBe("failed");
    expect(after.error).toContain("只发海外");
  });

  it("要填的文字命中敏感词：不填", async () => {
    await db.prisma.sensitiveWord.create({ data: { word: "烧纸" } });
    const job = await makeJob("生活");
    await publishRunner(db.prisma, [connector("今天去烧纸")]).runJob(job.id);
    const after = await db.prisma.publishJob.findUniqueOrThrow({ where: { id: job.id } });
    expect(after.status).toBe("failed");
    expect(after.error).toContain("敏感词：烧纸");
  });
});
