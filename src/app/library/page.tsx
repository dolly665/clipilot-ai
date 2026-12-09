import Link from "next/link";
import { PageHead } from "@/components/PageHead";
import { Icon, RegionMark, ResultPill, StatusDot, buttonClass } from "@/components/ui/index";
import { isPlatformKey, PLATFORMS, type PlatformKey } from "@/domain/platforms";
import { CONTENT_TYPES } from "@/domain/types";
import { prisma } from "@/server/app";
import { readDraft } from "@/server/sources";

const REGION_FILTER = [
  ["all", "全部"],
  ["cn", "发国内"],
  ["os", "发海外"],
  ["osonly", "仅海外"],
] as const;
type RegionFilter = (typeof REGION_FILTER)[number][0];

const KIND_LABEL: Record<string, string> = { video: "视频", audio: "音频", text: "文字" };
const fmt = (d: Date) => d.toLocaleString("zh-CN", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });

export default async function LibraryPage({ searchParams }: { searchParams: Promise<{ q?: string; r?: string }> }) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim();
  const r: RegionFilter = REGION_FILTER.some(([k]) => k === sp.r) ? (sp.r as RegionFilter) : "all";
  const all = await prisma.source.findMany({ orderBy: { createdAt: "desc" }, include: { jobs: true } });

  const view = all
    .map((s) => {
      const d = readDraft(s);
      const jobs = s.jobs.filter((j) => isPlatformKey(j.platform));
      return {
        s,
        d,
        href: ["processing", "drafting", "prefilled"].includes(s.status) ? `/new/${s.id}` : `/library/${s.id}`,
        ok: jobs.filter((j) => j.status !== "compliance_blocked"),
        blocked: jobs.filter((j) => j.status === "compliance_blocked"),
        failed: jobs.some((j) => j.status === "failed"),
      };
    })
    .filter(({ s, d }) => {
      if (q && !(d.title || s.originalName).includes(q)) return false;
      if (r === "cn") return d.regions.includes("cn");
      if (r === "os") return d.regions.includes("os");
      if (r === "osonly") return d.regions.length === 1 && d.regions[0] === "os";
      return true;
    });
  type Item = (typeof view)[number];

  const qs = (next: { q?: string; r?: string }) => {
    const p = new URLSearchParams();
    const nq = next.q ?? q;
    const nr = next.r ?? r;
    if (nq) p.set("q", nq);
    if (nr !== "all") p.set("r", nr);
    const s = p.toString();
    return s ? `/library?${s}` : "/library";
  };

  const plats = (v: Item) => (
    <>
      {v.ok.length > 0 && (
        <div className="chips plats">
          {v.ok.map((j) => (
            <StatusDot key={j.id} entity="job" status={j.status}>
              {PLATFORMS[j.platform as PlatformKey].name}
            </StatusDot>
          ))}
        </div>
      )}
      {v.blocked.length > 0 && (
        <div className="chips mt-s">
          <ResultPill kind="blocked" />
          <span className="xs muted">国内 {v.blocked.length} 个：{v.blocked.map((j) => PLATFORMS[j.platform as PlatformKey].name).join("、")}</span>
        </div>
      )}
    </>
  );
  const act = (v: Item) =>
    v.s.status === "review" ? (
      <Link className={buttonClass("secondary", "sm")} href={`/review?id=${v.s.id}`}>
        去审核
      </Link>
    ) : ["drafting", "prefilled"].includes(v.s.status) ? (
      <Link className={buttonClass("secondary", "sm")} href={v.href}>
        去确认
      </Link>
    ) : v.failed ? (
      <Link className={buttonClass("secondary", "sm")} href="/publish">
        去处理
      </Link>
    ) : null;
  const shape = (v: Item) => (v.s.kind === "text" ? "文字" : v.s.kind === "audio" ? "音频" : v.s.orient === "v" ? "竖屏 9:16" : "横屏 16:9");

  return (
    <>
      <PageHead
        title="内容库"
        desc="每条素材是唯一源头，它派生的成片、播客、长文、短帖和各平台发布都挂在下面。"
        actions={
          <Link className={buttonClass("primary")} href="/new">
            <Icon name="plus" />
            上传新内容
          </Link>
        }
      />
      {all.length === 0 ? (
        <section className="card">
          <div className="empty">
            <div className="bigic">
              <Icon name="lib" />
            </div>
            <b>还没有内容</b>
            <p>拖进第一条视频、音频或长文试试。</p>
            <Link className={buttonClass("primary")} href="/new">
              <Icon name="plus" />
              上传新内容
            </Link>
          </div>
        </section>
      ) : (
        <>
          <div className="toolbar">
            <form className="libsearch" action="/library" role="search">
              {r !== "all" && <input type="hidden" name="r" value={r} />}
              <Icon name="search" />
              <input className="input" type="search" name="q" defaultValue={q} placeholder="搜标题" aria-label="搜标题" />
            </form>
            <nav className="seg" aria-label="按区域">
              {REGION_FILTER.map(([k, l]) => (
                <Link key={k} href={qs({ r: k })} className={r === k ? "on" : ""} aria-current={r === k ? "page" : undefined} scroll={false}>
                  {l}
                </Link>
              ))}
            </nav>
          </div>
          <section className="card">
            {view.length === 0 ? (
              <div className="empty">
                <div className="bigic">
                  <Icon name="search" />
                </div>
                <b>没有符合条件的内容</b>
                <p>{q ? `标题里没有「${q}」。` : "换个筛选试试。"}</p>
                <Link className={buttonClass()} href="/library">
                  清除筛选
                </Link>
              </div>
            ) : (
              <>
                <div className="tblwrap">
                  <table>
                    <thead>
                      <tr>
                        <th>内容</th>
                        <th>类型 · 画幅</th>
                        <th>主题</th>
                        <th>区域</th>
                        <th>各平台</th>
                        <th>状态</th>
                        <th>
                          <span className="sr">操作</span>
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {view.map((v) => (
                        <tr key={v.s.id}>
                          <td className="c-title">
                            <Link className="ttl" href={v.href}>
                              {v.d.title || v.s.originalName}
                            </Link>
                            <div className="xs muted">
                              <span className="num">{fmt(v.s.createdAt)}</span> · <span className="mono">{v.s.id.slice(-6)}</span>
                            </div>
                          </td>
                          <td className="nowrap">
                            {CONTENT_TYPES[v.d.type]}
                            <div className="xs muted">{shape(v)}</div>
                          </td>
                          <td className="nowrap">{v.d.topic}</td>
                          <td>
                            <div className="chips nowrap">
                              {v.d.regions.map((x) => (
                                <RegionMark key={x} region={x} />
                              ))}
                            </div>
                          </td>
                          <td>{plats(v)}</td>
                          <td>
                            <StatusDot entity="source" status={v.s.status} />
                          </td>
                          <td className="c-act">{act(v)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="mcards">
                  {view.map((v) => (
                    <div className="mcard" key={v.s.id}>
                      <div className="l1">
                        <Link href={v.href}>{v.d.title || v.s.originalName}</Link>
                        <StatusDot entity="source" status={v.s.status} />
                      </div>
                      <div className="l2">
                        {CONTENT_TYPES[v.d.type]} · {KIND_LABEL[v.s.kind] === "视频" ? shape(v) : KIND_LABEL[v.s.kind]} · <span className="num">{fmt(v.s.createdAt)}</span> · {v.d.topic}
                      </div>
                      <div className="chips">
                        {v.d.regions.map((x) => (
                          <RegionMark key={x} region={x} />
                        ))}
                        <span className="idtag">源头 {v.s.id.slice(-6)}</span>
                      </div>
                      {plats(v)}
                      {act(v) && <div className="hstack">{act(v)}</div>}
                    </div>
                  ))}
                </div>
              </>
            )}
          </section>
          <p className="xs muted mt-s">每个平台前的圆点是发布进度：青色在做、琥珀等你、绿色完成、红色停了、灰色还没轮到。区域：实心点 = 国内，空心圈 = 海外。</p>
        </>
      )}
    </>
  );
}
