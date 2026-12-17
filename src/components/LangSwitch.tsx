"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { setLang } from "@/lib/i18n/actions";
import { LANGS, type Lang } from "@/lib/i18n/dict";

export function LangSwitch({ lang, label }: { lang: Lang; label: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <div role="group" aria-label={label} className={`flex shrink-0 rounded-full border border-line p-0.5 text-xs ${pending ? "opacity-60" : ""}`}>
      {LANGS.map((l) => (
        <button
          key={l}
          type="button"
          aria-pressed={l === lang}
          onClick={() => start(async () => { await setLang(l); router.refresh(); })}
          className={`rounded-full px-2 py-1 font-semibold uppercase ${l === lang ? "bg-surface-2 text-ink" : "text-muted hover:text-ink"}`}
        >
          {l}
        </button>
      ))}
    </div>
  );
}
