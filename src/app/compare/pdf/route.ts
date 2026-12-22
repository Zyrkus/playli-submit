import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { getSession } from "@/lib/auth";
import { CMP } from "@/lib/compare-i18n";
import { loadRows, loadSongs } from "@/lib/compare-data";
import { LOCALE } from "@/lib/i18n/dict";

// Standard-Schrift deckt nur Latin-1 ab: alles andere ersetzen, damit der Export nie abbricht.
const safe = (s: string) => s.replace(/[^\x20-\x7E\xA0-\xFF]/g, "?");

export async function GET(req: Request) {
  const { supabase, user, profile } = await getSession();
  if (!user || !profile) return new Response("Unauthorized", { status: 401 });
  const lang = profile.lang === "en" ? "en" : "de";
  const x = CMP[lang];
  const L = LOCALE[lang];
  const songs = await loadSongs(supabase, profile);
  const byId = new Map(songs.map((s) => [s.id, s]));
  const ids = new URL(req.url).searchParams.getAll("t").filter((id) => byId.has(id)).slice(0, 8);
  if (ids.length < 2) return new Response("Select at least two songs", { status: 400 });
  const rows = await loadRows(supabase, ids, x);

  const pdf = await PDFDocument.create();
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const page = pdf.addPage([842, 595]); // A4 quer
  const M = 40;
  let y = 595 - M;
  page.drawText(safe(x.title), { x: M, y: y - 20, size: 22, font: bold });
  y -= 36;
  const who = profile.artist_name ?? profile.display_name ?? "";
  page.drawText(safe(`${who}  -  ${x.generated} ${new Date().toLocaleDateString(L)}`), { x: M, y: y - 10, size: 10, font, color: rgb(0.4, 0.4, 0.4) });
  y -= 40;

  const labelW = 190;
  const colW = Math.min(150, (842 - 2 * M - labelW) / ids.length);
  const cut = (s: string, w: number, size: number, f = font) => {
    let t = safe(s);
    while (t.length > 1 && f.widthOfTextAtSize(t, size) > w) t = t.slice(0, -1);
    return t;
  };
  ids.forEach((id, i) => {
    const s = byId.get(id)!;
    page.drawText(cut(s.title, colW - 8, 10, bold), { x: M + labelW + i * colW, y, size: 10, font: bold });
    page.drawText(cut(`${x.released} ${s.release_date ?? x.noData}`, colW - 8, 8), { x: M + labelW + i * colW, y: y - 11, size: 8, font, color: rgb(0.4, 0.4, 0.4) });
  });
  y -= 26;
  for (const r of rows) {
    page.drawLine({ start: { x: M, y: y + 14 }, end: { x: 842 - M, y: y + 14 }, thickness: 0.5, color: rgb(0.85, 0.85, 0.85) });
    page.drawText(cut(r.label, labelW - 8, 10), { x: M, y, size: 10, font });
    const max = Math.max(...r.vals.map((v) => v ?? 0));
    r.vals.forEach((v, i) => {
      const cx = M + labelW + i * colW;
      page.drawText(safe(v == null ? x.noData : new Intl.NumberFormat(L).format(v)), { x: cx, y, size: 10, font: v != null && v === max && max > 0 ? bold : font });
      const w = v && max ? ((colW - 16) * v) / max : 0;
      page.drawRectangle({ x: cx, y: y - 8, width: colW - 16, height: 3, color: rgb(0.92, 0.92, 0.92) });
      if (w > 0) page.drawRectangle({ x: cx, y: y - 8, width: w, height: 3, color: rgb(0.1, 0.1, 0.1) });
    });
    y -= 34;
  }
  page.drawText(safe(x.footer), { x: M, y: M - 10, size: 8, font, color: rgb(0.5, 0.5, 0.5) });

  const bytes = await pdf.save();
  return new Response(Buffer.from(bytes), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="track-vergleich.pdf"`, "Cache-Control": "private, no-store" },
  });
}
