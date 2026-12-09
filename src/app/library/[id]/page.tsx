import Link from "next/link";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { ApproveButton } from "@/components/ApproveButton";
import { AutoRefresh } from "@/components/AutoRefresh";
import { CancelSourceButton } from "@/components/CancelSourceButton";
import { CopyButton } from "@/components/CopyButton";
import { DerivativeSection, SECTION_META, TextDoc, toDerivativeList, type SectionKey, type SourceInfo } from "@/components/derivatives";
import { Icon, RegionMark, ResultPill, StatusDot } from "@/components/ui/index";
import { DecisionChip } from "@/components/ui/DecisionChip";
import { regenerate, updateDerivative } from "@/app/actions";
import type { DerivativeContent } from "@/domain/derivatives";
import { isPlatformKey, METHOD_LABEL, PLATFORMS, type PlatformKey } from "@/domain/platforms";
import { cutStats } from "@/domain/roughcut";
import { formatTime } from "@/domain/transcript";
import { CONTENT_TYPES, ORIENTS, ROUGH_CUT_LEVELS, type SourceKind } from "@/domain/types";
import { prisma } from "@/server/app";
import { defaultScheduleTime, readDraft, readHits, readRoughCut } from "@/server/sources";

type Tab = SectionKey | "manuscript" | "original";
const TEXT_TABS: Tab[] = ["article", "zhihu", "posts", "manuscript", "original"];
const AUDIO_TABS: Tab[] = ["podcast", "article", "zhihu", "original"];
const VIDEO_TABS: Tab[] = ["video", "copy", "podcast", "article", "zhihu", "original"];
const TAB_META: Record<"manuscript" | "original", { label: string; icon: "draft" | "list" }> = {
  manuscript: { label: "底稿", icon: "draft" },
  original: { label: "原文", icon: "list" },
};
const GEN_STAGE: Record<string, string> = { render_video: "正在剪成片…", burn_subtitles: "正在把字幕烧进画面…", cover: "正在挑封面帧…", copy: "正在写各平台文案…" };
/** 视频的这几个标签只在有对应成品时显示（竖屏不出播客和长文） */
const VIDEO_TAB_KIND: Partial<Record<Tab, string>> = { podcast: "podcast", article: "longform", zhihu: "zhihu_article" };
const ORIENT_LABEL: Record<(typeof ORIENTS)[number], string> = { h: "横屏 16:9", v: "竖屏 9:16" };
const when = (d: Date) => d.toLocaleString("zh-CN", { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });

export default async function SourceDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const s = await prisma.source.findUnique({
    where: { id },
    include: { derivatives: { orderBy: { createdAt: "asc" } }, jobs: true },
  });
  if (!s) notFound();
  const kind = s.kind as SourceKind;
  const isAudio = kind === "audio" || kind === "video";
  const TABS: Tab[] =
    kind === "video"
      ? VIDEO_TABS.filter((k) => !VIDEO_TAB_KIND[k] || s.derivatives.length === 0 || s.derivatives.some((d) => d.kind === VIDEO_TAB_KIND[k]))
      : kind === "audio"
        ? [...(s.derivatives.some((d) => d.kind === "video") ? VIDEO_TABS.slice(0, 2) : []), ...AUDIO_TABS]
        : TEXT_TABS;
  const tab: Tab = TABS.find((k) => k === sp.tab) ?? TABS[0]!;
  const label = (k: Tab) => (k === "original" ? (isAudio ? "转录稿" : "原文") : k === "manuscript" ? TAB_META[k].label : SECTION_META[k].label);
  const icon = (k: Tab) => (k === "manuscript" || k === "original" ? TAB_META[k].icon : SECTION_META[k].icon);

  const draft = readDraft(s);
  const words = (await prisma.sensitiveWord.findMany()).map((w) => w.word);
  const editable = s.status === "review";
  const ders = toDerivativeList(s.derivatives);
  const source: SourceInfo = { id: s.id, kind, title: draft.title };
  const manuscript = kind === "text" ? await prisma.manuscript.findFirst({ where: { sourceId: id }, orderBy: { version: "desc" } }) : null;
  const derHitCount = ders.reduce((n, d) => n + d.hitCount, 0);
  const sourceHits = readHits(s.hits);
  const jobs = s.jobs.filter((j) => isPlatformKey(j.platform)).sort((a, b) => a.platform.localeCompare(b.platform));
  const reviewJobs = jobs.filter((j) => j.status === "pending_review").map((j) => j.platform as PlatformKey);
  const blocked = jobs.filter((j) => j.status === "compliance_blocked");

  /** 只在待审核时能重新生成（和改版前一样） */
  async function regen(derivativeId: string) {
    "use server";
    return regenerate(derivativeId, id);
  }
  /** 就地改文字：只在待审核时能改（已批准、在发布的由后端拒绝） */
  async function save(derivativeId: string, content: DerivativeContent) {
    "use server";
    return updateDerivative(derivativeId, content);
  }

  let body: ReactNode = null;
  if (s.status === "generating")
    body = (
      <section className="card beam" aria-busy="true">
        <div className="empty">
          <span className="spin" aria-hidden="true" />
          <b>{GEN_STAGE[s.stage ?? ""] ?? "正在生成全部成品…"}</b>
          <p>{kind === "video" ? "视频要重新编码，长视频可能要几分钟。" : ""}好了会自动刷新。</p>
        </div>
      </section>
    );
  else if (s.status === "failed")
    body = (
      <div className="callout bad" role="alert">
        <Icon name="alert" />
        <div>
          <b>生成失败</b>
          <p>
            {s.error} <Link href={`/new/${id}`}>回到发布信息重试</Link>
          </p>
        </div>
      </div>
    );
  else if (tab === "manuscript")
    body = manuscript ? (
      <div className="vstack">
        <div className="hstack">
          <span className="xs muted">
            <span className="idtag">v{manuscript.version}</span> · {s.textMode === "polish" ? "录音转写，已理顺润色" : "写好的文章，原样保留"}
          </span>
          {manuscript.origin === "user" ? <DecisionChip kind="edited" /> : manuscript.origin === "ai" ? <ResultPill kind="ai" /> : null}
          <span className="spacer" />
          <CopyButton text={manuscript.body} />
        </div>
        <TextDoc text={manuscript.body} words={words} />
      </div>
    ) : (
      <p className="muted">这条内容没有底稿。</p>
    );
  else if (tab === "original") body = <TextDoc text={s.text ?? ""} words={words} />;
  else body = <DerivativeSection section={tab} list={ders} source={source} words={words} locked={s.status === "approved"} onSave={editable ? save : undefined} onRegenerate={editable ? regen : undefined} />;

  const rc = readRoughCut(s);
  const cut = rc && s.durationSec ? cutStats(rc.cuts, rc.restored, s.durationSec) : null;
  const size = s.sizeBytes > 1024 * 1024 ? `${(s.sizeBytes / 1024 / 1024).toFixed(1)} MB` : `${(s.sizeBytes / 1024).toFixed(1)} KB`;

  const compliance =
    blocked.length > 0 ? (
      <div className="callout bad">
        <Icon name="lock" />
        <div>
          <div className="ch">
            <b>国内合规</b>
            <ResultPill kind="blocked" />
            <span className="rs-lab">国内 {blocked.length} 个平台不发</span>
          </div>
          <p>
            {blocked.some((j) => j.blockReason === "topic") && `主题「${draft.topic}」只发海外。`}
            {sourceHits.length > 0 && `${isAudio ? "转录稿" : "底稿"}里有：${[...new Set(sourceHits.map((h) => h.word))].join("、")}。`}
            {derHitCount > 0 && `生成的文字里有 ${derHitCount} 处敏感词，已在各标签页标出。`}
          </p>
        </div>
      </div>
    ) : draft.regions.includes("cn") ? (
      <div className="callout ok">
        <Icon name="checkc" />
        <div>
          <div className="ch">
            <b>国内合规</b>
            <ResultPill kind="pass" />
          </div>
          <p>原文和生成的文字都没有发现敏感词。</p>
        </div>
      </div>
    ) : (
      <div className="callout neu">
        <Icon name="clock" />
        <div>
          <div className="ch">
            <b>国内合规</b>
            <StatusDot tone="idle">没跑：仅海外</StatusDot>
          </div>
          <p>没选国内，所以不跑国内词库。</p>
        </div>
      </div>
    );

  const destList =
    jobs.length === 0 ? (
      <p className="xs muted card-b">生成后出现。</p>
    ) : (
      <div className="rows">
        {jobs.map((j) => {
          const p = PLATFORMS[j.platform as PlatformKey];
          return (
            <div className="row tight" key={j.id}>
              <div className="t">
                <b>{p.name}</b>
                <span>
                  {p.region === "cn" ? "国内" : "海外"} ·{" "}
                  {j.status === "compliance_blocked" ? (j.blockReason === "topic" ? "主题只发海外" : "有敏感词") : j.scheduledAt ? `排期 ${when(j.scheduledAt)}` : METHOD_LABEL[p.method]}
                </span>
              </div>
              <StatusDot entity="job" status={j.status} />
            </div>
          );
        })}
      </div>
    );
  const sumState = blocked.length > 0 ? "国内已拦截" : draft.regions.includes("cn") ? "合规通过" : "仅海外";

  return (
    <>
      <AutoRefresh active={s.status === "generating"} />
      <div className="head">
        <div className="head-t">
          <Link className="crumb" href="/library">
            <Icon name="back" size="sm" />
            内容库
          </Link>
          <h1 className="ptitle">{draft.title || s.originalName}</h1>
          <p>
            {CONTENT_TYPES[draft.type]} · {draft.topic} · <span className="num">{s.createdAt.toLocaleDateString("zh-CN")}</span>
          </p>
          <div className="chips">
            {draft.regions.map((r) => (
              <RegionMark key={r} region={r} />
            ))}
            {kind === "video" && <span className="chip">{ORIENT_LABEL[s.orient as "h" | "v"] ?? s.orient}</span>}
            <StatusDot entity="source" status={s.status} />
          </div>
        </div>
        {s.status !== "approved" && (
          <div className="head-acts">
            <CancelSourceButton id={id} label="删除这条" />
          </div>
        )}
      </div>

      <details className="fold card card-b show-m mb">
        <summary>
          <Icon name="chev" className="chev" />
          <span>
            {jobs.length} 个平台 · {sumState}
          </span>
          {blocked.length > 0 && <Icon name="lock" size="sm" />}
        </summary>
        <div className="bleed">{destList}</div>
        <div className="mt">{compliance}</div>
      </details>

      <div className="grid g-detail">
        <aside className="grid">
          <section className="card card-b">
            <dl className="kv">
              <dt>源头 ID</dt>
              <dd className="mono xs">{s.id}</dd>
              <dt>源文件</dt>
              <dd className="xs">
                {s.originalName}
                <br />
                <span className="muted">原始素材未改动</span>
              </dd>
              <dt>大小</dt>
              <dd>
                {size}
                {isAudio && s.durationSec ? ` · ${formatTime(s.durationSec)}` : ` · ${[...(s.text ?? "")].length} 字`}
              </dd>
              {rc && cut && (
                <>
                  <dt>粗剪</dt>
                  <dd>
                    {ROUGH_CUT_LEVELS[rc.level]} · 删 {cut.count} 处，共 {formatTime(cut.removed)}
                  </dd>
                </>
              )}
              <dt>成品</dt>
              <dd>{ders.length} 件</dd>
            </dl>
          </section>
          <section className="card hide-m">
            <div className="card-h">
              <h2>发布去向</h2>
              <span className="meta">{jobs.length} 个平台</span>
            </div>
            {destList}
          </section>
          <section className="card card-b hide-m">
            {compliance}
          </section>
        </aside>
        <section className="minw0">
          <nav className="tabs" aria-label="成品">
            {TABS.map((k) => (
              <Link key={k} href={`?tab=${k}`} scroll={false} className={tab === k ? "on" : ""} aria-current={tab === k ? "page" : undefined}>
                <Icon name={icon(k)} size="sm" />
                {label(k)}
              </Link>
            ))}
          </nav>
          {body}
          {reviewJobs.length > 0 && (
            <div className="actionbar">
              <div className="info">
                <b>
                  批准后发到 {reviewJobs.length} 个平台{blocked.length ? ` · 国内 ${blocked.length} 个已拦截` : ""}
                </b>
                <span>{reviewJobs.map((k) => PLATFORMS[k].name).join("、")}</span>
              </div>
              <div className="acts hstack">
                <ApproveButton id={id} title={draft.title} platforms={reviewJobs} defaultAt={defaultScheduleTime().toISOString()} />
              </div>
            </div>
          )}
        </section>
      </div>
    </>
  );
}
