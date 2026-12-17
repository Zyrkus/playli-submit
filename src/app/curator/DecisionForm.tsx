"use client";

import { useActionState, useState } from "react";
import { decide, type DecideState } from "./actions";
import { tf, type Dict } from "@/lib/i18n/dict";

export function DecisionForm({ id, premium, minChars, t }: { id: string; premium: boolean; minChars: number; t: Dict["cur"] }) {
  const [state, action, pending] = useActionState(decide, {} as DecideState);
  const [text, setText] = useState("");

  if (state.done) {
    return (
      <p className={`mt-3 text-sm font-semibold ${state.done === "accepted" ? "text-ok" : "text-muted"}`}>
        {state.done === "accepted" ? t.acceptedMsg : t.declinedMsg}
      </p>
    );
  }

  return (
    <form action={action} className="mt-3 space-y-2">
      <input type="hidden" name="id" value={id} />
      <div className="flex flex-wrap gap-1">
        {t.templates.map((x) => (
          <button key={x} type="button" className="chip !text-xs" onClick={() => setText(x)}>{x.slice(0, 34)}…</button>
        ))}
      </div>
      <textarea
        name="feedback"
        value={text}
        onChange={(e) => setText(e.target.value)}
        className="input min-h-20 text-sm"
        placeholder={premium ? tf(t.feedbackPhPremium, { n: minChars }) : t.feedbackPh}
      />
      {state.error && <p className="text-sm text-bad">{state.error}</p>}
      <div className="flex gap-2">
        <button name="decision" value="accepted" className="btn btn-primary !py-2" disabled={pending}>{t.accept}</button>
        <button
          name="decision"
          value="declined"
          className="btn btn-ghost !py-2"
          disabled={pending || (premium && text.trim().length < minChars)}
        >
          {t.decline}
        </button>
      </div>
    </form>
  );
}
