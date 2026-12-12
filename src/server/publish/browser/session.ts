import fs from "node:fs/promises";
import { chromium, type BrowserContext, type Page } from "playwright-core";
import { browserConfig, type BrowserConfig } from "./config";

/**
 * 清清专用的浏览器（一份资料目录，登录状态一直保留）。整个清清进程只开一个窗口，
 * 每条任务在里面开一个新标签页；填好后标签页留着等你点「发布」，所以这里从不主动关浏览器。
 * 你把浏览器关了也没关系，下次要用时会重新打开。
 */
let current: { ctx: BrowserContext; key: string } | null = null;
let opening: Promise<BrowserContext> | null = null;

function keyOf(c: BrowserConfig) {
  return JSON.stringify([c.profileDir, c.channel, c.executablePath, c.headless]);
}

export async function browserContext(cfg = browserConfig()): Promise<BrowserContext> {
  const key = keyOf(cfg);
  if (current && current.key === key) return current.ctx;
  if (opening) return opening;
  opening = (async () => {
    if (current) await closeBrowser();
    await fs.mkdir(cfg.profileDir, { recursive: true });
    let ctx: BrowserContext;
    try {
      ctx = await chromium.launchPersistentContext(cfg.profileDir, {
        headless: cfg.headless,
        channel: cfg.channel,
        executablePath: cfg.executablePath,
        viewport: null, // 用窗口本来的大小
        locale: "zh-CN",
        args: ["--start-maximized"],
      });
    } catch (e) {
      throw new Error(launchHint(e, cfg));
    }
    ctx.on("close", () => {
      if (current?.ctx === ctx) current = null;
    });
    current = { ctx, key };
    return ctx;
  })().finally(() => {
    opening = null;
  });
  return opening;
}

function launchHint(e: unknown, cfg: BrowserConfig): string {
  const msg = e instanceof Error ? e.message : String(e);
  if (/ProcessSingleton|profile.*in use|already running|SingletonLock/i.test(msg)) {
    return `清清的浏览器资料目录正被别的浏览器窗口占用（${cfg.profileDir}）。关掉那个窗口再重试`;
  }
  if (/Executable doesn't exist|not found|ENOENT|distribution/i.test(msg)) {
    const which = cfg.executablePath ?? (cfg.channel === "msedge" ? "Edge" : "Chrome");
    return `打不开浏览器：没找到 ${which}。装好 Chrome，或在 .env 里设 BROWSER_CHANNEL=msedge 用 Edge`;
  }
  return `打不开浏览器：${msg.split("\n")[0]}`;
}

/** 开一个新标签页去这个网址，并把它放到最前面 */
export async function openTab(url: string, cfg = browserConfig()): Promise<Page> {
  const ctx = await browserContext(cfg);
  // 资料目录刚打开时会带一个空白页，先用它
  const blank = ctx.pages().find((p) => p.url() === "about:blank");
  const page = blank ?? (await ctx.newPage());
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60_000 });
  await page.bringToFront().catch(() => {});
  return page;
}

export async function closeBrowser() {
  const c = current;
  current = null;
  await c?.ctx.close().catch(() => {});
}
