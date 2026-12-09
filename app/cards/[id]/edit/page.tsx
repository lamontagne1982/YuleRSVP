import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CardForm } from "@/components/card-form";
import { HostShell } from "@/components/host-shell";
import { Icon } from "@/components/icons";
import { PageFallback } from "@/components/page-fallback";
import { requireUser } from "@/lib/auth";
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
      />
    </HostShell>
  );
}
