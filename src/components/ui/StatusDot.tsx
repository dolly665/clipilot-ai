import type { ReactNode } from "react";
import { stepOf, type StepEntity, type StepTone } from "./status";

export type StatusDotProps =
  | {
      /** job = PublishJob，source = Source，derivative = Derivative */
      entity: StepEntity;
      /** 数据库里的状态值，例如 "awaiting_click"；不认识的值原样显示成灰点 */
      status: string;
      /** 想换个说法时用（色调仍按状态值） */
      children?: ReactNode;
      tone?: never;
      className?: string;
    }
  | {
      /** 没有对应状态值时直接给色调和文字，例如 <StatusDot tone="idle">没跑：仅海外</StatusDot> */
      tone: StepTone;
      children: ReactNode;
      entity?: never;
      status?: never;
      className?: string;
    };

/** 进行到哪一步：圆点 + 纯文字，不做成标签。 */
export function StatusDot(props: StatusDotProps) {
  const step = props.entity != null ? stepOf(props.entity, props.status) : null;
  const tone: StepTone = step ? step.tone : props.tone!;
  const text = props.children ?? step?.label;
  return (
    <span className={`wh wh-${tone}${props.className ? ` ${props.className}` : ""}`} data-status={props.status ?? tone}>
      <i aria-hidden="true" />
      {text}
    </span>
  );
}
