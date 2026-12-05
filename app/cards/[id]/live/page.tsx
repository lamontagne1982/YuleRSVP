import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { LiveParty, LiveUnavailable } from "@/components/live/live-party";
import { requireUser } from "@/lib/auth";
import { isLiveConfigured } from "@/lib/live-config";
import { opensMinutes, partyWindow } from "@/lib/party-time";
import type { Card } from "@/lib/types";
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
  const opens = opensMinutes(card.virtual_opens_minutes);
  const opensText = opens === 0 ? "at the start time" : `${opens} minutes before the start`;
  return (
    <LiveParty
      mode="host"
      cardId={card.id}
      displayName="You"
      title={card.title}
      subtitle={`Virtual guests can join ${opensText}; you can open the room any time. Tip: set up one device as the party cam to show the room.`}
      opensAt={win ? win.startsAt - opens * 60_000 : null}
      endsAt={win?.endsAt ?? null}
      locked={card.live_room_locked}
      backHref={backHref}
      backLabel="Back to card"
      category={card.category}
    />
  );
}
