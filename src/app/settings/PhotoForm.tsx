"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/Button";
import { uploadAudioBackground, type FormResult } from "./actions";

/** 音频配画面的背景照片：预览 + 换一张 */
export function PhotoForm({ has, stamp }: { has: boolean; stamp: number }) {
  const [state, action, pending] = useActionState<FormResult, FormData>(uploadAudioBackground, {});
  return (
    <form action={action} className="vstack">
      {has ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img className="photo" src={`/api/assets/audio-bg?t=${stamp}`} alt="背景照片" />
      ) : (
        <div className="photo none">还没传照片，先用纯色背景</div>
      )}
      <div className="inline">
        <input type="file" name="photo" accept="image/jpeg,image/png,image/webp" aria-label="选择照片" />
        <Button type="submit" loading={pending}>
          {pending ? "正在上传…" : has ? "换这张" : "用这张"}
        </Button>
      </div>
      <div className={`formmsg${state.error ? " bad" : state.ok ? " ok" : ""}`} aria-live="polite">
        {state.error ?? state.ok ?? ""}
      </div>
    </form>
  );
}
