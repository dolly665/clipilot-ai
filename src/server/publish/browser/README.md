# 浏览器半自动通用框架

国内平台（抖音、B站、视频号、小红书、知乎、小红书图文、微博、YouTube 社区帖）没有可用的发布接口，
清清在你电脑上打开一个**专用的、已登录的浏览器**，把视频、文字、封面都填好，**停在「发布」按钮前，由你点**。

维护：C。B 的图文平台直接复用，不用改这里的代码；缺功能在 `TASKS.md` 提给 C。

## 硬规则（框架已经守住，平台代码不要绕过）

- **绝不点「发布」**：框架只把发布按钮标出来（橙色描边 + 顶部提示条）。平台步骤里也不要写任何点发布的代码。
- **只填已批准的任务**：`assertCanFill` 在填表前再查一次任务状态。
- **国内平台合规复查**：主题是修行/玄学，或者要填进去的文字命中敏感词库，一律不填（第二道防线，建任务时已经拦过一次）。
  所以 `load` 返回的 `texts` 必须包含**所有会填进平台的文字**。
- **失败退回手动**：没登录、必填项没填上都会抛错，执行器把任务标成失败并写上「文案和文件都已备好」；
  浏览器标签页不关，你可以在页面上接着手动填完、自己点发布，再到发布中心点「我已手动发布」。

## 写一个平台

```ts
import { browserConnector, fillText, setFile, waitFor, type BrowserFlow } from "./browser";

type Input = { video: string; text: string; cover?: string };

const flow: BrowserFlow<Input> = {
  platform: "dy",
  name: "抖音",
  uploadUrl: "https://…/upload",
  isLoggedIn: async (page) => …,          // 上传页里能看到登录后才有的元素
  steps: [
    { key: "video", label: "视频", run: (p, i) => setFile(p, ["input[type=file]"], i.video) },
    { key: "wait", label: "上传完成", run: (p) => waitFor(p, ["…"], 10 * 60_000, "上传完") },
    { key: "text", label: "作品描述", run: (p, i) => fillText(p, ["[contenteditable=true]"], i.text) },
    { key: "cover", label: "封面", optional: true, skip: (i) => !i.cover, run: … },
  ],
  publishButton: ["button:has-text('发布')"],   // 只用来标位置
};

export const douyinConnector = browserConnector(flow, async (db, jobId) => {
  // 从数据库取文件路径和文字
  return { input: { … }, texts: [text] };
});
```

然后在 `src/server/publish/registry.ts` 里加一行（只加自己平台的行）。

- 每个位置给**一组候选选择器**（平台改版时多一条退路），`find` 取第一个看得见的。
- `optional: true` 的步骤没填上只提醒，不算失败；必填步骤失败会让整条任务失败（退回手动）。
- 富文本编辑框（contenteditable）用 `fillText`，它会按真实键盘输入，平台编辑器能识别话题。

## 文件

| 文件 | 做什么 |
|---|---|
| `config.ts` | 读 `.env`：`BROWSER_PUBLISH`、`BROWSER_CHANNEL`、`BROWSER_EXECUTABLE_PATH`、`BROWSER_PROFILE_DIR` |
| `session.ts` | 打开清清专用浏览器（一份资料目录，登录一直保留），每条任务一个标签页；从不主动关浏览器 |
| `dom.ts` | 填表小工具：`find` / `exists` / `setFile` / `fillText` / `waitFor` / `markPublishButton` / `showBanner` |
| `flow.ts` | `runBrowserFlow`：打开 → 查登录 → 逐步填 → 标出发布按钮；一次只跑一条。`checkLogin` 给「测试一下」用 |
| `guard.ts` | `assertCanFill`：任务状态 + 国内合规复查 |
| `connector.ts` | `browserConnector`：包成执行器的连接器，返回 `awaitingClick: true` |

## 浏览器和登录

- 默认用你装的 **Chrome**（`BROWSER_CHANNEL=msedge` 改用 Edge），不另外下载浏览器。
- 资料目录默认 `DATA_DIR/browser/profile`，是清清专用的一份，**不是**你平时的 Chrome 资料（平时的那份在 Chrome 开着时会被锁住）。
  第一次用某个平台时，清清打开的窗口会停在登录页，你登录一次，以后一直保持。
- 同一时间只填一条，免得几个标签页抢键盘。

## 测试

`tests/browser-flow.test.ts` 用本地假平台页面 + 无头 Chromium 测，不连任何真实平台。
本机没有 Chromium 时浏览器部分自动跳过；有的话设 `BROWSER_EXECUTABLE_PATH` 指过去。
