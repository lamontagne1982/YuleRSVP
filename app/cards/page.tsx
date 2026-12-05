import Link from "next/link";
import { Suspense } from "react";
import { CardList } from "@/components/card-list";
import { HostShell } from "@/components/host-shell";
import { PageFallback } from "@/components/page-fallback";
import { requireUser } from "@/lib/auth";
import { listCardsWithTallies } from "@/lib/queries";

export default function CardsPage() {
  return (
    <Suspense fallback={<PageFallback label="Loading your cards…" />}>
      <Cards />
    </Suspense>
  );
}

async function Cards() {
  const { supabase } = await requireUser();
  const { cards, error } = await listCardsWithTallies(supabase);

  return (
    <HostShell
      title="Cards"
      subtitle="Every invitation you've made, and who has replied."
      actions={
        <Link
          href="/cards/new"
          className="rounded-lg bg-[#7a1f1f] px-4 py-2 text-sm font-medium text-[#f7f1e3] hover:bg-[#5c1616]"
        >
          New card
        </Link>
      }
    >
      {error ? (
        <p className="rounded-lg bg-[#7a1f1f]/10 px-3 py-2 text-sm text-[#7a1f1f]">
          Could not load your cards: {error.message}
        </p>
      ) : (
        <CardList cards={cards} />
      )}
    </HostShell>
  );
}
