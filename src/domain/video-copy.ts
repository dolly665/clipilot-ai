export type VideoCopyOptions = {
  titles?: string[];
  recommended?: number;
  tagGroups?: { broad: string[]; category: string[]; niche: string[] };
};

export const VIDEO_DESC_LIMIT: Record<string, number> = { bili: 2000, sph: 1000, dy: 500, xhs: 1000, yt: 5000, yts: 1000 };

export function limitVideoText(text: string, limit: number): string {
  return [...text.trim()].slice(0, limit).join("");
}
