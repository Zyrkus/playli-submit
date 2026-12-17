"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { stripe } from "@/lib/stripe";
import { CREDIT_PACKS, SITE } from "@/lib/config";

export async function buyPack(form: FormData) {
  const pack = CREDIT_PACKS.find((p) => p.id === form.get("pack"));
  if (!pack) redirect("/credits?fehler=paket");
  if (form.get("consent") !== "on") redirect("/credits?fehler=zustimmung");

  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login?next=/credits");

  const session = await stripe().checkout.sessions.create({
    mode: "payment",
    locale: "de",
    customer_email: auth.user.email,
    client_reference_id: auth.user.id,
    metadata: { user_id: auth.user.id, credits: String(pack.credits), pack: pack.id },
    payment_intent_data: { metadata: { user_id: auth.user.id, credits: String(pack.credits) } },
    line_items: [
      {
        quantity: 1,
        price_data: {
          currency: "eur",
          unit_amount: pack.cents,
          product_data: {
            name: `${pack.credits} Playli Credits (${pack.label})`,
            description: "Garantierte Prüfung mit Feedback bei Playli Submit. Keine bezahlte Platzierung.",
          },
        },
      },
    ],
    success_url: `${SITE.url}/credits?bezahlt=1`,
    cancel_url: `${SITE.url}/credits`,
  });
  redirect(session.url!);
}
