import { z } from "zod";
import type { Article } from "./longform";
import type { DerivativeContent, DerivativeKind } from "./derivatives";

/**
 * 成品就地修改：只收文字字段，按成品种类校验。
 * 种类、结构（段落数和每段的类型、图卡张数）、文件路径、时长等非文字字段一律沿用原来的。
 * 纯函数，不碰数据库。
 */

/** 能就地改文字的成品种类（成片、字幕没有文字；封面走「设为发布封面」那条路） */
export const EDITABLE_KINDS = ["longform", "zhihu_article", "zhihu_idea", "post", "podcast", "video_copy"] as const satisfies readonly DerivativeKind[];
export type EditableKind = (typeof EDITABLE_KINDS)[number];

export function isEditableKind(kind: string): kind is EditableKind {
  return (EDITABLE_KINDS as readonly string[]).includes(kind);
}

const req = (label: string) => z.string().trim().min(1, `${label}不能为空`);
const opt = z.string().trim();
const tags = z.array(z.string()).transform((a) => a.map((t) => t.trim().replace(/^#/, "")).filter(Boolean));

const ArticleText = z.object({
  title: req("标题"),
  lead: opt.default(""),
  blocks: z.array(z.object({ type: z.enum(["heading", "paragraph", "quote"]), text: req("段落") })),
});

const Schemas = {
  longform: z.object({ kind: z.literal("longform"), article: ArticleText }),
  zhihu_article: z.object({ kind: z.literal("zhihu_article"), question: req("问题式标题"), article: ArticleText }),
  zhihu_idea: z.object({ kind: z.literal("zhihu_idea"), text: req("想法正文") }),
  post: z.object({
    kind: z.literal("post"),
    title: opt.optional(),
    text: req("正文"),
    tags: tags.optional(),
    cover: z.object({ title: req("图卡封面标题"), subtitle: opt.default("") }).optional(),
    cards: z.array(z.object({ title: req("图卡标题"), body: req("图卡正文") })).optional(),
  }),
  podcast: z.object({ kind: z.literal("podcast"), title: req("节目标题"), shownotes: opt.default("") }),
  video_copy: z.object({ kind: z.literal("video_copy"), title: req("标题"), desc: opt.default(""), tags: tags.default([]) }),
} satisfies Record<EditableKind, z.ZodType>;

export type EditResult = { ok: true; content: DerivativeContent } | { ok: false; error: string };

const KIND_LABEL: Record<string, string> = { video: "成片", subtitle: "字幕", cover: "封面" };

/** 文章：段落数和每段类型不变，只换文字 */
function mergeArticle(old: Article, next: z.infer<typeof ArticleText>): Article | string {
  if (next.blocks.length !== old.blocks.length) return "段落数量变了：就地修改只能改每一段的文字，不能增删段落";
  for (let i = 0; i < old.blocks.length; i++) {
    if (next.blocks[i]!.type !== old.blocks[i]!.type) return `第 ${i + 1} 段的类型变了：就地修改只能改文字`;
  }
  return { title: next.title, lead: next.lead, blocks: old.blocks.map((b, i) => ({ type: b.type, text: next.blocks[i]!.text })) };
}

/**
 * 校验并合并一次修改。old 是库里现在的内容，input 是页面传来的（不可信）。
 * 返回合并后的新内容；不合规时返回中文错误。
 */
export function applyDerivativeEdit(old: DerivativeContent, input: unknown): EditResult {
  if (!isEditableKind(old.kind)) return { ok: false, error: `${KIND_LABEL[old.kind] ?? "这种成品"}不能就地改文字` };
  const kindIn = input && typeof input === "object" ? (input as { kind?: unknown }).kind : undefined;
  if (kindIn !== old.kind) return { ok: false, error: "成品种类不能改" };
  const parsed = Schemas[old.kind].safeParse(input);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    const msg = first?.message && /[一-鿿]/.test(first.message) ? first.message : `内容格式不对（${first?.path.join(".") || "整体"}）`;
    return { ok: false, error: msg };
  }
  const v = parsed.data;

  switch (old.kind) {
    case "longform": {
      const a = mergeArticle(old.article, (v as z.infer<typeof Schemas.longform>).article);
      return typeof a === "string" ? { ok: false, error: a } : { ok: true, content: { kind: "longform", article: a } };
    }
    case "zhihu_article": {
      const n = v as z.infer<typeof Schemas.zhihu_article>;
      const a = mergeArticle(old.article, n.article);
      return typeof a === "string" ? { ok: false, error: a } : { ok: true, content: { kind: "zhihu_article", question: n.question, article: a } };
    }
    case "zhihu_idea":
      return { ok: true, content: { kind: "zhihu_idea", text: (v as z.infer<typeof Schemas.zhihu_idea>).text } };
    case "post": {
      const n = v as z.infer<typeof Schemas.post>;
      const next: Extract<DerivativeContent, { kind: "post" }> = { kind: "post", text: n.text };
      // 原来有的字段才保留；页面没传就沿用原来的
      if (old.title != null || n.title != null) next.title = n.title ?? old.title ?? "";
      if (old.tags != null || n.tags != null) next.tags = n.tags ?? old.tags ?? [];
      if (old.cover) next.cover = n.cover ?? old.cover;
      if (old.cards) {
        if (n.cards && n.cards.length !== old.cards.length) return { ok: false, error: "图卡张数变了：就地修改只能改图卡上的文字" };
        next.cards = n.cards ?? old.cards;
      }
      return { ok: true, content: next };
    }
    case "podcast": {
      const n = v as z.infer<typeof Schemas.podcast>;
      return { ok: true, content: { kind: "podcast", title: n.title, shownotes: n.shownotes, durationSec: old.durationSec } };
    }
    case "video_copy": {
      const n = v as z.infer<typeof Schemas.video_copy>;
      return { ok: true, content: { kind: "video_copy", title: n.title, desc: n.desc, tags: n.tags } };
    }
    default:
      return { ok: false, error: "这种成品不能就地改文字" };
  }
}
