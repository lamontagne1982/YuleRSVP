import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LiveParty, LiveUnavailable } from "@/components/live/live-party";
import { requireUser } from "@/lib/auth";
import { isLiveConfigured } from "@/lib/live-config";
import { opensMinutes, partyWindow, timeZoneCity } from "@/lib/party-time";
import type { Card } from "@/lib/types";
import { MomentsNotice } from "@/components/live/moments-notice";
import { dialinFor } from "@/lib/dialin";
import { momentsFor, type CardExtras } from "@/lib/moments";
import { isUuid } from "@/lib/validation";

export const metadata: Metadata = { title: "Virtual gathering" };

type PageProps = { params: Promise<{ id: string }> };

export default function HostLivePage({ params }: PageProps) {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-pine-950" />}>
      <HostLive params={params} />
    </Suspense>
  );
}

async function HostLive({ params }: PageProps) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const { supabase } = await requireUser();
  const { data: card } = await supabase
    .from("cards")
    // "*" so this works whichever migrations have run; missing fields fall back to defaults.
    .select("*")
    .eq("id", id)
    .maybeSingle<Card>();
  if (!card) notFound();

  const backHref = `/cards/${card.id}`;
  if (!card.live_room_enabled) {
    return (
      <LiveUnavailable
        title={card.title}
        heading="No virtual gathering yet"
        message="Turn on “Add a virtual gathering” in this card's settings so family who can't travel can join by video."
        backHref={`/cards/${card.id}/edit`}
        backLabel="Open card settings"
      />
    );
  }
  if (!isLiveConfigured()) {
    return (
      <LiveUnavailable
        title={card.title}
        heading="Connect video to go live"
        message={
          <>Video calls aren&apos;t turned on for this site yet. They need the LiveKit settings; the README&apos;s “Video” section has the steps.</>
        }
        backHref={backHref}
        backLabel="Back to card"
      />
    );
  }

  // v6.9 (migration 012): today's moments and who's dropping in; nothing on an older database.
  const extrasRes = await supabase.rpc("card_extras_v69", { p_card_id: card.id });
  const extras = extrasRes.error ? null : ((extrasRes.data ?? null) as CardExtras | null);
  const moments = momentsFor(extras?.moments);
  const counts: Record<string, number> = {};
  for (const p of extras?.picks ?? []) counts[p.key] = (counts[p.key] ?? 0) + 1;
  const win = partyWindow(card);
  const opens = opensMinutes(card.virtual_opens_minutes);
  const opensText = opens === 0 ? "at the start time" : `${opens} minutes before the start`;
  return (
    <LiveParty
      mode="host"
      cardId={card.id}
      displayName="You"
      title={card.title}
      subtitle={`Virtual guests can join ${opensText}; you can open the room any time.`}
      notice={<MomentsNotice moments={moments} counts={counts} phone={dialinFor(extras?.dialin_code)} host zone={timeZoneCity(card.timezone) + " time"} />}
      moments={moments.map((m) => ({ key: m.key, label: m.label }))}
      schedule={moments}
      scheduleZone={card.timezone}
      opensAt={win ? win.startsAt - opens * 60_000 : null}
      endsAt={win?.endsAt ?? null}
      locked={card.live_room_locked}
      backHref={backHref}
      backLabel="Back to card"
      category={card.category}
      timeZone={card.timezone}
    />
  );
}
