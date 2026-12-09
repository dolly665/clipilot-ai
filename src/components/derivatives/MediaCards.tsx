"use client";

import { CoverMaker } from "@/components/CoverMaker";
import { Icon } from "@/components/ui/icons";
import type { DerivativeContent } from "@/domain/derivatives";
import { formatTime } from "@/domain/transcript";
import { CardFooter, CardShell, Field, useDraft } from "./parts";
import type { DerivativeProps } from "./types";

type Of<K extends DerivativeContent["kind"]> = Extract<DerivativeContent, { kind: K }>;

/** 这条成片给哪些平台用 */
function videoUse(c: Of<"video">, sourceKind: string): string {
  if (sourceKind === "audio") return "照片 + 声波 + 字幕，B站、视频号、YouTube 都用这个";
  if (c.variant === "burned") return c.orient === "v" ? "抖音、小红书、视频号、Shorts 用这个" : "视频号用这个";
  return c.orient === "h" ? "B站、YouTube 用这个，另外上传下面的字幕文件" : "原画面，备用";
}

/** 粗剪成片（kind = video）：播放器 + 用在哪 + 下载 */
export function VideoClipCard({ d, source }: DerivativeProps) {
  const c = d.content as Of<"video">;
  const title = source.kind === "audio" ? "配画面的视频" : c.variant === "burned" ? "成片 · 字幕烧进画面" : "成片 · 无字幕";
  return (
    <CardShell
      title={title}
      icon="video"
      aside={<span className="mono xs muted">{formatTime(c.durationSec)} · {c.orient === "v" ? "竖屏 9:16" : "横屏 16:9"}</span>}
      footer={
        <>
          <span className="xs muted">{videoUse(c, source.kind)}</span>
          <span className="acts">
            <a className="btn sm" href={`/api/derivatives/${d.id}/file?download=1`}>
              <Icon name="down" />
              下载视频
            </a>
          </span>
        </>
      }
    >
      <video controls preload="metadata" src={`/api/derivatives/${d.id}/file`} />
    </CardShell>
  );
}

/** 字幕文件 SRT */
export function SubtitleCard({ d }: DerivativeProps) {
  const c = d.content as Of<"subtitle">;
  return (
    <CardShell
      title="字幕文件 SRT"
      icon="list"
      aside={<span className="xs muted">{c.cues} 条</span>}
      footer={
        <span className="acts">
          <a className="btn sm" href={`/api/derivatives/${d.id}/file?download=1`}>
            <Icon name="down" />
            下载字幕
          </a>
        </span>
      }
    >
      <p className="xs muted">B站、YouTube 上传无字幕成片时，把这个文件一起传上去。</p>
    </CardShell>
  );
}

/** 封面：选一帧、改标题、下载；没锁定时可以「设为发布封面」 */
export function CoverCard({ d, source, locked }: DerivativeProps) {
  const c = d.content as Of<"cover">;
  return (
    <CardShell title="封面" icon="img" aside={<span className="xs muted">选一帧、改标题，再下载</span>}>
      <CoverMaker derivativeId={d.id} frames={c.frames.length} title={c.title} orient={c.orient} name={`${source.title}-封面`} saved={!!c.png} editable={!locked} />
    </CardShell>
  );
}

/** 播客：音频 + 节目说明（可就地改） */
export function PodcastCard({ d, words, onSave, onRegenerate }: DerivativeProps) {
  const draft = useDraft<Of<"podcast">>(d, onSave);
  const c = draft.value;
  return (
    <CardShell
      title="播客"
      icon="wave"
      aside={<span className="mono xs muted">{formatTime(c.durationSec)} · 小宇宙、喜马拉雅共用</span>}
      footer={<CardFooter d={d} draft={draft} copyText={c.shownotes} onRegenerate={onRegenerate} />}
    >
      <audio controls preload="metadata" src={`/api/derivatives/${d.id}/file`} />
      <div className="hstack">
        <a className="btn sm" href={`/api/derivatives/${d.id}/file?download=1`}>
          <Icon name="down" />
          下载音频
        </a>
      </div>
      <Field id={`f-${d.id}-notes`} label="节目说明" value={c.shownotes} words={words} editable={draft.editable} rows={7} onChange={(v) => draft.set({ ...c, shownotes: v })} />
    </CardShell>
  );
}
