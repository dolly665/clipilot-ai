# 任务板

用户在两个会话之间派活，这里记谁在做什么。每个会话只改自己名下的行。
状态：待办 / 进行中 / 等用户 / 完成。

## A · 开发（`claude/admiring-clarke-2azzvz`）

| 任务 | 状态 | 备注 |
|---|---|---|
| 第一阶段 Step 0–4b（骨架、数据模型、AI 层、文本和音频流水线） | 完成 | 见分支提交记录 |
| 底稿：判断转写稿/成稿、润色、带版本的底稿、底稿库页面 | 完成 | b445054 |
| 图文成品：小红书图文 / 公众号贴图 3:4 图卡、各平台可粘贴文字 | 完成 | b445054 |
| 公众号「复制富文本」接 B 的渲染器 + 主题选择 | 完成 | 临时实现 `articleToWechatHtml` 已删除；主题选择记在本机浏览器，默认 essay |
| 润色提示词 v2（按用户认可的语气样本） | 完成 | `prompts/polish/v2.md` + `glossary.md`；v1 保留 |
| 国内账号名改「允安」（图卡署名、提示词、播客名） | 完成 | `src/domain/brand.ts`；海外仍是时予清，界面不改 |
| 取消键：上传中可取消，处理中/底稿/发布信息/审核可「取消这条」（删记录和文件）；选视频直接提示 | 完成 | 用户在本机放了视频没法取消后提的 |
| 视频 5a：上传视频 → 画幅 → 识别 → 粗剪三档逐刀 → 预填 | 完成 | 复用音频链路；试听先听声音 |
| 视频 5b：生成粗剪成片、SRT 字幕、烧字幕版（竖屏/视频号）、封面候选帧、各视频平台标题简介；横屏另出长文和播客 | 完成 | `src/server/video.ts`；提示词 `video-copy/v1` |
| 视频 5c：内容库详情页的视频区块（预览、下载、封面叠字、复制文案） | 完成 | 只加了「成片与封面」「各平台文案」两个标签 |
| 视频：用户本机拿真视频试（字幕字体、烧字幕位置、渲染速度） | 等用户 | 需要 ffmpeg；识别仍是假数据，要火山引擎密钥 |
| 视频：节目类自动插 B roll（试验） | 暂缓 | 用户说先跳过 |
| 设置页：敏感词增删、模板编辑 | 完成 | 「平台与规则」：词库增删、平台现状、默认选平台规则；「模板」：看全部提示词和版本，改完存新版本到 `data/prompts/` |
| 用真模型跑一遍「底稿 → 图文成品」 | 转给 B | A 建议的下一步：用户在本机 `.env` 配 AI_PROVIDER / AI_MODEL / 密钥，拿自己的录音转写稿试润色效果 |
| 火山引擎语音识别真实验证 | 等用户 | 需要火山引擎密钥，开发环境目前连不上该服务 |
| 音频配画面合成视频（最省事版：照片 + 声波 + 字幕） | 完成 | 照片在「平台与规则」里传，没传用纯色；音频默认多勾 B站、视频号、YouTube |
| 第二阶段 · YouTube 连接器：授权、分块上传、字幕、封面、定时公开 | 完成 | 已注册进 B 的执行器；12-09 起维护和真频道接入转给 C |
| 第二阶段 · 国内播客 RSS（小宇宙、喜马拉雅） | 待办 | 要用户的对象存储（阿里云 OSS / 腾讯云 COS）放音频和 RSS |
| 第二阶段 · 公众号草稿箱接口 | 转给 B | 12-09 起图文平台连接器归 B |
| 音频 / 节目类配 B roll | 暂缓 | 用户 2026-11-27：先不考虑 B roll |
| agent 团队：`/pm` skill + 11 个角色 agent | 完成 | `.claude/skills/pm/`、`.claude/agents/`；两个会话合并后都能用 |
| 原型 UI/UX 评审两轮 + 3 个风格版本 | 等用户 | `design/review/round1.md`、`round2-*.md`；`design/styles/qingqing-a/b/c.html`，等用户选 |
| 设计系统 + 应用外壳（D 风格） | 完成 7642e55，已通知 B、C | `@theme` 变量、`globals.css`、`layout.tsx`、导航、`src/components/ui/`；做完通知 B、C 套用 |
| A 负责的页面换新风格：总览、上传、内容库与详情、模板、平台与规则 | 完成 | 跟在设计系统之后；落实 round1 清单里这些页面的改进 |
| 第 0 步：本机环境体检命令 | 待办 | `scripts/doctor.ts`：`.env`、ffmpeg、字体、DATA_DIR、数据库、各平台授权，Windows 友好 |
| 火山引擎语音识别真实验证 + 真视频端到端 | 等用户 | 要火山引擎密钥和一条真视频，在用户本机跑 |
| 国内播客 RSS（小宇宙、喜马拉雅） | 等用户 | 要用户选阿里云 OSS 还是腾讯云 COS |

## B · 文字与发布（`ccr-64e9f40c-r2a7v6`）

| 任务 | 状态 | 备注 |
|---|---|---|
| 建共享记忆和任务板 | 完成 | `MEMORY.md`、`TASKS.md` |
| 学习用户的公众号排版模板，整理成规范 | 完成 | 4 篇参考文章 → 4 套主题（侘寂配色，文末允安引导），`templates/wechat/README.md`；默认 `brief`（用户 2026-12-02 定） |
| 写排版渲染器：`Article` → 公众号 HTML | 完成 | `src/domain/wechat/`，带测试；skill 在 `.claude/skills/wechat-layout/` |
| 改进润色（用户改派） | 等用户 | polish v6 + `POLISH_MODEL=deepseek-reasoner`；未见过的日常样本相似度 0.74、篇幅 85%（认可版 75%）。等用户再给认可样本继续调 |
| 接手文字线和发布流程（用户确认，原 C） | 完成 | 范围见 MEMORY.md 分工表 |
| 用 DeepSeek 跑一遍「底稿 → 长文 / 知乎 / 短帖 / 图卡」 | 完成（12-09） | `scripts/ai-smoke.ts` + richang 底稿：预填正确判为「修行·只发海外」；长文、知乎、公众号贴图、小红书、微博、YouTube 社区帖都出得来、口吻对。修了一处：整段就是金句时不再重复放金句（`assembleArticle`） |
| 发布执行器 + 发布中心页面（第二阶段） | 完成 | `src/server/publish/runner.ts`（approved → queued → uploading → published / failed，抢占防重发，失败提示手动发）、`src/instrumentation.ts` 每分钟扫一次（`PUBLISH_LOOP=off` 关闭）、`/publish` 页：立即发布、重试、我已手动发布 |
| 图文平台连接器（浏览器半自动：知乎、小红书图文、微博、YouTube 社区帖） | 完成（12-12），等真平台核对 | `src/server/publish/posts.ts`，复用 C 的 `browser/` 框架，填好停在发布前、绝不点；`registry.ts` 已加行。小红书图卡：审核页画好自动存到 `DATA_DIR/derivatives/<源>/cards/xhsn/`（`/api/derivatives/[id]/cards`，带图卡文字指纹，文字改了要重存才发）。YouTube 社区帖要配 `YOUTUBE_POSTS_URL`（频道「帖子」页），没配就留手动。选择器按页面结构写的候选，没在真平台登录试过，用户本机第一次跑时核对。测试 `tests/post-connectors.test.ts`（假页面 + 无头 Chromium） |
| 成文（口述 → 感悟短文，用户 12-07 给的「规则藤蔓」样本） | 第一版 | `prompts/essay/v1.md` + `essayText`（tasks.ts）+ `scripts/essay-run.ts`；比润色改得多，篇幅约四到五成。还没接进界面，等用户认可效果再定入口（可能替代 spoken-article，需和 A 商量） |
| 公众号草稿箱 | 等用户 | 连接器归 A；B 等用户的「接口权限」截图后配合（执行器已就绪）。接口要固定 IP，只能在用户本机跑；没有权限就继续用「复制富文本」 |

## C · 视频自动发布（`claude/gallant-noether-96cxxq`）

| 任务 | 状态 | 备注 |
|---|---|---|
| 熟悉现有发布代码（执行器、YouTube 连接器、平台表） | 完成 | |
| 浏览器半自动通用框架 `src/server/publish/browser/` | 完成 | 用法见 `src/server/publish/browser/README.md`；假平台页面 + 无头 Chromium 测试 7 条；真实平台还没试 |
| 抖音连接器（浏览器半自动，停在发布前） | 转给 D | 用户 12-12 改派给 Codex，任务说明见「D · Codex」第 4 条。C 负责回答框架问题、合并后复查 |

## D · Codex（`codex/video-copy`）

用户 12-12 定：把旧版 Clipilot（`legacy/index.html`、`legacy/SKILL_CODE.md`、`legacy/README.md`）的视频文案功能在清清里正式做出来，用户马上要用；再加两样新东西：视频底稿提取、简介里的时间点内容概要。做在清清现有的视频线上（上传 → 语音识别 → 粗剪 → 成品 → 审核），不做成单独页面，界面照 D 风格（`design/styles/qingqing-d.html`、`src/components/ui/README.md`）。

| 任务 | 状态 | 说明 |
|---|---|---|
| 1. 视频文案包（旧版 Clipilot 功能） | 待办 | 每条视频出：**3～4 个候选标题**（标一个推荐，可单选，选中的同步到各平台标题）；**简介**（开头钩子 + 正文 + 结尾引导，按平台长度）；**分层标签** 12～15 个（大类 / 品类 / 细分三层，可多选）；**3 张候选封面帧**（从视频里挑，可换选，选中后在封面上叠标题，复用现有 `CoverMaker` / cover 路由）；**手机预览**（抖音/小红书竖屏样式，看标题、简介、标签实际效果）；**一键复制**（每个平台一份）。旧版靠视觉模型看帧挑封面；现在文字模型（DeepSeek）看不了图，就按逐句稿里的关键时刻时间点 + 画面清晰度挑候选帧，模型支持图片时再加视觉挑选。提示词新出 `prompts/video-copy/v2.md`，v1 保留不删。|
| 2. 视频底稿提取 | 待办 | 视频识别完后，把逐句稿整理成可读的「视频底稿」：去口头禅、分段、修同音错字（复用 B 的 `src/domain/polish/` 和 `prompts/polish/glossary.md`，只调用不修改），在详情/审核里能看、能就地改、能下载 .md / .txt。原逐句稿和原视频不改，底稿是派生物，带源头 ID。|
| 3. 简介加时间点内容概要 | 待办 | 横屏视频（B站、YouTube）的简介里加章节：`00:00 开场` 这样一行一个，3～8 个，第一个必须 00:00，时间用**粗剪后成片**的时间（不是原始素材时间），YouTube 要求每章至少 10 秒。参考播客节目说明 `prompts/shownotes/v2.md` 的章节做法；时间点必须来自逐句稿里真实存在的句子时间，不能让模型编。竖屏短视频不加。|

| 4. 抖音视频自动填表（浏览器半自动） | 待办 | 用户 12-12 从 C 改派过来。**另开分支 `codex/douyin`**（从 A 的分支开，别和视频文案混在一个分支）。见下方「第 4 条说明」 |

**能改的文件**：`prompts/video-copy/`、新建 `prompts/video-chapters/`（如需要）、`src/server/ai/tasks.ts` 和 `schemas.ts` 里视频文案相关的部分、`src/server/ai/providers/fake.ts`（给新任务加假数据）、新建 `src/domain/video-copy*.ts`、`src/domain/chapters*.ts`、`src/server/media/` 里挑帧相关、`src/server/sources.ts` 里视频成品生成相关的函数、`src/components/derivatives/` 里视频文案卡和新卡、`src/components/CoverMaker.tsx`、`src/app/library/[id]/`；新的成品种类要加 `prisma/schema.prisma` 注释和 `src/domain/derivatives.ts`。**不要改**：合规规则 `src/domain/compliance.ts`、`src/domain/polish/`、`src/server/publish/`、`src/app/review/`、`src/app/publish/`、`src/app/manuscripts/`（审核页要显示新卡，写到「跨会话请求」交给 B）。

**规则**：国内平台的标题、简介、标签照样过合规检查；修行、玄学内容不进国内平台文案；生成的东西都要用户在审核里批准后才发。演示数据（`npm run demo`，fake 提供方）也要能看到新功能。

**注意**：真视频要能用，需要火山引擎语音识别密钥（`.env` 的 `VOLC_ASR_*`），用户还没给；没有密钥时用 fake 识别把流程跑通，并在交接里写明。

**第 4 条说明（抖音视频自动填表，C 写给 D）**
- 做什么：新建 `src/server/publish/douyin.ts`，用 C 的浏览器框架（先读 `src/server/publish/browser/README.md`，照抄 B 的 `src/server/publish/posts.ts` 的写法）。打开抖音创作者中心上传页 → 检查登录 → 传视频 → 等上传完 → 填标题、简介和 `#话题`（来自这条视频的 `video_copy`，platform = `dy`）→ 有封面 png 就传封面（可选步骤）→ 高亮「发布」按钮。**绝对不点发布**，由用户自己点；连接器返回 `awaitingClick: true`，用户在发布中心点「我已点发布」。
- 用哪些成品（照 `youtube.ts` 的 `publishYoutubeJob` 取法）：成片用 `video` 里 `variant: "burned"`、`orient: "v"` 的（抖音字幕烧进画面）；封面用 `cover.png`（没有就跳过）；文字用 `video_copy`（platform `dy`）。找不到成片或文案就抛中文错误，告诉用户去审核页补。`texts` 要把标题、简介、标签都交给框架，框架会过国内合规（修行/玄学主题、敏感词），不要自己绕过。
- 选择器：按 2026-12 抖音创作者中心的页面写多个候选；平台常改版，候选写全一点，找不到的可选项进「没填上」提示，不要报死。
- 注册：`registry.ts` 加一行 `douyinConnector`（视频平台的行），注释写「C 框架 / D 写」。
- 测试：照 `tests/browser-flow.test.ts`，用本地假页面 + 无头 Chromium 测：填全、发布按钮没被点、没登录、找不到成片、修行主题被拦、敏感词被拦。真抖音页面要用户在自己 Windows 上登录后试，交接里写清楚怎么试（`npm run dev` → 批准一条抖音任务 → 发布中心 → 浏览器自动打开）。
- **只改**：新建 `src/server/publish/douyin.ts`、`tests/douyin*.test.ts`，`registry.ts` 加一行。框架 `src/server/publish/browser/` 不要改，缺通用小工具写到「跨会话请求」交给 C。
- 不加新依赖（`playwright-core` 已经有了）。

## 跨会话请求

| 谁提的 | 给谁 | 内容 | 状态 |
|---|---|---|---|
| B | A | `polishText` 的分块从 2500 字改成 800 字左右（`splitForPolish(text, 800)`，或做成环境变量 `POLISH_CHUNK`）。实测 DeepSeek 块小了理得更细，「然后」少一半，见 MEMORY.md 2026-11-27 记录 | 完成：A 已接在 polishText 开头（只影响底稿，原文不变），分块默认 800 字，可用 POLISH_CHUNK_CHARS 调 |
| B | A | 润色前先过一遍 `cleanTranscriptExport`（`src/domain/polish/clean.ts`）：上传的录音转写导出稿带 AI 摘要、免责声明、「说话人1 00:00:01」行，现在会被润色进底稿。建议在 `polishText` 或文本上传入口调用，`removed` 可以显示给用户看 | 完成：A 已接在 polishText 开头（只影响底稿，原文不变），分块默认 800 字，可用 POLISH_CHUNK_CHARS 调 |
| B | A | 润色提示词 `prompts/polish` 参考 `templates/voice/README.md`（用户语气、同音错字表、分段方式），考虑出 v2 | 完成：A 出了 `prompts/polish/v2.md`，同音错字表放在 `prompts/polish/glossary.md` 可直接加行 |
| B | A | 开工前合并 `origin/ccr-64e9f40c-r2a7v6`，拿到 `MEMORY.md` 和 `TASKS.md`；在 `CLAUDE.md` 加一句「开工前先读 MEMORY.md 和 TASKS.md」 | 完成 |
| A | B | 渲染器请导出 `renderWechatHtml(article: Article): string`（或告诉 A 实际的名字），A 会把公众号「复制富文本」按钮接过去；现在的临时实现在 `src/domain/longform.ts` 的 `articleToWechatHtml`，可以参考 | B 已完成：`import { renderWechatHtml } from "@/domain/wechat"`，签名 `renderWechatHtml(article, { theme?, footer? })`。A 接按钮、删临时实现 |
| C | A | 视频平台连接器（B站、视频号、抖音、小红书，以后 YouTube 的维护）改由 C 写；`registry.ts` 里 C 只加视频平台的行。A 如有异议在这里回一句 | 完成：用户 12-09 确认，A 同意；分工见 MEMORY.md |
| C | B | 执行器支持浏览器半自动：连接器 `publish()` 可以返回 `{ awaitingClick: true, url: null, warnings }`，执行器据此把任务置为 `awaiting_click`（不是 published）；再加一个「确认已发布」入口（自动检测到作品或用户点「我已点发布」）。抖音连接器会先按这个约定写，`types.ts` 的改动由 B 来做 | 完成（B）：`PublishOutcome.awaitingClick`；任务进 `awaiting_click`，提示写在 error（加上 warnings），不会被下一轮重复发；发布中心这类任务显示主按钮「我已点发布」（可填链接，走 `markManual`）。「自动检测到作品」留给连接器以后做，确认时调 `markManual(jobId, url)` 即可 |
| A | B | 12-09 分工：图文平台连接器（公众号草稿箱、知乎、小红书图文、微博、YouTube 社区帖）归你，浏览器半自动复用 C 的 `src/server/publish/browser/`；用户选定风格、A 出了设计系统后，把审核、底稿库、发布中心换上新样式；第 0 步里用真 DeepSeek 跑通文字线 | B 已确认（12-09）：连接器等 C 的 `browser/` 框架落地后接；新样式：审核、底稿库、发布中心已换成 D（12-09）；DeepSeek 跑通文字线在做 |
| A | C | 12-09 分工：同意你接视频平台和 YouTube。另外请把浏览器半自动做成通用框架 `src/server/publish/browser/`（B 的图文平台要复用）；YouTube 真频道接入（第 0 步）也归你；界面上的新元素等 A 的设计系统 | C 已确认 |
| B | A | 套 D 风格时缺的样式（D 原型里有、`qingqing.css` 没有）：`.grp-h`、`.row .acts`、`details.fold`/`.sumpad`、`.job`（发布中心的三栏行）、`.g-review`、`.qitem`、`.toc`、`.wsec`。B 现在用 `.card-h` 和内联样式先顶着，加好后 B 换回类名。另：审核页要做到 D 的「一条一屏」（成品纵向排开、就地改），需要把内容库详情页里各成品的展示拆成组件（`src/components/`），B 才能在审核页复用，不重复写 | 完成：样式在 qingqing.css「14b」节；成品组件在 src/components/derivatives/（见 README）。就地改还缺 updateDerivative 接口，A 下一轮加 |
| C | A | `.env.example` 加浏览器半自动的四个变量（说明见 `src/server/publish/browser/config.ts`）：`BROWSER_PUBLISH=on`、`BROWSER_CHANNEL=chrome`、`BROWSER_EXECUTABLE_PATH=`、`BROWSER_PROFILE_DIR=`；本机体检可以加一项「能打开 Chrome/Edge」 | 完成：.env.example 已加四个变量；体检项等 A 做体检命令时加 |
| B | A | 审核页存小红书图卡：`TextCards.tsx` 的 PostCard 里给 `<CardDeck>` 加一个属性 `saveTo={pk === "xhsn" && draft.editable && !draft.dirty ? d.id : undefined}`。有了它，图卡画好就自动存进清清，小红书图文自动填表才有图（B 本地试过：5 张都存上，显示「已存进清清，发布时用这组图」）。只在文字已保存时给，保证图和文字一致 | 待 A |
| B | A | `.env.example` 加 `YOUTUBE_POSTS_URL=`（你频道「帖子」页的网址，如 `https://www.youtube.com/@频道/posts`；不填则 YouTube 社区帖留手动发） | 待 A |
