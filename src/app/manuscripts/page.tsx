import Link from "next/link";
import { CopyButton } from "@/components/CopyButton";
import { PageHead } from "@/components/PageHead";
import { Icon, StatusDot, buttonClass } from "@/components/ui/index";
import { charCount } from "@/domain/chunk";
import { prisma } from "@/server/app";
import { readDraft } from "@/server/sources";

/** 底稿库：每条文本素材最新的底稿，可以搜索、复制，点进去看成品 */
export default async function ManuscriptsPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = ((await searchParams).q ?? "").trim();
  const sources = await prisma.source.findMany({
    where: { kind: "text", manuscripts: { some: {} } },
    orderBy: { updatedAt: "desc" },
    include: { manuscripts: { orderBy: { version: "desc" }, take: 1 } },
  });
  const rows = sources
    .map((s) => ({ s, m: s.manuscripts[0]!, title: readDraft(s).title || s.originalName }))
    .filter(({ m, title }) => !q || title.includes(q) || m.body.includes(q));

  return (
    <>
      <PageHead
        title="底稿库"
        desc="你给的长文字理顺之后的底稿都在这里。原文不动，底稿每次修改都留版本。"
        actions={
          <Link className={buttonClass("primary")} href="/new">
            <Icon name="plus" />
            新底稿
          </Link>
        }
      />
      <form className="toolbar" action="/manuscripts" role="search">
        <div className="hstack" style={{ flex: 1, maxWidth: 420 }}>
          <input name="q" defaultValue={q} placeholder="搜标题或正文" aria-label="搜索底稿" className="input" style={{ flex: 1, minWidth: 0 }} />
          <button className={buttonClass("secondary")}>
            <Icon name="search" />
            搜索
          </button>
        </div>
        {q && (
          <Link className={buttonClass("ghost", "sm")} href="/manuscripts">
            清除
          </Link>
        )}
      </form>
      <section className="card" style={{ overflow: "hidden" }}>
        {rows.length === 0 ? (
          <div className="empty">
            <b>{q ? "没有找到" : "还没有底稿"}</b>
            <p>{q ? "换个词试试。" : "把一段录音转出来的文字贴进来试试。"}</p>
          </div>
        ) : (
          <>
            <div className="card-h">
              <h2>
                <Icon name="draft" />
                {q ? `搜「${q}」` : "最近改过的在最上面"}
              </h2>
              <span className="count">{rows.length}</span>
            </div>
            <div className="rows">
              {rows.map(({ s, m, title }) => {
                const href = ["processing", "drafting", "prefilled"].includes(s.status) ? `/new/${s.id}` : `/library/${s.id}?tab=manuscript`;
                return (
                  <div className="row" key={s.id} style={{ alignItems: "flex-start", flexWrap: "wrap" }}>
                    <div className="t" style={{ flex: "1 1 260px" }}>
                      <Link href={href} style={{ color: "inherit", textDecoration: "none" }}>
                        <b>{title}</b>
                      </Link>
                      <span style={{ display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{[...m.body].slice(0, 160).join("")}</span>
                      <span className="mono xs">
                        {charCount(m.body)} 字 · v{m.version} · {s.textMode === "polish" ? "已润色" : "原样"} · {m.createdAt.toLocaleDateString("zh-CN")}
                      </span>
                    </div>
                    <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "flex-end", alignItems: "center" }}>
                      <StatusDot entity="source" status={s.status} />
                      <CopyButton text={m.body} label="复制底稿" />
                      <Link className={buttonClass("secondary", "sm")} href={href}>
                        打开
                        <Icon name="chev" size="sm" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>
    </>
  );
}
