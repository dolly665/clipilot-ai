/**
 * 三种状态标记的「字 + 图标 + 色调」映射，纯数据，组件和测试都从这里取。
 * 规则（见 ./README.md）：
 *   自动步骤的结果 → ResultPill（圆角药丸）
 *   人的决定       → DecisionChip（实心方块 + 人像）
 *   进行到哪一步   → StatusDot（圆点 + 文字）
 * 三者绝不混用。
 */
import { PUBLISH_STATUS, REGION_LABEL, type PublishStatus, type Region } from "@/domain/types";
import type { IconName } from "./icons";

/* ---------- 1. 自动步骤的结果 ---------- */
export type ResultKind = "pass" | "person" | "missing" | "blocked" | "ai";
/** 色调对应 CSS 里的 .rs-<tone> */
export type ResultTone = "pass" | "pend" | "info" | "fail" | "ai";

export const RESULT_KIND: Record<ResultKind, { label: string; icon: IconName; tone: ResultTone }> = {
  pass: { label: "通过", icon: "checkc", tone: "pass" },
  person: { label: "需要你看", icon: "user", tone: "pend" },
  missing: { label: "缺信息", icon: "info", tone: "info" },
  blocked: { label: "拦截", icon: "lock", tone: "fail" },
  ai: { label: "AI 预填", icon: "spark", tone: "ai" },
};

/* ---------- 2. 人的决定 ---------- */
export type DecisionKind = "approved" | "withdrawn" | "edited" | "manual";
export type DecisionTone = "pass" | "info";

export const DECISION_KIND: Record<DecisionKind, { label: string; tone: DecisionTone }> = {
  approved: { label: "你批准了", tone: "pass" },
  withdrawn: { label: "你撤回了", tone: "info" },
  edited: { label: "你改过", tone: "info" },
  manual: { label: "你手动发的", tone: "pass" },
};

/* ---------- 3. 进行到哪一步 ---------- */
/** now = 清清正在做（青）；wait = 等你（琥珀）；done = 完成（绿）；stop = 停了（红）；idle = 还没轮到（灰） */
export type StepTone = "now" | "wait" | "done" | "stop" | "idle";
export type StepEntity = "job" | "source" | "derivative";

/** PublishJob.status（prisma/schema.prisma、src/domain/types.ts 的 PUBLISH_STATUS） */
export const JOB_STEP: Record<PublishStatus, { label: string; tone: StepTone }> = {
  pending_review: { label: PUBLISH_STATUS.pending_review, tone: "wait" }, // 待审
  approved: { label: PUBLISH_STATUS.approved, tone: "idle" }, // 已批准，还没排上
  queued: { label: PUBLISH_STATUS.queued, tone: "idle" }, // 排队
  uploading: { label: PUBLISH_STATUS.uploading, tone: "now" }, // 上传中
  awaiting_click: { label: "等你点发布", tone: "wait" },
  published: { label: PUBLISH_STATUS.published, tone: "done" }, // 已发布
  failed: { label: PUBLISH_STATUS.failed, tone: "stop" }, // 失败
  compliance_blocked: { label: PUBLISH_STATUS.compliance_blocked, tone: "stop" }, // 合规拦截
};

/** Source.status：processing → drafting → prefilled → generating → review → approved；任何一步可 failed */
export const SOURCE_STEP: Record<string, { label: string; tone: StepTone }> = {
  processing: { label: "处理中", tone: "now" },
  drafting: { label: "底稿待确认", tone: "wait" },
  prefilled: { label: "待确认", tone: "wait" },
  generating: { label: "生成中", tone: "now" },
  review: { label: "待审核", tone: "wait" },
  approved: { label: "已批准", tone: "done" },
  failed: { label: "失败", tone: "stop" },
};

/** Derivative.status：pending | ready | failed */
export const DERIVATIVE_STEP: Record<string, { label: string; tone: StepTone }> = {
  pending: { label: "生成中", tone: "now" },
  ready: { label: "已生成", tone: "done" },
  failed: { label: "失败", tone: "stop" },
};

const STEP_TABLE: Record<StepEntity, Record<string, { label: string; tone: StepTone }>> = {
  job: JOB_STEP,
  source: SOURCE_STEP,
  derivative: DERIVATIVE_STEP,
};

/** 状态值 → 中文 + 色调。不认识的值原样显示、灰色，不报错。 */
export function stepOf(entity: StepEntity, status: string): { label: string; tone: StepTone } {
  const table = STEP_TABLE[entity];
  return Object.hasOwn(table, status) ? table[status]! : { label: status, tone: "idle" };
}

/* ---------- 区域 ---------- */
export const REGION_MARK: Record<Region, { label: string; shape: "solid" | "ring" }> = {
  cn: { label: REGION_LABEL.cn, shape: "solid" },
  os: { label: REGION_LABEL.os, shape: "ring" },
};
