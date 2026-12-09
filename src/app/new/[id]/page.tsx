import { notFound, redirect } from "next/navigation";
import { AutoRefresh } from "@/components/AutoRefresh";
import { CancelSourceButton } from "@/components/CancelSourceButton";
import { PageHead } from "@/components/PageHead";
import { Icon, ResultPill } from "@/components/ui/index";
import { scanSensitive } from "@/domain/compliance";
import { availablePlatforms } from "@/domain/defaults";
import type { Orient, SourceKind } from "@/domain/types";
import { prisma } from "@/server/app";
import { readDraft, readHits, readPrefill, readRoughCut, readStrings, sourceDecisions } from "@/server/sources";
import { retryPrefill } from "../../actions";
import { CutPanel } from "./CutPanel";
import { DraftForm } from "./DraftForm";
import { ManuscriptEditor } from "./ManuscriptEditor";
import { charCount } from "@/domain/chunk";

/** 处理步骤：[显示文字, 对应的 stage] */
const STEPS: Record<string, [string, string][]> = {
  text: [["判断是录音转写还是写好的文章", "detect"], ["整理底稿（理顺润色或原样保留）", "polish"], ["国内合规检查，判断主题、选平台和标题", "prefill"]],
  audio: [
    ["抽出音轨", "extract"],
    ["语音识别（逐字时间戳）", "asr"],
    ["找出停顿、口头禅、重复和说错重来", "cut"],
    ["剪辑并生成试听", "render"],
    ["国内合规检查，判断主题、选平台和标题", "prefill"],
  ],
  video: [
    ["抽出声音", "extract"],
    ["语音识别（逐字时间戳）", "asr"],
    ["找出停顿、口头禅、重复和说错重来", "cut"],
    ["生成粗剪试听（先听声音，成片在确认后渲染）", "render"],
    ["国内合规检查，判断类型、主题、选平台和标题", "prefill"],
  ],
};

export default async function DraftPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const s = await prisma.source.findUnique({ where: { id } });
  if (!s) notFound();
  if (["generating", "review", "approved"].includes(s.status)) redirect(`/library/${id}`);

  const cancel = <CancelSourceButton id={id} />;
  const head = <PageHead eyebrow="第 1 步" title="上传新内容" desc={s.originalName} actions={cancel} />;

  if (s.status === "drafting") {
    const versions = await prisma.manuscript.findMany({ where: { sourceId: id }, orderBy: { version: "desc" } });
    const latest = versions[0]!;
    const words = (await prisma.sensitiveWord.findMany()).map((w) => w.word);
    return (
      <>
        <PageHead eyebrow="第 1 步 · 底稿" title="确认底稿" desc={`${s.originalName} · 看一遍底稿，不对的地方直接改。`} actions={cancel} />
        <ManuscriptEditor
          key={latest.version}
          id={id}
          original={s.text ?? ""}
          body={latest.body}
          version={latest.version}
          mode={s.textMode === "layout" ? "layout" : "polish"}
          reason={s.textModeReason}
          modeEdited={s.textModeEdited}
          warnings={readStrings(latest.warnings)}
          versions={versions.map((v) => ({ version: v.version, origin: v.origin, createdAt: v.createdAt.toISOString(), chars: charCount(v.body) }))}
          words={words}
        />
      </>
    );
  }

  if (s.status === "processing" || (s.status === "failed" && !readPrefill(s))) {
    const failed = s.status === "failed";
    const steps = STEPS[s.kind] ?? STEPS.text!;
    const current = Math.max(0, steps.findIndex(([, st]) => st === (s.stage ?? (s.kind === "text" ? "detect" : "extract"))));
    return (
      <>
        {head}
        <AutoRefresh active={!failed} />
        <section className={`card${failed ? "" : " beam"}`} aria-busy={!failed}>
          <div className="card-h">
            <h2>
              <Icon name={failed ? "alert" : "spark"} />
              {failed ? "处理没完成" : "正在处理"}
            </h2>
            {failed ? <ResultPill kind="person" /> : <span className="meta num">{Math.round((current / steps.length) * 100)}%</span>}
          </div>
          <div className="card-b">
            <ol className="steps" aria-live="polite">
              {steps.map(([label], k) => {
                const state = k < current ? "done" : k === current ? (failed ? "err" : "now") : "";
                return (
                  <li key={label} className={state}>
                    <span className="sd">{state === "done" ? <Icon name="check" size="sm" /> : state === "now" ? <span className="spin" aria-hidden="true" /> : state === "err" ? <Icon name="x" size="sm" /> : null}</span>
                    {label}
                    <span className="s">{state === "done" ? "完成" : state === "now" ? "进行中" : state === "err" ? "失败" : ""}</span>
                  </li>
                );
              })}
            </ol>
            {!failed && <p className="xs muted mt">可以先去忙别的，好了这里会自动刷新。原始文件不会被改动。</p>}
            {failed && (
              <div className="vstack mt">
                <div className="callout bad" role="alert">
                  <Icon name="alert" />
                  <div>
                    <b>预填失败</b>
                    <p>{s.error}</p>
                    <p className="xs muted">原始文件没有被改动。</p>
                  </div>
                </div>
                <form action={retryPrefill.bind(null, id)} className="ftools">
                  <button className="btn primary">
                    <Icon name="undo" size="sm" />
                    重试这一步
                  </button>
                </form>
              </div>
            )}
          </div>
        </section>
      </>
    );
  }

  const prefill = readPrefill(s)!;
  const manuscript = s.kind === "text" ? await prisma.manuscript.findFirst({ where: { sourceId: id }, orderBy: { version: "desc" } }) : null;
  const shownText = manuscript?.body ?? s.text ?? "";
  const draft = readDraft(s);
  const words = (await prisma.sensitiveWord.findMany()).map((w) => w.word);
  const hits = readHits(s.hits);
  const hitWords = [...new Set(hits.map((h) => h.word))];
  const rc = readRoughCut(s);
  return (
    <>
      {head}
      <DraftForm
        id={id}
        kind={s.kind === "audio" || s.kind === "video" ? s.kind : "text"}
        orient={s.orient === "v" ? "v" : "h"}
        mediaPanel={rc && s.durationSec ? <CutPanel id={id} rc={rc} duration={s.durationSec} /> : undefined}
        draft={draft}
        titleAlts={[prefill.understand.title, ...readStrings(s.titleAlts)]}
        reasons={prefill.understand.reasons}
        edited={readStrings(s.edited)}
        hitWords={hitWords}
        available={availablePlatforms(s.kind as SourceKind, s.orient as Orient)}
        decisions={sourceDecisions(s)}
        failed={s.status === "failed" ? s.error : null}
        excerpt={shownText.slice(0, 400)}
        excerptHits={scanSensitive(shownText.slice(0, 400), words)}
        size={s.sizeBytes}
      />
    </>
  );
}
