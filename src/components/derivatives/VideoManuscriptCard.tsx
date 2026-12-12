"use client";

import type { DerivativeContent } from "@/domain/derivatives";
import { CardFooter, CardShell, Field, useDraft } from "./parts";
import type { DerivativeProps } from "./types";

export function VideoManuscriptCard({ d, source, words, onSave, onRegenerate }: DerivativeProps) {
  const draft = useDraft<Extract<DerivativeContent, { kind: "video_manuscript" }>>(d, onSave);
  const content = draft.value;
  function download(extension: "md" | "txt") {
    const text = extension === "md" ? `# ${source.title}\n\n源头 ID：${source.id}\n\n${content.text}\n` : `源头 ID：${source.id}\n\n${content.text}\n`;
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `视频底稿-${source.id}.${extension}`;
    anchor.click();
    URL.revokeObjectURL(url);
  }
  return (
    <CardShell title="视频底稿" icon="draft" footer={<CardFooter d={d} draft={draft} copyText={content.text} onRegenerate={onRegenerate} />}>
      <p className="xs muted">源头 ID：{source.id} · 原视频、原逐句稿保留不变</p>
      {content.warnings.map((warning, index) => <p key={index} className="notice">{warning}</p>)}
      <Field id={`manuscript-${d.id}`} label="底稿正文" value={content.text} words={words} editable={draft.editable} rows={16} onChange={(text) => draft.set({ ...content, text })} />
      <div className="hstack">
        <button type="button" className="btn sm" onClick={() => download("md")}>下载 .md</button>
        <button type="button" className="btn sm" onClick={() => download("txt")}>下载 .txt</button>
      </div>
    </CardShell>
  );
}
