import { describe, expect, it } from "vitest";
import type { AiProvider } from "./index";
import { essayText } from "./tasks";

const stub = (reply: string): AiProvider & { seen: string[] } => {
  const seen: string[] = [];
  return {
    name: "stub",
    model: "stub",
    seen,
    async complete(req) {
      seen.push(req.user);
      return reply;
    },
  } as AiProvider & { seen: string[] };
};

describe("essayText", () => {
  it("去掉转写工具的行，带上错字表，字数太少时提醒", async () => {
    const p = stub("# 标题\n\n很短。");
    const raw = "AI总结\n一段摘要。\n以上由AI大模型生成，可能包含不准确的信息。\n说话人1 00:00:01\n" + "我刚突然发现修行不是爬天梯。".repeat(20);
    const r = await essayText(raw, { provider: p });
    expect(r.prompt.name).toBe("essay");
    expect(p.seen[0]).not.toContain("说话人1");
    expect(p.seen[0]).toContain("大自在身");
    expect(r.warnings.join()).toContain("去掉了转写工具");
    expect(r.warnings.join()).toContain("请检查有没有漏掉观点");
  });
});
