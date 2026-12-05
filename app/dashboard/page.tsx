import Link from "next/link";
import { Suspense } from "react";
import { CardList } from "@/components/card-list";
import { HostShell } from "@/components/host-shell";
import { PageFallback } from "@/components/page-fallback";
import { requireUser } from "@/lib/auth";
import { listCardsWithTallies } from "@/lib/queries";

export default function DashboardPage() {
  return (
    <Suspense fallback={<PageFallback label="Loading your invitations…" />}>
      <Dashboard />
    </Suspense>
  );
}

async function Dashboard() {
  const { supabase, email } = await requireUser();

  const [{ data: profile }, { cards, error }] = await Promise.all([
    supabase.from("profiles").select("display_name").maybeSingle(),
    listCardsWithTallies(supabase),
  ]);

  const name = profile?.display_name || email || "there";

  return (
    <HostShell
      title={`Hello, ${name}`}
      subtitle="Your Christmas invitations, and who has replied so far."
      actions={
        <>
          <Link
            href="/cards/new"
            className="rounded-lg bg-[#7a1f1f] px-4 py-2 text-sm font-medium text-[#f7f1e3] hover:bg-[#5c1616]"
          >
            New invitation
          </Link>
          <Link
            href="/cards"
            className="rounded-lg border border-[#1a3a2a] px-4 py-2 text-sm font-medium hover:bg-white"
          >
            Cards
          </Link>
          <Link
            href="/contacts"
            className="rounded-lg border border-[#1a3a2a] px-4 py-2 text-sm font-medium hover:bg-white"
          >
            Contacts
          </Link>
        </>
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
