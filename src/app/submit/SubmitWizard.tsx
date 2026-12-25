"use client";

import Link from "next/link";
import { useMemo, useState, useTransition } from "react";
import { lookupTrack, submitTrack } from "./actions";
import { TAG_GROUPS } from "@/lib/config";
import { matchedTags, rankPlaylists } from "@/lib/match";
import { Cover } from "@/components/PlaylistCard";
import type { Playlist, Track } from "@/lib/types";

type WizardPlaylist = Playlist & { curators?: { name: string; slug: string; is_playli: boolean } | null };
import { tf, type Dict } from "@/lib/i18n/dict";

const MAX_TAGS = 5;

export function SubmitWizard(props: {
  playlists: WizardPlaylist[];
  onlyCurator?: string | null;
  credits: number;
  freeLeft: number;
  responseHours: number;
  defaultArtist: string;
  t: Dict["submit"];
}) {
  const t = props.t;
  const [link, setLink] = useState("");
  const [track, setTrack] = useState<Track | null>(null);
  const [needsArtist, setNeedsArtist] = useState(false);
  const [artistName, setArtistName] = useState(props.defaultArtist);
  const [already, setAlready] = useState<string[]>([]);
  const [tags, setTags] = useState<string[]>([]);
  const [selected, setSelected] = useState<string[]>([]);
  const [touchedSelection, setTouchedSelection] = useState(false);
  const [tier, setTier] = useState<"free" | "premium">(props.freeLeft > 0 ? "free" : "premium");
  const [pitch, setPitch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const ranked = useMemo(
    () => rankPlaylists(tags, props.playlists.filter((p) => !already.includes(p.id))),
    [tags, props.playlists, already],
  );

  // Vorauswahl: Top-Treffer ab 50 % (max. 5), solange der Artist nicht selbst gewählt hat
  const effectiveSelection = touchedSelection
    ? selected
    : ranked.filter((r) => r.score >= 50).slice(0, 5).map((r) => r.playlist.id);

  const chosen = props.playlists.filter((p) => effectiveSelection.includes(p.id));
  const cost = tier === "premium" ? chosen.reduce((s, p) => s + p.premium_cost, 0) : 0;
  const freeBlocked = chosen.some((p) => !p.allow_free);
  const tooManyFree = tier === "free" && chosen.length > props.freeLeft;
  const notEnoughCredits = tier === "premium" && cost > props.credits;

  function find() {
    setError(null);
    start(async () => {
      const res = await lookupTrack(link);
      if (!res.ok) return setError(res.error);
      setTrack(res.track);
      setNeedsArtist(res.needsArtist);
      setAlready(res.alreadySubmitted);
    });
  }

  function toggleTag(t: string) {
    setTags((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : cur.length >= MAX_TAGS ? cur : [...cur, t]));
  }

  function togglePlaylist(id: string) {
    const base = effectiveSelection;
    setTouchedSelection(true);
    setSelected(base.includes(id) ? base.filter((x) => x !== id) : [...base, id]);
  }

  function send() {
    if (!track) return;
    setError(null);
    start(async () => {
      const res = await submitTrack({
        trackId: track.id,
        playlistIds: effectiveSelection,
        tier,
        pitch,
        tags,
        artistName: needsArtist ? artistName : undefined,
      });
      if (res?.error) setError(res.error);
    });
  }

  return (
    <div className="mt-8 space-y-6">
      {/* 1 – Track */}
      <section className="card p-6">
        <p className="label">{t.step1}</p>
        {!track ? (
          <div className="mt-3 flex flex-col gap-3 sm:flex-row">
            <input
              className="input"
              placeholder="https://open.spotify.com/track/…"
              value={link}
              onChange={(e) => setLink(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && find()}
            />
            <button className="btn btn-primary shrink-0" onClick={find} disabled={pending || !link.trim()}>
              {pending ? t.searching : t.load}
            </button>
          </div>
        ) : (
          <div className="mt-3 space-y-4">
            <div className="flex items-center gap-4">
              <Cover src={track.image_url} alt={track.title} size={64} />
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold">{track.title}</div>
                <div className="truncate text-sm text-muted">{track.artist_names.join(", ") || t.unknownArtist}</div>
              </div>
              <button className="text-sm text-muted hover:text-ink" onClick={() => { setTrack(null); setAlready([]); }}>
                {t.change}
              </button>
            </div>
            <iframe
              title={t.preview}
              src={`https://open.spotify.com/embed/track/${track.spotify_id}?theme=0`}
              className="h-20 w-full rounded-xl"
              allow="encrypted-media"
              loading="lazy"
            />
            {needsArtist && (
              <div>
                <label className="label">{t.artistName}</label>
                <input className="input mt-1" value={artistName} onChange={(e) => setArtistName(e.target.value)} />
              </div>
            )}
            {already.length > 0 && (
              <p className="text-sm text-muted">{tf(t.already, { n: already.length })}</p>
            )}
          </div>
        )}
      </section>

      {track && (
        <>
          {/* 2 – Tags */}
          <section className="card p-6">
            <div className="flex items-baseline justify-between">
              <p className="label">{t.step2}</p>
              <span className="text-xs text-muted">{tags.length}/{MAX_TAGS}</span>
            </div>
            <div className="mt-4 space-y-4">
              {TAG_GROUPS.map((g, gi) => (
                <div key={g.label}>
                  <div className="mb-2 text-sm text-muted">{t.tagGroups[gi] ?? g.label}</div>
                  <div className="flex flex-wrap gap-2">
                    {g.tags.map((tag) => (
                      <button key={tag} type="button" className="chip" data-on={tags.includes(tag)} onClick={() => toggleTag(tag)}>
                        {tag}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 3 – Playlists */}
          <section className="card p-6">
            <p className="label">{t.step3}</p>
            {props.onlyCurator && (
              <p className="mt-2 text-sm">
                {tf(t.onlyCurator, { name: props.onlyCurator })} · <Link href="/submit" className="text-accent hover:underline">{t.showAll}</Link>
              </p>
            )}
            {tags.length === 0 && <p className="mt-2 text-sm text-muted">{t.pickTags}</p>}
            <div className="mt-4 space-y-2">
              {ranked.map(({ playlist: p, score }) => {
                const on = effectiveSelection.includes(p.id);
                return (
                  <label
                    key={p.id}
                    className={`flex cursor-pointer items-center gap-3 rounded-xl border p-3 transition ${on ? "border-accent bg-accent/10" : "border-line hover:bg-surface-2"}`}
                  >
                    <input type="checkbox" checked={on} onChange={() => togglePlaylist(p.id)} className="size-4 accent-[#23addc]" />
                    <Cover src={p.image_url} alt={p.name} size={44} />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-semibold">{p.name}</div>
                      <div className="truncate text-xs text-muted">
                        {p.curators && !p.curators.is_playli ? `${p.curators.name} · ` : ""}{p.tags.slice(0, 4).join(" · ")}
                      </div>
                      {tags.length > 0 && matchedTags(tags, p).length > 0 && (
                        <div className="truncate text-xs text-ok">✓ {matchedTags(tags, p).join(" · ")}</div>
                      )}
                    </div>
                    {tags.length > 0 && (
                      <span className={`text-sm font-bold ${score >= 75 ? "text-ok" : score >= 50 ? "text-warn" : "text-muted"}`}>
                        {score}%
                      </span>
                    )}
                  </label>
                );
              })}
            </div>
          </section>

          {/* 4 – Art + Pitch */}
          <section className="card p-6">
            <p className="label">{t.step4}</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => setTier("free")}
                className={`rounded-xl border p-4 text-left ${tier === "free" ? "border-accent bg-accent/10" : "border-line"}`}
              >
                <div className="font-bold">{t.free}</div>
                <div className="text-sm text-muted">{tf(t.freeInfo, { n: props.freeLeft })}</div>
              </button>
              <button
                type="button"
                onClick={() => setTier("premium")}
                className={`rounded-xl border p-4 text-left ${tier === "premium" ? "border-accent bg-accent/10" : "border-line"}`}
              >
                <div className="font-bold">{t.premium}</div>
                <div className="text-sm text-muted">{tf(t.premiumInfo, { h: props.responseHours })}</div>
              </button>
            </div>

            <label className="label mt-6 block">{t.pitch}</label>
            <textarea
              className="input mt-1 min-h-28"
              maxLength={600}
              placeholder={t.pitchPh}
              value={pitch}
              onChange={(e) => setPitch(e.target.value)}
            />
            <div className="mt-1 text-right text-xs text-muted">{pitch.length}/600</div>

            <div className="mt-4 rounded-xl bg-surface-2 p-4 text-sm">
              <div className="flex justify-between"><span>{t.count}</span><b>{chosen.length}</b></div>
              <div className="mt-1 flex justify-between">
                <span>{t.cost}</span>
                <b>{tier === "premium" ? tf(cost === 1 ? t.costPremiumOne : t.costPremium, { n: cost, have: props.credits }) : t.costFree}</b>
              </div>
            </div>

            {tier === "free" && freeBlocked && (
              <p className="mt-3 text-sm text-warn">{t.warnPremiumOnly}</p>
            )}
            {tooManyFree && (
              <p className="mt-3 text-sm text-warn">{tf(t.warnFreeLeft, { n: props.freeLeft })}</p>
            )}
            {notEnoughCredits && (
              <p className="mt-3 text-sm text-warn">
                {t.warnCredits} <Link href="/credits" className="underline">{t.getCredits}</Link>
              </p>
            )}
            {error && <p className="mt-3 text-sm text-bad">{error}</p>}

            <button
              className="btn btn-primary mt-6 w-full"
              onClick={send}
              disabled={
                pending || chosen.length === 0 || (needsArtist && !artistName.trim()) ||
                (tier === "free" && (freeBlocked || tooManyFree)) || notEnoughCredits
              }
            >
              {pending ? t.sending : tf(t.send, { n: chosen.length })}
            </button>
          </section>
        </>
      )}
    </div>
  );
}
