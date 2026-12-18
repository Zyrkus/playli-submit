"use client";

import { useActionState } from "react";
import { addPlaylist, type PlState } from "./actions";
import type { Dict } from "@/lib/i18n/dict";

export function AddPlaylistForm({ curators, t }: { curators: { id: string; name: string }[]; t: Dict["cur"] }) {
  const [state, action, pending] = useActionState(addPlaylist, {} as PlState);
  return (
    <form action={action} className="card space-y-3 p-6">
      <h2 className="font-bold">{t.add}</h2>
      {curators.length > 1 ? (
        <select name="curator_id" className="input">
          {curators.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
      ) : (
        <input type="hidden" name="curator_id" value={curators[0]?.id} />
      )}
      <input name="link" required placeholder={t.linkPh} className="input" />
      <input name="tags" placeholder={t.tagsPh} className="input" />
      <label className="block text-sm">
        <span className="label">{t.market}</span>
        <select name="market" defaultValue="gsa" className="input mt-1">
          <option value="gsa">{t.marketGsa}</option>
          <option value="lofi_intl">{t.marketLofi}</option>
        </select>
      </label>
      <p className="text-xs text-muted">{t.marketHint}</p>
      {state.error && <p className="text-sm text-bad">{state.error}</p>}
      {state.ok && <p className="text-sm text-ok">{state.ok}</p>}
      <button className="btn btn-primary" disabled={pending}>{pending ? t.adding : t.addBtn}</button>
    </form>
  );
}
