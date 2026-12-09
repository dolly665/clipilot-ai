import { Icon } from "./icons";
import { DECISION_KIND, type DecisionKind } from "./status";

export type DecisionChipProps = {
  /** approved 你批准了 / withdrawn 你撤回了 / edited 你改过 / manual 你手动发的 */
  kind: DecisionKind;
  /** 可选的时间或补充，例如「今天 10:24」 */
  when?: string;
  className?: string;
};

/** 人的决定：实心方块 + 人像图标。只用来标「你做过的事」，不要拿来表示自动结果或进度。 */
export function DecisionChip({ kind, when, className }: DecisionChipProps) {
  const k = DECISION_KIND[kind];
  return (
    <span className={`dcn dcn-${k.tone}${className ? ` ${className}` : ""}`} data-kind={kind}>
      <Icon name="user" size="sm" />
      {k.label}
      {when && <span className="dcn-x">{when}</span>}
    </span>
  );
}
