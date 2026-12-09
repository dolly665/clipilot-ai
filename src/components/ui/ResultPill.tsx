import { Icon } from "./icons";
import { RESULT_KIND, type ResultKind } from "./status";

export type ResultPillProps = {
  /** pass 通过 / person 需要你看 / missing 缺信息 / blocked 拦截 / ai AI 预填 */
  kind: ResultKind;
  /** 可选的数量，例如「2 处」需要你看：<ResultPill kind="person" count={2} unit="处" /> */
  count?: number;
  unit?: string;
  className?: string;
};

/** 自动步骤的结果（合规检查、AI 预填、识别、平台连接）。字、图标、颜色固定，不接受自定义文字。 */
export function ResultPill({ kind, count, unit = "", className }: ResultPillProps) {
  const k = RESULT_KIND[kind];
  return (
    <span className={`rs rs-${k.tone}${className ? ` ${className}` : ""}`} data-kind={kind}>
      <Icon name={k.icon} size="sm" />
      {count != null && (
        <>
          <b className="rs-n">{count}</b>
          {unit}
        </>
      )}
      {k.label}
    </span>
  );
}
