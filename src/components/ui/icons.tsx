import type { ReactNode, SVGProps } from "react";

/**
 * 细线图标（16×16 网格，1.5 线宽，圆头圆角），照搬 design/styles/qingqing-d.html 的 <symbol>。
 * 内联 SVG，不引依赖。默认 aria-hidden：图标只做点缀，意思要靠旁边的文字表达。
 */
const S = { fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round" } as const;

const PATHS = {
  search: <g {...S}><circle cx="7" cy="7" r="4.5" /><path d="m10.5 10.5 3 3" /></g>,
  moon: <path {...S} d="M13.5 9.5A5.5 5.5 0 0 1 6.5 2.5a5.5 5.5 0 1 0 7 7Z" />,
  sun: <g {...S}><circle cx="8" cy="8" r="3" /><path d="M8 1.5v1.5M8 13v1.5M1.5 8H3M13 8h1.5M3.4 3.4l1 1M11.6 11.6l1 1M3.4 12.6l1-1M11.6 4.4l1-1" /></g>,
  home: <path {...S} d="M2.5 7 8 2.5 13.5 7v6.5h-4v-4h-3v4h-4Z" />,
  plus: <path {...S} strokeWidth={1.6} d="M8 3v10M3 8h10" />,
  review: <g {...S}><path d="M1.5 8s2.4-4.5 6.5-4.5S14.5 8 14.5 8 12.1 12.5 8 12.5 1.5 8 1.5 8Z" /><circle cx="8" cy="8" r="2" /></g>,
  send: <path {...S} d="M14 2 7 9M14 2l-4.5 12L7 9 2 6.5Z" />,
  lib: <g {...S}><rect x="2" y="2.5" width="12" height="11" rx="1.5" /><path d="M2 6h12M6 6v7.5" /></g>,
  tpl: <g {...S}><path d="M3.5 1.5h6l3 3v10h-9Z" /><path d="M9.5 1.5v3h3M5.5 8h5M5.5 11h3" /></g>,
  plug: <g {...S}><path d="M6 1.5v3M10 1.5v3M4 4.5h8v3a4 4 0 0 1-8 0Z" /><path d="M8 11.5v3" /></g>,
  more: <g fill="currentColor"><circle cx="3.5" cy="8" r="1.3" /><circle cx="8" cy="8" r="1.3" /><circle cx="12.5" cy="8" r="1.3" /></g>,
  check: <path {...S} strokeWidth={1.8} d="m3.5 8.5 3 3 6-7" />,
  checkc: <g {...S}><circle cx="8" cy="8" r="6" /><path d="m5.5 8.2 1.8 1.8 3.2-3.8" /></g>,
  clock: <g {...S}><circle cx="8" cy="8" r="6" /><path d="M8 4.5V8l2.5 1.5" /></g>,
  lock: <g {...S}><rect x="3" y="7" width="10" height="7" rx="1.5" /><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" /></g>,
  alert: <g {...S}><path d="M8 1.8 14.5 13.5h-13Z" /><path d="M8 6.5v3M8 11.5v.01" /></g>,
  upload: <path {...S} d="M8 10.5V2.5M4.5 6 8 2.5 11.5 6M2.5 10.5v3h11v-3" />,
  spark: <path {...S} d="M8 1.5 9.4 6.6 14.5 8 9.4 9.4 8 14.5 6.6 9.4 1.5 8 6.6 6.6Z" />,
  x: <path {...S} strokeWidth={1.6} d="m4 4 8 8M12 4l-8 8" />,
  chev: <path {...S} strokeWidth={1.6} d="m6 3.5 4.5 4.5L6 12.5" />,
  chevd: <path {...S} strokeWidth={1.6} d="m4 6 4 4 4-4" />,
  back: <path {...S} strokeWidth={1.6} d="M10 3.5 5.5 8l4.5 4.5" />,
  file: <g {...S}><path d="M3.5 1.5h6l3 3v10h-9Z" /><path d="M9.5 1.5v3h3" /></g>,
  draft: <g {...S}><path d="M3.5 1.5h6l3 3v10h-9Z" /><path d="M9.5 1.5v3h3M5.5 8h5M5.5 11h5" /></g>,
  user: <g {...S} strokeWidth={1.6}><circle cx="8" cy="5.5" r="2.8" /><path d="M2.8 14c.6-2.8 2.7-4.3 5.2-4.3s4.6 1.5 5.2 4.3" /></g>,
  info: <g {...S}><circle cx="8" cy="8" r="6" /><path d="M8 7.2V11M8 5v.01" /></g>,
  layers: <g {...S}><path d="M8 2 14 5 8 8 2 5Z" /><path d="m2 8 6 3 6-3M2 11l6 3 6-3" /></g>,
  undo: <g {...S}><path d="M5 3.5 2 6.5l3 3" /><path d="M2 6.5h7.5a4 4 0 0 1 0 8H7" /></g>,
  edit: <path {...S} d="M10.5 2.5 13.5 5.5 6 13H3v-3Z" />,
  hand: <path {...S} d="M6 8V3a1 1 0 0 1 2 0v4.5M8 7V2.5a1 1 0 0 1 2 0V7.5M10 7.5V4a1 1 0 0 1 2 0v5.5a5 5 0 0 1-5 5 4.5 4.5 0 0 1-3.8-2.2L2 9.8a1 1 0 0 1 1.6-1.2L6 10.5" />,
  copy: <g {...S}><rect x="5.5" y="5.5" width="8" height="8" rx="1.5" /><path d="M10.5 5.5v-2a1 1 0 0 0-1-1h-6a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2" /></g>,
  folder: <path {...S} d="M1.5 4a1 1 0 0 1 1-1h3.5l1.5 1.5h6a1 1 0 0 1 1 1V12a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1Z" />,
  ext: <path {...S} d="M9.5 2.5h4v4M13.5 2.5 7 9M12 9.5v4H2.5V4h4" />,
  play: <path fill="currentColor" d="M4.5 2.8v10.4a.5.5 0 0 0 .76.43l8.3-5.2a.5.5 0 0 0 0-.86l-8.3-5.2a.5.5 0 0 0-.76.43Z" />,
  list: <path {...S} d="M5.5 4h8M5.5 8h8M5.5 12h8M2.5 4h.01M2.5 8h.01M2.5 12h.01" />,
  wave: <path {...S} d="M2 7v2M5 4.5v7M8 2.5v11M11 5v6M14 7v2" />,
  cut: <g {...S}><circle cx="4" cy="12" r="2" /><circle cx="12" cy="12" r="2" /><path d="M5.5 10.5 12 2M10.5 10.5 4 2" /></g>,
  text: <path {...S} d="M3 3.5h10M8 3.5v9.5M5.5 13h5" />,
  img: <g {...S}><rect x="2" y="2.5" width="12" height="11" rx="1.5" /><circle cx="6" cy="6.5" r="1.3" /><path d="m2.5 12 3.5-3.5 3 3 2-2 2.5 2.5" /></g>,
  video: <g {...S}><rect x="1.5" y="3.5" width="9.5" height="9" rx="1.5" /><path d="m11 7 3.5-2v6L11 9" /></g>,
  hist: <g {...S}><path d="M2.5 8a5.5 5.5 0 1 0 1.6-3.9L2.5 5.7" /><path d="M2.5 2.5v3.2h3.2M8 5v3l2 1.5" /></g>,
  down: <path {...S} d="M8 2.5v8M4.5 7 8 10.5 11.5 7M2.5 10.5v3h11v-3" />,
  qr: <g {...S}><rect x="2" y="2" width="4.5" height="4.5" rx=".5" /><rect x="9.5" y="2" width="4.5" height="4.5" rx=".5" /><rect x="2" y="9.5" width="4.5" height="4.5" rx=".5" /><path d="M9.5 9.5h2v2M14 9.5v4.5h-4.5" /></g>,
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof PATHS;
export const ICON_NAMES = Object.keys(PATHS) as IconName[];

export type IconProps = Omit<SVGProps<SVGSVGElement>, "children"> & {
  name: IconName;
  /** sm = 13px（药丸、标签里），默认 16px */
  size?: "sm" | "md";
  /** 给了 title 就当有意义的图片读出来，否则对读屏隐藏 */
  title?: string;
};

export function Icon({ name, size = "md", title, className, ...rest }: IconProps) {
  const cls = ["ic", size === "sm" ? "sm" : "", className ?? ""].filter(Boolean).join(" ");
  return (
    <svg
      viewBox="0 0 16 16"
      className={cls}
      {...(title ? { role: "img", "aria-label": title } : { "aria-hidden": true })}
      focusable="false"
      {...rest}
    >
      {PATHS[name]}
    </svg>
  );
}
