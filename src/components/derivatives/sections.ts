import type { IconName } from "@/components/ui/icons";
import type { SourceKind } from "@/domain/types";
import type { DerivativeData } from "./types";

/**
 * 成品按「区块」分组：内容库详情页的标签页、审核页「一条一屏」纵向排开的每一块，用的是同一套分组。
 * 纯函数，不查库。
 */
export type SectionKey = "video" | "copy" | "podcast" | "article" | "zhihu" | "posts";

export const SECTION_META: Record<SectionKey, { label: string; icon: IconName }> = {
  video: { label: "成片与封面", icon: "video" },
  copy: { label: "各平台文案", icon: "text" },
  podcast: { label: "播客", icon: "wave" },
  article: { label: "公众号长文", icon: "file" },
  zhihu: { label: "知乎", icon: "draft" },
  posts: { label: "短帖", icon: "img" },
};

/** 每个区块里放哪几种成品，顺序就是展示顺序 */
const SECTION_KINDS: Record<SectionKey, DerivativeData["kind"][]> = {
  video: ["video", "subtitle", "cover", "video_manuscript"],
  copy: ["video_copy"],
  podcast: ["podcast"],
  article: ["longform"],
  zhihu: ["zhihu_idea", "zhihu_article"],
  posts: ["post"],
};

/** 各类素材默认的区块顺序（视频先看成片，文字先看长文） */
const ORDER: Record<SourceKind, SectionKey[]> = {
  video: ["video", "copy", "podcast", "article", "zhihu"],
  audio: ["video", "copy", "podcast", "article", "zhihu"],
  text: ["article", "zhihu", "posts"],
};

export function sectionOf(d: Pick<DerivativeData, "kind">): SectionKey | null {
  for (const k of Object.keys(SECTION_KINDS) as SectionKey[]) if (SECTION_KINDS[k].includes(d.kind)) return k;
  return null;
}

/** 这个区块里的成品，按区块内的种类顺序排好 */
export function inSection(list: DerivativeData[], key: SectionKey): DerivativeData[] {
  const kinds = SECTION_KINDS[key];
  return list.filter((d) => kinds.includes(d.kind)).sort((a, b) => kinds.indexOf(a.kind) - kinds.indexOf(b.kind));
}

/** 有成品的区块，按素材类型的默认顺序 */
export function sectionsFor(kind: SourceKind, list: DerivativeData[]): SectionKey[] {
  return ORDER[kind].filter((k) => inSection(list, k).length > 0);
}
