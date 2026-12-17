"use client";

import { useActionState } from "react";
import { addPlaylist, type PlState } from "./actions";

export function AddPlaylistForm({ curators }: { curators: { id: string; name: string }[] }) {
  const [state, action, pending] = useActionState(addPlaylist, {} as PlState);
  return (
    <form action={action} className="card space-y-3 p-6">
      <h2 className="font-bold">Playlist hinzufügen</h2>
      {curators.length > 1 ? (
        <select name="curator_id" className="input">
          {curators.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      ) : (
        <input type="hidden" name="curator_id" value={curators[0]?.id} />
      )}
      <input name="link" required placeholder="https://open.spotify.com/playlist/…" className="input" />
      <input name="tags" placeholder="Tags, mit Komma getrennt (z. B. deutschrap, newcomer, nachts)" className="input" />
      {state.error && <p className="text-sm text-bad">{state.error}</p>}
      {state.ok && <p className="text-sm text-ok">{state.ok}</p>}
      <button className="btn btn-primary" disabled={pending}>{pending ? "Lade…" : "Hinzufügen"}</button>
    </form>
  );
}
