import { z } from "zod";
import { CONTENT_TYPES, TOPICS } from "@/domain/types";

const contentTypeKeys = Object.keys(CONTENT_TYPES) as [keyof typeof CONTENT_TYPES, ...(keyof typeof CONTENT_TYPES)[]];
const topicNames = TOPICS.map((t) => t.name) as [(typeof TOPICS)[number]["name"], ...(typeof TOPICS)[number]["name"][]];

export const UnderstandSchema = z.object({
  title: z.string().min(1),
  titleAlts: z.array(z.string().min(1)).min(1).max(3),
  type: z.enum(contentTypeKeys),
  topic: z.enum(topicNames),
  reasons: z.object({ title: z.string(), type: z.string(), topic: z.string() }),
});
export type Understand = z.infer<typeof UnderstandSchema>;

export const LongformPlanSchema = z.object({
  title: z.string().min(1),
  lead: z.string().default(""),
  headings: z.array(z.object({ before: z.number().int().min(0), text: z.string().min(1) })),
  quotes: z.array(z.string()).default([]),
});
export type LongformPlan = z.infer<typeof LongformPlanSchema>;

export const ZhihuSchema = z.object({ question: z.string().min(1), idea: z.string().min(1) });
export type Zhihu = z.infer<typeof ZhihuSchema>;

const CardDeck = {
  cover: z.object({ title: z.string().min(1), subtitle: z.string().default("") }).optional(),
  cards: z.array(z.object({ title: z.string().min(1), body: z.string().min(1) })).max(9).optional(),
};
export type CardDeckData = { cover: { title: string; subtitle: string }; cards: { title: string; body: string }[] };

export const TextKindSchema = z.object({ mode: z.enum(["polish", "layout"]), reason: z.string().default("") });

export const ShortPostsSchema = z.object({
  gzhp: z.object({ title: z.string(), text: z.string().min(1), ...CardDeck }),
  xhsn: z.object({ title: z.string(), text: z.string().min(1), tags: z.array(z.string()).default([]), ...CardDeck }),
  wb: z.object({ text: z.string().min(1) }),
  ytc: z.object({ text: z.string().min(1) }),
});
export type ShortPosts = z.infer<typeof ShortPostsSchema>;

export const SpokenArticleSchema = z.object({
  title: z.string().min(1),
  lead: z.string().default(""),
  blocks: z
    .array(z.object({ type: z.enum(["heading", "paragraph", "quote"]), text: z.string().min(1) }))
    .min(1)
    .refine((b) => b.some((x) => x.type === "paragraph"), "至少要有一段正文"),
});
export type SpokenArticle = z.infer<typeof SpokenArticleSchema>;

export const ShownotesSchema = z.object({
  summary: z.string().min(1),
  chapters: z.array(z.object({ at: z.string(), title: z.string().min(1) })).default([]),
});
export type Shownotes = z.infer<typeof ShownotesSchema>;

const VideoCopyItem = z.object({ title: z.string().min(1), desc: z.string().default(""), tags: z.array(z.string()).default([]) });
export const VideoCopySchema = z.object({
  titles: z.array(z.string().trim().min(1).max(20)).min(3).max(4).refine((titles) => new Set(titles).size === titles.length, "候选标题不能重复"),
  recommended: z.number().int().min(0).max(3),
  tagGroups: z.object({ broad: z.array(z.string().trim().min(1)).min(4).max(5), category: z.array(z.string().trim().min(1)).min(4).max(5), niche: z.array(z.string().trim().min(1)).min(4).max(5) }).refine((groups) => {
    const tags = Object.values(groups).flat();
    return new Set(tags).size === tags.length && tags.every((tag) => !tag.startsWith("#"));
  }, "分层标签不能重复或带 #"),
  chapters: z.array(z.object({ sentence: z.number().int().min(0), title: z.string().min(1) })).max(8).default([]),
  coverSentences: z.array(z.number().int().min(0)).max(3).default([]),
  platforms: z.object({ bili: VideoCopyItem, sph: VideoCopyItem, dy: VideoCopyItem, xhs: VideoCopyItem, yt: VideoCopyItem, yts: VideoCopyItem }).partial(),
});
export type VideoCopyItem = z.infer<typeof VideoCopyItem>;
export type VideoCopy = z.infer<typeof VideoCopySchema>;
