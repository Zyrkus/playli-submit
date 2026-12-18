"use client";

import { useActionState } from "react";
import { apply, type ApplyState } from "./actions";
import type { Dict } from "@/lib/i18n/dict";

export function ApplyForm({ t }: { t: Dict["apply"] }) {
  const [state, action, pending] = useActionState(apply, {} as ApplyState);
  if (state.ok) return <p className="text-ok">{t.ok}</p>;
  return (
    <form action={action} className="space-y-3">
      <input name="name" required placeholder={t.namePh} className="input" />
      <input name="website" placeholder={t.sitePh} className="input" />
      <textarea name="bio" placeholder={t.bioPh} className="input min-h-32" />
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="gsa" required className="mt-1 accent-[#23addc]" />
        <span>{t.gsaConfirm}</span>
      </label>
      {state.error && <p className="text-sm text-bad">{state.error}</p>}
      <button className="btn btn-primary" disabled={pending}>{t.send}</button>
    </form>
  );
}
