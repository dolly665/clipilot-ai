import { PageHead } from "@/components/PageHead";
import { Icon } from "@/components/ui/icons";
import { UploadForm } from "./UploadForm";

const ROUTES: { icon: "video" | "wave" | "text"; b: string; d: string }[] = [
  { icon: "video", b: "视频", d: "粗剪 + 字幕 → 视频平台；横屏再派生播客和长文" },
  { icon: "wave", b: "音频", d: "去口误 → 播客平台；配画面 → 视频平台；整理成长文 → 公众号、知乎" },
  { icon: "text", b: "长文本", d: "排版 → 公众号、知乎；拆成短帖 → 公众号贴图、小红书图文、微博、YouTube 社区帖" },
];

export default function NewSourcePage() {
  return (
    <>
      <PageHead
        eyebrow="第 1 步 · 拖进来"
        title="上传新内容"
        desc="视频、音频、长文本都可以，清清自动认出是哪种。剪辑、配画面、排版和平台都先替你做好，你只改不对的地方。"
      />
      <div className="grid g-side">
        <UploadForm />
        <aside className="grid">
          <section className="card">
            <div className="card-h">
              <h2>
                <Icon name="layers" />
                三种素材怎么走
              </h2>
            </div>
            <div className="rows">
              {ROUTES.map((r) => (
                <div className="row top" key={r.b}>
                  <Icon name={r.icon} />
                  <div className="t">
                    <b>{r.b}</b>
                    <span>{r.d}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
          <section className="card card-b">
            <div className="micro">接下来</div>
            <p className="xs muted mt-s">上传后清清会先转文字、找口误、判断类型和主题、预选平台，并跑一遍国内合规检查。你在下一页确认就行；没有你批准，什么都不会发出去。</p>
          </section>
        </aside>
      </div>
    </>
  );
}
