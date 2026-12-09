# 清清 · 时予清自媒体工作台

把一条录好的视频、音频或长文本拖进来，清清负责转录、粗剪、预填、合规检查，并生成各平台的成品。你只做三步：**录制、拖进来、审核**。没有你的批准，任何内容都不会发布。

- 需求、规则、平台、分阶段：见 [`HANDOFF.md`](HANDOFF.md)
- UI 以风格 D [`design/styles/qingqing-d.html`](design/styles/qingqing-d.html) 为准；[`design/qingqing-mockup.html`](design/qingqing-mockup.html) 是旧原型，只作功能参考
- 旧版 Clipilot（TikTok 文案工具）在 [`legacy/`](legacy/)，只作参考

## 本机运行（Windows PowerShell 快速开始）

需要 [Node.js 22+](https://nodejs.org)（装 LTS 版）和 Git。不需要任何密钥，也不需要 ffmpeg 就能看完整演示。

```powershell
git clone https://github.com/<你的账号>/clipilot-ai.git qingqing
cd qingqing
npm install
npm run demo
```

看到 `http://localhost:3000` 后用浏览器打开。`npm run demo` 会自动：

1. 没有 `.env` 就从 `.env.example` 复制一份（AI、语音识别都用 `fake`，不联网）；
2. 建数据目录 `data\` 和 SQLite 库，写入默认敏感词；
3. 写入 8 条演示内容（ID 以 `demo-` 开头）：处理中、生成中、底稿待确认、发布信息待确认、两条待审核（其中一条「修行」只发海外、国内被拦截）、两条已批准的横屏 / 竖屏视频（发布任务有排队、等你点发布、失败、已发布）；
4. 启动清清。按 `Ctrl+C` 停止。

再次运行 `npm run demo` 不会重复写入。想把演示内容恢复成初始样子：

```powershell
npm run demo:reset   # 只删 ID 以 demo- 开头的演示内容再重新写入，你自己上传的内容不动
```

可以自己试一遍完整流程：「上传新内容」里粘贴一段长文 → 确认底稿 → 确认发布信息 → 等生成好 → 「审核」里一键批准 → 「发布中心」出现各平台任务。演示模式下不会真的发到任何平台。

常见问题：
- `npm` 提示「禁止运行脚本」：在 PowerShell 里先运行 `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`，再重试。
- 端口 3000 被占用：`npm run demo -- --port=3001`。
- 演示里的成片是几秒的纯色占位，封面帧是渐变图；你自己上传视频、音频时才需要 ffmpeg：`winget install Gyan.FFmpeg`，装好后重开 PowerShell。

## 切到真服务

演示用的是假 AI 和假语音识别。要处理自己的内容，编辑项目根目录的 `.env`（每一项的说明都在 [`.env.example`](.env.example) 里），改完重启 `npm run dev`：

- 文字生成：`AI_PROVIDER=openai`、`AI_MODEL=deepseek-chat`、`OPENAI_BASE_URL=https://api.deepseek.com/v1`，再填 `OPENAI_API_KEY`；润色用 `POLISH_MODEL`。
- 语音识别：`ASR_PROVIDER=volcengine`，再填火山引擎的 `VOLC_ASR_APP_ID`、`VOLC_ASR_ACCESS_KEY`。
- YouTube 自动发布：`YOUTUBE_CLIENT_ID`、`YOUTUBE_CLIENT_SECRET`，然后到「平台与规则」页连接频道。
- 字幕字体 `SUBTITLE_FONT`；ffmpeg 不在 PATH 里时填 `FFMPEG_PATH`、`FFPROBE_PATH`。

密钥只写在本机 `.env` 里，它不会进 git。日常启动用 `npm run dev`。不想要演示内容了：`npm run demo:reset -- --clear`（只删 `demo-` 开头的演示内容，不再写入）。

## 检查

```powershell
npm run typecheck; npm run lint; npm test; npm run build
```

技术栈：Next.js（App Router）+ TypeScript + Tailwind + Prisma（SQLite）+ Vitest。
