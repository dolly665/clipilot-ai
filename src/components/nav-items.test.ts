import { describe, expect, it } from "vitest";
import { MORE_ITEMS, NAV_GROUPS, NAV_ITEMS, TAB_HREFS, currentItem, isActive, navByGroup } from "./nav-items";

const byHref = (h: string) => NAV_ITEMS.find((i) => i.href === h)!;

describe("isActive", () => {
  it("总览只在根路径高亮", () => {
    expect(isActive(byHref("/"), "/")).toBe(true);
    expect(isActive(byHref("/"), "/review")).toBe(false);
  });
  it("单条详情页高亮内容库", () => {
    expect(isActive(byHref("/library"), "/library/abc")).toBe(true);
    expect(isActive(byHref("/library"), "/library-x")).toBe(false);
  });
});

describe("导航入口", () => {
  it("八个入口一个不少", () => {
    expect(NAV_ITEMS.map((i) => i.href).sort()).toEqual(
      ["/", "/new", "/manuscripts", "/library", "/review", "/publish", "/templates", "/settings"].sort(),
    );
  });
  it("分组：工作 / 资料 / 设置，每项只在一个组里", () => {
    const groups = navByGroup();
    expect(groups.map((g) => g.group)).toEqual(NAV_GROUPS);
    expect(groups.flatMap((g) => g.items)).toHaveLength(NAV_ITEMS.length);
    expect(groups.every((g) => g.items.length > 0)).toBe(true);
  });
  it("手机：标签栏四项 + 更多里的其余项 = 全部入口", () => {
    expect(TAB_HREFS.length + MORE_ITEMS.length).toBe(NAV_ITEMS.length);
    for (const h of TAB_HREFS) expect(byHref(h)).toBeDefined();
  });
  it("当前页：详情页归到内容库，未知路径没有", () => {
    expect(currentItem("/library/abc")?.label).toBe("内容库");
    expect(currentItem("/new/xyz")?.label).toBe("上传新内容");
    expect(currentItem("/nope")).toBeUndefined();
  });
});
