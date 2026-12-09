"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import { MORE_ITEMS, NAV_ITEMS, currentItem, isActive, navByGroup, type NavItem } from "./nav-items";
import { Icon } from "./ui/icons";
import { AuroraToggle, ThemeRow } from "./ui/theme";

export type NavCounts = {
  /** 待审核的内容条数 */
  review?: number;
  /** 发布中心里要你处理的任务数（失败 + 等你点发布） */
  publish?: number;
  /** 其中失败的个数（> 0 时计数变红） */
  publishFailed?: number;
};

function countFor(item: NavItem, c: NavCounts): { n: number; bad: boolean; label: string } | null {
  if (item.href === "/review" && c.review) return { n: c.review, bad: false, label: `${c.review} 条待审核` };
  if (item.href === "/publish" && c.publish) {
    const f = c.publishFailed ?? 0;
    return { n: c.publish, bad: f > 0, label: f > 0 ? `${c.publish} 个要你处理，其中 ${f} 个失败` : `${c.publish} 个等你点发布` };
  }
  return null;
}

/** 桌面侧栏的分组导航 */
export function Nav({ counts = {} }: { counts?: NavCounts }) {
  const pathname = usePathname();
  return (
    <nav className="nav" aria-label="主导航">
      {navByGroup().map(({ group, items }) => (
        <div key={group} className="nav-grp">
          <div className="nav-label">{group}</div>
          {items.map((item) => {
            const on = isActive(item, pathname);
            const c = countFor(item, counts);
            return (
              <Link key={item.href} href={item.href} className={on ? "on" : undefined} aria-current={on ? "page" : undefined}>
                <Icon name={item.icon} />
                <span className="lbl">{item.label}</span>
                {c && (
                  <span className={`count${c.bad ? " bad" : ""}`} aria-label={c.label}>
                    {c.n}
                  </span>
                )}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

/** 顶栏面包屑：分组 / 页面名 */
export function Crumbs() {
  const item = currentItem(usePathname());
  if (!item) return <div className="crumbs" />;
  return (
    <div className="crumbs">
      <span>{item.group}</span>
      <span aria-hidden="true">/</span>
      <b>{item.label}</b>
    </div>
  );
}

/* ---------- 搜索 / 跳转（Ctrl K）：现在只能跳页面，搜内容以后接 ---------- */
export function SearchButton() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <>
      <button type="button" className="search" onClick={() => setOpen(true)} aria-haspopup="dialog">
        <Icon name="search" />
        <span>搜索页面…</span>
        <kbd>Ctrl K</kbd>
      </button>
      <button type="button" className="tb-btn tb-m" onClick={() => setOpen(true)} aria-label="搜索或跳转" aria-haspopup="dialog">
        <Icon name="search" />
      </button>
      {open && <Palette onClose={() => setOpen(false)} />}
    </>
  );
}

function Palette({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [sel, setSel] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const list = useMemo(() => {
    const k = q.trim();
    return k ? NAV_ITEMS.filter((i) => i.label.includes(k) || i.group.includes(k) || i.href.includes(k.toLowerCase())) : NAV_ITEMS;
  }, [q]);
  useEffect(() => input.current?.focus(), []);
  const go = (item: NavItem | undefined) => {
    if (!item) return;
    onClose();
    router.push(item.href);
  };
  const onKey = (e: ReactKeyboardEvent) => {
    if (e.key === "Escape") onClose();
    else if (e.key === "ArrowDown") {
      e.preventDefault();
      setSel((s) => Math.min(s + 1, list.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSel((s) => Math.max(s - 1, 0));
    } else if (e.key === "Enter") go(list[sel]);
  };
  return (
    <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="palette" role="dialog" aria-modal="true" aria-label="搜索或跳转" onKeyDown={onKey}>
        <div className="pin">
          <Icon name="search" />
          <input
            ref={input}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setSel(0);
            }}
            placeholder="输入页面名，回车跳转"
            aria-label="搜索页面"
            role="combobox"
            aria-expanded="true"
            aria-controls="palette-list"
            aria-activedescendant={list[sel] ? `pal-${sel}` : undefined}
          />
          <kbd>Esc</kbd>
        </div>
        <ul id="palette-list" role="listbox" aria-label="页面">
          <li className="pg" role="presentation">页面</li>
          {list.length === 0 && <li className="pempty" role="presentation">没有匹配的页面。搜内容以后会接上。</li>}
          {list.map((item, i) => (
            <li
              key={item.href}
              id={`pal-${i}`}
              role="option"
              aria-selected={i === sel}
              onMouseEnter={() => setSel(i)}
              onClick={() => go(item)}
            >
              <Icon name={item.icon} />
              <span>{item.label}</span>
              <small>{item.group}</small>
            </li>
          ))}
        </ul>
        <div className="pf">
          <span><kbd>↑</kbd> <kbd>↓</kbd> 选择</span>
          <span><kbd>Enter</kbd> 跳转</span>
          <span><kbd>Esc</kbd> 关闭</span>
        </div>
      </div>
    </div>
  );
}

/* ---------- 手机底部标签栏：总览 / 审核 / 上传 / 发布 / 更多 ---------- */
export function TabBar({ counts = {} }: { counts?: NavCounts }) {
  const pathname = usePathname();
  const [more, setMore] = useState(false);
  const moreOn = MORE_ITEMS.some((i) => isActive(i, pathname));
  const tab = (href: string) => {
    const item = NAV_ITEMS.find((i) => i.href === href)!;
    const on = isActive(item, pathname);
    const c = countFor(item, counts);
    return (
      <Link href={href} className={on ? "on" : undefined} aria-current={on ? "page" : undefined}>
        <Icon name={item.icon} />
        <span>{item.short ?? item.label}</span>
        {c && (
          <span className={`count${c.bad ? " bad" : " warn"}`} aria-label={c.label}>
            {c.n}
          </span>
        )}
      </Link>
    );
  };
  const upOn = pathname === "/new" || pathname.startsWith("/new/");
  return (
    <>
      <nav className="tabbar" aria-label="底部导航">
        {tab("/")}
        {tab("/review")}
        <Link href="/new" className={`up${upOn ? " on" : ""}`} aria-current={upOn ? "page" : undefined}>
          <span className="bub"><Icon name="plus" /></span>
          <span>上传</span>
        </Link>
        {tab("/publish")}
        <button type="button" className={moreOn ? "on" : undefined} aria-haspopup="dialog" onClick={() => setMore(true)}>
          <Icon name="more" />
          <span>更多</span>
        </button>
      </nav>
      {more && <MoreSheet onClose={() => setMore(false)} />}
    </>
  );
}

function MoreSheet({ onClose }: { onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    box.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="more-h" tabIndex={-1} ref={box}>
        <div className="modal-h"><h3 id="more-h">更多</h3></div>
        <div className="modal-b">
          <div className="rows inset">
            {MORE_ITEMS.map((item) => (
              <Link key={item.href} href={item.href} className="row click" onClick={onClose}>
                <Icon name={item.icon} />
                <span className="t"><b>{item.label}</b></span>
                <Icon name="chev" size="sm" />
              </Link>
            ))}
            <ThemeRow />
            <AuroraToggle className="row click" />
          </div>
          <p className="more-note">本机运行 · 没有你批准，什么都不会发出去</p>
        </div>
        <div className="modal-f">
          <button type="button" className="btn" onClick={onClose}>关闭</button>
        </div>
      </div>
    </div>
  );
}
