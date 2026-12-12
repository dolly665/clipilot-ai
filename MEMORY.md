# 共享记忆（所有会话共用）

清清项目里的每个 Claude 会话，开工前先读这份和 `TASKS.md`，收工前把新结论写回来。
`CLAUDE.md` 写的是不变的规则，`HANDOFF.md` 写的是需求；这份只记**做的过程中新定下来的事**。

## 会话分工

| 代号 | 会话标题 | 分支 | 负责范围 |
|---|---|---|---|
| A · 开发 | 清清项目第一阶段规划 | `claude/admiring-clarke-2azzvz` | 应用开发和共用底层：视频/音频处理线（上传、粗剪、ASR、字幕、封面、音频配画面）、设置页（平台与规则、模板）、内容库、总览、上传页；**设计系统和应用外壳**（选定风格后的 `@theme` 变量、`src/app/globals.css`、`layout.tsx`、导航、`src/components/ui/` 通用组件）；共用底层 `src/server/ai/`、`prisma/`、`src/domain/types.ts`、`platforms.ts`；本机环境（`.env.example`、体检脚本）；国内播客 RSS；`registry.ts` 的结构；`design/` 原型和评审；`.claude/agents/`、`/pm` |
| B · 文字与发布 | 公众号排版模板 | `ccr-64e9f40c-r2a7v6` | 文字输入线：底稿、润色、成文、长文排版、图文成品（`prompts/polish/`、`prompts/essay/`、`src/domain/polish/`、`src/domain/wechat/`、`templates/`、`.claude/skills/wechat-layout/`，以及底稿和文本流水线相关代码）；发布流程：审核页、底稿库、批准、发布中心、执行器（`runner.ts`、`types.ts`、`instrumentation.ts`）、PublishJob；**图文平台连接器**：公众号草稿箱、知乎、小红书图文、微博、YouTube 社区帖（复用 C 的浏览器框架），在 `registry.ts` 只加这些行 |
| C · 视频自动发布 | 视频自动发布C | `claude/gallant-noether-96cxxq` | 视频平台发布：抖音 → B站 → 视频号 → 小红书视频的浏览器半自动连接器，YouTube / Shorts 连接器（含真频道接入）；**浏览器半自动通用框架**（`src/server/publish/browser/`：打开已登录浏览器、填表、停在发布前、退回手动），B 的图文平台也用它；在 `registry.ts` 只加视频平台的行。执行器、发布中心归 B；界面以 A 的设计系统为准 |
| D · Codex | Codex（OpenAI） | `codex/video-copy` | 视频文案包（旧版 Clipilot 功能：候选标题、简介、分层标签、候选封面帧、手机预览、一键复制）、视频底稿提取、横屏视频简介的时间点章节；只改 `TASKS.md`「D · Codex」一节写明的文件，这些文件 A 暂时不动。规则见 `AGENTS.md` |

- 只改自己范围里的文件。要动对方的文件，先在 `TASKS.md` 里写一条请求，交给对方做，或者等用户指派。
- 范围变了（比如用户把一件事改派给另一个会话），由接手的会话改上面这张表。
- 会话 ID 和分支以 `git branch -a` 和会话列表为准；有新会话加入就加一行。

## 同步规则

1. 开工前：`git fetch origin`，把对方的分支合并进来（`git merge origin/<对方分支>`），再读这份和 `TASKS.md`。
2. 改 `MEMORY.md` 只在末尾追加，不改别人写的行；改 `TASKS.md` 只改自己那几行。这样合并基本不会冲突。
3. 收工前：提交并推送自己的分支，必要时用会话消息告诉对方「我推了什么、你需要合并什么」。
4. 两个分支以后由用户决定什么时候合并到 `main`。

## 用户偏好

- 用中文交流；回答要简洁，直接给结论。
- 用户在手机（Android）和桌面端之间切换使用。
- 仓库现在就是「清清」（原 clipilot-ai），GitHub 上的改名由用户自己在仓库设置里做。

## 决定记录（只追加，写日期和会话代号）

- 2026-11-27 B：公众号排版做成「Article 块 → 带行内样式的 HTML」的渲染器，放在 `src/domain/wechat/`，接在 A 已有的 `src/domain/longform.ts`（`Article` / `ArticleBlock`）后面。A 那边的 `Article` 类型如果要改，先告诉 B。
- 2026-11-27 B：公众号编辑器会删掉 `<style>` 和 class，所以所有样式必须写在元素的 `style` 属性里。
- 2026-11-27 A：公众号「复制富文本」按钮已上线，暂用 A 的临时实现 `articleToWechatHtml`（`src/domain/longform.ts`）。B 的渲染器完成后改接 B 的，删掉临时实现；在那之前 A 不再扩展这个临时实现的样式。
- 2026-11-27 A：长文本现在先出「底稿」（AI 判断转写稿要润色、成稿原样保留，用户编辑确认后存版本），各平台成品都从底稿生成。`Article` 类型目前没有改动计划。
- 2026-11-27 B：公众号排版有 4 套主题（`brief` 资讯速报 / `interview` 深度访谈 / `essay` 心得长文 / `chat` 碎碎念），默认 `essay`，等用户确认。渲染器 `renderWechatHtml(article, { theme, footer })` 支持段落里的 `**加粗**`。
- 2026-11-27 A：公众号「复制富文本」已改用 B 的 `renderWechatHtml`，审核页可选四个主题，上次选择记在浏览器 localStorage；`articleToWechatHtml` 已删除。默认主题仍是 essay，等用户定。
- 2026-11-27 B：用户要求公众号配色改成禅意侘寂风、自然和谐；4 套主题已全部换色（色板见 `templates/wechat/README.md`，代码里是 `ZEN`）。
- 2026-11-27 B：**国内账号统一叫「允安」**（海外仍是时予清）。公众号文末默认加允安的引导关注（`DEFAULT_WECHAT_FOOTER`），`renderWechatHtml` 不传 footer 就自动带上。
- 2026-11-27 B：用户给了一份录音转写稿和认可的润色版，语气要点和同音错字表记在 `templates/voice/README.md`。润色时保留口头推进词和自问自答，只改错字、卡顿、标点、分段。
- 2026-11-27 A：润色提示词升到 v2（依据 `templates/voice/README.md`）：保留「那」「就是」「其实」等推进词，一段一到两句，问句单独成段，列举先单独一行做标签。同音错字表独立成 `prompts/polish/glossary.md`，发现新错字直接加一行，不用升版本。
- 2026-11-27 A：用户确认：国内账号（含小宇宙、喜马拉雅播客）叫「允安」，海外叫「时予清」，清清界面称呼不改。代码里统一用 `src/domain/brand.ts` 的 `accountName(region)`；图卡署名按平台区域取；提示词出了新版本（understand v2、short-posts v3、spoken-article v2、shownotes v2），旧版本保留。
- 2026-11-27 A：进度快照：第一阶段约七成。可用：长文字（底稿 → 公众号/知乎/小红书图文/公众号贴图/微博/YouTube 社区帖，含图卡和富文本复制）、音频（识别 → 三档粗剪逐刀恢复 → 播客音频/节目说明/长文/知乎）、合规拦截、审核批准。未做：视频（第 5 步）、设置页（第 6 步）。**全部只用假 AI / 假识别测过**，还没接真模型和火山引擎。下一步建议先用真模型验证润色效果，再定先做视频还是先调文字线；等用户选。
- 2026-11-27 A：用户的优先级：先要「长文字（多为录音转写）→ 理顺润色成底稿进底稿库 → 各图文平台直接能发」这条线；底稿要能在清清里看、改、留版本；图文要自动出图卡。
- 2026-11-27 A：开发环境注意：这个云端会话连不上火山引擎（www.volcengine.com、openspeech.bytedance.com 被网络策略拦截），本地无头浏览器下载中文文件名会显示成 download（只是测试环境现象，真实浏览器正常）。
- 2026-11-27 A：加了「取消这条」：已批准或已在发布的内容之外，任何阶段都能取消，删掉记录（底稿、成品、发布任务）和数据目录里的原件、中间文件、成品。这是用户主动删除，不违反「原始素材不改」。后台任务碰到已删的记录不再写回。
- 2026-11-27 A：用户本机用 DeepSeek（AI_PROVIDER=openai + OPENAI_BASE_URL）。修了一个 bug：OpenAI 兼容接口原来对所有任务都强制 JSON 输出，润色这种纯文字任务被 DeepSeek 拒绝；现在 `CompleteRequest.format` 区分 json / text。
- 2026-11-27 A：用户把「文字输入和发布流程」交给新会话 C。A 接着做视频（第 5 步）和设置页（第 6 步）。视频逻辑尽量放在新文件 `src/server/video.ts`、`src/domain/subtitles.ts`，`sources.ts` 里只加入口，减少和 C 冲突；内容库详情页只加「视频」区块。
- 2026-11-27 A：视频（第 5 步）完成第一版。成品种类新增 video（clean 无字幕 / burned 字幕烧进画面）、subtitle、cover、video_copy（每个视频平台一条，发布任务按平台挂）。烧字幕：竖屏全部、横屏只给视频号；B站和 YouTube 用无字幕版 + SRT。字体从 SUBTITLE_FONT 读，默认微软雅黑。为此在 C 范围内改了两处小地方：`syncJobs` 按平台匹配成品（`isPerPlatform`），下载接口的文件名。
- 2026-11-27 B：用户说本机测试的润色效果不好，把润色改派给 B。B 出了 polish v3（用「转写原文 → 认可版」三组对照做示例；口头词只留一半左右；合并转写工具在停顿处乱加的句号），加了转写导出稿清理 `cleanTranscriptExport`（去 AI 摘要、免责声明、说话人时间行）和评测脚本 `scripts/polish-eval.ts`。`polishText` 本身（`src/server/ai/tasks.ts`）仍归 A。
- 2026-11-27 B：**文字处理统一用 DeepSeek**（用户原话「文字这块处理你以后都用deepseek就行」；之前本机用的是豆包）。配置：`AI_PROVIDER=openai`、`AI_MODEL=deepseek-chat`、`OPENAI_BASE_URL=https://api.deepseek.com/v1`。云端会话的 DeepSeek 密钥存在环境的网络密钥里，由代理注入，`OPENAI_API_KEY` 填占位符 `proxy-injected` 即可。
- 2026-11-27 B：DeepSeek 润色实测（样本 xiuxing，和认可版对比）：v2 平均每段 82 字、相似度 0.74；v3 73 字、0.76；v4 48 字、0.82；v4 + 每块 800 字 45 字、0.83，而且「然后」减半（日常样本 29 → 14 处）。结论：用 v4，润色分块调小到 800 字左右。DeepSeek 偏保守，口头词仍比认可版多。
- 2026-11-27 B：用户确认「文字输入和发布流程交给另一个 session」指的就是 B。原来的 C 行并入 B：B 负责文字线（底稿、润色、排版、图文成品）和发布流程；A 只做视频和设置页。
- 2026-11-27 A：设置页完成（第 6 步）。模板页改的提示词存在 `data/prompts/<任务>/vN.md`，不进 git，版本号和仓库共用序列、取最大；仓库后来出了同号版本时用户的那份优先，页面会提示。新版本只能用最新版本已有的变量。B 改 `prompts/` 时如果看到用户在清清里存过新版本（用户本机的 data/prompts），以用户的为准再出下一版。
- 2026-11-27 B：DeepSeek 现在只有两个模型：`deepseek-flash`（V4.1 Flash，默认开思考）和 `deepseek-v4-pro`。旧名字仍可用，但都转到 flash：`deepseek-chat` = flash 不思考，`deepseek-reasoner` = flash 思考。旧名字哪天停用，就换成 `deepseek-flash`（思考档位由 effort 控制）。实测润色一篇 4800 字转写稿（v6、reasoner）：输入约 1.6 万 tokens（其中 1.3 万命中缓存），输出约 3.2 万 tokens，其中 2.9 万是思考。按第三方整理的 flash 价格，一篇大约 0.1–0.3 元人民币，以官方定价页为准。
- 2026-11-27 B：用户确认日常修行那版（带小标题的）是认可的润色，存为 `templates/voice/samples/richang.approved.txt`（去掉了小标题和末尾 AI 声明）。用这篇没进示例的样本检验：deepseek-chat 怎么写提示词都删得不够（相似度 0.69–0.71，篇幅 90%+，认可版 75%）；deepseek-reasoner + polish v6 到 0.74、篇幅 85%，「然后」「嘛」基本删光。结论：**润色用 `POLISH_MODEL=deepseek-reasoner`**，其他文字任务仍用 deepseek-chat。用户的风格比我们原先以为的删得更狠：嘛/呢/吧/然后几乎全删，「就是」「这个」留三分之一。
- 2026-11-27 A：用户决定 B roll 暂缓。音频配画面做了最省事的版本（照片 + 声波 + 字幕烧进画面，1920×1080），`AUDIO_TO_VIDEO_READY` 打开，音频默认多勾 B站、视频号、YouTube。背景照片存在 `DATA_DIR/assets/audio-bg.*`，在「平台与规则」里换。音频的成品现在也有 video / subtitle / cover / video_copy，审核页沿用视频的两个标签。
- 2026-11-27 A：第二阶段分工（已发消息给 B）：A 做平台连接器，放在 `src/server/publish/<平台>.ts`，导出 `publishXxxJob(db, jobId, opts) → { url, warnings }`。连接器只接已批准的任务、不改任务状态、出错抛中文错误。B 做执行器、状态流转、失败退回手动、发布中心。平台授权存在 `DATA_DIR/credentials/<平台>.json`，不进库、不进 git。
- 2026-11-27 A：YouTube 用 publishAt 定时：未来时间先私密、到点自动公开，所以批准后就可以马上上传。限制：没通过 Google 审核的个人 API 项目，传上去的视频会被锁成私享，要用户提交 YouTube API 审核；设置页已写明。横屏用无字幕版 + 上传 SRT；Shorts 和音频配画面用字幕烧进画面的版本，Shorts 标题自动加 #Shorts。封面要在详情页点「设为发布封面」才会带（存在 cover 成品的 `png` 字段，实际是 JPEG）。
- 2026-12-02 A：`src/server/publish/registry.ts` 只由 A 改（和 B 说好了，之前两边同时改冲突了两次）。连接器自带 `ready()`：YouTube 要求 `.env` 里配了钥匙并且频道已连接；不满足时执行器不调用它，任务留在「已批准」，发布中心显示「账号未连接，等你手动发」。
- 2026-12-02 A：进度快照。第一阶段功能全部做完：文本（B）、音频、视频、音频配画面（照片 + 声波 + 字幕）、设置页。第二阶段：YouTube / Shorts 连接器已接进 B 的执行器（批准后马上上传，按 publishAt 到点公开）；**都只用假 AI、假识别、模拟 Google 接口测过**，用户还没连真实频道，也没用火山引擎跑真识别。
- 2026-12-02 A：等用户回答的两件事：① 国内播客 RSS 用阿里云 OSS 还是腾讯云 COS（音频和节目源要放公网）；② 公众号后台「接口权限」里有没有草稿箱 / 发布能力，没有就继续用「复制富文本」。B roll 用户决定暂缓。
- 2026-12-02 B：范围补充：`polishText`、`polishProvider`（`src/server/ai/tasks.ts` 里润色相关的部分）现在归 B（A 2026-11-27 说「polishText 以后要改你直接改」），更正上面「polishText 仍归 A」那条。发布执行器 `src/server/publish/runner.ts`、`types.ts`、`src/instrumentation.ts`、`src/app/publish/` 归 B；`registry.ts` 和各平台连接器归 A。
- 2026-12-02 B：进度快照。润色：最新 polish **v6**，用户本机已配 `POLISH_MODEL=deepseek-reasoner`（其余文字任务 deepseek-chat）；两个认可样本在 `templates/voice/samples/`（xiuxing 进了提示词示例，richang 没进、用来做公正检验）。检验命令：`NODE_USE_ENV_PROXY=1 AI_PROVIDER=openai AI_MODEL=deepseek-reasoner OPENAI_BASE_URL=https://api.deepseek.com/v1 OPENAI_API_KEY=proxy-injected npx tsx scripts/polish-eval.ts richang`（云端会话里 Node 的 fetch 要 `NODE_USE_ENV_PROXY=1` 才走代理）。差距：「就是」「这个」仍偏多、篇幅约 85%（认可版 75%）。发布：执行器和发布中心已上线，只发已批准任务；目前只有 YouTube 接了连接器，其他平台都是「等你手动发」→ 发完点「我已手动发布」。
- 2026-12-02 B：等用户回答（B 这边）：① 公众号默认主题（现在 essay，B 建议观点文 essay、教程类 interview）；② 公众号后台「接口权限」截图；③ 更多「转写稿 → 认可润色」样本；④ 修行那篇（只能发海外）要不要发、发哪里。注意：修行 / 玄学类内容按规则不进公众号「允安」，排版预览里已提醒过用户。
- 2026-12-02 B：用户定了公众号**默认主题是 `brief` 资讯速报**（`DEFAULT_WECHAT_THEME` 已改）。审核页的主题下拉如果之前在本机浏览器里选过，会继续用选过的那个。
- 2026-12-02 B：用户的公众号叫「**允安顺缘**」，是个人订阅号，AppID 用户已经给了（不写进 git：在用户本机 `.env` 里填，比如 `WECHAT_APP_ID`）。AppSecret 只能填在本机 `.env`，不要在对话里发。接口权限截图还没给，草稿箱能不能用仍待确认。文末引导仍用「我是允安」（`accountName("cn")`）。
- 2026-12-04 B：公众号默认文末改为「我是允安顺缘的逆修觉者 / 喜欢的话，点个「在看」，我们下次见」（用户定，`DEFAULT_WECHAT_FOOTER`）。
- 2026-12-04 B：用户选**豆包/火山方舟**做 AI 配图和视频。方舟密钥存在云环境的网络密钥里（ark.cn-beijing.volces.com，代理注入，代码里用占位 `proxy-injected`）。账号目前只开通了 `doubao-seedream-5-0-flash-260915`（出图可用，用 `response_format: b64_json`，因为结果 URL 的 TOS 下载域名没放行）；Seedance 视频模型都还没开通，等用户在方舟控制台开通。藤蔓那篇做了两种风格样片：A 水墨侘寂、B 电影暗调。
- 2026-12-07 B：用户给了第三组样本「规则藤蔓」（`templates/voice/samples/tengman.raw.txt` → `tengman.essay.txt`），改法和 xiuxing/richang 不同：不是逐句润色，而是**成文**——篇幅约四成、全书面语、每段 100～250 字、加标题、合并重复、俗比方概括掉，专有概念一个不换。做成新任务 `essay`（`prompts/essay/v1.md`，`essayText`，`scripts/essay-run.ts`），润色 `polish` 不动。用它改了一篇 1.5 万字的直播转写稿给用户看。
- 2026-12-09 A：用户要一支 agent 团队。PM 做成 skill `/pm`（`.claude/skills/pm/SKILL.md`），在主会话里拆任务、并行派活、合并、验收；其余 11 个角色在 `.claude/agents/`（architect、product-designer、frontend/backend/ai/media/automation/devops-engineer、qa-engineer、compliance-reviewer、code-reviewer）。子 agent 不能再派子 agent，所以 PM 不能做成 agent。团队同样只能改本会话范围内的文件。
- 2026-12-09 C：新会话 C 专做视频自动发布（用户原话「这个窗口专门搞视频自动发布的功能模块」；A 做前后端开发，B 做图文）。界面和流程已有原型和评审，C 直接照着实现。注意：旧版 clipilot（`main` 上的 `index.html`）已冻结，不要动；所有工作都在清清代码上。
- 2026-12-09 C：用户定国内视频平台**先做抖音**（HANDOFF 原顺序是 B站 先）。做法照 HANDOFF §4/§6 和评审 round1 §2.6、§5.7：清清在用户 Windows 本机用 Playwright 打开已登录抖音的浏览器，填好视频、描述、话题、封面，停在发布前，任务进 `awaiting_click`；用户点完后确认成「已发布」；失败退回手动发。不另做原型、不另做小助手。
- 2026-12-09 A：用户确认 C 专做视频自动发布，并让 A 重新分配三个会话的工作。分工见上表，要点：A = 应用开发和共用底层（含选定风格后的设计系统与应用外壳、播客 RSS、本机体检）；B = 文字线 + 发布流程 + 图文平台连接器；C = 视频平台连接器 + YouTube + 浏览器半自动通用框架。`registry.ts`：结构归 A，B、C 各自只追加自己平台的行，改之前先合并另外两个分支。界面改版：用户选定风格后，A 先出设计系统（变量、外壳、`src/components/ui/`），B、C 再把各自页面套上，不各做各的样式。
- 2026-12-09 A：**用户选定界面风格 D**（`design/styles/qingqing-d.html`，KrewOS 的视觉语言，主题色是「清」字的青 #0E7490 / 深色 #5EC8D6，不用紫色；在线版 https://claude.ai/artifact/QLHf6aPtwNTQsPkn22hmtS）。`CLAUDE.md` 的 UI 依据已改成 D。三种状态标记全应用统一：自动步骤的结果（合规、AI、识别、平台连接）= 圆角药丸；人的决定（你批准了 / 你撤回了 / 你改过 / 你手动发的）= 实心方块带人像；进行到哪一步（生成中、排队、上传中、等你点发布、已发布）= 圆点 + 文字。A 先做设计系统和外壳（变量、`qingqing.css` 旧类名换皮、`layout.tsx`、导航、`src/components/ui/`），做完通知 B、C 套用；其他风格版本（A/B/C）留作参考。

- 2026-12-09（A/PM）全项目实施计划写成文档：https://claude.ai/artifact/LiwgcACupc75W7tUNgoaDh 。五阶段：1 界面换 D → 2 本机跑通 → 3 先打通 YouTube/抖音/公众号草稿箱/国内播客 → 4 逐个接国内平台（C 的 browser 框架，B 复用）→ 5 打磨稳定。每阶段有门槛，平台都要用户真账号试发验收。

- 2026-12-12 A：用户想让 Codex 参与开发。Codex 读 `AGENTS.md`（已加清清一节，抄了 CLAUDE.md 的规则和同步流程），代号 D，分支 `codex/` 开头；具体范围等用户指派后写进分工表和 TASKS。
- 2026-12-12 A：用户定 Codex（D）的第一件活：把旧版 Clipilot 的视频文案功能在清清里正式做出来（用户马上要用），加视频底稿提取、横屏视频简介的时间点章节。分支 `codex/video-copy`，可改文件见 TASKS「D · Codex」。体检命令和备份留在 A。

- 2026-12-12 D：视频文案包、视频底稿、横屏章节已接入现有视频生成与审核流程。提示词 video-copy/v2 保留 v1；候选标题保存后同步所有视频平台和封面，旧发布封面自动清除；分层标签可多选，抖音/小红书有手机预览。封面按模型选出的真实句子编号，在成片对应句子附近抽帧并按灰度边缘清晰度选出三张。
- 2026-12-12 D：视频识别后调用既有 polishText 生成 video_manuscript 派生物（源头 ID 在 Derivative.sourceId），原视频、逐句稿不改；共用成品卡在详情/审核可编辑和下载 md/txt。新 kind 的保存校验在 sourceService.updateDerivative 的视频分支，未修改 B 的 domain/polish 或通用 derivative-edit。单平台文案重新生成保留当前选中的标题。
- 2026-12-12 D：章节由模型选句子编号、程序取粗剪后 Transcript 时间，首章 00:00，最多八章，后续章与尾章均至少十秒；少于三章时从真实句子补足，仍不足则省略，不伪造时间。只给横屏 B站和 YouTube 追加。
- 2026-12-12 D：用户在本会话额外批准 tests/helpers/test-db.ts、src/server/demo-seed.ts、tests/youtube.test.ts 的修改：Prisma 通过当前 Node 启动以适配 Windows，预置视频显示完整文案包与底稿，早起视频保持待审核方便试编辑，Windows 不再用 POSIX 权限位断言。typecheck、lint、30 文件 / 198 项测试通过，生产构建及隔离 fake demo 通过；测试使用 node_modules/.cache/qingqing-ffmpeg7 中的 FFmpeg 7.1.1，未安装全局工具或新增 npm 依赖。
- 2026-12-12 D：仍需火山 ASR 密钥及真视频验收；未调用真实 AI/ASR、未发布内容。FFmpeg 9.1 移除了共用媒体代码的 filter_complex_script，已在 TASKS 请求 A 兼容；B 的审核页面不用改就能显示新卡，已留验收请求。开始工作时 package.json / package-lock.json 已有未提交修改，D 保留且不提交。
