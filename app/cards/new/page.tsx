import type { Metadata } from "next";
import Link from "next/link";
import { ShowMeHow } from "@/components/show-me-how";
import { Suspense } from "react";
import { CardForm } from "@/components/card-form";
import { HostShell } from "@/components/host-shell";
import { PageFallback } from "@/components/page-fallback";
import { requireUser } from "@/lib/auth";
import { listContacts } from "@/lib/queries";
import { defaultCardForm } from "@/lib/form-state";
import { giftV2Enabled } from "@/lib/gift-v2";
import { joiningReady } from "@/lib/joining-server";
import { quickStartOf, quickStartValues } from "@/lib/quick-starts";
import { loadContactGroups, loadLastPartyGuests, quickGroupsFrom, v67Ready } from "@/lib/v67-server";

export const metadata: Metadata = { title: "New card" };

type Props = { searchParams: Promise<{ start?: string | string[]; group?: string | string[] }> };

export default function NewCardPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<PageFallback label="Loading…" />}>
      <NewCard searchParams={searchParams} />
    </Suspense>
  );
}

async function NewCard({ searchParams }: Props) {
  const { supabase } = await requireUser();
  const [{ contacts }, joining, sp, morningReady, groups, last] = await Promise.all([
    listContacts(supabase),
    joiningReady(supabase),
    searchParams,
    v67Ready(supabase),
    loadContactGroups(supabase),
    loadLastPartyGuests(supabase),
  ]);
  // v6.7: ?start=reunion (from the quick starts or the tour) fills the form.
  const start = quickStartOf(typeof sp.start === "string" ? sp.start : null);
  // v6.9: "Invite this group" from Contacts starts a card with the whole group ticked.
  const group = typeof sp.group === "string" ? (groups.groups.find((g) => g.id === sp.group) ?? null) : null;
  const base = start ? quickStartValues(start.id) : undefined;
  const initialValues = group ? { ...(base ?? defaultCardForm.values), contact_ids: group.memberIds } : base;

  return (
    <HostShell
      eyebrow="New card"
      title="Design your invitation"
      subtitle="Your guests see exactly what's in the preview."
      actions={
        <span className="flex items-center gap-3">
          <ShowMeHow part="create-card" />
          <Link href="/cards" className="btn btn-outline">
            Cancel
          </Link>
        </span>
      }
    >
      <CardForm
        key={(start?.id ?? "none") + (group ? "-" + group.id : "")}
        contacts={contacts}
        joining={joining}
        giftV2={giftV2Enabled() && joining}
        morningReady={morningReady}
        welcomeReady
        quickStart={start?.id ?? null}
        initialValues={initialValues}
        groups={quickGroupsFrom(groups.groups, last)}
      />
    </HostShell>
  );
}
