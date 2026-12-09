"use client";

import { Highlighted } from "@/components/ui";
import { RegionMark } from "@/components/ui/RegionMark";
import { WechatCopy } from "@/components/WechatCopy";
import { scanSensitive } from "@/domain/compliance";
import { derivativeCopyText, type DerivativeContent } from "@/domain/derivatives";
import type { Article, ArticleBlock } from "@/domain/longform";
import { CardFooter, CardShell, Field, useDraft } from "./parts";
import type { DerivativeProps } from "./types";

type Of<K extends DerivativeContent["kind"]> = Extract<DerivativeContent, { kind: K }>;

/** 只读的排版长文：标题、导语、小标题、金句、段落，敏感词标出来 */
export function ArticleView({ article, title, words = [] }: { article: Article; title?: string; words?: readonly string[] }) {
  const hl = (t: string) => <Highlighted text={t} hits={scanSensitive(t, words)} />;
  return (
    <div className="article">
      <h3>{hl(title ?? article.title)}</h3>
      {article.lead && <p className="lead">{hl(article.lead)}</p>}
      {article.blocks.map((b, i) =>
        b.type === "heading" ? <h4 key={i}>{hl(b.text)}</h4> : b.type === "quote" ? <blockquote key={i}>{hl(b.text)}</blockquote> : <p key={i}>{hl(b.text)}</p>,
      )}
    </div>
  );
}

/** 一整段纯文字（底稿、原文、转录稿），保留换行，敏感词标出来 */
export function TextDoc({ text, words = [] }: { text: string; words?: readonly string[] }) {
  return (
    <div className="article plain">
      <Highlighted text={text} hits={scanSensitive(text, words)} />
    </div>
  );
}

const BLOCK_LABEL: Record<ArticleBlock["type"], string> = { heading: "小标题", quote: "金句", paragraph: "段落" };

/** 就地改长文：标题、导语、每一块一个输入框（不能增删块，结构保持排版时的样子） */
function ArticleEditor({ id, article, title, words, onChange, onTitle }: { id: string; article: Article; title?: { label: string; value: string }; words?: readonly string[]; onChange: (a: Article) => void; onTitle?: (v: string) => void }) {
  return (
    <div className="vstack">
      {title && onTitle ? (
        <Field id={`f-${id}-t`} label={title.label} value={title.value} words={words} editable big count onChange={onTitle} />
      ) : (
        <Field id={`f-${id}-t`} label="标题" value={article.title} words={words} editable big count onChange={(v) => onChange({ ...article, title: v })} />
      )}
      <Field id={`f-${id}-lead`} label="导语" value={article.lead} words={words} editable rows={2} onChange={(v) => onChange({ ...article, lead: v })} />
      {article.blocks.map((b, i) => (
        <Field
          key={i}
          id={`f-${id}-b${i}`}
          label={BLOCK_LABEL[b.type]}
          value={b.text}
          words={words}
          editable
          rows={b.type === "paragraph" ? 4 : 1}
          onChange={(v) => onChange({ ...article, blocks: article.blocks.map((x, k) => (k === i ? { ...x, text: v } : x)) })}
        />
      ))}
    </div>
  );
}

/** 公众号长文（kind = longform）：排版预览 + 选主题复制富文本 */
export function LongformCard({ d, words, onSave, onRegenerate }: DerivativeProps) {
  const draft = useDraft<Of<"longform">>(d, onSave);
  const c = draft.value;
  return (
    <CardShell
      title={
        <>
          <b>公众号长文</b>
          <RegionMark region="cn" />
        </>
      }
      aside={!draft.dirty && <WechatCopy article={c.article} />}
      footer={<CardFooter d={d} draft={draft} copyText={derivativeCopyText(c)} onRegenerate={onRegenerate} />}
    >
      <p className="xs muted">标题「{c.article.title}」单独填进公众号的标题栏；「复制富文本」复制的是正文，按选的排版主题带好样式，粘进编辑器格式不乱。</p>
      {draft.editable ? (
        <ArticleEditor id={d.id} article={c.article} words={words} onChange={(a) => draft.set({ ...c, article: a })} />
      ) : (
        <ArticleView article={c.article} words={words} />
      )}
    </CardShell>
  );
}

/** 知乎文章（kind = zhihu_article）：问题式标题 + 正文 */
export function ZhihuArticleCard({ d, words, onSave, onRegenerate }: DerivativeProps) {
  const draft = useDraft<Of<"zhihu_article">>(d, onSave);
  const c = draft.value;
  return (
    <CardShell
      title={
        <>
          <b>知乎文章 · 问题式标题</b>
          <RegionMark region="cn" />
        </>
      }
      footer={<CardFooter d={d} draft={draft} copyText={derivativeCopyText(c)} onRegenerate={onRegenerate} />}
    >
      {draft.editable ? (
        <ArticleEditor
          id={d.id}
          article={c.article}
          title={{ label: "问题式标题", value: c.question }}
          words={words}
          onTitle={(v) => draft.set({ ...c, question: v })}
          onChange={(a) => draft.set({ ...c, article: a })}
        />
      ) : (
        <ArticleView article={c.article} title={c.question} words={words} />
      )}
    </CardShell>
  );
}
