import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CardList } from "@/components/card-list";
import { FlashToast } from "@/components/flash-toast";
import { HostShell } from "@/components/host-shell";
import { Icon } from "@/components/icons";
import { PageFallback } from "@/components/page-fallback";
import { requireUser } from "@/lib/auth";
import { listCardsWithTallies } from "@/lib/queries";

export const metadata: Metadata = { title: "Cards" };

const NOTICES: Record<string, string> = {
  deleted: "Card deleted",
};

export default function CardsPage({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string | string[] }>;
}) {
  return (
    <Suspense fallback={<PageFallback label="Loading your cards…" />}>
      <Cards searchParams={searchParams} />
    </Suspense>
  );
}

async function Cards({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string | string[] }>;
}) {
  const { notice } = await searchParams;
  const noticeText = typeof notice === "string" ? NOTICES[notice] : undefined;
  const { supabase } = await requireUser();
  const { cards, error } = await listCardsWithTallies(supabase);

  return (
    <HostShell
      eyebrow="Cards"
      title="Your invitations"
      subtitle="Every card you've made, and who has replied so far."
      actions={
        <Link href="/cards/new" className="btn btn-primary">
          <Icon name="plus" className="h-4 w-4" />
          New card
        </Link>
      }
    >
      {noticeText && <FlashToast message={noticeText} />}
      {error ? (
        <p className="rounded-xl bg-berry/10 px-4 py-3 text-sm text-berry">
          Could not load your cards: {error.message}
        </p>
      ) : (
        <CardList cards={cards} />
      )}
    </HostShell>
  );
}
