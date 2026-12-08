import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CardForm } from "@/components/card-form";
import { HostShell } from "@/components/host-shell";
import { PageFallback } from "@/components/page-fallback";
import { requireUser } from "@/lib/auth";
import { listContacts } from "@/lib/queries";
import { giftV2Enabled } from "@/lib/gift-v2";
import { joiningReady } from "@/lib/joining-server";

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
  const [{ contacts }, joining] = await Promise.all([listContacts(supabase), joiningReady(supabase)]);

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
      <CardForm contacts={contacts} joining={joining} giftV2={giftV2Enabled() && joining} />
    </HostShell>
  );
}
