"use client";

import { useActionState } from "react";
import { sendLink, verifyCode, type LoginState } from "./actions";

export function LoginForm({ next }: { next: string }) {
  const [state, send, sending] = useActionState(sendLink, { step: "email", next } as LoginState);
  const [codeState, verify, verifying] = useActionState(verifyCode, { step: "code", next } as LoginState);

  if (state.step === "code") {
    return (
      <form action={verify} className="space-y-4">
        <input type="hidden" name="email" value={state.email} />
        <input type="hidden" name="next" value={state.next} />
        <p className="text-sm text-muted">
          Wir haben dir eine E-Mail an <b className="text-ink">{state.email}</b> geschickt. Klick auf den Link
          oder gib den Code ein.
        </p>
        <input name="code" inputMode="numeric" autoComplete="one-time-code" placeholder="123456" className="input text-center text-2xl tracking-[.4em]" />
        {codeState.error && <p className="text-sm text-bad">{codeState.error}</p>}
        <button className="btn btn-primary w-full" disabled={verifying}>{verifying ? "Prüfe…" : "Anmelden"}</button>
      </form>
    );
  }

  return (
    <form action={send} className="space-y-4">
      <input type="hidden" name="next" value={next} />
      <input name="email" type="email" required autoComplete="email" placeholder="du@beispiel.de" className="input" />
      {state.error && <p className="text-sm text-bad">{state.error}</p>}
      <button className="btn btn-primary w-full" disabled={sending}>{sending ? "Sende…" : "Login-Link schicken"}</button>
      <p className="text-xs text-muted">Kein Passwort nötig. Neu hier? Dein Konto wird automatisch angelegt.</p>
    </form>
  );
}
