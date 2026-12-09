import type { IconName } from "./ui/icons";

export type NavGroup = "工作" | "资料" | "设置";
export type NavItem = {
  href: string;
  label: string;
  group: NavGroup;
  icon: IconName;
  /** 手机底部标签栏里的短名 */
  short?: string;
  /** 这些路径前缀也算高亮本项 */
  also?: string[];
};

export const NAV_GROUPS: NavGroup[] = ["工作", "资料", "设置"];

export const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "总览", group: "工作", icon: "home" },
  { href: "/new", label: "上传新内容", short: "上传", group: "工作", icon: "plus" },
  { href: "/review", label: "审核", group: "工作", icon: "review" },
  { href: "/publish", label: "发布中心", short: "发布", group: "工作", icon: "send" },
  { href: "/manuscripts", label: "底稿库", group: "资料", icon: "draft" },
  { href: "/library", label: "内容库", group: "资料", icon: "lib" },
  { href: "/templates", label: "模板", group: "设置", icon: "tpl" },
  { href: "/settings", label: "平台与规则", group: "设置", icon: "plug" },
];

/** 手机底部标签栏直接放的四项（上传在正中间），其余收进「更多」 */
export const TAB_HREFS = ["/", "/review", "/new", "/publish"] as const;
export const MORE_ITEMS: NavItem[] = NAV_ITEMS.filter((i) => !(TAB_HREFS as readonly string[]).includes(i.href));

export function isActive(item: NavItem, pathname: string): boolean {
  if (item.href === "/") return pathname === "/";
  const prefixes = [item.href, ...(item.also ?? [])];
  return prefixes.some((p) => pathname === p || pathname.startsWith(p + "/"));
}

/** 按分组排好的导航 */
export function navByGroup(): { group: NavGroup; items: NavItem[] }[] {
  return NAV_GROUPS.map((group) => ({ group, items: NAV_ITEMS.filter((i) => i.group === group) }));
}

/** 当前路径对应的导航项（面包屑、标签栏高亮用）；找不到返回 undefined */
export function currentItem(pathname: string): NavItem | undefined {
  return NAV_ITEMS.find((i) => isActive(i, pathname));
}
