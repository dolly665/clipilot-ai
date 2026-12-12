import fs from "node:fs/promises";
import path from "node:path";
import type { DerivativeContent } from "@/domain/derivatives";
import { prisma } from "@/server/app";
import { deckKey } from "@/domain/card-deck";
import { cardDir } from "@/server/publish/cards";
import { resolveData } from "@/server/storage";

const PNG = [0x89, 0x50, 0x4e, 0x47];
const MAX_CARDS = 20;

/**
 * 存审核页画好的图卡（PNG），小红书图文自动填表时上传这些图。
 * 表单：deck = 画图时用的图卡文字（JSON），card = 每张图，按顺序。
 */
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const d = await prisma.derivative.findUnique({ where: { id: (await params).id }, include: { source: true } });
  const c = d?.content as DerivativeContent | null | undefined;
  if (!d || c?.kind !== "post" || d.platform !== "xhsn") return Response.json({ error: "这条成品没有要存的图卡" }, { status: 404 });
  if (d.source.status !== "review") return Response.json({ error: "只有待审核的内容能改图卡" }, { status: 400 });

  const form = await req.formData().catch(() => null);
  const deck = form?.get("deck");
  const cards = (form?.getAll("card") ?? []).filter((f): f is File => typeof f !== "string");
  if (typeof deck !== "string" || !cards.length || cards.length > MAX_CARDS) return Response.json({ error: "图卡数据不对" }, { status: 400 });
  // 只接受和数据库里一致的图卡文字：画的是没保存的草稿时不存，免得发出去的图和文字对不上
  if (deck !== deckKey(c)) return Response.json({ error: "图卡文字还没保存", stale: true }, { status: 409 });

  const bufs: Buffer[] = [];
  for (const f of cards) {
    const b = Buffer.from(await f.arrayBuffer());
    if (b.length < 1000 || b.length > 8 * 1024 * 1024 || PNG.some((x, i) => b[i] !== x)) return Response.json({ error: "图卡图片不对" }, { status: 400 });
    bufs.push(b);
  }

  const dir = resolveData(cardDir(d.sourceId, "xhsn"));
  await fs.rm(dir, { recursive: true, force: true });
  await fs.mkdir(dir, { recursive: true });
  await Promise.all(bufs.map((b, i) => fs.writeFile(path.join(dir, `${String(i + 1).padStart(2, "0")}.png`), b)));
  await fs.writeFile(path.join(dir, "deck.json"), deck);
  return Response.json({ ok: true, count: bufs.length });
}
