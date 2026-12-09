import type { AnchorHTMLAttributes, ButtonHTMLAttributes, ReactNode } from "react";
import { Icon, type IconName } from "./icons";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
export type ButtonSize = "sm" | "md";

/** 给 next/link 的 <Link> 或别的元素套同样的按钮样式：<Link className={buttonClass("primary")} …> */
export function buttonClass(variant: ButtonVariant = "secondary", size: ButtonSize = "md", extra?: string): string {
  return ["btn", variant === "secondary" ? "" : variant, size === "sm" ? "sm" : "", extra ?? ""].filter(Boolean).join(" ");
}

type Common = {
  /** primary 实心青，只给页面上最该点的那一个；secondary 描边（默认）；ghost 无边框；danger 红色描边 */
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IconName;
  /** 加载中：显示转圈、禁用、aria-busy；文字建议换成「正在…」 */
  loading?: boolean;
  children?: ReactNode;
};

export type ButtonProps = Common & ButtonHTMLAttributes<HTMLButtonElement>;

export function Button({ variant = "secondary", size = "md", icon, loading = false, disabled, className, children, type = "button", ...rest }: ButtonProps) {
  return (
    <button
      type={type}
      className={buttonClass(variant, size, className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <span className="spin" aria-hidden="true" /> : icon && <Icon name={icon} />}
      {children}
    </button>
  );
}

export type LinkButtonProps = Omit<Common, "loading"> & AnchorHTMLAttributes<HTMLAnchorElement> & { href: string };

/** 普通 <a> 按钮（下载、外链）。站内跳转请用 next/link 的 <Link className={buttonClass(...)}>。 */
export function LinkButton({ variant = "secondary", size = "md", icon, className, children, ...rest }: LinkButtonProps) {
  return (
    <a className={buttonClass(variant, size, className)} {...rest}>
      {icon && <Icon name={icon} />}
      {children}
    </a>
  );
}
