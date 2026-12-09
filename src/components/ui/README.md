# 清清通用组件（风格 D）

样式全在 `src/app/qingqing.css`（变量在文件顶部，深浅色三套）；组件只负责出正确的类名、文字和 aria。
引入时写具体文件或 `@/components/ui/index`——`@/components/ui` 会先解析到旧文件 `src/components/ui.tsx`。

## 三种状态标记：各管一件事，绝不混用

| 要表达的 | 组件 | 形状 | 例子 |
|---|---|---|---|
| **自动步骤的结果**（合规检查、AI 预填、识别、平台连接） | `ResultPill kind=` | 圆角药丸，浅底 + 图标 | 通过 / 需要你看 / 缺信息 / 拦截 / AI 预填 |
| **人的决定**（只有你做过的事） | `DecisionChip kind=` | 实心方块 + 人像图标 | 你批准了 / 你撤回了 / 你改过 / 你手动发的 |
| **进行到哪一步**（一条内容或一个发布任务的进度） | `StatusDot entity= status=` | 圆点 + 纯文字，不做成标签 | 生成中、待审核、排队、上传中、等你点发布、已发布、失败、合规拦截 |

怎么选：问一句「这是谁的？」
- 机器检查出来的 → `ResultPill`。字、图标、颜色是固定的，不接受自定义文字；要补充说明就在旁边放 `<span className="rs-lab">国内合规</span>`。
- 你点过的 → `DecisionChip`，可以带 `when="今天 10:24"`。
- 事情走到哪了 → `StatusDot`，直接传数据库里的状态值：`<StatusDot entity="job" status={job.status} />`（`job` = PublishJob，`source` = Source，`derivative` = Derivative）。没有对应状态值时用 `<StatusDot tone="idle">没跑：仅海外</StatusDot>`（tone：now 清清在做 / wait 等你 / done 完成 / stop 停了 / idle 还没轮到）。

反例：「合规拦截」作为**检查结果**用 `ResultPill kind="blocked"`；作为**发布任务的状态**用 `StatusDot`。同一行里不要两样都放。
状态值 → 中文的映射在 `status.ts`（`stepOf()`），改文字只改那里。

## 其他

- `RegionMark region="cn" | "os"`：国内实心点、海外空心圈（形状不同，不只靠颜色）。
- `Eyebrow`：mono 小字眉标（日期、分组、「为什么是你」）。
- `Tile title icon meta actions footer padded={false}`：玻璃卡片。里面放 `.rows` 列表时 `padded={false}`；「即将推出」用 `later`。
- `Button variant="primary|secondary|ghost|danger" size="sm|md" icon loading`：描边为主，**一屏只有一个 primary**（最该点的那个）。`loading` 会禁用、加 `aria-busy`、显示转圈，文字请换成「正在…」。站内跳转用 next/link：`<Link className={buttonClass("primary")} href=…>`。
- `Icon name=`：内联细线图标（`icons.tsx`），默认对读屏隐藏，意思靠旁边的文字。
- 深浅色、光晕：`theme.tsx`（`ThemeToggle`、`AuroraToggle`、`useTheme()`）。
- 成品卡片（视频、字幕、封面、文案、长文、知乎、短帖）在 `src/components/derivatives/`，用法见那里的 `README.md`。内容库详情页和审核页共用。

## 旧类名

旧页面的 `.panel .btn .chip .opt.on .seg .on .tabs .on .notice .approvebar` 等都已换成 D 的样子，不改代码也能用。新写的页面优先用上面的组件；
旧的带色调 `.chip.ok/.warn/.bad/.acc` 只是过渡，套新样式时请换成三种状态标记之一，`.chip.cn/.os` 换成 `RegionMark`。
