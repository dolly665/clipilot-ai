import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import path from "node:path";
import type { Sentence, Transcript } from "@/domain/transcript";
import { extractFrames } from "./ffmpeg";

function sharpness(file: string): Promise<number> {
  return new Promise((resolve, reject) => {
    const child = spawn(process.env.FFMPEG_PATH || "ffmpeg", ["-v", "error", "-i", file, "-vf", "scale=160:90,format=gray", "-frames:v", "1", "-f", "rawvideo", "pipe:1"]);
    const chunks: Buffer[] = [];
    child.stdout.on("data", (chunk: Buffer) => chunks.push(chunk));
    child.stderr.resume();
    child.on("error", reject);
    child.on("close", (code) => {
      if (code !== 0) return reject(new Error("无法评估封面清晰度"));
      const pixels = Buffer.concat(chunks);
      let score = 0;
      for (let index = 161; index < pixels.length - 160; index++) {
        if (index % 160 === 0 || index % 160 === 159) continue;
        const edge = 4 * pixels[index]! - pixels[index - 1]! - pixels[index + 1]! - pixels[index - 160]! - pixels[index + 160]!;
        score += edge * edge;
      }
      resolve(score / Math.max(1, pixels.length));
    });
  });
}

export async function pickCoverFrames(video: string, transcript: Transcript, selected: number[], outDir: string): Promise<string[]> {
  const anchors = [...new Set(selected)].map((index) => transcript.sentences[index]).filter((sentence): sentence is Sentence => !!sentence && sentence.end > sentence.start).slice(0, 3);
  while (anchors.length < 3) {
    const fraction = [0.15, 0.45, 0.75][anchors.length]!;
    const start = transcript.duration * fraction;
    anchors.push({ start, end: start + 0.5, text: "", from: 0, to: 0 });
  }
  const result: string[] = [];
  for (const [index, sentence] of anchors.entries()) {
    const times = [0.2, 0.5, 0.8].map((fraction) => Math.max(0, Math.min(transcript.duration - 0.05, sentence.start + (sentence.end - sentence.start) * fraction)));
    const directory = path.join(outDir, `candidate-${index}`);
    try {
      const frames = await extractFrames(video, times, directory);
      const scores = await Promise.all(frames.map(sharpness));
      const best = scores.indexOf(Math.max(...scores));
      const target = path.join(outDir, `selected-${index}.jpg`);
      await fs.copyFile(frames[best]!, target);
      result.push(target);
    } finally {
      await fs.rm(directory, { recursive: true, force: true });
    }
  }
  return result;
}
