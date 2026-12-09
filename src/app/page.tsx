import Link from "next/link";
import type { ReactNode } from "react";
import { PageHead } from "@/components/PageHead";
import { DecisionChip, Icon, RegionMark, ResultPill, StatusDot, buttonClass, type IconName } from "@/components/ui/index";
import { isPlatformKey, PLATFORMS, type PlatformKey } from "@/domain/platforms";
import { CONTENT_TYPES, type ContentType } from "@/domain/types";
import { prisma } from "@/server/app";
import { readDraft } from "@/server/sources";

/** 一条内容走完的全流程（折叠在页面底部）。who：you = 你做，auto = 清清自动，mix = 自动 + 你点 */
const FLOW: { who: "you" | "auto" | "mix"; b: string; d: string }[] = [
  { who: "you", b: "录制 / 写作", d: "横屏、竖屏分开录；长文直接写" },
  { who: "you", b: "拖进清清", d: "视频、音频、长文本都行" },
  { who: "auto", b: "预填 + 合规", d: "标题、类型、主题、平台；国内敏感词检查" },
  { who: "auto", b: "生成全部成品", d: "成片、播客、长文、知乎、短帖……" },
  { who: "you", b: "审核", d: "一页看完，哪里不对就地改，一键批准" },
  { who: "mix", b: "发布", d: "接好的平台到点自动发；其余等你点最后一下" },
];
const WHO_LABEL = { you: "你做", auto: "清清自动", mix: "自动 + 你点" };

type Todo = {
  /** 紧急程度 → 左侧色条：fail 红、pend 琥珀、halt 灰 */
  u: "fail" | "pend" | "halt";
  key: string;
  tl: ReactNode;
  h: string;
  sub: ReactNode;
  res?: ReactNode;
  why: string;
  href: string;
  act: string;
};

const fmt = (d: Date) => d.toLocaleString("zh-CN", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
const pname = (k: string) => (isPlatformKey(k) ? PLATFORMS[k].name : k);
const plat = (k: string) =>
  isPlatformKey(k) ? (
    <>
      <span className="chip">{PLATFORMS[k].name}</span>
      <RegionMark region={PLATFORMS[k].region} />
    </>
  ) : (
    <span className="chip">{k}</span>
  );

export default async function DashboardPage() {
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  const [fails, confirms, review, drafting, prefilled, generating, recent, publishedThisMonth, sourcesThisMonth] = await Promise.all([
    prisma.publishJob.findMany({ where: { status: "failed" }, include: { source: true }, orderBy: { updatedAt: "desc" } }),
    prisma.publishJob.findMany({ where: { status: "awaiting_click" }, include: { source: true }, orderBy: { scheduledAt: "asc" } }),
    prisma.source.findMany({ where: { status: "review" }, include: { jobs: true }, orderBy: { createdAt: "asc" } }),
    prisma.source.findMany({ where: { status: "drafting" }, orderBy: { createdAt: "asc" } }),
    prisma.source.findMany({ where: { status: "prefilled" }, orderBy: { createdAt: "asc" } }),
    prisma.source.count({ where: { status: { in: ["processing", "generating"] } } }),
    prisma.source.findMany({ orderBy: { createdAt: "desc" }, take: 5 }),
    prisma.publishJob.findMany({ where: { status: "published", updatedAt: { gte: monthStart } }, select: { platform: true } }),
    prisma.source.findMany({ where: { createdAt: { gte: monthStart } } }),
  ]);

  const todos: Todo[] = [
    ...fails.map<Todo>((j) => ({
      u: "fail",
      key: j.id,
      tl: (
        <>
          <StatusDot entity="job" status="failed">
            没发出去
          </StatusDot>
          {plat(j.platform)}
        </>
      ),
      h: `${pname(j.platform)} 没发出去`,
      sub: (
        <>
          「{readDraft(j.source).title || j.source.originalName}」{j.error ? ` · ${j.error}` : ""}
        </>
      ),
      why: "只有你能重新登录或换个办法；等不及就先手动发，文件和文案都备好了",
      href: "/publish",
      act: "去处理",
    })),
    ...confirms.map<Todo>((j) => ({
      u: "pend",
      key: j.id,
      tl: (
        <>
          <StatusDot entity="job" status="awaiting_click" />
          {plat(j.platform)}
        </>
      ),
      h: j.platform === "gzh" ? "公众号草稿已进草稿箱，等你在手机上发" : `${pname(j.platform)} 已填好，等你点发布`,
      sub: (
        <>
          「{readDraft(j.source).title || j.source.originalName}」 · <span className="num">{j.scheduledAt ? fmt(j.scheduledAt) : "今天"}</span>
        </>
      ),
      why: j.platform === "gzh" ? "个人订阅号只能本人在手机上点群发；排版和配图都进草稿箱了" : "这个平台要本人点最后一下；内容都填好了",
      href: "/publish",
      act: "去确认",
    })),
    ...review.map<Todo>((s) => {
      const d = readDraft(s);
      const jobs = s.jobs.filter((j) => isPlatformKey(j.platform));
      const go = jobs.filter((j) => j.status === "pending_review").length;
      const bl = jobs.filter((j) => j.status === "compliance_blocked").length;
      return {
        u: "halt",
        key: s.id,
        tl: (
          <>
            <StatusDot entity="source" status="review" />
            <span className="chip">{CONTENT_TYPES[d.type]}</span>
            {d.regions.map((r) => (
              <RegionMark key={r} region={r} />
            ))}
          </>
        ),
        h: d.title || s.originalName,
        sub: (
          <>
            批准后发 {go} 个平台{bl ? ` · 国内 ${bl} 个不发` : ""}
          </>
        ),
        res: (
          <>
            <span className="rs-lab">国内合规</span>
            {bl ? <ResultPill kind="blocked" /> : d.regions.includes("cn") ? <ResultPill kind="pass" /> : <StatusDot tone="idle">没跑：仅海外</StatusDot>}
            <span className="rs-lab">标题和平台</span>
            <ResultPill kind="ai" />
          </>
        ),
        why: "没有你批准，什么都不会发出去",
        href: `/review?id=${s.id}`,
        act: "去审核",
      };
    }),
    ...drafting.map<Todo>((s) => ({
      u: "halt",
      key: s.id,
      tl: <StatusDot entity="source" status="drafting" />,
      h: readDraft(s).title || s.originalName,
      sub: "润色好的底稿等你过目",
      why: "底稿是所有成品的源头，你确认了才往下生成",
      href: `/new/${s.id}`,
      act: "去确认",
    })),
    ...prefilled.map<Todo>((s) => ({
      u: "halt",
      key: s.id,
      tl: <StatusDot entity="source" status="prefilled">发布信息待确认</StatusDot>,
      h: readDraft(s).title || s.originalName,
      sub: "标题、类型、主题、平台都预填好了",
      res: (
        <>
          <span className="rs-lab">标题和平台</span>
          <ResultPill kind="ai" />
        </>
      ),
      why: "发到哪里由你定，清清只先替你填好",
      href: `/new/${s.id}`,
      act: "去确认",
    })),
  ];

  const cn = publishedThisMonth.filter((j) => isPlatformKey(j.platform) && PLATFORMS[j.platform as PlatformKey].region === "cn").length;
  const os = publishedThisMonth.filter((j) => isPlatformKey(j.platform) && PLATFORMS[j.platform as PlatformKey].region === "os").length;
  const cnPct = cn + os ? Math.round((cn / (cn + os)) * 100) : 50;
  const types = Object.entries(
    sourcesThisMonth.reduce<Record<string, number>>((m, s) => {
      const t = readDraft(s).type;
      m[t] = (m[t] ?? 0) + 1;
      return m;
    }, {}),
  ).sort((a, b) => b[1] - a[1]);
  const maxType = Math.max(1, ...types.map(([, n]) => n));

  const today = new Date().toLocaleDateString("zh-CN", { month: "long", day: "numeric", weekday: "short" });
  const strip: { href: string; n: number; l: string; icon: IconName; bad?: boolean }[] = [
    { href: "/publish", n: fails.length, l: "出错", icon: "alert", bad: fails.length > 0 },
    { href: "/review", n: review.length, l: "待审核", icon: "review" },
    { href: "/publish", n: confirms.length, l: "待你点发布", icon: "hand" },
    { href: "/library", n: generating, l: "生成中", icon: "spark" },
  ];

  return (
    <>
      <section className="hero">
        <PageHead
          eyebrow={`${today} · 时予清`}
          title={
            <>
              你好，<span className="name">时予清</span>
            </>
          }
          desc={
            <>
              <b className="num">{review.length}</b> 条等你审核 · <b className="num">{confirms.length}</b> 个平台等你点发布
              {fails.length > 0 && (
                <>
                  {" "}
                  · <b className="num err-num">{fails.length}</b> 个出错
                </>
              )}{" "}
              · <b className="num">{drafting.length + prefilled.length}</b> 条等你确认 · <b className="num">{generating}</b> 条在生成
            </>
          }
          actions={
            <Link className={buttonClass()} href="/new">
              <Icon name="plus" />
              上传新内容
            </Link>
          }
        />
        <nav className="strip" aria-label="进度摘要">
          {strip.map((x) => (
            <Link key={x.l} href={x.href}>
              <span className={`v${x.bad ? " bad" : ""}`}>{x.n}</span>
              <span className="l">
                <Icon name={x.icon} size="sm" />
                {x.l}
              </span>
            </Link>
          ))}
        </nav>
      </section>

      <div className="grid g-side">
        <div className="grid">
          <section className="card" aria-labelledby="todo-h">
            <div className="card-h">
              <h2 id="todo-h">
                <Icon name="hand" />
                需要你处理
              </h2>
              <span className="meta">最急的在最上面 · {todos.length} 件</span>
            </div>
            <div className="todo">
              {todos.length === 0 ? (
                <div className="empty">
                  <div className="bigic">
                    <Icon name="check" />
                  </div>
                  <b>都处理完了</b>
                  <p>新的内容生成好会出现在这里。</p>
                </div>
              ) : (
                todos.map((t, k) => (
                  <article key={t.key} className={`tcard u-${t.u}${k === 0 ? " top" : ""}`}>
                    <div className="tl">{t.tl}</div>
                    <h3>{t.h}</h3>
                    <div className="sub">{t.sub}</div>
                    {t.res && <div className="chips">{t.res}</div>}
                    <div className="whyyou">
                      <span className="micro">为什么是你</span>
                      <span>{t.why}</span>
                    </div>
                    <div className="ta">
                      <Link className={buttonClass(k === 0 ? "primary" : "secondary", "sm")} href={t.href}>
                        {t.act}
                        <Icon name="chev" size="sm" />
                      </Link>
                    </div>
                  </article>
                ))
              )}
            </div>
          </section>
          <section className="card">
            <div className="card-h">
              <h2>
                <Icon name="lib" />
                最近内容
              </h2>
              <Link className="btn link sm" href="/library">
                全部 →
              </Link>
            </div>
            {recent.length === 0 ? (
              <p className="card-b muted">还没有内容。</p>
            ) : (
              <div className="rows">
                {recent.map((s) => {
                  const d = readDraft(s);
                  const href = ["processing", "drafting", "prefilled"].includes(s.status) ? `/new/${s.id}` : `/library/${s.id}`;
                  return (
                    <Link key={s.id} className="row click" href={href}>
                      <div className="t">
                        <b>{d.title || s.originalName}</b>
                        <span>
                          <span className="num">{fmt(s.createdAt)}</span> · {CONTENT_TYPES[d.type]}
                        </span>
                      </div>
                      <div className="chips">
                        {d.regions.map((r) => (
                          <RegionMark key={r} region={r} />
                        ))}
                        <StatusDot entity="source" status={s.status} />
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        <div className="grid">
          <section className="card card-b">
            <div className="micro">本月 · 目标约 1 : 1</div>
            <h2 className="h-sec">国内 / 海外</h2>
            <div className="grid g2 g2-keep">
              <div className="stat">
                <div className="v">{cn}</div>
                <div className="l">
                  <span className="dot cn" aria-hidden="true" />
                  国内发布条数
                </div>
              </div>
              <div className="stat">
                <div className="v">{os}</div>
                <div className="l">
                  <span className="dot os" aria-hidden="true" />
                  海外发布条数
                </div>
              </div>
            </div>
            <div className="bal" role="img" aria-label={`国内 ${cnPct}%，海外 ${100 - cnPct}%`}>
              <i className="cn" style={{ width: `${cnPct}%` }} />
              <i className="os" style={{ width: `${100 - cnPct}%` }} />
            </div>
            <p className="xs muted">玄学、修行类只在海外发，所以海外会多一点。</p>
          </section>
          <section className="card">
            <div className="card-h">
              <h2>
                <Icon name="list" />
                本月内容类型
              </h2>
            </div>
            {types.length === 0 ? (
              <p className="card-b xs muted">本月还没有新内容。</p>
            ) : (
              <div className="rows">
                {types.map(([t, n]) => (
                  <div className="row tight" key={t}>
                    <div className="t">
                      <span className="ink">{CONTENT_TYPES[t as ContentType] ?? t}</span>
                    </div>
                    <div className="meter" aria-hidden="true">
                      <i style={{ width: `${(n / maxType) * 100}%` }} />
                    </div>
                    <span className="num mono xs muted cnt-r">{n}</span>
                  </div>
                ))}
              </div>
            )}
          </section>
          <section className="card card-b">
            <div className="micro">页面上的三种标记</div>
            <div className="vstack mt">
              <div>
                <div className="chips">
                  <ResultPill kind="pass" />
                  <ResultPill kind="person" />
                  <ResultPill kind="blocked" />
                </div>
                <p className="xs muted mt-s">圆角药丸 = 清清自动检查的结果（合规、AI 预填、识别、平台连接）</p>
              </div>
              <div>
                <div className="chips">
                  <DecisionChip kind="approved" />
                  <DecisionChip kind="edited" />
                </div>
                <p className="xs muted mt-s">实心方块 + 人像 = 你做的决定</p>
              </div>
              <div>
                <div className="chips plats">
                  <StatusDot tone="now">生成中</StatusDot>
                  <StatusDot tone="wait">等你点</StatusDot>
                  <StatusDot tone="done">已发布</StatusDot>
                </div>
                <p className="xs muted mt-s">圆点 + 文字 = 事情走到哪一步了</p>
              </div>
            </div>
          </section>
        </div>
      </div>

      <details className="fold card card-b mt-l">
        <summary>
          <Icon name="chev" className="chev" />
          清清怎么帮你走完一条内容（{FLOW.length} 步）
          <span className="xs ml-auto">你只做 3 步：录制、拖进来、审核</span>
        </summary>
        <div className="flowline six">
          {FLOW.map((s) => (
            <div key={s.b} className={`flowstep ${s.who === "mix" ? "auto" : s.who}`}>
              <div className="who">{WHO_LABEL[s.who]}</div>
              <b>{s.b}</b>
              <span className="d">{s.d}</span>
            </div>
          ))}
        </div>
      </details>
    </>
  );
}
