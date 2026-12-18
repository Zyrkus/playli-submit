import { NextResponse, type NextRequest } from "next/server";
import type Stripe from "stripe";
import { stripe } from "@/lib/stripe";
import { createAdminClient } from "@/lib/supabase/admin";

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
  return NextResponse.json({ ok: true });
}
