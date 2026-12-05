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
        initialValues={cardToFormValues(card)}
        giftLocked={card.gift_mode === "secret_santa" && Boolean(card.ss_locked_at)}
      />
    </HostShell>
  );
}
