import fs from "node:fs";
import { PageHead } from "@/components/PageHead";
import { Icon, ResultPill, StatusDot, buttonClass } from "@/components/ui/index";
import { METHOD_LABEL, PLATFORM_KEYS, PLATFORMS, type PlatformKey } from "@/domain/platforms";
import type { Region } from "@/domain/types";
import { TOPICS } from "@/domain/types";
import { prisma } from "@/server/app";
import { youtubeConfig, youtubeStatus } from "@/server/publish/youtube";
import { audioBackground } from "@/server/storage";
import { disconnectYoutube, removeWord } from "./actions";
import { PhotoForm } from "./PhotoForm";
import { WordForm } from "./WordForm";

export const dynamic = "force-dynamic";

/** 每个平台现在怎么发（自动发布在第二、三阶段接入，之前都是清清备好文案和文件、你手动发） */
const NOW: Partial<Record<PlatformKey, string>> = {
  gzh: "复制富文本粘进公众号后台。草稿箱接口要先确认个人订阅号有没有权限",
  gzhp: "复制文字、下载图卡后手动发",
  xyz: "下载播客音频手动上传。以后由清清生成 RSS，平台订阅",
  xmly: "下载播客音频手动上传。以后由清清生成 RSS，平台订阅",
  yt: "官方接口：批准后自动上传成片、字幕、封面，到点公开",
  yts: "和 YouTube 同一授权",
};
const RULES: [string, string][] = [
  ["横屏视频", "B站、视频号、YouTube + 公众号、小宇宙、喜马拉雅"],
  ["竖屏视频", "抖音、小红书、视频号、YouTube Shorts"],
  ["录屏教学", "默认不发播客"],
  ["Vlog", "只发视频"],
  ["音频", "小宇宙、喜马拉雅 + 公众号长文 + 配画面发 B站、视频号、YouTube"],
  ["长文本", "公众号、知乎 + 公众号贴图、小红书图文、微博、YouTube 社区帖"],
];

export default async function SettingsPage({ searchParams }: { searchParams: Promise<{ youtube?: string }> }) {
  const sp = await searchParams;
  const yt = await youtubeStatus();
  const redirectUri = youtubeConfig()?.redirectUri ?? "http://localhost:3000/api/connect/youtube/callback";
  const words = await prisma.sensitiveWord.findMany({ orderBy: { createdAt: "asc" } });
  const bg = await audioBackground();
  const bgStamp = bg ? Math.floor(fs.statSync(bg).mtimeMs) : 0;
  const osOnly = TOPICS.filter((t) => t.region === "os").map((t) => t.name);

  /** 平台连接是自动检查的结果 → 药丸；还没接自动发布的 → 圆点（进行到哪一步：还没轮到） */
  const state = (k: PlatformKey) => {
    const p = PLATFORMS[k];
    if ("tbd" in p && p.tbd) return <StatusDot tone="idle">以后再定</StatusDot>;
    if (k === "yt" || k === "yts") return yt.connected && yt.configured ? <ResultPill kind="pass" /> : <ResultPill kind="missing" />;
    return <StatusDot tone="idle">现在手动发</StatusDot>;
  };
  const platRows = (r: Region) =>
    PLATFORM_KEYS.filter((k) => PLATFORMS[k].region === r).map((k) => {
      const p = PLATFORMS[k];
      const tbd = "tbd" in p && p.tbd;
      return (
        <div className="row" key={k}>
          <div className="t">
            <b>{p.name}</b>
            <span>
              {tbd ? "还没决定做不做" : `${METHOD_LABEL[p.method]} · ${NOW[k] ?? "现在清清备好文案和文件，你手动发；以后接浏览器半自动，最后的「发布」由你点"}`}
            </span>
          </div>
          {state(k)}
        </div>
      );
    });

  return (
    <>
      <PageHead title="平台与规则" desc="每个平台怎么连、发什么，以及国内合规词库。" />
      <div className="rulebox" role="note">
        <div className="lock">
          <Icon name="lock" />
        </div>
        <div>
          <b>
            固定规则
            <span className="chip acc">
              <Icon name="lock" size="sm" />
              不能关闭
            </span>
          </b>
          <ul>
            <li>主题是「{osOnly.join("」「")}」→ 只发海外，所有国内平台（含公众号、小宇宙、喜马拉雅、知乎）都关掉。</li>
            <li>原文、转录稿或生成的文字命中词库 → 国内平台全部拦截，审核页标出位置。</li>
            <li>生成后的长文和文案会再查一遍。没有你批准，什么都不会发。</li>
          </ul>
        </div>
      </div>

      <div className="grid g-side">
        <div className="grid">
          <section className="card" id="youtube">
            <div className="card-h">
              <h2>
                <Icon name="plug" />
                自动发布 · YouTube
              </h2>
              {yt.connected && yt.configured ? <ResultPill kind="pass" /> : <ResultPill kind="missing" />}
            </div>
            <div className="card-b vstack">
              <p className="xs muted">官方接口：批准后自动上传成片、字幕、封面，到点公开。</p>
              {sp.youtube &&
                (sp.youtube === "ok" ? (
                  <div className="callout ok" role="status">
                    <Icon name="checkc" />
                    <div>
                      <b>YouTube 已连接</b>
                    </div>
                  </div>
                ) : (
                  <div className="callout bad" role="alert">
                    <Icon name="alert" />
                    <div>
                      <b>没连上</b>
                      <p>{sp.youtube}</p>
                    </div>
                  </div>
                ))}
              {yt.connected ? (
                <div className="hstack">
                  <span>
                    已连接频道：<b>{yt.channelTitle ?? "（没读到频道名）"}</b>
                  </span>
                  <form action={disconnectYoutube}>
                    <button className={buttonClass("secondary", "sm")}>断开</button>
                  </form>
                  {!yt.configured && <span className="err">.env 里的 YOUTUBE_CLIENT_ID / SECRET 不见了，上传会失败</span>}
                </div>
              ) : yt.configured ? (
                <div>
                  <a className={buttonClass("primary")} href="/api/connect/youtube/start">
                    <Icon name="plug" />
                    连接 YouTube
                  </a>
                </div>
              ) : (
                <details className="fold">
                  <summary>
                    <Icon name="chev" className="chev" />
                    先在 Google 那边建一个「应用」，拿到两串钥匙填进 .env（只做一次）
                  </summary>
                  <ol className="guide mt-s">
                    <li>打开 console.cloud.google.com，新建一个项目（名字随便，比如「清清」）。</li>
                    <li>
                      「API 和服务 → 库」里搜 <b>YouTube Data API v3</b>，点启用。
                    </li>
                    <li>「OAuth 同意屏幕」：用户类型选「外部」，填应用名和你的邮箱；在「测试用户」里加上你自己的 Google 账号；最后点「发布应用」，不然授权 7 天就失效。</li>
                    <li>
                      「凭据 → 创建凭据 → OAuth 客户端 ID」，类型选「Web 应用」，已获授权的重定向 URI 填：
                      <div className="url">{redirectUri}</div>
                    </li>
                    <li>
                      把客户端 ID 和密钥填进 <code>.env</code> 的 <code>YOUTUBE_CLIENT_ID</code>、<code>YOUTUBE_CLIENT_SECRET</code>，重启清清，这里就会出现「连接 YouTube」。
                    </li>
                  </ol>
                </details>
              )}
              <p className="xs muted">
                注意：Google 规定，没通过审核的个人应用传上去的视频会被锁成「私享」。要让视频按时公开，需要在 Google 那边提交一次 YouTube API 审核（免费，一般几周）；审核前清清照样能传，你到 YouTube 工作室里手动改成公开就行。
              </p>
            </div>
          </section>
          <div className="grid g2">
            <section className="card">
              <div className="card-h">
                <h2>
                  <span className="dot cn lg" aria-hidden="true" />
                  国内平台
                </h2>
              </div>
              <div className="rows">{platRows("cn")}</div>
            </section>
            <section className="card">
              <div className="card-h">
                <h2>
                  <span className="dot os lg" aria-hidden="true" />
                  海外平台
                </h2>
              </div>
              <div className="rows">{platRows("os")}</div>
            </section>
          </div>
        </div>

        <div className="grid">
          <section className="card">
            <div className="card-h">
              <h2>
                <Icon name="lock" />
                国内合规词库
              </h2>
              <span className="meta">{words.length} 个词 · 命中就不发国内</span>
            </div>
            <div className="card-b">
              <div className="wordchips">
                {words.map((w) => (
                  <span key={w.id} className="wchip">
                    {w.word}
                    <form action={removeWord.bind(null, w.id)}>
                      <button aria-label={`删除「${w.word}」`}>
                        <Icon name="x" size="sm" />
                      </button>
                    </form>
                  </span>
                ))}
              </div>
              <WordForm />
              <p className="xs muted mt-s">改了词库，对之后新传的内容和重新生成的成品生效；已经生成好的不会自动重查。</p>
            </div>
          </section>
          <section className="card">
            <div className="card-h">
              <h2>自动选平台的规则</h2>
              <span className="meta">上传时可以逐条改</span>
            </div>
            <div className="rows">
              {RULES.map(([b, d]) => (
                <div className="row" key={b}>
                  <div className="t">
                    <b>{b}</b>
                    <span>{d}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
          <section className="card">
            <div className="card-h">
              <h2>
                <Icon name="img" />
                音频配画面
              </h2>
            </div>
            <div className="card-b vstack">
              <p className="xs muted">音频勾了视频平台时，画面 = 这张照片 + 声波 + 大字幕。建议横图，比如你的一张半身照或工作台；照片会裁成 16:9 并稍微压暗，让字幕看得清。</p>
              <PhotoForm has={!!bg} stamp={bgStamp} />
            </div>
          </section>
        </div>
      </div>
    </>
  );
}
