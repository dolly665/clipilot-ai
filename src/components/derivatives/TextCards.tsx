"use client";

import { CardDeck } from "@/components/CardDeck";
import { RegionMark } from "@/components/ui/RegionMark";
import { accountName } from "@/domain/brand";
import { derivativeCopyText, type DerivativeContent } from "@/domain/derivatives";
import { isPlatformKey, METHOD_LABEL, PLATFORMS } from "@/domain/platforms";
import { CardFooter, CardShell, Field, PlatformName, tagsToText, textToTags, useDraft } from "./parts";
import type { DerivativeProps } from "./types";
import { VIDEO_DESC_LIMIT } from "@/domain/video-copy";

type Of<K extends DerivativeContent["kind"]> = Extract<DerivativeContent, { kind: K }>;

/** 各视频平台的标题、简介、标签（kind = video_copy） */
export function VideoCopyCard({ d, words, onSave, onRegenerate }: DerivativeProps) {
  const draft = useDraft<Of<"video_copy">>(d, onSave);
  const c = draft.value;
  const p = d.platform && isPlatformKey(d.platform) ? PLATFORMS[d.platform] : null;
  const f = (k: string) => `f-${d.id}-${k}`;
  return (
    <CardShell
      title={<PlatformName platform={d.platform} />}
      aside={p && <span className="xs muted">{METHOD_LABEL[p.method]}</span>}
      footer={<CardFooter d={d} draft={draft} copyText={derivativeCopyText(c)} onRegenerate={onRegenerate} />}
    >
      {c.titles && (
        <fieldset className="cfield" disabled={!draft.editable || draft.saving}>
          <legend>候选标题 · 保存后同步到各平台及封面</legend>
          {c.titles.map((title, index) => (
            <label key={`${index}-${title}`} className="row tight">
              <input type="radio" name={`title-${d.id}`} checked={c.title === title} onChange={() => draft.set({ ...c, title })} />
              <span>{title}{index === c.recommended ? " · 推荐" : ""}</span>
            </label>
          ))}
        </fieldset>
      )}
      <Field id={f("title")} label="标题" value={c.title} words={words} editable={draft.editable} limit={20} count onChange={(v) => draft.set({ ...c, title: v })} />
      {(c.desc || draft.editable) && (
        <Field id={f("desc")} label="简介" value={c.desc} words={words} editable={draft.editable} limit={VIDEO_DESC_LIMIT[d.platform ?? ""]} rows={6} onChange={(v) => draft.set({ ...c, desc: v })} />
      )}
      {(c.tags.length > 0 || draft.editable) && (
        <Field id={f("tags")} label="标签" value={tagsToText(c.tags)} words={words} editable={draft.editable} onChange={(v) => draft.set({ ...c, tags: textToTags(v) })} />
      )}
      {c.tagGroups && (
        <fieldset className="cfield" disabled={!draft.editable || draft.saving}>
          <legend>分层标签 · 可多选</legend>
          {([ ["broad", "大类"], ["category", "品类"], ["niche", "细分"] ] as const).map(([key, label]) => (
            <div key={key} className="cfield">
              <span className="xs muted">{label}</span>
              <div className="hstack" style={{ flexWrap: "wrap" }}>
                {c.tagGroups![key].map((tag) => (
                  <label key={tag} className="opt">
                    <input type="checkbox" checked={c.tags.includes(tag)} onChange={(event) => draft.set({ ...c, tags: event.target.checked ? [...new Set([...c.tags, tag])] : c.tags.filter((value) => value !== tag) })} />
                    {tag}
                  </label>
                ))}
              </div>
            </div>
          ))}
        </fieldset>
      )}
      {(d.platform === "dy" || d.platform === "xhs") && (
        <details className="fold">
          <summary>手机预览 · {d.platform === "dy" ? "抖音" : "小红书"}</summary>
          <div style={{ maxWidth: 300, aspectRatio: "9 / 16", margin: "16px auto", padding: 20, borderRadius: 24, border: "1px solid var(--line)", background: "var(--surface)", display: "flex", flexDirection: "column", justifyContent: d.platform === "dy" ? "flex-end" : "flex-start", overflow: "auto" }}>
            <span className="xs muted">{d.platform === "dy" ? "视频描述预览" : "视频笔记预览"}</span>
            <b>{c.title}</b>
            <p style={{ whiteSpace: "pre-wrap" }}>{c.desc}</p>
            <p className="accent">{tagsToText(c.tags)}</p>
          </div>
        </details>
      )}
    </CardShell>
  );
}

/** 短帖（kind = post）：标题、正文、话题；小红书图文和公众号贴图带 3:4 图卡 */
export function PostCard({ d, source, words, onSave, onRegenerate }: DerivativeProps) {
  const draft = useDraft<Of<"post">>(d, onSave);
  const c = draft.value;
  const pk = d.platform && isPlatformKey(d.platform) ? d.platform : null;
  const f = (k: string) => `f-${d.id}-${k}`;
  const deck = (pk === "xhsn" || pk === "gzhp") && c.cover && c.cards && c.cards.length > 0;
  return (
    <CardShell
      title={<PlatformName platform={d.platform} />}
      footer={<CardFooter d={d} draft={draft} copyText={derivativeCopyText(c)} onRegenerate={onRegenerate} />}
    >
      {(c.title || (draft.editable && c.title != null)) && (
        <Field id={f("title")} label="标题" value={c.title ?? ""} words={words} editable={draft.editable} onChange={(v) => draft.set({ ...c, title: v })} />
      )}
      <Field id={f("text")} label="正文" value={c.text} words={words} editable={draft.editable} rows={6} count onChange={(v) => draft.set({ ...c, text: v })} />
      {(c.tags?.length || (draft.editable && c.tags)) ? (
        <Field id={f("tags")} label="话题" value={tagsToText(c.tags)} words={words} editable={draft.editable} onChange={(v) => draft.set({ ...c, tags: textToTags(v) })} />
      ) : null}
      {deck && pk && (
        <div className="cfield">
          <div className="lab">
            <span>图卡</span>
          </div>
          <CardDeck deck={{ cover: c.cover!, cards: c.cards! }} platform={pk} name={`${source.title}-${PLATFORMS[pk].name}`} signature={accountName(PLATFORMS[pk].region)} />
        </div>
      )}
    </CardShell>
  );
}

/** 知乎想法（kind = zhihu_idea） */
export function ZhihuIdeaCard({ d, words, onSave, onRegenerate }: DerivativeProps) {
  const draft = useDraft<Of<"zhihu_idea">>(d, onSave);
  const c = draft.value;
  return (
    <CardShell
      title={
        <>
          <b>知乎想法</b>
          <RegionMark region="cn" />
        </>
      }
      footer={<CardFooter d={d} draft={draft} copyText={c.text} onRegenerate={onRegenerate} />}
    >
      <Field id={`f-${d.id}-idea`} label="想法" value={c.text} words={words} editable={draft.editable} rows={5} count onChange={(v) => draft.set({ ...c, text: v })} />
    </CardShell>
  );
}
