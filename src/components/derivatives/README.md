# 成品组件（`@/components/derivatives`）

内容库详情页（`src/app/library/[id]`）按标签页展示成品，审核页「一条一屏」把成品竖着排、就地改。两边用的是同一套组件。

规则：
- props 只放**数据和回调**。组件不查数据库，也不直接 import server action。
- 每张卡都显示源头 ID 对应的模板和版本，不改原始素材。
- 状态只用三种形状：自动结果用 `ResultPill`（如「命中敏感词 2 处」），人的决定用 `DecisionChip`（如「已保存」），进度用 `StatusDot`。

## 一张卡对应一种成品

| kind | 组件 | 能改什么（给了 `onSave` 才能改） |
|---|---|---|
| `video` | `VideoClipCard` | 不能改（只能下载、重新生成） |
| `subtitle` | `SubtitleCard` | 不能改 |
| `cover` | `CoverCard` | 选帧、设为发布封面（`locked` 时不行） |
| `podcast` | `PodcastCard` | 节目说明 |
| `video_copy` | `VideoCopyCard` | 标题、简介、标签 |
| `video_manuscript` | `VideoManuscriptCard` | 底稿正文；可复制、下载 .md / .txt |
| `post` | `PostCard` | 标题、正文、标签（贴图类平台另出图卡） |
| `zhihu_idea` | `ZhihuIdeaCard` | 想法正文 |
| `longform` | `LongformCard` | 每一段文字（段落结构不变） |
| `zhihu_article` | `ZhihuArticleCard` | 问题、每一段文字 |

不想自己判断 kind 时，用 `<DerivativeView d={…} />`，它会按 kind 选上面的卡。

## 数据怎么来

```tsx
import { toDerivativeList, sectionsFor, SECTION_META, DerivativeSection } from "@/components/derivatives";

const ders = toDerivativeList(source.derivatives); // Prisma 行 → 纯数据；没生成完（content 为空）的跳过
const sections = sectionsFor(source.kind, ders);   // 有成品的区块，按素材类型排好：video / copy / podcast / article / zhihu / posts
const info = { id: source.id, kind: source.kind, title: source.title };
```

`SECTION_META[key]` 给区块的中文名和图标。`inSection(ders, key)` 取一个区块里的成品，已按展示顺序排好。

## 回调

两个回调都**只收 derivativeId**（和内容），返回 `{ error?: string }`，和 `ActionResult` 一样。在服务端组件里用 `"use server"` 闭包包一层，把源头 ID 等额外参数带进去。两个 action 都在 `@/app/actions`：

```tsx
import { regenerate, updateDerivative } from "@/app/actions";
import type { DerivativeContent } from "@/domain/derivatives";

async function regen(derivativeId: string) {
  "use server";
  return regenerate(derivativeId, source.id); // revalidate /library/[id] 和 /review
}
async function save(derivativeId: string, content: DerivativeContent) {
  "use server";
  return updateDerivative(derivativeId, content); // 源头 ID 后端自己查，不用传
}

<DerivativeSection … onSave={editable ? save : undefined} onRegenerate={editable ? regen : undefined} locked={approved} />
```

`editable` 建议和详情页一样用 `source.status === "review"`。即使前端传了，后端也会再判一次锁定。

- `onRegenerate`：给了才出现「重新生成」（有加载和出错状态）。
- `onSave`：给了，可改的字段才变成输入框，并出现「撤销修改 / 保存修改」。不给就是只读。内容库详情页在「待审核」时已经传了。
- `locked`：已批准的内容传 `true`，封面不能再换。
- `words`：敏感词库。传了之后，只读文字里会标出命中的词，改的时候也会实时标出。

### `updateDerivative` 做了什么

视频文案支持 3～4 个候选标题、推荐标记、12～15 个分层标签和抖音/小红书手机预览。候选项只在保存后生效；改标题会同步该源头全部视频平台文案与封面标题，并清除旧发布封面，需要重新「设为发布封面」。只改单个平台的简介或标签不影响其他平台。单项重新生成保留当前已选标题。

视频底稿在识别后从原逐句稿调用现有 `polishText` 生成，独立存为 `video_manuscript` 派生物，挂在「成片与封面」区块。详情与审核沿用 `DerivativeSection`，因此无需修改审核页就能展示。保存由 `sourceService.updateDerivative` 的视频分支校验，保留源头、提示词版本和警告，只替换正文，再重算合规与发布任务；通用 `applyDerivativeEdit` 不处理这个新 kind。

横屏 B站/YouTube 简介的章节由模型选择句子编号，再从粗剪后 `Transcript` 取时间；章节不足三条或无法满足每章至少十秒时不伪造时间。竖屏不加时间轴。候选封面在关键句子附近各抽三帧，按灰度边缘清晰度选出三张候选，不需要视觉模型。

```ts
updateDerivative(derivativeId: string, content: DerivativeContent): Promise<ActionResult>
```

- **只改文字**：按 kind 用 zod 校验（`src/domain/derivative-edit.ts`）。种类、源头 ID、文件路径、模板版本、播客时长不变；长文/知乎文章的段落数和每段类型不变，只换文字；短帖图卡张数不变。成片、字幕、封面不能这样改（封面走「设为发布封面」）。
- **锁定**：和重新生成一致，只有「待审核」的内容能改。已批准返回「已批准的内容不能再改」；有任务在发布或已发布返回「这条内容已经在发布了，不能再改」；其他状态返回「只有待审核的内容可以修改」。
- **合规**：重扫这件成品的敏感词（更新 `hits`），再按全部成品重算发布任务（和生成时同一套逻辑）：加了敏感词 → 国内平台全部拦截；去掉 → 恢复待审。修行、玄学主题照旧只发海外，改文字解不了锁。
- **刷新**：revalidate `/library/{sourceId}`、`/library`、`/review`、`/`。
- 出错时返回 `{ error: "中文说明" }`（例如「想法正文不能为空」「段落数量变了…」），卡片会显示在保存按钮旁。

## 审核页「一条一屏」示例

```tsx
<nav className="toc" aria-label="这一条的成品">
  {sections.map((k) => (
    <a key={k} href={`#sec-${k}`}><Icon name={SECTION_META[k].icon} size="sm" />{SECTION_META[k].label}</a>
  ))}
</nav>
{sections.map((k) => (
  <section key={k} id={`sec-${k}`} className="wsec" aria-label={SECTION_META[k].label}>
    <h2 className="h-sec">{SECTION_META[k].label}</h2>
    <DerivativeSection section={k} list={ders} source={info} words={words} onSave={save} onRegenerate={regen} locked={approved} />
  </section>
))}
```

`DerivativeSection` 输出一个 `.ders` 容器，文案类和短帖类两列（`.ders.g2`，窄屏一列）。
