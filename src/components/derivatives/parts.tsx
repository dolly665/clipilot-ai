"use client";

import { useState, useTransition, type ReactNode } from "react";
import { Highlighted } from "@/components/ui";
import { Button } from "@/components/ui/Button";
import { DecisionChip } from "@/components/ui/DecisionChip";
import { Icon, type IconName } from "@/components/ui/icons";
import { RegionMark } from "@/components/ui/RegionMark";
import { ResultPill } from "@/components/ui/ResultPill";
import { scanSensitive } from "@/domain/compliance";
import type { DerivativeContent } from "@/domain/derivatives";
import { isPlatformKey, PLATFORMS } from "@/domain/platforms";
import type { DerivativeData, DerivativeProps } from "./types";

/* ---------- 草稿：就地改的本地状态 ---------- */

export type Draft<C extends DerivativeContent> = {
  /** 正在显示 / 编辑的内容（没改过就是原内容） */
  value: C;
  set: (next: C) => void;
  dirty: boolean;
  editable: boolean;
  saving: boolean;
  error: string | null;
  /** 刚保存成功 */
  saved: boolean;
  save: () => void;
  reset: () => void;
};

/** 成品内容的本地草稿。给了 onSave 才能改；服务端内容变了（比如重新生成）草稿跟着换掉。 */
export function useDraft<C extends DerivativeContent>(d: DerivativeData, onSave: DerivativeProps["onSave"]): Draft<C> {
  const base = d.content as C;
  const baseKey = JSON.stringify(base);
  const [seen, setSeen] = useState(baseKey);
  const [value, setValue] = useState<C>(base);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const [saving, start] = useTransition();
  if (seen !== baseKey) {
    setSeen(baseKey);
    setValue(base);
  }
  const dirty = JSON.stringify(value) !== baseKey;
  return {
    value,
    set: (next) => {
      setValue(next);
      setSaved(false);
      setError(null);
    },
    dirty,
    editable: !!onSave,
    saving,
    error,
    saved,
    save: () =>
      start(async () => {
        if (!onSave) return;
        const r = await onSave(d.id, value);
        setError(r.error ?? null);
        setSaved(!r.error);
      }),
    reset: () => {
      setValue(base);
      setError(null);
    },
  };
}

/* ---------- 字段：只读时是带高亮的文字块，可改时是输入框 ---------- */

export function Field({
  label,
  value,
  words = [],
  editable = false,
  onChange,
  rows = 1,
  limit,
  count = false,
  big = false,
  id,
}: {
  label: ReactNode;
  value: string;
  words?: readonly string[];
  editable?: boolean;
  onChange?: (v: string) => void;
  /** 1 = 单行输入框，> 1 = 多行 */
  rows?: number;
  /** 平台字数上限，超了标红 */
  limit?: number;
  /** 显示字数 */
  count?: boolean;
  /** 主标题：字大一点、加粗 */
  big?: boolean;
  id?: string;
}) {
  const n = [...value].length;
  const over = limit != null && n > limit;
  const hits = scanSensitive(value, words);
  const fid = id ?? undefined;
  return (
    <div className="cfield">
      <div className="lab">
        {editable && fid ? <label htmlFor={fid}>{label}</label> : <span>{label}</span>}
        {(count || limit != null) && (
          <span className={`cnt${over ? " over" : ""}`}>
            {n}
            {limit != null ? ` / ${limit}` : ""} 字
          </span>
        )}
      </div>
      {editable ? (
        <>
          {rows > 1 ? (
            <textarea id={fid} className={`edit${over ? " over" : ""}`} rows={rows} value={value} onChange={(e) => onChange?.(e.target.value)} />
          ) : (
            <input id={fid} className={`edit${over ? " over" : ""}${big ? " title" : ""}`} value={value} onChange={(e) => onChange?.(e.target.value)} />
          )}
          <div className="hlview" aria-live="polite">
            {hits.length > 0 && (
              <>
                <Icon name="lock" size="sm" />
                命中词库：
                {[...new Set(hits.map((h) => h.word))].map((w) => (
                  <mark key={w}>{w}</mark>
                ))}
              </>
            )}
          </div>
        </>
      ) : (
        <div className="val">
          <Highlighted text={value} hits={hits} />
        </div>
      )}
    </div>
  );
}

/** 「#标签 #标签」↔ 字符串数组 */
export const tagsToText = (tags: readonly string[] | undefined) => (tags ?? []).map((t) => `#${t}`).join(" ");
export const textToTags = (s: string) =>
  s
    .split(/[\s,，、]+/)
    .map((t) => t.replace(/^#+/, "").trim())
    .filter(Boolean);

/* ---------- 卡片外壳 ---------- */

/** 平台名 + 区域标记（国内实心点 / 海外空心圈） */
export function PlatformName({ platform }: { platform: string | null }) {
  if (!platform || !isPlatformKey(platform)) return null;
  const p = PLATFORMS[platform];
  return (
    <>
      <b>{p.name}</b>
      <RegionMark region={p.region} />
    </>
  );
}

/** 成品卡片：标题行 / 内容 / 底部（模板版本、合规结果、操作按钮） */
export function CardShell({ title, icon, aside, children, footer, id }: { title: ReactNode; icon?: IconName; aside?: ReactNode; children: ReactNode; footer?: ReactNode; id?: string }) {
  return (
    <article className="copycard" id={id}>
      <header>
        {icon && <Icon name={icon} />}
        {typeof title === "string" ? <b>{title}</b> : title}
        <span className="spacer" />
        {aside}
      </header>
      <div className="body">{children}</div>
      {footer && <footer>{footer}</footer>}
    </article>
  );
}

/** 模板版本 + 合规检查结果（自动结果用药丸） */
export function TemplateMeta({ d }: { d: DerivativeData }) {
  return (
    <span className="hstack xs muted">
      {d.templateKey && (
        <span>
          模板 {d.templateKey} <span className="idtag">v{d.templateVersion}</span>
        </span>
      )}
      {d.hitCount > 0 && (
        <>
          <ResultPill kind="person" count={d.hitCount} unit=" 处" />
          <span className="rs-lab">命中敏感词</span>
        </>
      )}
    </span>
  );
}

/** 复制按钮（复制当前显示的文字，改过的就复制改过的） */
export function CopyText({ text, label = "复制" }: { text: string; label?: string }) {
  const [done, setDone] = useState<"ok" | "fail" | null>(null);
  return (
    <Button
      size="sm"
      icon="copy"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setDone("ok");
        } catch {
          setDone("fail");
        }
        setTimeout(() => setDone(null), 1600);
      }}
    >
      {done === "ok" ? "已复制" : done === "fail" ? "复制失败" : label}
    </Button>
  );
}

/** 重新生成：带加载和出错状态 */
export function RegenerateAction({ d, onRegenerate }: { d: DerivativeData; onRegenerate: NonNullable<DerivativeProps["onRegenerate"]> }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      {error && (
        <span className="err" role="alert">
          {error}
        </span>
      )}
      <Button size="sm" loading={pending} onClick={() => start(async () => setError((await onRegenerate(d.id)).error ?? null))}>
        {pending ? "正在重新生成…" : "重新生成"}
      </Button>
    </>
  );
}

/** 卡片底部：左边模板和合规，右边操作（重新生成、下载、复制；改过时出现保存和撤销） */
export function CardFooter({
  d,
  draft,
  copyText,
  onRegenerate,
  download = true,
  extra,
}: {
  d: DerivativeData;
  draft?: Omit<Draft<DerivativeContent>, "value" | "set">;
  copyText?: string;
  onRegenerate?: DerivativeProps["onRegenerate"];
  download?: boolean;
  extra?: ReactNode;
}) {
  return (
    <>
      <TemplateMeta d={d} />
      <span className="acts">
        {draft?.error && (
          <span className="err" role="alert">
            {draft.error}
          </span>
        )}
        {draft?.saved && !draft.dirty && <DecisionChip kind="edited" when="已保存" />}
        {draft?.dirty ? (
          <>
            <Button size="sm" variant="ghost" icon="undo" onClick={draft.reset} disabled={draft.saving}>
              撤销修改
            </Button>
            <Button size="sm" variant="primary" loading={draft.saving} onClick={draft.save}>
              {draft.saving ? "正在保存…" : "保存修改"}
            </Button>
          </>
        ) : (
          <>
            {onRegenerate && <RegenerateAction d={d} onRegenerate={onRegenerate} />}
            {download && (
              <a className="btn sm" href={`/api/derivatives/${d.id}/download`}>
                <Icon name="down" />
                下载
              </a>
            )}
            {copyText != null && <CopyText text={copyText} />}
            {extra}
          </>
        )}
      </span>
    </>
  );
}
