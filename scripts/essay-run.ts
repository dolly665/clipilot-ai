/**
 * 把一份口述（录音转文字）写成感悟短文（会调用真实模型、产生费用）：
 *   npx tsx scripts/essay-run.ts <口述.txt> [输出.txt]
 * 输出默认写到 data/essay/<文件名>.v<提示词版本>.txt。
 */
import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import { essayText } from "../src/server/ai/tasks";

const input = process.argv[2];
if (!input) throw new Error("用法：npx tsx scripts/essay-run.ts <口述.txt> [输出.txt]");
const r = await essayText(fs.readFileSync(input, "utf8"));
const out = process.argv[3] ?? path.join("data/essay", `${path.basename(input, path.extname(input))}.v${r.prompt.version}.txt`);
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, r.text);
console.log(`提示词 essay v${r.prompt.version}，输出：${out}`);
if (r.warnings.length) console.log("提醒：", r.warnings);
