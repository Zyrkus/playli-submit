import "server-only";
import { SITE } from "./config";
import { tf, type Dict } from "./i18n/dict";

/** Versand über Resend – ohne RESEND_API_KEY wird nichts verschickt. */
export async function sendMail(to: string | null | undefined, subject: string, html: string) {
  const key = process.env.RESEND_API_KEY;
  if (!key || !to) return false;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.EMAIL_FROM ?? "Playli <submit@playli.de>", to, subject, html }),
  });
  return res.ok;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export function decisionMail(m: Dict["mail"], opts: { track: string; playlist: string; accepted: boolean; feedback: string | null }) {
  const head = tf(opts.accepted ? m.accepted : m.declined, { track: esc(opts.track), playlist: `<b>${esc(opts.playlist)}</b>` });
  return `<div style="font-family:system-ui,sans-serif;max-width:560px">
    <p>${head}</p>
    ${opts.feedback ? `<p style="padding:12px;background:#f4f4f5;border-radius:8px">${esc(opts.feedback)}</p>` : ""}
    <p><a href="${SITE.url}/dashboard">${m.toDashboard}</a></p>
    <p style="color:#71717a;font-size:12px">Playli · ${SITE.mainSite}</p></div>`;
}
