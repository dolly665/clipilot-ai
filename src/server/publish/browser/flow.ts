import type { Page } from "playwright-core";
import type { PlatformKey } from "@/domain/platforms";
import { markPublishButton, showBanner, StepError } from "./dom";
import { openTab } from "./session";

/**
 * 浏览器半自动的通用流程：打开平台上传页 → 确认已登录 → 一步步填 → 标出「发布」按钮停下。
 * 每个平台只要写一份 BrowserFlow（网址、登录判定、填表步骤、发布按钮在哪），其余都由这里管。
 * 清清绝不点「发布」：最后一下永远是你点。
 */

export type FlowStep<I> = {
  key: string;
  /** 给你看的名字，比如「视频」「作品描述」「封面」 */
  label: string;
  /** 可选项（封面、合集……）：没填上只提醒你自己补，不算失败 */
  optional?: boolean;
  /** 这条内容不需要这一步时返回 true（比如没有封面） */
  skip?(input: I): boolean;
  run(page: Page, input: I): Promise<void>;
};

export type BrowserFlow<I> = {
  platform: PlatformKey;
  /** 平台中文名，比如「抖音」 */
  name: string;
  /** 发布作品的页面 */
  uploadUrl: string;
  /** 打开上传页后判断有没有登录。没登录时页面一般会跳到登录页 */
  isLoggedIn(page: Page): Promise<boolean>;
  steps: FlowStep<I>[];
  /** 「发布」按钮的候选选择器：只用来标出位置，绝不点击 */
  publishButton: readonly string[];
};

export type StepReport = { key: string; label: string; error?: string };
export type FlowReport = {
  filled: StepReport[];
  /** 没填上的可选项（你需要自己补） */
  missed: StepReport[];
  skipped: StepReport[];
  publishButtonFound: boolean;
};

export class NotLoggedInError extends Error {}

type Deps = { openTab: (url: string) => Promise<Page> };

// 一次只填一条：几个标签页同时抢焦点、抢键盘会互相干扰
let queue: Promise<unknown> = Promise.resolve();
function serial<T>(fn: () => Promise<T>): Promise<T> {
  const run = queue.then(fn, fn);
  queue = run.catch(() => {});
  return run;
}

export function runBrowserFlow<I>(flow: BrowserFlow<I>, input: I, deps: Deps = { openTab }): Promise<FlowReport> {
  return serial(async () => {
    const page = await deps.openTab(flow.uploadUrl);
    if (!(await flow.isLoggedIn(page).catch(() => false))) {
      await showBanner(page, `请先在这个窗口登录${flow.name}，登录一次以后会一直保持。登录好后回清清发布中心点「重试」。`, "warn");
      throw new NotLoggedInError(`还没在清清的浏览器里登录${flow.name}：已经在浏览器里打开了登录页，登录后在发布中心点「重试」`);
    }

    const report: FlowReport = { filled: [], missed: [], skipped: [], publishButtonFound: false };
    for (const step of flow.steps) {
      const item = { key: step.key, label: step.label };
      if (step.skip?.(input)) {
        report.skipped.push(item);
        continue;
      }
      try {
        await step.run(page, input);
        report.filled.push(item);
      } catch (e) {
        const why = e instanceof StepError ? e.message : `出错了：${e instanceof Error ? e.message.split("\n")[0] : e}`;
        if (step.optional) {
          report.missed.push({ ...item, error: why });
          continue;
        }
        const done = report.filled.map((s) => s.label).join("、") || "无";
        await showBanner(page, `「${step.label}」没填上（${why}）。已填好：${done}。剩下的可以在这个页面自己填完再点发布。`, "warn");
        throw new Error(`${flow.name}的「${step.label}」没填上：${why}。已填好：${done}，浏览器页面还开着，可以接着手动填完`);
      }
    }

    const missed = report.missed.length ? `；没填上：${report.missed.map((s) => s.label).join("、")}，请自己补一下` : "";
    report.publishButtonFound = await markPublishButton(
      page,
      flow.publishButton,
      `已填好：${report.filled.map((s) => s.label).join("、")}${missed}。检查一眼，然后点标出来的「发布」。`,
    );
    await page.bringToFront().catch(() => {});
    return report;
  });
}

/** 平台与规则里的「测试一下」：打开上传页看是否已登录，不填任何东西 */
export async function checkLogin<I>(flow: BrowserFlow<I>, deps: Deps = { openTab }): Promise<boolean> {
  return serial(async () => {
    const page = await deps.openTab(flow.uploadUrl);
    const ok = await flow.isLoggedIn(page).catch(() => false);
    await showBanner(page, ok ? `${flow.name}已登录，清清可以帮你填表了。` : `请在这个窗口登录${flow.name}，登录一次以后会一直保持。`, ok ? "ok" : "warn");
    return ok;
  });
}
