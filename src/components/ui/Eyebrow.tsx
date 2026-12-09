import type { ReactNode } from "react";

/** mono 小字眉标：日期、分组、「为什么是你」之类的小标题。 */
export function Eyebrow({ children, className, as: Tag = "div" }: { children: ReactNode; className?: string; as?: "div" | "span" | "p" }) {
  return <Tag className={`eyebrow${className ? ` ${className}` : ""}`}>{children}</Tag>;
}
