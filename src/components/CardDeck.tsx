"use client";

import { useEffect, useRef, useState } from "react";
import { deckKey } from "@/domain/card-deck";

export type Deck = { cover: { title: string; subtitle: string }; cards: { title: string; body: string }[] };

const W = 1080;
const H = 1440;
const SERIF = '"Noto Serif SC","Songti SC","STSong",serif';
const SANS = '"Noto Sans SC","PingFang SC","Microsoft YaHei",sans-serif';
/** 行首不能出现的标点 */
const NO_LINE_START = "，。！？、；：）」』》”’…—,.!?;:)";

const THEMES = {
  xhsn: { bg: ["#FFF7EE", "#FCE9D6"], ink: "#2B1D12", accent: "#C2410C", soft: "#8A6A52" },
  gzhp: { bg: ["#F1F7F5", "#DCEBE6"], ink: "#16201D", accent: "#1D6B60", soft: "#5A6964" },
} as const;

function wrap(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  for (const para of text.split("\n")) {
    let line = "";
    for (const ch of [...para]) {
      if (ctx.measureText(line + ch).width > maxWidth && line && !NO_LINE_START.includes(ch)) {
        lines.push(line);
        line = ch;
      } else line += ch;
    }
    lines.push(line);
  }
  return lines;
}

function drawCard(canvas: HTMLCanvasElement, theme: (typeof THEMES)[keyof typeof THEMES], page: number, total: number, card: { title: string; body?: string; subtitle?: string }, isCover: boolean, signature: string) {
  const ctx = canvas.getContext("2d")!;
  canvas.width = W;
  canvas.height = H;
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, theme.bg[0]);
  g.addColorStop(1, theme.bg[1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  const pad = 110;

  if (isCover) {
    ctx.fillStyle = theme.accent;
    ctx.fillRect(pad, 380, 90, 10);
    ctx.fillStyle = theme.ink;
    ctx.font = `700 108px ${SERIF}`;
    const lines = wrap(ctx, card.title, W - pad * 2);
    lines.forEach((l, i) => ctx.fillText(l, pad, 560 + i * 150));
    if (card.subtitle) {
      ctx.fillStyle = theme.soft;
      ctx.font = `400 48px ${SANS}`;
      wrap(ctx, card.subtitle, W - pad * 2).forEach((l, i) => ctx.fillText(l, pad, 560 + lines.length * 150 + 40 + i * 70));
    }
  } else {
    ctx.fillStyle = theme.accent;
    ctx.font = `500 40px ${SANS}`;
    ctx.fillText(String(page - 1).padStart(2, "0"), pad, 230); // 封面不算，内容卡从 01 开始
    ctx.fillStyle = theme.ink;
    ctx.font = `700 76px ${SERIF}`;
    const tl = wrap(ctx, card.title, W - pad * 2);
    tl.forEach((l, i) => ctx.fillText(l, pad, 360 + i * 104));
    let y = 360 + tl.length * 104 + 60;
    ctx.fillStyle = theme.accent;
    ctx.fillRect(pad, y - 30, 70, 6);
    ctx.fillStyle = theme.ink;
    ctx.font = `400 50px ${SANS}`;
    for (const l of wrap(ctx, card.body ?? "", W - pad * 2)) {
      y += 88;
      ctx.fillText(l, pad, y);
    }
  }
  ctx.fillStyle = theme.soft;
  ctx.font = `500 34px ${SANS}`;
  ctx.fillText(signature, pad, H - 100);
  ctx.textAlign = "right";
  ctx.fillText(`${page} / ${total}`, W - pad, H - 100);
  ctx.textAlign = "left";
}

/** 3:4 图卡：在浏览器里画，用页面已加载的中文字体，可单张或全部下载 PNG */
/**
 * saveTo：成品 ID。给了就在画好后把图卡存进清清（小红书图文自动填表时上传这组图）。
 * 只在内容待审核、且文字已保存（没有未保存的修改）时给，存的图才和要发的文字一致。
 */
export function CardDeck({ deck, platform, name, signature, saveTo }: { deck: Deck; platform: "xhsn" | "gzhp"; name: string; signature: string; saveTo?: string }) {
  const refs = useRef<(HTMLCanvasElement | null)[]>([]);
  const [ready, setReady] = useState(false);
  const [drawn, setDrawn] = useState(0);
  const [stored, setStored] = useState<"" | "saving" | "ok" | string>("");
  const pages = [{ ...deck.cover, isCover: true }, ...deck.cards.map((c) => ({ ...c, isCover: false }))];

  useEffect(() => {
    let cancelled = false;
    const allText = [deck.cover.title, deck.cover.subtitle, ...deck.cards.flatMap((c) => [c.title, c.body]), signature + "0123456789/"].join("");
    // 先按图卡上实际用到的字加载字体子集，否则画布会用后备字体
    Promise.all([
      document.fonts.load(`700 76px "Noto Serif SC"`, allText),
      document.fonts.load(`400 50px "Noto Sans SC"`, allText),
      document.fonts.load(`500 40px "Noto Sans SC"`, allText),
    ])
      .catch(() => undefined)
      .then(() => {
        if (cancelled) return;
        pages.forEach((p, i) => {
          const c = refs.current[i];
          if (c) drawCard(c, THEMES[platform], i + 1, pages.length, p, p.isCover, signature);
        });
        setReady(true);
        setDrawn((n) => n + 1);
      });
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(deck), platform, signature]);

  // 画好（或重画）后自动存一份，不用你点
  useEffect(() => {
    if (!saveTo || !drawn) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      setStored("saving");
      const blobs = await Promise.all(refs.current.slice(0, pages.length).map((c) => new Promise<Blob | null>((r) => (c ? c.toBlob(r, "image/png") : r(null)))));
      if (cancelled) return;
      if (blobs.some((b) => !b)) return setStored("没能生成图片");
      const form = new FormData();
      form.set("deck", deckKey(deck));
      blobs.forEach((b, i) => form.append("card", b!, `${String(i + 1).padStart(2, "0")}.png`));
      const res = await fetch(`/api/derivatives/${saveTo}/cards`, { method: "POST", body: form }).catch(() => null);
      const j = (await res?.json().catch(() => ({}))) as { error?: string } | undefined;
      if (!cancelled) setStored(res?.ok ? "ok" : j?.error ?? "存图卡失败");
    }, 600);
    return () => { cancelled = true; clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [saveTo, drawn]);

  const download = (i: number) =>
    new Promise<void>((resolve) => {
      refs.current[i]?.toBlob((blob) => {
        if (!blob) return resolve();
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = `${name}-${String(i + 1).padStart(2, "0")}.png`;
        a.click();
        setTimeout(() => { URL.revokeObjectURL(a.href); resolve(); }, 300);
      }, "image/png");
    });

  return (
    <div className="vstack">
      <div className="card-deck">
        {pages.map((p, i) => (
          <button key={i} type="button" className="card-thumb" title="下载这张" onClick={() => download(i)}>
            <canvas ref={(el) => { refs.current[i] = el; }} width={W} height={H} />
          </button>
        ))}
      </div>
      <div className="hstack">
        <span className="xs muted spacer">
          {pages.length} 张 · 1080×1440 · 点单张下载
          {saveTo && stored && (
            <span className={stored === "ok" || stored === "saving" ? "" : "err"} aria-live="polite">
              {" · "}
              {stored === "ok" ? "已存进清清，发布时用这组图" : stored === "saving" ? "正在存图卡…" : stored}
            </span>
          )}
        </span>
        <button type="button" className="btn sm" disabled={!ready} onClick={async () => { for (let i = 0; i < pages.length; i++) await download(i); }}>
          全部下载
        </button>
      </div>
    </div>
  );
}
