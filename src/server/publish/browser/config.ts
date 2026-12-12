import path from "node:path";
import { dataDir } from "../../env";

/**
 * 浏览器半自动的设置，全部从环境变量读（.env）：
 * - BROWSER_PUBLISH=off      关掉浏览器半自动，国内平台都留给你手动发
 * - BROWSER_CHANNEL          用哪个浏览器：chrome（默认）| msedge | chromium
 * - BROWSER_EXECUTABLE_PATH  浏览器程序的完整路径（装在非默认位置时才填）
 * - BROWSER_PROFILE_DIR      浏览器资料目录。默认 DATA_DIR/browser/profile：清清专用的一份，
 *                            你在里面登录一次各平台，以后一直保持登录。
 * - BROWSER_HEADLESS=1       只给测试用：不弹窗口
 */
export type BrowserConfig = {
  enabled: boolean;
  channel?: "chrome" | "msedge";
  executablePath?: string;
  profileDir: string;
  headless: boolean;
};

export function browserConfig(env: Record<string, string | undefined> = process.env, root = dataDir()): BrowserConfig {
  const ch = env.BROWSER_CHANNEL?.trim().toLowerCase() || "chrome";
  const executablePath = env.BROWSER_EXECUTABLE_PATH?.trim() || undefined;
  return {
    enabled: (env.BROWSER_PUBLISH?.trim().toLowerCase() ?? "on") !== "off",
    channel: executablePath || ch === "chromium" ? undefined : ch === "msedge" ? "msedge" : "chrome",
    executablePath,
    profileDir: path.resolve(env.BROWSER_PROFILE_DIR?.trim() || path.join(root, "browser", "profile")),
    headless: env.BROWSER_HEADLESS === "1",
  };
}
