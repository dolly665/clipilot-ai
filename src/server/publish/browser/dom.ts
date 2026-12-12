import type { Locator, Page } from "playwright-core";

/**
 * 填表用的小工具。平台网页常改版，所以每个位置都给一组候选选择器，取第一个看得见的。
 */

export class StepError extends Error {}

/** 在候选选择器里找第一个出现的元素；都找不到就抛 StepError */
export async function find(page: Page, selectors: readonly string[], opts: { timeout?: number; state?: "visible" | "attached" } = {}): Promise<Locator> {
  const timeout = opts.timeout ?? 15_000;
  const state = opts.state ?? "visible";
  const deadline = Date.now() + timeout;
  for (;;) {
    for (const sel of selectors) {
      const loc = page.locator(sel).first();
      const ok = state === "visible" ? await loc.isVisible().catch(() => false) : (await loc.count().catch(() => 0)) > 0;
      if (ok) return loc;
    }
    if (Date.now() > deadline) throw new StepError("页面上没找到这一项（平台网页可能改版了）");
    await page.waitForTimeout(250);
  }
}

/** 候选里有没有任何一个出现（不抛错） */
export async function exists(page: Page, selectors: readonly string[], timeout = 3_000): Promise<boolean> {
  try {
    await find(page, selectors, { timeout });
    return true;
  } catch {
    return false;
  }
}

/** 往文件选择框里放文件（选择框通常是隐藏的，所以只要求它在页面里） */
export async function setFile(page: Page, selectors: readonly string[], file: string, timeout?: number) {
  const input = await find(page, selectors, { timeout, state: "attached" });
  await input.setInputFiles(file);
}

/**
 * 填文字：普通输入框直接 fill；富文本编辑框（contenteditable）先清空再按真实键盘输入，
 * 这样平台的编辑器能正常识别（话题、@ 等）。
 */
export async function fillText(page: Page, selectors: readonly string[], text: string, opts: { timeout?: number; clear?: boolean } = {}) {
  const el = await find(page, selectors, { timeout: opts.timeout });
  const editable = await el.evaluate((n) => (n as HTMLElement).isContentEditable);
  if (!editable) {
    await el.fill(text);
    return;
  }
  await el.click();
  if (opts.clear !== false) {
    await page.keyboard.press(process.platform === "darwin" ? "Meta+A" : "Control+A");
    await page.keyboard.press("Delete");
  }
  await page.keyboard.insertText(text);
}

/** 等某个元素出现（比如上传完成的标志） */
export async function waitFor(page: Page, selectors: readonly string[], timeout: number, what: string) {
  try {
    await find(page, selectors, { timeout });
  } catch {
    throw new StepError(`等了 ${Math.round(timeout / 1000)} 秒还没${what}`);
  }
}

const OVERLAY_ID = "qingqing-overlay";

/**
 * 在页面上标出「发布」按钮，并挂一条清清的提示。只是标出来，绝不点它。
 * 找不到按钮也不算错：提示条照样挂上。
 */
export async function markPublishButton(page: Page, selectors: readonly string[], message: string) {
  let found = false;
  try {
    const btn = await find(page, selectors, { timeout: 5_000 });
    await btn.scrollIntoViewIfNeeded().catch(() => {});
    await btn.evaluate((n) => {
      const el = n as HTMLElement;
      el.style.outline = "4px solid #F59E0B";
      el.style.outlineOffset = "4px";
      el.style.boxShadow = "0 0 0 10px rgba(245,158,11,.25)";
    });
    found = true;
  } catch {
    // 按钮找不到时，提示条里会写明
  }
  await showBanner(page, found ? message : `${message}（没找到发布按钮的位置，请自己在页面上找一下）`, "ok");
  return found;
}

/** 页面顶部的清清提示条（只是提示，不挡操作，可以点 × 关掉） */
export async function showBanner(page: Page, message: string, tone: "ok" | "warn" = "ok") {
  await page
    .evaluate(
      ({ id, message, tone }) => {
        document.getElementById(id)?.remove();
        const bar = document.createElement("div");
        bar.id = id;
        bar.setAttribute("role", "status");
        bar.style.cssText = [
          "position:fixed", "top:12px", "left:50%", "transform:translateX(-50%)", "z-index:2147483647",
          "max-width:min(680px,92vw)", "padding:10px 40px 10px 14px", "border-radius:10px",
          "font:14px/1.5 system-ui,'Microsoft YaHei',sans-serif", "box-shadow:0 6px 24px rgba(0,0,0,.25)",
          tone === "ok" ? "background:#0E7490;color:#fff" : "background:#B45309;color:#fff",
        ].join(";");
        bar.textContent = `清清：${message}`;
        const x = document.createElement("button");
        x.textContent = "×";
        x.setAttribute("aria-label", "关掉提示");
        x.style.cssText = "position:absolute;right:8px;top:6px;border:0;background:transparent;color:inherit;font-size:18px;cursor:pointer";
        x.onclick = () => bar.remove();
        bar.appendChild(x);
        document.body.appendChild(bar);
      },
      { id: OVERLAY_ID, message, tone },
    )
    .catch(() => {});
}
