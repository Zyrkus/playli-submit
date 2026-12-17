import "server-only";
import { SITE } from "./config";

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

export function decisionMail(opts: { track: string; playlist: string; accepted: boolean; feedback: string | null }) {
  const head = opts.accepted
    ? `🎉 „${esc(opts.track)}“ wurde für <b>${esc(opts.playlist)}</b> angenommen!`
    : `„${esc(opts.track)}“ passt diesmal nicht in <b>${esc(opts.playlist)}</b>.`;
  return `<div style="font-family:system-ui,sans-serif;max-width:560px">
    <p>${head}</p>
    ${opts.feedback ? `<p style="padding:12px;background:#f4f4f5;border-radius:8px">${esc(opts.feedback)}</p>` : ""}
    <p><a href="${SITE.url}/dashboard">Zu deinem Dashboard</a></p>
    <p style="color:#71717a;font-size:12px">Playli · ${SITE.mainSite}</p></div>`;
}
