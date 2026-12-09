import Link from "next/link";
import { PageHead } from "@/components/PageHead";
import { DecisionChip } from "@/components/ui/DecisionChip";
import { Icon } from "@/components/ui/icons";
import { activePromptVersion, promptNames, promptVars, promptVersionList, readPromptRaw } from "@/server/ai/prompts";
import { PromptEditor } from "./PromptEditor";

export const dynamic = "force-dynamic";

/** 任务名 → 分组和显示名 */
const META: Record<string, [string, string]> = {
  "text-kind": ["文字", "判断：转写稿还是成稿"],
  polish: ["文字", "润色成底稿"],
  longform: ["文字", "长文排版"],
  "short-posts": ["文字", "短帖和图卡"],
  zhihu: ["文字", "知乎问题和想法"],
  "spoken-article": ["音视频", "口播整理成文章"],
  shownotes: ["音视频", "播客节目说明"],
  "video-copy": ["音视频", "视频平台文案"],
  understand: ["通用", "预填：标题、类型、主题"],
};
const GROUPS = ["通用", "文字", "音视频", "其他"];

export default async function TemplatesPage({ searchParams }: { searchParams: Promise<{ t?: string; v?: string; saved?: string }> }) {
  const sp = await searchParams;
  const names = promptNames();
  const items = names
    .map((n) => ({ name: n, group: META[n]?.[0] ?? "其他", label: META[n]?.[1] ?? n, versions: promptVersionList(n), active: activePromptVersion(n) }))
    .sort((a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group));
  const picked = items.find((i) => i.name === sp.t);
  const cur = picked ?? items[0]!;
  const latest = cur.versions.at(-1)!.version;
  const v = cur.versions.find((x) => String(x.version) === sp.v)?.version ?? cur.active ?? latest;
  const raw = readPromptRaw(cur.name, v);
  const vars = promptVars(readPromptRaw(cur.name, latest));

  return (
    <>
      <PageHead title="模板" desc="每类成品一个提示词，生成时按它来写。改了会存成新版本，旧版本和已生成的内容都不受影响。" />
      {/* 手机上：没点开某个模板时只看列表，点开后只看编辑（左上角返回） */}
      <div className={`tpl-wrap${picked ? " editing" : ""}`}>
        <nav className="card tpl-list" aria-label="模板列表">
          {items.map((i, k) => (
            <div key={i.name}>
              {i.group !== items[k - 1]?.group && <div className="grp">{i.group}</div>}
              <Link href={`/templates?t=${i.name}`} scroll={false} className={i.name === cur.name ? "on" : ""} aria-current={i.name === cur.name ? "true" : undefined}>
                <span>{i.label}</span>
                <span className="num">v{i.active}</span>
                <Icon name="chev" size="sm" className="show-m" />
              </Link>
            </div>
          ))}
        </nav>
        <div className="tpl-editor">
          <section className="card">
            <div className="card-h">
              <h2>
                <Link className="btn ghost icon sm show-m" href="/templates" aria-label="返回模板列表">
                  <Icon name="back" />
                </Link>
                {cur.label}
                <span className="idtag">v{v}</span>
              </h2>
              <span className="meta mono">{cur.name}</span>
            </div>
            <div className="card-b vstack">
              {sp.saved && cur.versions.some((x) => String(x.version) === sp.saved) && (
                <p className="formmsg ok" role="status">
                  已存为 v{sp.saved}，以后生成都用这个版本。旧版本还在，下面的版本历史里能看。
                </p>
              )}
              {cur.versions.some((x) => x.shadowed) && (
                <div className="callout warn">
                  <Icon name="info" />
                  <div>
                    <p>仓库里后来也出了同号的版本，现在用的是你改的那份。</p>
                  </div>
                </div>
              )}
              <PromptEditor key={`${cur.name}-${v}`} name={cur.name} body={raw} isLatest={v === latest} vars={vars} />
            </div>
          </section>
          <section className="card vers">
            <div className="card-h">
              <h2>
                <Icon name="hist" />
                版本历史
              </h2>
              <span className="meta">{cur.versions.length} 个版本</span>
            </div>
            <div className="rows">
              {[...cur.versions].reverse().map((x) => (
                <div className="row" key={x.version}>
                  <span className="idtag">v{x.version}</span>
                  <div className="t">
                    <b>{x.source === "user" ? "你在清清里改的" : "仓库里的版本"}</b>
                    <span>{x.version === v ? "正在看" : x.version === latest ? "最新" : "旧版本"}</span>
                  </div>
                  <div className="acts">
                    {x.source === "user" && <DecisionChip kind="edited" />}
                    {x.version === cur.active && <span className="chip acc">在用</span>}
                    {x.version !== v && (
                      <Link className="btn sm" href={`/templates?t=${cur.name}&v=${x.version}`} scroll={false}>
                        看这个版本
                      </Link>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
