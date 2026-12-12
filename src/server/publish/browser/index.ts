/**
 * 浏览器半自动通用框架（C 维护；B 的图文平台也用它）。
 * 用法：写一份 BrowserFlow，再用 browserConnector(flow, load) 包成连接器，在 registry.ts 加一行。
 * 说明见同目录 README.md。
 */
export { browserConfig, type BrowserConfig } from "./config";
export { browserContext, closeBrowser, openTab } from "./session";
export { exists, fillText, find, markPublishButton, setFile, showBanner, StepError, waitFor } from "./dom";
export { checkLogin, NotLoggedInError, runBrowserFlow, type BrowserFlow, type FlowReport, type FlowStep, type StepReport } from "./flow";
export { assertCanFill } from "./guard";
export { browserConnector, flowWarnings, type FlowLoader } from "./connector";
