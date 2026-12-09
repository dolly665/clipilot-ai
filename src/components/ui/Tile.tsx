import type { ReactNode } from "react";
import { Icon, type IconName } from "./icons";

export type TileProps = {
  /** 卡片标题（h2）；不给就只有内容区 */
  title?: ReactNode;
  icon?: IconName;
  /** 标题右边的灰色小字，例如「最急的在最上面 · 6 件」 */
  meta?: ReactNode;
  /** 标题右边的按钮 */
  actions?: ReactNode;
  /** 卡片底部右对齐的按钮行 */
  footer?: ReactNode;
  /** false：内容区不加内边距（放 .rows 列表时用） */
  padded?: boolean;
  /** 虚线、透明：「即将推出」之类 */
  later?: boolean;
  as?: "section" | "div" | "article";
  className?: string;
  id?: string;
  children?: ReactNode;
};

/** 玻璃卡片：半透明底 + 顶边白色高光 + 带青色调的柔和阴影，圆角 22。 */
export function Tile({ title, icon, meta, actions, footer, padded = true, later, as: Tag = "section", className, id, children }: TileProps) {
  const cls = ["card", later ? "later" : "", className ?? ""].filter(Boolean).join(" ");
  return (
    <Tag className={cls} id={id}>
      {(title || meta || actions) && (
        <div className="card-h">
          {title && (
            <h2>
              {icon && <Icon name={icon} />}
              {title}
            </h2>
          )}
          {(meta || actions) && (
            <div className="hstack">
              {meta && <span className="meta">{meta}</span>}
              {actions}
            </div>
          )}
        </div>
      )}
      {children != null && (padded ? <div className="card-b">{children}</div> : children)}
      {footer && <div className="card-f">{footer}</div>}
    </Tag>
  );
}
