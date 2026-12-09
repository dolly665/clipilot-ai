import type { ReactNode } from "react";

/** 页头：mono 眉标 + 大标题 + 一句说明，右边放操作按钮（风格 D 的 .ph）。 */
export function PageHead({ title, desc, eyebrow, actions }: { title: ReactNode; desc?: ReactNode; eyebrow?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="head">
      <div className="head-t">
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
        {desc && <p>{desc}</p>}
      </div>
      {actions && <div className="head-acts">{actions}</div>}
    </div>
  );
}
