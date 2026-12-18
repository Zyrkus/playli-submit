import { NextResponse, type NextRequest } from "next/server";
import type Stripe from "stripe";
import { stripe } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";
import { notifyAdmin } from "@/lib/email";

/** Stripe-Webhook: schreibt nach erfolgreicher Zahlung Credits gut (idempotent). */
export async function POST(req: NextRequest) {
  const sig = req.headers.get("stripe-signature");
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!sig || !secret) return NextResponse.json({ error: "missing signature" }, { status: 400 });

  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(await req.text(), sig, secret);
  } catch {
    return NextResponse.json({ error: "invalid signature" }, { status: 400 });
  }

  if (event.type === "checkout.session.completed" || event.type === "checkout.session.async_payment_succeeded") {
    const s = event.data.object as Stripe.Checkout.Session;
    if (s.payment_status !== "paid") return NextResponse.json({ ok: true, waiting: true });
    const userId = s.metadata?.user_id ?? s.client_reference_id;
    const credits = Number(s.metadata?.credits ?? 0);
    if (!userId || !credits) return NextResponse.json({ error: "metadata" }, { status: 400 });

    const db = createAdminClient();
    const { error } = await db.rpc("add_credits", {
      p_user: userId,
      p_amount: credits,
      p_session: s.id,
      p_cents: s.amount_total ?? 0,
    });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    // Empfehlungsprovision für den werbenden Kurator (idempotent über die Session-ID)
    const gross = s.amount_total ?? 0;
    const tax = s.total_details?.amount_tax ?? 0;
    const net = tax > 0 ? gross - tax : Math.round(gross / 1.19); // Preise inkl. 19 % USt
    await db.rpc("credit_referral", { p_user: userId, p_cents: net, p_ref: s.id });
  }
  // Erstattung oder Rückbuchung: noch vorhandene Credits und Empfehlungsprovision zurücknehmen
  if (event.type === "charge.refunded" || event.type === "charge.dispute.created") {
    const obj = event.data.object as Stripe.Charge | Stripe.Dispute;
    const charge = event.type === "charge.refunded" ? (obj as Stripe.Charge) : null;
    const pi = typeof obj.payment_intent === "string" ? obj.payment_intent : obj.payment_intent?.id;
    if (!pi) return NextResponse.json({ ok: true, skipped: "no payment_intent" });
    const sessions = await stripe().checkout.sessions.list({ payment_intent: pi, limit: 1 });
    const session = sessions.data[0];
    const credits = Number(session?.metadata?.credits ?? 0);
    if (!session || !credits) return NextResponse.json({ ok: true, skipped: "no session" });
    // Teilerstattung → anteilig, Rückbuchung → alles
    const share = charge && charge.amount > 0 ? Math.min(1, charge.amount_refunded / charge.amount) : 1;
    const take = Math.ceil(credits * share);
    const db = createAdminClient();
    const { data: removed, error } = await db.rpc("reverse_purchase", { p_session: session.id, p_credits: take });
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    await notifyAdmin(
      event.type === "charge.refunded" ? "Zahlung erstattet" : "Achtung: Rückbuchung (Dispute)",
      `<p>Checkout <code>${session.id}</code>: ${take} Credits zurückgenommen, davon tatsächlich noch vorhanden: <b>${removed ?? 0}</b>.</p>
       ${Number(removed ?? 0) < take ? "<p>Ein Teil der Credits war schon eingesetzt – bitte im Admin prüfen.</p>" : ""}`,
    ).catch(() => false);
  }
  return NextResponse.json({ ok: true });
}
