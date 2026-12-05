import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LiveParty, LiveUnavailable } from "@/components/live/live-party";
import { requireUser } from "@/lib/auth";
import { isLiveConfigured } from "@/lib/live-config";
import { LIVE_OPENS_MINUTES, partyWindow } from "@/lib/party-time";
import type { Card } from "@/lib/types";
import { isUuid } from "@/lib/validation";

export const metadata: Metadata = { title: "Live room" };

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
    .select("id, title, party_date, party_time, party_end_time, timezone, live_room_enabled, live_room_locked")
    .eq("id", id)
    .maybeSingle<Pick<Card, "id" | "title" | "party_date" | "party_time" | "party_end_time" | "timezone" | "live_room_enabled" | "live_room_locked">>();
  if (!card) notFound();

  const backHref = `/cards/${card.id}`;
  if (!card.live_room_enabled) {
    return (
      <LiveUnavailable
        title={card.title}
        heading="The live room is off"
        message="Turn on “Live party room” in this card's settings to let guests join by video."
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
          <>
            Add <code className="rounded bg-white/10 px-1">NEXT_PUBLIC_LIVEKIT_URL</code>,{" "}
            <code className="rounded bg-white/10 px-1">LIVEKIT_API_KEY</code> and{" "}
            <code className="rounded bg-white/10 px-1">LIVEKIT_API_SECRET</code> to your environment, then redeploy. The README
            walks through it.
          </>
        }
        backHref={backHref}
        backLabel="Back to card"
      />
    );
  }

  const win = partyWindow(card);
  return (
    <LiveParty
      mode="host"
      cardId={card.id}
      displayName="Party cam"
      title={card.title}
      subtitle={`Point the camera at the fun. Guests can join from ${LIVE_OPENS_MINUTES} minutes before the start, and you can open the room any time.`}
      opensAt={win ? win.startsAt - LIVE_OPENS_MINUTES * 60_000 : null}
      endsAt={win?.endsAt ?? null}
      locked={card.live_room_locked}
      backHref={backHref}
      backLabel="Back to card"
    />
  );
}
