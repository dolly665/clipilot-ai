/**
 * 图卡文字的指纹：审核页存图卡时连同它一起存，发布前对一下，
 * 防止发出去的图和改过的文字对不上。页面和服务端用同一个函数，保证写法一致。
 */
export function deckKey(c: { cover?: { title: string; subtitle: string } | null; cards?: { title: string; body: string }[] | null }): string {
  const cover = c.cover ? { title: c.cover.title, subtitle: c.cover.subtitle } : null;
  const cards = (c.cards ?? []).map((k) => ({ title: k.title, body: k.body }));
  return JSON.stringify({ cover, cards });
}
