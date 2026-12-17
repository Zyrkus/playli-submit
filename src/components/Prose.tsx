import { getT } from "@/lib/i18n/server";

export function Prose({ children }: { children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-3xl py-12 text-[15px] leading-relaxed text-muted [&_a]:underline [&_h1]:mb-6 [&_h1]:text-3xl [&_h1]:font-black [&_h1]:text-ink [&_h2]:mb-2 [&_h2]:mt-8 [&_h2]:text-lg [&_h2]:font-bold [&_h2]:text-ink [&_li]:ml-5 [&_li]:list-disc [&_p]:mb-3 [&_strong]:text-ink">
      {children}
    </div>
  );
}

/** Hinweis über deutschsprachigen Rechtstexten, wenn Englisch gewählt ist. */
export async function GermanOnlyNote() {
  const { t } = await getT();
  if (!t.legal.bindingNote) return null;
  return <p className="mb-6 rounded-lg border border-line bg-surface-2 p-3 text-sm" lang="en">{t.legal.bindingNote}</p>;
}
