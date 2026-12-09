"use client";

import { useActionState, useEffect, useRef } from "react";
import { Button } from "@/components/ui/Button";
import { addWord, type FormResult } from "./actions";

export function WordForm() {
  const [state, action, pending] = useActionState<FormResult, FormData>(addWord, {});
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (state.ok && input.current) input.current.value = "";
  }, [state]);
  return (
    <form action={action}>
      <div className="inline">
        <input ref={input} name="word" className="input" placeholder="加一个词，比如：因果" aria-label="新增敏感词" aria-describedby="wordmsg" />
        <Button type="submit" loading={pending}>
          {pending ? "正在添加…" : "添加"}
        </Button>
      </div>
      <div id="wordmsg" className={`formmsg${state.error ? " bad" : state.ok ? " ok" : ""}`} aria-live="polite">
        {state.error ?? state.ok ?? ""}
      </div>
    </form>
  );
}
