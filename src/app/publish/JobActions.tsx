"use client";

import { useActionState, useState, useTransition } from "react";
import { Button } from "@/components/ui/Button";
import { markPublished, publishNow, retryJob, type PublishActionResult } from "./actions";

export function JobActions({ jobId, status, auto }: { jobId: string; status: string; auto: boolean }) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<PublishActionResult>({});
  const [manual, setManual] = useState(false);
  const [formState, formAction, formPending] = useActionState(markPublished, {});
  const run = (fn: (id: string) => Promise<PublishActionResult>) => start(async () => setResult(await fn(jobId)));
  const canManual = ["approved", "failed", "awaiting_click"].includes(status);
  const clicked = status === "awaiting_click";
  const shown = formState.error || formState.ok ? formState : result;

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6, alignItems: "flex-end" }}>
      <div className="hstack" style={{ justifyContent: "flex-end", flexWrap: "wrap" }}>
        {status === "approved" && auto && (
          <Button size="sm" icon="send" loading={pending} onClick={() => run(publishNow)}>{pending ? "正在发布…" : "立即发布"}</Button>
        )}
        {status === "failed" && (
          <Button size="sm" icon="undo" loading={pending} onClick={() => run(retryJob)}>{pending ? "正在重试…" : "重试"}</Button>
        )}
        {canManual && !manual && (
          <Button size="sm" variant={clicked ? "primary" : "secondary"} icon={clicked ? "check" : "hand"} onClick={() => setManual(true)}>
            {clicked ? "我已点发布" : "我已手动发布"}
          </Button>
        )}
      </div>
      {manual && (
        <form action={formAction} className="hstack" style={{ justifyContent: "flex-end", flexWrap: "wrap" }}>
          <input type="hidden" name="jobId" value={jobId} />
          <input name="url" className="input" aria-label="发布后的链接" placeholder="发布后的链接（可不填）" style={{ minWidth: 0, width: 220 }} />
          <Button type="submit" size="sm" variant="primary" loading={formPending}>{formPending ? "正在保存…" : "确认"}</Button>
          <Button size="sm" variant="ghost" onClick={() => setManual(false)}>取消</Button>
        </form>
      )}
      {shown.error && <span className="xs" role="alert" style={{ color: "var(--fail)" }}>{shown.error}</span>}
      {shown.ok && <span className="xs" role="status" style={{ color: "var(--pass)" }}>{shown.ok}</span>}
    </div>
  );
}
