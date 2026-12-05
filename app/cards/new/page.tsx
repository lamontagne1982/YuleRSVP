import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CardForm } from "@/components/card-form";
import { HostShell } from "@/components/host-shell";
import { PageFallback } from "@/components/page-fallback";
import { requireUser } from "@/lib/auth";
import { listContacts } from "@/lib/queries";

export const metadata: Metadata = { title: "New card" };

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
      eyebrow="New card"
      title="Design your invitation"
      subtitle="Your guests see exactly what's in the preview."
      actions={
        <Link href="/cards" className="btn btn-outline">
          Cancel
        </Link>
      }
    >
      <CardForm contacts={contacts} />
    </HostShell>
  );
}
