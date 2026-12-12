import { formatTime, type Transcript } from "./transcript";

export type VideoChapter = { sentence: number; title: string };

export function videoChapters(transcript: Transcript, proposed: VideoChapter[]): string {
  const candidates = proposed.filter((chapter) => Number.isInteger(chapter.sentence) && transcript.sentences[chapter.sentence] && chapter.title.trim());
  const selected = [{ at: 0, title: "开场" }];
  for (const chapter of candidates.sort((left, right) => left.sentence - right.sentence)) {
    const at = Math.floor(transcript.sentences[chapter.sentence]!.start);
    if (at - selected.at(-1)!.at < 10 || transcript.duration - at < 10 || selected.length >= 8) continue;
    selected.push({ at, title: chapter.title.replace(/[\r\n]+/g, " ").trim() });
  }
  if (selected.length < 3) {
    selected.splice(1);
    for (const sentence of transcript.sentences) {
      const at = Math.floor(sentence.start);
      if (at - selected.at(-1)!.at < 10 || transcript.duration - at < 10 || selected.length >= 8) continue;
      selected.push({ at, title: [...sentence.text.replace(/[\r\n]+/g, " ").trim()].slice(0, 24).join("") });
    }
  }
  if (selected.length < 3) return "";
  return selected.map((chapter) => `${formatTime(chapter.at)} ${chapter.title}`).join("\n");
}
