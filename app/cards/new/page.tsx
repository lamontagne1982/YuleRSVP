import Link from "next/link";
import { Suspense } from "react";
import { CardForm } from "@/components/card-form";
import { HostShell } from "@/components/host-shell";
import { PageFallback } from "@/components/page-fallback";
import { requireUser } from "@/lib/auth";
import { listContacts } from "@/lib/queries";

export default function NewCardPage() {
  return (
    <Suspense fallback={<PageFallback label="Loading…" />}>
      <NewCard />
    </Suspense>
  );
}

async function NewCard() {
  const { supabase } = await requireUser();
  const { contacts } = await listContacts(supabase);

  return (
    <HostShell
      title="New card"
      subtitle="Design the invitation, then choose who receives it."
      actions={
        <Link
          href="/cards"
          className="rounded-lg border border-[#1a3a2a] px-4 py-2 text-sm font-medium hover:bg-white"
        >
          Cancel
        </Link>
      }
    >
      <CardForm contacts={contacts} />
    </HostShell>
  );
}
