"use client";

import { Fragment, useActionState, useRef, useState, type Ref } from "react";
import { Button } from "@/components/ui/Button";
import { StatusDot } from "@/components/ui/StatusDot";
import { savePrompt, type FormResult } from "../settings/actions";

/** 编辑框背后的镜像层：把 {{变量}} 标成浅青底，字本身透明，叠在 textarea 下面 */
function Mirror({ text, ref }: { text: string; ref: Ref<HTMLDivElement> }) {
  const parts = text.split(/(\{\{\w+\}\})/g);
  return (
    <div className="mirror" aria-hidden="true" ref={ref}>
      {parts.map((p, i) => (i % 2 ? <em key={i}>{p}</em> : <Fragment key={i}>{p}</Fragment>))}
      {"\n"}
    </div>
  );
}

export function PromptEditor({ name, body, isLatest, vars }: { name: string; body: string; isLatest: boolean; vars: string[] }) {
  const [state, action, pending] = useActionState<FormResult, FormData>(savePrompt.bind(null, name), {});
  const [text, setText] = useState(body);
  const ta = useRef<HTMLTextAreaElement>(null);
  const mirror = useRef<HTMLDivElement>(null);
  const dirty = text !== body;

  /** 把变量插到光标处 */
  const insert = (v: string) => {
    const el = ta.current;
    const token = `{{${v}}}`;
    if (!el) return setText((t) => t + token);
    const { selectionStart: a, selectionEnd: b } = el;
    const next = text.slice(0, a) + token + text.slice(b);
    setText(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(a + token.length, a + token.length);
    });
  };

  return (
    <form action={action} className="vstack">
      <div className="hl-editor">
        <Mirror text={text} ref={mirror} />
        <textarea ref={ta} name="body" spellCheck={false} value={text} onChange={(e) => setText(e.target.value)} onScroll={(e) => mirror.current && (mirror.current.scrollTop = e.currentTarget.scrollTop)} aria-label="提示词内容" />
      </div>
      <div>
        <div className="xs muted mb-xs">可用变量 · 点一下插到光标处（生成时由清清填进去，只能用这些）</div>
        <div className="vars">
          {vars.map((v) => (
            <button type="button" key={v} onClick={() => insert(v)}>{`{{${v}}}`}</button>
          ))}
        </div>
      </div>
      {!isLatest && <p className="xs muted">你在看旧版本。基于它改完保存，也会存成最新版本。</p>}
      {state.error && (
        <p className="formmsg bad" role="alert">
          {state.error}
        </p>
      )}
      <div className="ftools">
        {dirty && <StatusDot tone="wait">有改动，还没保存</StatusDot>}
        <span className="spacer" />
        {dirty && (
          <Button size="sm" variant="ghost" icon="undo" onClick={() => setText(body)} disabled={pending}>
            撤销修改
          </Button>
        )}
        <Button type="submit" size="sm" variant="primary" loading={pending} disabled={!dirty}>
          {pending ? "正在保存…" : "保存为新版本"}
        </Button>
      </div>
    </form>
  );
}
