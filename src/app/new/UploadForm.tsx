"use client";

import { useRouter } from "next/navigation";
import { useActionState, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/icons";
import { uploadText, type ActionResult } from "../actions";

const MEDIA = /\.(mp3|m4a|aac|wav|flac|ogg|opus|wma|mp4|mov|m4v|mkv|webm|avi)$/i;
const VIDEO = /\.(mp4|mov|m4v|mkv|webm|avi)$/i;
const ACCEPT = ".txt,.md,.markdown,text/plain,text/markdown,audio/*,video/*,.mp3,.m4a,.wav,.flac,.aac,.ogg,.mp4,.mov,.m4v,.mkv,.webm";

/** 音视频走流式上传接口（文件可能很大），带进度；可以中途取消 */
function uploadMedia(file: File, onProgress: (p: number) => void, xhr: XMLHttpRequest): Promise<{ id?: string; error?: string; aborted?: boolean }> {
  return new Promise((resolve) => {
    xhr.open("POST", `/api/upload?name=${encodeURIComponent(file.name)}`);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => {
      try {
        resolve(JSON.parse(xhr.responseText));
      } catch {
        resolve({ error: `上传失败（${xhr.status}）` });
      }
    };
    xhr.onerror = () => resolve({ error: "上传失败，网络错误" });
    xhr.onabort = () => resolve({ aborted: true });
    xhr.send(file);
  });
}

const kindOf = (name: string) => (VIDEO.test(name) ? "视频" : MEDIA.test(name) ? "音频" : "长文本");
const sizeOf = (b: number) => (b > 1024 * 1024 * 1024 ? `${(b / 1024 / 1024 / 1024).toFixed(1)} GB` : b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

export function UploadForm() {
  const [state, action, pending] = useActionState<ActionResult, FormData>(uploadText, {});
  const [file, setFile] = useState<{ name: string; size: number } | null>(null);
  const [text, setText] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const [progress, setProgress] = useState<number | null>(null);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const router = useRouter();
  const xhrRef = useRef<XMLHttpRequest | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const busy = pending || progress !== null;
  const ready = !!file || text.trim().length > 0;
  const error = mediaError ?? state.error;

  return (
    <form
      className="vstack"
      action={action}
      onSubmit={async (e) => {
        const f = inputRef.current?.files?.[0];
        if (!f || !MEDIA.test(f.name)) return; // 文本走 server action
        e.preventDefault();
        setMediaError(null);
        setProgress(0);
        const xhr = new XMLHttpRequest();
        xhrRef.current = xhr;
        const r = await uploadMedia(f, setProgress, xhr);
        xhrRef.current = null;
        if (r.id) router.push(`/new/${r.id}`);
        else {
          setProgress(null);
          if (!r.aborted) setMediaError(r.error ?? "上传失败");
        }
      }}
    >
      <div
        className={`dropzone${dragOver ? " over" : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          const f = e.dataTransfer.files[0];
          if (f && inputRef.current) {
            const dt = new DataTransfer();
            dt.items.add(f);
            inputRef.current.files = dt.files;
            setFile({ name: f.name, size: f.size });
            setMediaError(null);
          }
        }}
      >
        <div className="bigic">
          <Icon name="upload" />
        </div>
        <h2>{file ? "换一个文件也可以拖过来" : "把文件拖到这里"}</h2>
        <p className="muted">也可以点下面的按钮选文件（手机上就是点一下选）。清清自动认出是视频、音频还是长文本。</p>
        <div className="kinds">
          <span className="chip">
            <Icon name="video" size="sm" />
            视频 .mp4 .mov
          </span>
          <span className="chip">
            <Icon name="wave" size="sm" />
            音频 .m4a .mp3 .wav
          </span>
          <span className="chip">
            <Icon name="text" size="sm" />
            长文本 .md .txt
          </span>
        </div>
        <label className={`btn${ready ? "" : " primary"}`}>
          <Icon name="folder" />
          选择文件
          <input
            ref={inputRef}
            type="file"
            name="file"
            accept={ACCEPT}
            className="sr"
            onChange={(e) => {
              const f = e.target.files?.[0];
              setFile(f ? { name: f.name, size: f.size } : null);
              setMediaError(null);
            }}
          />
        </label>
        <p className="xs muted">原始文件不会被改动，所有剪辑都在副本上做；原文件不压缩。</p>
      </div>

      {file && (
        <div className="filecard">
          <div className="thumb">
            <Icon name={kindOf(file.name) === "视频" ? "video" : kindOf(file.name) === "音频" ? "wave" : "file"} />
          </div>
          <div className="minw0">
            <b>{file.name}</b>
            <span className="xs muted">
              识别为{kindOf(file.name)} · {sizeOf(file.size)}
            </span>
          </div>
        </div>
      )}

      {progress !== null && (
        <div className="vstack">
          <div className="prog wide" role="progressbar" aria-valuenow={Math.round(progress * 100)} aria-valuemin={0} aria-valuemax={100} aria-label="上传进度">
            <i style={{ width: `${Math.round(progress * 100)}%` }} />
          </div>
          <span className="xs muted" aria-live="polite">
            上传中 {Math.round(progress * 100)}% · 可以取消，原文件不受影响
          </span>
        </div>
      )}

      <div className="field">
        <label htmlFor="text">或者直接粘贴长文</label>
        <textarea id="text" name="text" className="textarea" rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder="原文不会被改动，清清只排版、加小标题和金句。" />
      </div>

      {error && (
        <div className="callout bad" role="alert">
          <Icon name="alert" />
          <div>
            <b>{error}</b>
            <p className="muted">原始文件没有被改动，可以换个文件或重试。</p>
          </div>
        </div>
      )}

      <div className="ftools">
        {progress !== null && (
          <Button onClick={() => xhrRef.current?.abort()} icon="x">
            取消上传
          </Button>
        )}
        <Button type="submit" variant={ready ? "primary" : "secondary"} loading={busy} disabled={!ready}>
          {busy ? "正在上传…" : "交给清清"}
        </Button>
      </div>
    </form>
  );
}
