import type { Metadata } from "next";
import { Prose } from "@/components/Prose";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t.meta.faq };
}

export default async function FAQ() {
  const { t } = await getT();
  return (
    <Prose>
      <h1>{t.faq.title}</h1>
      {t.faq.items.map(([q, a]) => (
        <div key={q}><h2>{q}</h2><p>{a}</p></div>
      ))}
    </Prose>
  );
}
