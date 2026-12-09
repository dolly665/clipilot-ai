import type { ReactNode } from "react";
import type { SensitiveHit } from "@/domain/compliance";
import { REGION_LABEL, type Region } from "@/domain/types";
import { StatusDot } from "./ui/StatusDot";

export function Chip({ tone, children }: { tone?: "cn" | "os" | "ok" | "warn" | "bad" | "acc"; children: ReactNode }) {
  return <span className={`chip ${tone ?? ""}`}>{children}</span>;
}

export function RegionChips({ regions }: { regions: Region[] }) {
  return (
    <>
      {regions.map((r) => (
        <Chip key={r} tone={r}>{REGION_LABEL[r]}</Chip>
      ))}
    </>
  );
}

/** 旧接口，内部改用风格 D 的 StatusDot（进行到哪一步：圆点 + 文字） */
export function JobChip({ status }: { status: string }) {
  return <StatusDot entity="job" status={status} />;
}

export function SourceStatusChip({ status }: { status: string }) {
  return <StatusDot entity="source" status={status} />;
}

/** 把敏感词命中位置标出来 */
export function Highlighted({ text, hits }: { text: string; hits: SensitiveHit[] }) {
  if (!hits.length) return <>{text}</>;
  const out: ReactNode[] = [];
  let at = 0;
  hits.forEach((h, i) => {
    if (h.start < at) return;
    out.push(text.slice(at, h.start));
    out.push(<mark key={i}>{text.slice(h.start, h.end)}</mark>);
    at = h.end;
  });
  out.push(text.slice(at));
  return <>{out}</>;
}

export function Notice({ tone, icon, title, children }: { tone: "ok" | "warn" | "bad"; icon: string; title: string; children?: ReactNode }) {
  return (
    <div className={`notice ${tone}`}>
      <span>{icon}</span>
      <div>
        <b>{title}</b>
        {children && <p>{children}</p>}
      </div>
    </div>
  );
}
