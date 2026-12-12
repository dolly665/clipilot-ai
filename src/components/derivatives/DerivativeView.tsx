import { LongformCard, ZhihuArticleCard } from "./ArticleCards";
import { CoverCard, PodcastCard, SubtitleCard, VideoClipCard } from "./MediaCards";
import { inSection, type SectionKey } from "./sections";
import { PostCard, VideoCopyCard, ZhihuIdeaCard } from "./TextCards";
import type { DerivativeData, DerivativeProps } from "./types";
import { VideoManuscriptCard } from "./VideoManuscriptCard";

/** 按成品种类挑对应的卡片。不认识的种类不显示。 */
export function DerivativeView(props: DerivativeProps) {
  switch (props.d.kind) {
    case "video_manuscript":
      return <VideoManuscriptCard {...props} />;
    case "video":
      return <VideoClipCard {...props} />;
    case "subtitle":
      return <SubtitleCard {...props} />;
    case "cover":
      return <CoverCard {...props} />;
    case "video_copy":
      return <VideoCopyCard {...props} />;
    case "podcast":
      return <PodcastCard {...props} />;
    case "longform":
      return <LongformCard {...props} />;
    case "zhihu_article":
      return <ZhihuArticleCard {...props} />;
    case "zhihu_idea":
      return <ZhihuIdeaCard {...props} />;
    case "post":
      return <PostCard {...props} />;
    default:
      return null;
  }
}

/** 一个区块里的全部成品。各平台文案、短帖两列排（手机上一列），其余纵向排。 */
export function DerivativeSection({ section, list, ...rest }: Omit<DerivativeProps, "d"> & { section: SectionKey; list: DerivativeData[] }) {
  const items = inSection(list, section);
  if (items.length === 0) return null;
  const two = section === "copy" || section === "posts";
  return (
    <div className={`ders${two ? " g2" : ""}`}>
      {items.map((d) => (
        <DerivativeView key={d.id} d={d} {...rest} />
      ))}
    </div>
  );
}
