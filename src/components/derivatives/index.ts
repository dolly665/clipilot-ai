/**
 * 成品展示组件（内容库详情页的标签页、审核页「一条一屏」共用）。用法见 ./README.md。
 * props 只吃数据和回调，不查数据库、不直接调 server action。
 */
export { DerivativeView, DerivativeSection } from "./DerivativeView";
export { VideoClipCard, SubtitleCard, CoverCard, PodcastCard } from "./MediaCards";
export { VideoCopyCard, PostCard, ZhihuIdeaCard } from "./TextCards";
export { LongformCard, ZhihuArticleCard, ArticleView, TextDoc } from "./ArticleCards";
export { Field, CardShell, TemplateMeta, CopyText, useDraft, type Draft } from "./parts";
export { SECTION_META, sectionOf, inSection, sectionsFor, type SectionKey } from "./sections";
export {
  toDerivativeData,
  toDerivativeList,
  type DerivativeData,
  type DerivativeProps,
  type SourceInfo,
  type SaveDerivative,
  type RegenerateDerivative,
  type CallbackResult,
} from "./types";
