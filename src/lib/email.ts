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

/** Gemeinsamer Rahmen für alle Mails: Playli-Logo oben, Absenderzeile unten. */
export function mailLayout(inner: string) {
  return `<div style="font-family:system-ui,-apple-system,Segoe UI,Roboto,Arial,sans-serif;max-width:560px;margin:0 auto;color:#18181b">
    <p style="margin:0 0 24px"><img src="${SITE.url}/brand/playli-logo-black.png" alt="Playli" width="120" style="display:block;width:120px;height:auto"></p>
    ${inner}
    <hr style="border:none;border-top:1px solid #e4e4e7;margin:24px 0">
    <p style="font-size:12px;color:#a1a1aa;margin:0">Playli · ein Angebot der ZYRKUS GmbH · Greifswalder Str. 24, 10405 Berlin · <a href="${SITE.url}" style="color:#a1a1aa">submit.playli.de</a></p>
  </div>`;
}

export function decisionMail(m: Dict["mail"], opts: { track: string; playlist: string; accepted: boolean; feedback: string | null }) {
  const head = tf(opts.accepted ? m.accepted : m.declined, { track: esc(opts.track), playlist: `<b>${esc(opts.playlist)}</b>` });
  return mailLayout(`<p style="font-size:16px">${head}</p>
    ${opts.feedback ? `<p style="padding:12px;background:#f4f4f5;border-radius:8px">${esc(opts.feedback)}</p>` : ""}
    <p><a href="${SITE.url}/dashboard" style="display:inline-block;background:#23addc;color:#04161f;text-decoration:none;font-weight:700;padding:10px 20px;border-radius:999px">${m.toDashboard}</a></p>`);
}

/** Interne Benachrichtigung an Playli (ADMIN_EMAIL, sonst info@zyrkus.com). */
export async function notifyAdmin(subject: string, innerHtml: string) {
  return sendMail(process.env.ADMIN_EMAIL ?? "info@zyrkus.com", `[Playli Submit] ${subject}`, mailLayout(innerHtml));
}

export { esc as escapeHtml };
