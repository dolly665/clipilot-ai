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

两个回调都**只收 derivativeId**（和内容），返回 `{ error?: string }`，和 `ActionResult` 一样。在服务端组件里用闭包包一层，把源头 ID 等额外参数带进去：

```tsx
async function regen(derivativeId: string) {
  "use server";
  return regenerate(derivativeId, source.id); // 已有的 action，只 revalidate /library/[id]
}
```

- `onRegenerate`：给了才出现「重新生成」（有加载和出错状态）。
- `onSave`：给了，可改的字段才变成输入框，并出现「撤销修改 / 保存修改」。不给就是只读，详情页现在就是只读。
- `locked`：已批准的内容传 `true`，封面不能再换。
- `words`：敏感词库。传了之后，只读文字里会标出命中的词，改的时候也会实时标出。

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

## 还缺的后端接口

后端现在还没有「改成品内容」的 action，所以 `onSave` 暂时没人传。建议后端提供：

```ts
updateDerivative(derivativeId: string, content: DerivativeContent): Promise<ActionResult>
```

这个 action 要做三件事：
- 只允许改文字字段，结构和 kind 不变，源头 ID 不变。
- 重新跑国内合规检查，更新 `hits` 和对应发布任务的拦截状态。
- revalidate `/library/[id]` 和 `/review`。

`regenerate` 现在只 revalidate `/library/{sourceId}`。审核页要用的话，需要自己包一层，再 revalidate `/review`。
