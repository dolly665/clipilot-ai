"use client";

import { useSyncExternalStore } from "react";
import { Icon } from "./icons";
import { AURORA_KEY, THEME_KEY } from "./theme-script";

export type Theme = "light" | "dark";

const DARK_QUERY = "(prefers-color-scheme: dark)";

function subscribe(onChange: () => void) {
  const mo = new MutationObserver(onChange);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-aurora"] });
  const mq = window.matchMedia(DARK_QUERY);
  mq.addEventListener("change", onChange);
  return () => {
    mo.disconnect();
    mq.removeEventListener("change", onChange);
  };
}

/** 现在实际显示的是深色还是浅色（手动选过就按手动，否则跟系统） */
export function effectiveTheme(): Theme {
  const t = document.documentElement.dataset.theme;
  if (t === "dark" || t === "light") return t;
  return window.matchMedia(DARK_QUERY).matches ? "dark" : "light";
}

export function setTheme(t: Theme) {
  document.documentElement.dataset.theme = t;
  try {
    localStorage.setItem(THEME_KEY, t);
  } catch {
    /* 隐私模式等存不了，就只管这一次 */
  }
}

export function auroraOn(): boolean {
  return document.documentElement.dataset.aurora !== "off";
}

export function setAurora(on: boolean) {
  const d = document.documentElement;
  if (on) delete d.dataset.aurora;
  else d.dataset.aurora = "off";
  try {
    localStorage.setItem(AURORA_KEY, on ? "on" : "off");
  } catch {
    /* 同上 */
  }
}

export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, effectiveTheme, () => "light");
}

export function useAurora(): boolean {
  return useSyncExternalStore(subscribe, auroraOn, () => true);
}

/** 顶栏的深浅切换按钮（只有图标） */
export function ThemeToggle({ className = "tb-btn" }: { className?: string }) {
  const theme = useTheme();
  const next: Theme = theme === "dark" ? "light" : "dark";
  const label = next === "dark" ? "切到深色" : "切到浅色";
  return (
    <button type="button" className={className} onClick={() => setTheme(next)} aria-label={label} title={label}>
      <Icon name={theme === "dark" ? "sun" : "moon"} />
    </button>
  );
}

/** 带文字的深浅切换（「更多」面板里用） */
export function ThemeRow({ className = "row click" }: { className?: string }) {
  const theme = useTheme();
  const next: Theme = theme === "dark" ? "light" : "dark";
  return (
    <button type="button" className={className} onClick={() => setTheme(next)}>
      <Icon name={theme === "dark" ? "sun" : "moon"} />
      <span className="t"><b>{next === "dark" ? "切到深色" : "切到浅色"}</b></span>
    </button>
  );
}

/** 背景光晕开关 */
export function AuroraToggle({ className = "side-btn" }: { className?: string }) {
  const on = useAurora();
  return (
    <button type="button" className={className} aria-pressed={on} onClick={() => setAurora(!on)}>
      <Icon name="spark" />
      <span className="t"><b>背景光晕：{on ? "开" : "关"}</b></span>
    </button>
  );
}
