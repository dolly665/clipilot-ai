import { createElement as h } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PUBLISH_STATUS } from "@/domain/types";
import { Button, buttonClass } from "./Button";
import { DecisionChip } from "./DecisionChip";
import { Eyebrow } from "./Eyebrow";
import { RegionMark } from "./RegionMark";
import { ResultPill } from "./ResultPill";
import { StatusDot } from "./StatusDot";
import { Tile } from "./Tile";
import { DECISION_KIND, JOB_STEP, RESULT_KIND, SOURCE_STEP, stepOf, type DecisionKind, type ResultKind } from "./status";

const html = (el: Parameters<typeof renderToStaticMarkup>[0]) => renderToStaticMarkup(el);

describe("ResultPill：自动步骤的结果", () => {
  const cases: [ResultKind, string, string][] = [
    ["pass", "通过", "rs-pass"],
    ["person", "需要你看", "rs-pend"],
    ["missing", "缺信息", "rs-info"],
    ["blocked", "拦截", "rs-fail"],
    ["ai", "AI 预填", "rs-ai"],
  ];
  it.each(cases)("%s → %s", (kind, text, cls) => {
    const out = html(h(ResultPill, { kind }));
    expect(out).toContain(text);
    expect(out).toContain(`class="rs ${cls}"`);
    expect(out).toContain('aria-hidden="true"'); // 图标不读出来
  });
  it("带数量", () => {
    const out = html(h(ResultPill, { kind: "person", count: 2, unit: " 处" }));
    expect(out).toContain('<b class="rs-n">2</b> 处需要你看');
  });
  it("五种结果的字和色调互不相同", () => {
    const v = Object.values(RESULT_KIND);
    expect(new Set(v.map((x) => x.label)).size).toBe(5);
    expect(new Set(v.map((x) => x.tone)).size).toBe(5);
  });
});

describe("DecisionChip：人的决定", () => {
  const cases: [DecisionKind, string][] = [
    ["approved", "你批准了"],
    ["withdrawn", "你撤回了"],
    ["edited", "你改过"],
    ["manual", "你手动发的"],
  ];
  it.each(cases)("%s → %s，带人像图标", (kind, text) => {
    const out = html(h(DecisionChip, { kind, when: "今天 10:24" }));
    expect(out).toContain(text);
    expect(out).toContain(`dcn dcn-${DECISION_KIND[kind].tone}`);
    expect(out).toContain('<span class="dcn-x">今天 10:24</span>');
    expect(out).toContain("<svg");
  });
  it("决定的文字都以「你」开头", () => {
    for (const k of Object.values(DECISION_KIND)) expect(k.label.startsWith("你")).toBe(true);
  });
});

describe("StatusDot：进行到哪一步", () => {
  it("PublishJob 的每个状态都有中文和色调", () => {
    for (const s of Object.keys(PUBLISH_STATUS)) {
      const step = stepOf("job", s);
      expect(step.label).not.toBe(s);
      expect(step.label).toMatch(/[一-龥]/);
    }
    expect(Object.keys(JOB_STEP).sort()).toEqual(Object.keys(PUBLISH_STATUS).sort());
  });
  it("Source 的每个状态（schema 注释里的流程）都有中文", () => {
    for (const s of ["processing", "drafting", "prefilled", "generating", "review", "approved", "failed"]) {
      expect(SOURCE_STEP[s]).toBeDefined();
    }
  });
  it("关键映射", () => {
    expect(stepOf("job", "awaiting_click")).toEqual({ label: "等你点发布", tone: "wait" });
    expect(stepOf("job", "published")).toEqual({ label: "已发布", tone: "done" });
    expect(stepOf("job", "compliance_blocked")).toEqual({ label: "合规拦截", tone: "stop" });
    expect(stepOf("job", "uploading").tone).toBe("now");
    expect(stepOf("source", "generating")).toEqual({ label: "生成中", tone: "now" });
    expect(stepOf("source", "review")).toEqual({ label: "待审核", tone: "wait" });
    expect(stepOf("derivative", "failed").tone).toBe("stop");
  });
  it("不认识的状态原样显示成灰点，不报错", () => {
    expect(stepOf("job", "weird")).toEqual({ label: "weird", tone: "idle" });
    expect(stepOf("source", "toString")).toEqual({ label: "toString", tone: "idle" });
  });
  it("渲染：圆点对读屏隐藏，文字可读", () => {
    const out = html(h(StatusDot, { entity: "job", status: "awaiting_click" }));
    expect(out).toContain('class="wh wh-wait"');
    expect(out).toContain('<i aria-hidden="true"></i>等你点发布');
  });
  it("直接给色调和文字", () => {
    const out = html(h(StatusDot, { tone: "idle", children: "没跑：仅海外" }));
    expect(out).toContain("wh-idle");
    expect(out).toContain("没跑：仅海外");
  });
});

describe("RegionMark", () => {
  it("国内实心点、海外空心圈", () => {
    expect(html(h(RegionMark, { region: "cn" }))).toBe('<span class="rg cn" data-shape="solid">国内</span>');
    expect(html(h(RegionMark, { region: "os" }))).toBe('<span class="rg os" data-shape="ring">海外</span>');
  });
});

describe("Button / Tile / Eyebrow", () => {
  it("buttonClass", () => {
    expect(buttonClass()).toBe("btn");
    expect(buttonClass("primary", "sm")).toBe("btn primary sm");
    expect(buttonClass("danger", "md", "x")).toBe("btn danger x");
  });
  it("加载中：禁用 + aria-busy + 转圈", () => {
    const out = html(h(Button, { variant: "primary", loading: true }, "正在批准…"));
    expect(out).toContain('class="btn primary"');
    expect(out).toContain("disabled");
    expect(out).toContain('aria-busy="true"');
    expect(out).toContain('class="spin"');
    expect(out).toContain('type="button"');
  });
  it("Tile 有标题时渲染 h2 和内容区", () => {
    const out = html(h(Tile, { title: "需要你处理", icon: "hand", meta: "6 件" }, "内容"));
    expect(out).toContain('<section class="card">');
    expect(out).toContain("需要你处理</h2>");
    expect(out).toContain('<span class="meta">6 件</span>');
    expect(out).toContain('<div class="card-b">内容</div>');
  });
  it("Eyebrow", () => {
    expect(html(h(Eyebrow, null, "本月"))).toBe('<div class="eyebrow">本月</div>');
  });
});
