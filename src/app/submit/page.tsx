import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { getPublicPlaylists } from "@/lib/data";
import { isoFromNow } from "@/lib/format";
import { SubmitWizard } from "./SubmitWizard";
import { getT } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getT();
  return { title: t.meta.submit };
}

export default async function SubmitPage({ searchParams }: PageProps<"/submit">) {
  const sp = await searchParams;
  const { t } = await getT();
  const { supabase, profile } = await requireUser("/submit");
  const all = await getPublicPlaylists();
  const focus = typeof sp.kurator === "string" ? all.filter((p) => p.curators?.slug === sp.kurator) : [];
  const playlists = focus.length > 0 ? focus : all;
  const weekAgo = isoFromNow(-7 * 24);
  const [{ count }, { data: settings }] = await Promise.all([
    supabase.from("submissions").select("id", { count: "exact", head: true })
      .eq("artist_id", profile.id).eq("tier", "free").gt("created_at", weekAgo),
    supabase.from("settings").select("free_per_week, premium_response_hours").single(),
  ]);
  const freeLeft = Math.max(0, (settings?.free_per_week ?? 3) - (count ?? 0));

  return (
    <div className="mx-auto max-w-3xl py-12">
      <h1 className="text-3xl font-black">{t.submit.title}</h1>
      <p className="mt-2 text-muted">{t.submit.lead}</p>
      <SubmitWizard
        playlists={playlists}
        onlyCurator={focus.length > 0 ? focus[0].curators?.name ?? null : null}
        credits={profile.credits}
        freeLeft={freeLeft}
        responseHours={settings?.premium_response_hours ?? 48}
        defaultArtist={profile.artist_name ?? ""}
        t={t.submit}
      />
    </div>
  );
}
