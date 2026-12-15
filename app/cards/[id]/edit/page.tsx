import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CardForm } from "@/components/card-form";
import { HostShell } from "@/components/host-shell";
import { Icon } from "@/components/icons";
import { PageFallback } from "@/components/page-fallback";
import { requireUser } from "@/lib/auth";
import { AnimatedBackgroundToggle } from "@/components/animated-background-toggle";
import { MomentsHostPanel } from "@/components/moments-host-panel";
import { momentsFor, type CardExtras } from "@/lib/moments";
import { dialinFor } from "@/lib/dialin";
import { cardToFormValues } from "@/lib/card-input";
import { typeToDraft } from "@/lib/invite-types";
import { loadInviteTypes } from "@/lib/invite-types-server";
import { giftV2Enabled } from "@/lib/gift-v2";
import { usesJoiningChoice } from "@/lib/joining";
import type { Card } from "@/lib/types";
import { isUuid } from "@/lib/validation";

export const metadata: Metadata = { title: "Edit card" };

type PageProps = { params: Promise<{ id: string }> };

export default function EditCardPage({ params }: PageProps) {
  return (
    <Suspense fallback={<PageFallback label="Loading card…" />}>
      <EditCard params={params} />
    </Suspense>
  );
}

async function EditCard({ params }: PageProps) {
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const { supabase } = await requireUser();
  const { data: card } = await supabase.from("cards").select("*").eq("id", id).maybeSingle<Card>();
  if (!card) notFound();
  const [types, guests] = await Promise.all([
    loadInviteTypes(supabase, card.id),
    supabase.from("invitations").select("invite_type_id").eq("card_id", card.id),
  ]);
  const guestCounts: Record<string, number> = {};
  for (const g of (guests.data ?? []) as { invite_type_id: string | null }[]) {
    if (g.invite_type_id) guestCounts[g.invite_type_id] = (guestCounts[g.invite_type_id] ?? 0) + 1;
  }
  // v6.6: cards on In person / Online / Either edit two simple notes instead of invite types.
  const joining = usesJoiningChoice(types);
  const note = (key: string) => types.find((t) => t.system_key === key)?.guest_note ?? "";
  const initialValues = {
    ...cardToFormValues(card),
    invite_types: joining ? [] : types.map(typeToDraft),
    ...(joining ? { join_in_person_note: note("in_person"), join_online_note: note("online") } : {}),
  };
  const giftV2 = giftV2Enabled() && "system_key" in (types[0] ?? {});
  // v6.16 (016): moments (times for the parts of the party) and the room-opening anchor. Nothing on an older database.
  const extrasRes = await supabase.rpc("card_extras_v69", { p_card_id: card.id });
  const extras = extrasRes.error ? null : ((extrasRes.data ?? null) as CardExtras | null);
  const opensReady = "virtual_opens_lead" in card;
  const showMoments = Boolean(extras) && card.live_room_enabled && (card.in_person ?? true);

  return (
    <HostShell
      eyebrow={
        <Link href={`/cards/${card.id}`} className="inline-flex items-center gap-1 hover:text-berry">
          <Icon name="chevronRight" className="h-3 w-3 rotate-180" />
          {card.title}
        </Link>
      }
      title="Edit card"
      subtitle="Guests see your changes the next time they open their invite."
    >
      <CardForm
        mode="edit"
        cardId={card.id}
        initialValues={initialValues}
        guestCounts={guestCounts}
        giftLocked={card.gift_mode === "secret_santa" && Boolean(card.ss_locked_at)}
        joining={joining}
        giftV2={giftV2}
        giftDrawn={Boolean(card.ss_drawn_at)}
        morningReady={"party_morning_email" in card}
        welcomeReady={"welcome_on" in card}
        opensMoments={opensReady && extras ? momentsFor(extras.moments, card.category) : null}
      />
      {showMoments && extras && (
        <div className="mt-8" data-testid="edit-moments">
          <p className="mb-2 text-sm text-muted">Times for the toast, the gift exchange and the other parts of the party. Saved here on their own, so the card above doesn&apos;t need saving first.</p>
          <MomentsHostPanel
            cardId={card.id}
            rows={extras.moments}
            category={card.category}
            pickers={{}}
            phone={dialinFor(extras.dialin_code)}
            party={{ startTime: card.party_time?.slice(0, 5) ?? null, endTime: card.party_end_time?.slice(0, 5) ?? null, timezone: card.timezone }}
            showOpens={false}
          />
        </div>
      )}
      <AnimatedBackgroundToggle
        cardId={card.id}
        on={(card as Card & { animated_background?: string | null }).animated_background === "auto"}
        category={card.category ?? null}
        ready={"animated_background" in card}
      />
    </HostShell>
  );
}
