"use client";

import { CardDeck } from "@/components/CardDeck";
import { RegionMark } from "@/components/ui/RegionMark";
import { accountName } from "@/domain/brand";
import { derivativeCopyText, type DerivativeContent } from "@/domain/derivatives";
import { isPlatformKey, METHOD_LABEL, PLATFORMS } from "@/domain/platforms";
import { CardFooter, CardShell, Field, PlatformName, tagsToText, textToTags, useDraft } from "./parts";
import type { DerivativeProps } from "./types";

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
      <Field id={f("title")} label="标题" value={c.title} words={words} editable={draft.editable} count onChange={(v) => draft.set({ ...c, title: v })} />
      {(c.desc || draft.editable) && (
        <Field id={f("desc")} label="简介" value={c.desc} words={words} editable={draft.editable} rows={6} onChange={(v) => draft.set({ ...c, desc: v })} />
      )}
      {(c.tags.length > 0 || draft.editable) && (
        <Field id={f("tags")} label="标签" value={tagsToText(c.tags)} words={words} editable={draft.editable} onChange={(v) => draft.set({ ...c, tags: textToTags(v) })} />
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
          <CardDeck deck={{ cover: c.cover!, cards: c.cards! }} platform={pk} name={`${source.title}-${PLATFORMS[pk].name}`} signature={accountName(PLATFORMS[pk].region)} saveTo={pk === "xhsn" && draft.editable && !draft.dirty ? d.id : undefined} />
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
