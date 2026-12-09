/**
 * 清清设计系统（风格 D）通用组件。用法见 ./README.md。
 * 注意：`@/components/ui` 会先解析到旧文件 src/components/ui.tsx，
 * 所以从这里引入请写 `@/components/ui/index` 或具体文件，例如 `@/components/ui/ResultPill`。
 */
export { Icon, ICON_NAMES, type IconName, type IconProps } from "./icons";
export { ResultPill, type ResultPillProps } from "./ResultPill";
export { DecisionChip, type DecisionChipProps } from "./DecisionChip";
export { StatusDot, type StatusDotProps } from "./StatusDot";
export { RegionMark, type RegionMarkProps } from "./RegionMark";
export { Eyebrow } from "./Eyebrow";
export { Tile, type TileProps } from "./Tile";
export { Button, LinkButton, buttonClass, type ButtonProps, type LinkButtonProps, type ButtonVariant, type ButtonSize } from "./Button";
export {
  RESULT_KIND,
  DECISION_KIND,
  JOB_STEP,
  SOURCE_STEP,
  DERIVATIVE_STEP,
  REGION_MARK,
  stepOf,
  type ResultKind,
  type DecisionKind,
  type StepTone,
  type StepEntity,
} from "./status";
