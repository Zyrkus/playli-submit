"use client";

import { useActionState } from "react";
import { sendLink, verifyCode, type LoginState } from "./actions";
import type { Dict } from "@/lib/i18n/dict";

export function LoginForm({ next, t }: { next: string; t: Dict["login"] }) {
  const [state, send, sending] = useActionState(sendLink, { step: "email", next } as LoginState);
  const [codeState, verify, verifying] = useActionState(verifyCode, { step: "code", next } as LoginState);

  if (state.step === "code") {
    const [before, after] = t.sent.split("{email}");
    return (
      <form action={verify} className="space-y-4">
        <input type="hidden" name="email" value={state.email} />
        <input type="hidden" name="next" value={state.next} />
        <p className="text-sm text-muted">{before}<b className="text-ink">{state.email}</b>{after}</p>
        <input name="code" inputMode="numeric" autoComplete="one-time-code" placeholder="123456" className="input text-center text-2xl tracking-[.4em]" />
        {codeState.error && <p className="text-sm text-bad">{codeState.error}</p>}
        <button className="btn btn-primary w-full" disabled={verifying}>{verifying ? t.checking : t.signIn}</button>
      </form>
    );
  }

  return (
    <form action={send} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <input name="email" type="email" required autoComplete="email" placeholder="you@example.com" className="input" />
      {state.error && <p className="text-sm text-bad">{state.error}</p>}
      <button className="btn btn-primary w-full" disabled={sending}>{sending ? t.sending : t.sendLink}</button>
      <p className="text-xs text-muted">{t.noPassword}</p>
    </form>
  );
}
