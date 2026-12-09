import Link from "next/link";
import { regenerate, updateDerivative } from "@/app/actions";
import { ApproveButton } from "@/components/ApproveButton";
import { PageHead } from "@/components/PageHead";
import { DerivativeSection, SECTION_META, sectionsFor, toDerivativeList, type SourceInfo } from "@/components/derivatives";
import { Icon, RegionMark, ResultPill, StatusDot, buttonClass } from "@/components/ui/index";
import { blockReasonText } from "@/domain/compliance";
import { isPlatformKey, METHOD_LABEL, PLATFORMS, type PlatformKey } from "@/domain/platforms";
import type { DerivativeContent } from "@/domain/derivatives";
import { CONTENT_TYPES, type SourceKind } from "@/domain/types";
import { prisma } from "@/server/app";
import { defaultScheduleTime, readDraft } from "@/server/sources";

export const dynamic = "force-dynamic";

/**
 * 审核（风格 D「一条一屏」）：左边待审列表，右边这一条的去向、合规结果和全部成品竖着排开，
 * 底部浮动操作栏一键批准。改文字要等后端的 updateDerivative，现在先只读 + 重新生成。
 */
export default async function ReviewPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const pick = (await searchParams).id;
  const list = await prisma.source.findMany({
    where: { status: "review" },
    orderBy: { createdAt: "asc" },
    include: { jobs: true },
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
  const hasCn = d.regions.includes("cn");

  const ders = toDerivativeList(await prisma.derivative.findMany({ where: { sourceId: s.id }, orderBy: { createdAt: "asc" } }));
  const sections = sectionsFor(s.kind as SourceKind, ders);
  const info: SourceInfo = { id: s.id, kind: s.kind as SourceKind, title: d.title };
  const words = (await prisma.sensitiveWord.findMany()).map((w) => w.word);
  const sourceId = s.id;

  async function regen(derivativeId: string) {
    "use server";
    return regenerate(derivativeId, sourceId);
  }

  async function save(derivativeId: string, content: DerivativeContent) {
    "use server";
    return updateDerivative(derivativeId, content);
  }

  const compliance =
    blocked.length > 0 ? (
      <span className="hstack">
        <ResultPill kind="blocked" />
        <span className="rs-lab">国内 {blocked.length} 个不发</span>
      </span>
    ) : hasCn ? (
      <span className="hstack">
        <ResultPill kind="pass" />
        <span className="rs-lab">国内合规</span>
      </span>
    ) : (
      <StatusDot tone="idle">仅海外，没跑国内检查</StatusDot>
    );

  return (
    <>
      <PageHead
        title="审核"
        desc="一条一屏：所有成品竖着排开，看完一键批准。没批准的不会发出去。"
        actions={<StatusDot tone="wait">{list.length} 条待审核</StatusDot>}
      />
      <div className="grid g-review">
        <aside className="vstack" aria-label="待审核列表">
          {view.map((v) => {
            const on = v.s.id === s.id;
            return (
              <Link key={v.s.id} href={`/review?id=${v.s.id}`} className={`qitem${v.blocked.length ? " blk" : ""}`} aria-current={on ? "true" : undefined}>
                <div>
                  <b>{v.d.title || v.s.originalName}</b>
                  <div className="qmeta">
                    {CONTENT_TYPES[v.d.type]} · {v.d.topic} · {v.s.createdAt.toLocaleDateString("zh-CN")}
                  </div>
                </div>
                <div className="chips">
                  {v.d.regions.map((r) => <RegionMark key={r} region={r} />)}
                  <span className="xs muted">将发 {v.go.length} 个平台</span>
                </div>
                {v.blocked.length > 0 && (
                  <div className="blockline">
                    <Icon name="lock" size="sm" />
                    国内不发：{v.blocked.map((j) => PLATFORMS[j.platform as PlatformKey].name).join("、")}
                  </div>
                )}
                {on && <span className="xs muted">正在看</span>}
              </Link>
            );
          })}
        </aside>

        <section style={{ minWidth: 0 }}>
          <div className="card" style={{ marginBottom: 16 }}>
            <div className="card-b">
              <div className="hstack" style={{ marginBottom: 8, flexWrap: "wrap" }}>
                {d.regions.map((r) => <RegionMark key={r} region={r} />)}
                <span className="chip">{CONTENT_TYPES[d.type]}</span>
                <span className="chip">{d.topic}</span>
                <span className="mono xs muted" title={s.id}>源头 {shortId(s.id)}</span>
                <span className="spacer" />
                <Link className={buttonClass("ghost", "sm")} href={`/library/${s.id}`}>
                  在详情页打开
                  <Icon name="chev" size="sm" />
                </Link>
              </div>
              <h2 style={{ margin: "4px 0 0" }}>{d.title || s.originalName}</h2>
            </div>
          </div>

          <section className="card" style={{ marginBottom: 16, overflow: "hidden" }}>
            <div className="card-h">
              <h2>
                <Icon name="send" />
                将发布到 {go.length} 个平台
              </h2>
              {compliance}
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
                      <span>{j.status === "compliance_blocked" ? blockReasonText(j.blockReason, d.topic) : METHOD_LABEL[p.method]}</span>
                    </div>
                    <StatusDot entity="job" status={j.status} />
                  </div>
                );
              })}
            </div>
          </section>

          {sections.length > 0 ? (
            <>
              <nav className="toc" aria-label="这一条的成品">
                {sections.map((k) => (
                  <a key={k} href={`#sec-${k}`}>
                    <Icon name={SECTION_META[k].icon} size="sm" />
                    {SECTION_META[k].label}
                  </a>
                ))}
              </nav>
              {sections.map((k) => (
                <section key={k} id={`sec-${k}`} className="wsec" aria-label={SECTION_META[k].label}>
                  <h2 className="h-sec">{SECTION_META[k].label}</h2>
                  <DerivativeSection section={k} list={ders} source={info} words={words} onRegenerate={regen} onSave={s.status === "review" ? save : undefined} />
                </section>
              ))}
            </>
          ) : (
            <section className="card">
              <div className="empty">
                <b>还没有成品</b>
                <p>成品还在生成，或者生成失败了。到详情页看看。</p>
              </div>
            </section>
          )}

          <div className="actionbar">
            <span className="xs muted">
              批准后发 {go.length} 个平台{blocked.length ? ` · 国内 ${blocked.length} 个不发` : ""} · 默认今晚 20:00
            </span>
            <ApproveButton id={s.id} title={d.title} platforms={go.map((j) => j.platform as PlatformKey)} defaultAt={defaultScheduleTime().toISOString()} />
          </div>
        </section>
      </div>
    </>
  );
}

/** 源头 ID 太长时留开头和结尾，完整 ID 放在悬停提示里 */
function shortId(id: string): string {
  return id.length <= 20 ? id : `${id.slice(0, 10)}…${id.slice(-6)}`;
}
