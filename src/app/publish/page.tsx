import Link from "next/link";
import { PageHead } from "@/components/PageHead";
import { Icon, RegionMark, StatusDot, buttonClass, type IconName } from "@/components/ui/index";
import { blockReasonText } from "@/domain/compliance";
import { isPlatformKey, METHOD_LABEL, PLATFORMS } from "@/domain/platforms";
import { prisma } from "@/server/app";
import { publishRunner } from "@/server/publish/runner";
import { readDraft } from "@/server/sources";
import { JobActions } from "./JobActions";

export const dynamic = "force-dynamic";

/** 风格 D：最急的在最上面；已发布和合规拦截折叠起来 */
const GROUPS: { key: string; title: string; icon: IconName; statuses: string[]; urgent?: "bad" | "warn"; fold?: boolean }[] = [
  { key: "failed", title: "出错", icon: "alert", statuses: ["failed"], urgent: "bad" },
  { key: "click", title: "待你点发布", icon: "hand", statuses: ["awaiting_click"], urgent: "warn" },
  { key: "uploading", title: "上传中", icon: "upload", statuses: ["uploading"] },
  { key: "queued", title: "排队", icon: "clock", statuses: ["queued"] },
  { key: "approved", title: "已批准 · 等到点", icon: "checkc", statuses: ["approved"] },
  { key: "published", title: "已发布 · 最近 50 条", icon: "check", statuses: ["published"], fold: true },
  { key: "blocked", title: "合规拦截 · 不会发布", icon: "lock", statuses: ["compliance_blocked"], fold: true },
];

const fmt = (d: Date | null) => (d ? d.toLocaleString("zh-CN", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }) : "未排期");

export default async function PublishPage() {
  const runner = publishRunner(prisma);
  const ready = await runner.readyPlatforms();
  const jobs = await prisma.publishJob.findMany({
    where: { status: { in: GROUPS.flatMap((g) => g.statuses) } },
    include: { source: true },
    orderBy: [{ scheduledAt: "asc" }, { createdAt: "asc" }],
  });
  const live = jobs.filter((j) => j.status !== "compliance_blocked");

  return (
    <>
      <PageHead
        title="发布中心"
        desc="批准之后的每一个平台任务。自动的不用管，琥珀圆点的要你点一下；任何一个卡住，都可以「我已手动发布」。没有你的批准，任何内容都不会发出去。"
      />
      {live.length === 0 ? (
        <section className="card">
          <div className="empty">
            <b>还没有批准的内容</b>
            <p>在审核页批准之后，每个平台的发布任务会出现在这里。</p>
            <Link className={buttonClass("primary")} href="/review">去审核</Link>
          </div>
        </section>
      ) : null}
      {GROUPS.map((g) => {
        let list = jobs.filter((j) => g.statuses.includes(j.status));
        if (g.key === "published") list = list.reverse().slice(0, 50);
        if (list.length === 0) return null;
        const count = <span className={`count${g.urgent ? ` ${g.urgent}` : ""}`}>{list.length}</span>;
        const rows = list.map((j) => {
          const p = isPlatformKey(j.platform) ? PLATFORMS[j.platform] : null;
          const auto = ready.has(j.platform);
          const manualOnly = j.status === "approved" && !auto;
          const sub = [p ? METHOD_LABEL[p.method] : null, j.status === "compliance_blocked" ? null : `排期 ${fmt(j.scheduledAt)}`].filter(Boolean).join(" · ");
          const reason = j.status === "compliance_blocked" ? blockReasonText(j.blockReason, readDraft(j.source).topic) : j.error;
          return (
            <div className="job" key={j.id}>
              <div className="pname">
                <span className="hstack">
                  <span>{p?.name ?? j.platform}</span>
                  {p && <RegionMark region={p.region} />}
                </span>
                {manualOnly ? <StatusDot tone="wait">{runner.hasConnector(j.platform) ? "账号未连接，等你手动发" : "等你手动发"}</StatusDot> : <StatusDot entity="job" status={j.status} />}
              </div>
              <div className="what">
                <Link href={`/library/${j.sourceId}`}>{readDraft(j.source).title || j.source.originalName}</Link>
                <span>{sub}</span>
                {j.url && (
                  <a href={j.url} target="_blank" rel="noreferrer" className="xs" style={{ wordBreak: "break-all" }}>
                    {j.url}
                  </a>
                )}
                {reason &&
                  (j.status === "failed" ? (
                    <div className="reason">
                      <Icon name="alert" size="sm" />
                      {reason}
                    </div>
                  ) : (
                    <span>{reason}</span>
                  ))}
              </div>
              <div className="acts">{j.status !== "compliance_blocked" && <JobActions jobId={j.id} status={j.status} auto={auto} />}</div>
            </div>
          );
        });
        if (g.fold)
          return (
            <details className="fold card" key={g.key} style={{ marginBottom: 12, overflow: "hidden" }}>
              <summary className="sumpad">
                <Icon name="chev" className="chev" />
                <Icon name={g.icon} size="sm" />
                {g.title}
                <span className="spacer" />
                {count}
              </summary>
              {rows}
            </details>
          );
        return (
          <section className="card" key={g.key} style={{ marginBottom: 12, overflow: "hidden" }}>
            <div className="grp-h">
              <Icon name={g.icon} size="sm" />
              {g.title}
              {count}
            </div>
            {rows}
          </section>
        );
      })}
      <p className="xs muted" style={{ marginTop: 8 }}>
        「待你点发布」：清清在你电脑上打开已登录的浏览器，把内容都填好；你看一眼，在平台上点发布，再回来点「我已点发布」。
      </p>
    </>
  );
}
