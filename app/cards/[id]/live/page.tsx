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
import { GAME_DEMO_HREF } from "@/lib/game/sets";
import type { GamePlan } from "@/lib/game/types";

export const metadata: Metadata = { title: "Party room" };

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
        heading={(card as Card & { party_kind?: string | null }).party_kind === "online" ? "The party room is off" : "Drop in by video or phone is off"}
        message={(card as Card & { party_kind?: string | null }).party_kind === "online" ? "Turn on the party room in this card's settings so everyone can join." : "Turn on “Drop in by video or phone” in this card's settings so family who can't be there can drop in to say hi."}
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
  const moments = momentsFor(extras?.moments, card.category);
  const counts: Record<string, number> = {};
  for (const p of extras?.picks ?? []) counts[p.key] = (counts[p.key] ?? 0) + 1;
  const win = partyWindow(card);
  const opens = opensMinutes(card.virtual_opens_minutes);
  // v6.23 (migration 020): Yule Know It is for Online Parties only. Before 020 runs there's simply no saved plan.
  const online = (card as Card & { party_kind?: string | null }).party_kind === "online";
  let game: { category: string | null; plan: GamePlan | null; ownCount: number; showHow: string | null } | null = null;
  if (online) {
    const planRes = await supabase.from("card_game_plans").select("settings, own_questions").eq("card_id", card.id).maybeSingle();
    const row = planRes.error ? null : (planRes.data as { settings?: GamePlan | null; own_questions?: unknown[] | null } | null);
    game = { category: card.category ?? null, plan: row?.settings ?? null, ownCount: Array.isArray(row?.own_questions) ? row.own_questions.length : 0, showHow: GAME_DEMO_HREF };
  }
  const opensText = opens === 0 ? "at the start time" : `${opens} minutes before the start`;
  return (
    <LiveParty
      mode="host"
      cardId={card.id}
      displayName="You"
      title={card.title}
      subtitle={`${(card as Card & { party_kind?: string | null }).party_kind === "online" ? "Guests" : "Guests dropping in"} can join ${opensText}; you can open the room any time.`}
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
      game={game}
    />
  );
}
