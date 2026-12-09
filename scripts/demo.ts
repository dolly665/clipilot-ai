/**
 * 一条命令打开清清演示（Windows PowerShell / macOS / Linux 通用，不用 bash、cp 这类命令）。
 *
 *   npm run demo         没有 .env 就从 .env.example 复制 → 建数据目录 → 建库 → 默认数据 → 演示内容 → 启动 http://localhost:3000
 *   npm run demo:reset   只删演示内容（ID 以 demo- 开头），再重新写入；你自己的内容不动
 *   npm run demo:reset -- --clear   只删演示内容，不再写入
 *
 * 选项：--no-start 只准备数据、不启动；--port=3001 换端口。
 */
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { config } from "dotenv";

const root = path.resolve(import.meta.dirname, "..");
const args = process.argv.slice(2);
const clear = args.includes("--clear");
const reset = clear || args.includes("--reset");
const start = !reset && !args.includes("--no-start");
const port = /^--port=(\d+)$/.exec(args.find((a) => a.startsWith("--port=")) ?? "")?.[1] ?? process.env.PORT ?? "3000";

const say = (s: string) => console.log(`[清清] ${s}`);
function die(s: string): never {
  console.error(`\n[清清] ${s}\n`);
  process.exit(1);
}

// 0. Node 版本
const major = Number(process.versions.node.split(".")[0]);
if (major < 22) die(`需要 Node 22 或更高，当前是 ${process.versions.node}。到 https://nodejs.org 下载 LTS 版，装好后重开 PowerShell 再试。`);

// 1. .env
const envPath = path.join(root, ".env");
if (!fs.existsSync(envPath)) {
  fs.copyFileSync(path.join(root, ".env.example"), envPath);
  say("没有 .env，已从 .env.example 复制一份（AI 和语音识别都用 fake，不联网、不要密钥）。");
}
config({ path: envPath, quiet: true });
process.chdir(root);
say(`AI：${process.env.AI_PROVIDER || "fake"}，语音识别：${process.env.ASR_PROVIDER || "fake"}`);

// 2. 数据目录
const { dataDir } = await import("../src/server/env");
const data = dataDir();
try {
  fs.mkdirSync(data, { recursive: true });
  fs.accessSync(data, fs.constants.W_OK);
} catch (e) {
  die(`数据目录 ${data} 建不了或不能写：${e instanceof Error ? e.message : e}。检查 .env 里的 DATA_DIR。`);
}
say(`数据目录：${data}`);

// 3. 建库（prisma db push），用当前 Node 直接跑 prisma，Windows 上不依赖 npx.cmd
const prismaCli = path.join(root, "node_modules", "prisma", "build", "index.js");
if (!fs.existsSync(prismaCli)) die("没找到 prisma。先在这个目录里运行：npm install");
const push = spawnSync(process.execPath, [prismaCli, "db", "push"], { stdio: "inherit", env: process.env });
if (push.status !== 0) die("建库失败（prisma db push）。看上面的报错；常见原因是 DATABASE_URL 写错或数据目录没权限。");

// 4. 默认数据 + 演示内容
const { createPrisma } = await import("../src/server/db");
const { seed } = await import("../src/server/seed");
const { seedDemo, removeDemo } = await import("../src/server/demo-seed");
const prisma = createPrisma();
try {
  const s = await seed(prisma);
  say(`默认敏感词：新补 ${s.words} 个`);
  if (reset) say(`删掉了 ${await removeDemo(prisma)} 条旧演示内容（只删 demo- 开头的）`);
  if (!clear) {
    const r = await seedDemo(prisma);
    say(r.created ? `写入了 ${r.sources} 条演示内容` : "已经有演示内容，跳过（想重来：npm run demo:reset）");
  }
} catch (e) {
  die(`写入数据失败：${e instanceof Error ? e.stack : e}`);
} finally {
  await prisma.$disconnect();
}

// 5. ffmpeg 只是提醒：演示不需要，自己上传视频、音频才需要
const ff = spawnSync(process.env.FFMPEG_PATH || "ffmpeg", ["-version"], { stdio: "ignore" });
if (ff.status !== 0) say("提醒：没找到 ffmpeg。演示不受影响；以后要上传视频、音频再装（PowerShell：winget install Gyan.FFmpeg）。");

if (!start) {
  say(clear ? "演示内容已删除。运行 npm run dev 打开清清。" : reset ? "演示内容已重置。运行 npm run demo 或 npm run dev 打开清清。" : "数据准备好了。运行 npm run dev 打开清清。");
  process.exit(0);
}

// 6. 启动 next dev
const nextCli = path.join(root, "node_modules", "next", "dist", "bin", "next");
if (!fs.existsSync(nextCli)) die("没找到 next。先在这个目录里运行：npm install");
say(`正在启动，好了以后用浏览器打开 → http://localhost:${port}   （停止：按 Ctrl+C）`);
const child = spawn(process.execPath, [nextCli, "dev", "--port", port], { stdio: "inherit", env: process.env });
const stop = () => child.kill("SIGINT");
process.on("SIGINT", stop);
process.on("SIGTERM", stop);
child.on("exit", (code) => process.exit(code ?? 0));
