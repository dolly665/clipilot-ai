import Link from "next/link";
import { ApproveButton } from "@/components/ApproveButton";
import { PageHead } from "@/components/PageHead";
import { Icon, RegionMark, ResultPill, StatusDot, buttonClass } from "@/components/ui/index";
import { isPlatformKey, METHOD_LABEL, PLATFORMS, type PlatformKey } from "@/domain/platforms";
import { CONTENT_TYPES } from "@/domain/types";
import { prisma } from "@/server/app";
import { defaultScheduleTime, readDraft } from "@/server/sources";

export const dynamic = "force-dynamic";

/** 审核：左边是这一条的发布去向和合规结果，底部操作栏一键批准；右边是待审列表（风格 D 的「一条一屏」） */
export default async function ReviewPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const pick = (await searchParams).id;
  const list = await prisma.source.findMany({
    where: { status: "review" },
    orderBy: { createdAt: "asc" },
    include: { jobs: true, derivatives: { select: { id: true } } },
  });

  if (list.length === 0)
    return (
      <>
        <PageHead title="审核" desc="生成好、等你过目的内容都在这里。" />
        <section className="card">
          <div className="empty">
            <b>都审完了</b>
            <p>新内容处理完会自动出现在这里。</p>
            <Link className={buttonClass("primary")} href="/new">
              <Icon name="plus" />
              上传新内容
            </Link>
          </div>
        </section>
      </>
    );

  const view = list.map((s) => {
    const jobs = s.jobs.filter((j) => isPlatformKey(j.platform));
    return {
      s,
      d: readDraft(s),
      go: jobs.filter((j) => j.status === "pending_review"),
      blocked: jobs.filter((j) => j.status === "compliance_blocked"),
    };
  });
  const cur = view.find((v) => v.s.id === pick) ?? view[0]!;
  const { s, d, go, blocked } = cur;
  const goKeys = go.map((j) => j.platform as PlatformKey);
  const hasCn = d.regions.includes("cn");

  return (
    <>
      <PageHead
        title="审核"
        desc="一条一屏：看清这一条会发到哪里、国内能不能发，再一键批准。没批准的不会发出去。"
        actions={<StatusDot tone="wait">{list.length} 条待审核</StatusDot>}
      />
      <div className="grid g-side">
        <section style={{ minWidth: 0 }}>
          <div className="card" style={{ marginBottom: 16 }}>
            <div className="card-b">
              <div className="hstack" style={{ marginBottom: 8, flexWrap: "wrap" }}>
                {d.regions.map((r) => <RegionMark key={r} region={r} />)}
                <span className="chip">{CONTENT_TYPES[d.type]}</span>
                <span className="chip">{d.topic}</span>
                <span className="mono xs muted">源头 {s.id.slice(-6)}</span>
              </div>
              <h2 style={{ margin: "4px 0 2px", fontSize: "var(--fs-h2, 20px)" }}>{d.title || s.originalName}</h2>
              <p className="xs muted" style={{ margin: 0 }}>
                {s.derivatives.length} 件成品 · {s.createdAt.toLocaleDateString("zh-CN")}
              </p>
            </div>
          </div>

          <section className="card" style={{ marginBottom: 16, overflow: "hidden" }}>
            <div className="card-h">
              <h2>
                <Icon name="send" />
                将发布到 {go.length} 个平台
              </h2>
              <div className="hstack">
                {blocked.length > 0 ? (
                  <>
                    <ResultPill kind="blocked" />
                    <span className="rs-lab">国内 {blocked.length} 个不发</span>
                  </>
                ) : hasCn ? (
                  <>
                    <ResultPill kind="pass" />
                    <span className="rs-lab">国内合规</span>
                  </>
                ) : (
                  <StatusDot tone="idle">仅海外，没跑国内检查</StatusDot>
                )}
              </div>
            </div>
            <div className="rows">
              {go.length === 0 && (
                <div className="row">
                  <div className="t">
                    <b>没有可以发的平台</b>
                    <span>到详情页调整发布去向。</span>
                  </div>
                </div>
              )}
              {[...go, ...blocked].map((j) => {
                const p = PLATFORMS[j.platform as PlatformKey];
                return (
                  <div className="row" key={j.id}>
                    <div className="t">
                      <b>
                        {p.name} <RegionMark region={p.region} />
                      </b>
                      <span>{j.status === "compliance_blocked" ? j.blockReason || "国内合规检查没过" : METHOD_LABEL[p.method]}</span>
                    </div>
                    <StatusDot entity="job" status={j.status} />
                  </div>
                );
              })}
            </div>
          </section>

          <div className="actionbar">
            <span className="xs muted">
              批准后发 {go.length} 个平台{blocked.length ? ` · 国内 ${blocked.length} 个不发` : ""} · 默认今晚 20:00
            </span>
            <span className="hstack" style={{ flexWrap: "wrap" }}>
              <Link className={buttonClass("secondary")} href={`/library/${s.id}`}>
                逐项查看成品
                <Icon name="chev" size="sm" />
              </Link>
              <ApproveButton id={s.id} title={d.title} platforms={goKeys} defaultAt={defaultScheduleTime().toISOString()} />
            </span>
          </div>
        </section>

        <aside className="card" aria-label="待审核列表" style={{ overflow: "hidden" }}>
          <div className="card-h">
            <h2>
              <Icon name="review" />
              待审核
            </h2>
            <span className="count warn">{list.length}</span>
          </div>
          <div className="rows">
            {view.map((v) => {
              const on = v.s.id === s.id;
              return (
                <Link
                  key={v.s.id}
                  href={`/review?id=${v.s.id}`}
                  className="row click"
                  aria-current={on ? "true" : undefined}
                  style={on ? { background: "var(--accent-wash)" } : undefined}
                >
                  <div className="t">
                    <b>{v.d.title || v.s.originalName}</b>
                    <span>
                      {CONTENT_TYPES[v.d.type]} · {v.d.topic} · 发 {v.go.length} 个平台
                      {v.blocked.length ? ` · 拦 ${v.blocked.length}` : ""}
                    </span>
                  </div>
                  {on ? <span className="xs muted">正在看</span> : <Icon name="chev" size="sm" />}
                </Link>
              );
            })}
          </div>
        </aside>
      </div>
    </>
  );
}
