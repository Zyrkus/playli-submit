"use client";

import { useActionState, useState } from "react";
import { decide, type DecideState } from "./actions";

const TEMPLATES = [
  "Starker Song, passt aber vom Sound nicht in diese Liste.",
  "Mix/Master ist noch nicht auf dem Niveau der Liste – bitte nochmal mit frischem Master einreichen.",
  "Die Hook kommt zu spät; für Playlists sollte sie in den ersten 30 Sekunden sitzen.",
  "Passt super, kommt beim nächsten Update rein!",
];

export function DecisionForm({ id, premium, minChars }: { id: string; premium: boolean; minChars: number }) {
  const [state, action, pending] = useActionState(decide, {} as DecideState);
  const [text, setText] = useState("");

  if (state.done) {
    return (
      <p className={`mt-3 text-sm font-semibold ${state.done === "accepted" ? "text-ok" : "text-muted"}`}>
        {state.done === "accepted" ? "✓ Angenommen – Artist wird benachrichtigt." : "Abgelehnt – Feedback verschickt."}
      </p>
    );
  }

  return (
    <form action={action} className="mt-3 space-y-2">
      <input type="hidden" name="id" value={id} />
      <div className="flex flex-wrap gap-1">
        {TEMPLATES.map((t) => (
          <button key={t} type="button" className="chip !text-xs" onClick={() => setText(t)}>{t.slice(0, 34)}…</button>
        ))}
      </div>
      <textarea
        name="feedback"
        value={text}
        onChange={(e) => setText(e.target.value)}
        className="input min-h-20 text-sm"
        placeholder={premium ? `Feedback (bei Ablehnung mind. ${minChars} Zeichen)` : "Feedback (optional)"}
      />
      {state.error && <p className="text-sm text-bad">{state.error}</p>}
      <div className="flex gap-2">
        <button name="decision" value="accepted" className="btn btn-primary !py-2" disabled={pending}>Annehmen</button>
        <button
          name="decision"
          value="declined"
          className="btn btn-ghost !py-2"
          disabled={pending || (premium && text.trim().length < minChars)}
        >
          Ablehnen
        </button>
      </div>
    </form>
  );
}
