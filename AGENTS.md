<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# 清清（给 Codex 和其他非 Claude 的代理看）

这个仓库正在做「清清」：时予清自媒体的全平台一键发布工作台，在用户的 Windows 电脑上本地运行。多个 AI 会话同时在开发，你是其中一个，代号 **D · Codex**。

## 开工前必读（按顺序）
1. `CLAUDE.md`：不变的规则（下面也抄了一份）。
2. `HANDOFF.md`：需求、平台、技术方案。
3. `MEMORY.md`：会话分工、同步规则、决定记录。**只改分工表里 D · Codex 那一行写的范围。**
4. `TASKS.md`：任务板。你的任务在「D · Codex」一节。
5. UI 以 `design/styles/qingqing-d.html`（D · KrewOS 风格）为准；通用组件用法见 `src/components/ui/README.md`、`src/components/derivatives/README.md`。

## 不变的规则
- 修行、玄学类内容绝不发国内平台；国内平台发布前必须过合规检查（`src/domain/compliance.ts`，不要改合规规则本身）。
- 没有用户批准，任何内容都不能发布。
- 原始素材不改；每个派生成品保留源头 ID。
- 模型名、密钥不写死，从环境配置读；提示词放在 `/prompts`，带版本号。密钥只放用户本机 `.env`，绝不进 git。
- 不加新的运行时依赖，除非任务里写明。

## 怎么干活
- 分支：在 `codex/` 开头的分支上提交（例如 `codex/doctor`），不要直接推 `main`，也不要推别的会话的分支。用户没要求就不开 PR。
- 开工前：`git fetch origin`，合并 A 的分支 `origin/claude/admiring-clarke-2azzvz`（A 会把 B、C 的工作也合进来）。
- `MEMORY.md` 只在末尾追加，写日期和代号「D」；`TASKS.md` 只改自己那几行。要动别人的文件，在 `TASKS.md` 跨会话请求表里写一条。
- 提交前必须全过：`npm run typecheck`、`npm test`、`npm run lint`；改了页面再跑 `npm run build`。
- 本机试跑：`npm install` 后 `npm run demo`（fake AI，不需要密钥），打开 http://localhost:3000。
- 用中文写提交说明和交接；交接写三部分：改了什么、怎么验证的、还有什么问题。
