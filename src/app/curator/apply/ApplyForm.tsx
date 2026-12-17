"use client";

import { useActionState } from "react";
import { apply, type ApplyState } from "./actions";

export function ApplyForm() {
  const [state, action, pending] = useActionState(apply, {} as ApplyState);
  if (state.ok) return <p className="text-ok">✓ Bewerbung eingegangen. Wir melden uns per E-Mail.</p>;
  return (
    <form action={action} className="space-y-3">
      <input name="name" required placeholder="Kurator- oder Netzwerkname" className="input" />
      <input name="website" placeholder="Spotify-Profil oder Website" className="input" />
      <textarea name="bio" placeholder="Welche Playlists betreibst du? Genres, Follower, wie oft du updatest…" className="input min-h-32" />
      {state.error && <p className="text-sm text-bad">{state.error}</p>}
      <button className="btn btn-primary" disabled={pending}>Bewerbung senden</button>
    </form>
  );
}
