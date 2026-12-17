import type { Metadata } from "next";
import "./globals.css";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { SITE } from "@/lib/config";

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: "Playli Submit – Musik bei Playli-Playlists einreichen", template: "%s · Playli Submit" },
  description:
    "Reiche deine Songs direkt bei den Playli-Playlists ein: Deutschrap, Schlager, LoFi, House und mehr. Ehrliches Feedback, garantierte Antwort mit Premium.",
  openGraph: { siteName: "Playli Submit", locale: "de_DE", type: "website" },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="de" className="h-full antialiased">
      <body className="flex min-h-full flex-col">
        <Header />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4">{children}</main>
        <Footer />
      </body>
    </html>
  );
}
