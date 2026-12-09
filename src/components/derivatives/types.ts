import type { DerivativeContent, DerivativeKind } from "@/domain/derivatives";
import type { SourceKind } from "@/domain/types";

/**
 * 一件成品在界面上要的全部数据。只放能直接传给浏览器的值（不放 Date、Prisma 对象），
 * 服务端组件和客户端组件都能用。从数据库的一行转过来用 toDerivativeData()。
 */
export type DerivativeData = {
  id: string;
  kind: DerivativeKind;
  /** 按平台各一条的成品（短帖、视频文案）才有 */
  platform: string | null;
  templateKey: string | null;
  templateVersion: number | null;
  /** 生成时合规检查命中的敏感词处数（自动结果） */
  hitCount: number;
  content: DerivativeContent;
};

/** 成品所属的源头素材里，展示时要用到的几项 */
export type SourceInfo = {
  /** 源头 ID：每个派生成品都挂在它下面 */
  id: string;
  kind: SourceKind;
  /** 文件名、封面标题、图卡署名的前缀 */
  title: string;
};

/** 回调的返回值，和 src/app/actions.ts 的 ActionResult 一样 */
export type CallbackResult = { error?: string };

/**
 * 改成品内容。给了才出现「就地改」的输入框和「保存修改」按钮；不给就是只读。
 * 一般传一个 server action：(derivativeId, content) => Promise<{ error? }>，后端要重跑合规检查。
 */
export type SaveDerivative = (derivativeId: string, content: DerivativeContent) => Promise<CallbackResult>;
/** 重新生成这一件。给了才出现「重新生成」按钮。 */
export type RegenerateDerivative = (derivativeId: string) => Promise<CallbackResult>;

/** 每个成品组件都收这几项 */
export type DerivativeProps = {
  d: DerivativeData;
  source: SourceInfo;
  /** 敏感词库：用来在文字里标出命中的词（改的时候实时标） */
  words?: readonly string[];
  onSave?: SaveDerivative;
  onRegenerate?: RegenerateDerivative;
  /** 封面能不能「设为发布封面」（已批准的内容不能再改） */
  locked?: boolean;
};

/** 数据库里的一行 Derivative（或任何长得像它的对象）→ DerivativeData。纯函数，不查库。 */
export function toDerivativeData(row: {
  id: string;
  kind: string;
  platform: string | null;
  templateKey: string | null;
  templateVersion: number | null;
  hits: unknown;
  content: unknown;
}): DerivativeData {
  return {
    id: row.id,
    kind: row.kind as DerivativeKind,
    platform: row.platform,
    templateKey: row.templateKey,
    templateVersion: row.templateVersion,
    hitCount: Array.isArray(row.hits) ? row.hits.length : 0,
    content: row.content as DerivativeContent,
  };
}

/** 一组行 → DerivativeData[]，还没生成出内容（content 为空）的跳过 */
export function toDerivativeList(rows: Parameters<typeof toDerivativeData>[0][]): DerivativeData[] {
  return rows.filter((r) => r.content != null && typeof r.content === "object").map(toDerivativeData);
}
