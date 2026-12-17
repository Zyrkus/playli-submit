import type { Metadata } from "next";
import "./globals.css";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { SITE } from "@/lib/config";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { lang, t } = await getT();
  return {
    metadataBase: new URL(SITE.url),
    title: { default: t.meta.title, template: "%s · Playli Submit" },
    description: t.meta.description,
    openGraph: { siteName: "Playli Submit", locale: lang === "de" ? "de_DE" : "en_GB", type: "website" },
  };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const { lang } = await getT();
  return (
    <html lang={lang} className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <Header />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
