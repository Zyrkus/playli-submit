import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { SITE } from "./config";
import { tf, type Dict } from "./i18n/dict";

let transport: Transporter | null = null;

/**
 * Versand per SMTP (z. B. STRATO: smtp.strato.de, Port 465, SSL).
 * Benötigt SMTP_HOST, SMTP_USER, SMTP_PASS. Ohne diese Werte wird nichts verschickt.
 */
export async function sendMail(to: string | null | undefined, subject: string, html: string) {
  const { SMTP_HOST, SMTP_USER, SMTP_PASS } = process.env;
  if (!to || !SMTP_HOST || !SMTP_USER || !SMTP_PASS) return false;
  const port = Number(process.env.SMTP_PORT ?? 465);
  transport ??= nodemailer.createTransport({
    host: SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });
  try {
    await transport.sendMail({
      from: process.env.EMAIL_FROM ?? `Playli <${SMTP_USER}>`,
      replyTo: process.env.EMAIL_REPLY_TO ?? "submit@playli.de",
      to,
      subject,
      html,
    });
    return true;
  } catch (e) {
    console.error("[mail] Versand fehlgeschlagen", e);
    return false;
  }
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
