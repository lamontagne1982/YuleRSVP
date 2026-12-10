import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ContactForm } from "@/components/contact-form";
import { ContactList, EditGroupForm, GroupChips } from "@/components/contact-groups";
import { HostShell } from "@/components/host-shell";
import { Icon } from "@/components/icons";
import { PageFallback } from "@/components/page-fallback";
import { requireUser } from "@/lib/auth";
import { first } from "@/lib/rsvp";
import { listContacts } from "@/lib/queries";
import { loadContactGroups } from "@/lib/v67-server";

export const metadata: Metadata = { title: "Contacts" };

type Props = { searchParams: Promise<{ group?: string | string[] }> };

export default function ContactsPage({ searchParams }: Props) {
  return (
    <Suspense fallback={<PageFallback label="Loading your contacts…" />}>
      <Contacts searchParams={searchParams} />
    </Suspense>
  );
}

async function Contacts({ searchParams }: Props) {
  const { supabase } = await requireUser();
  const [{ contacts, error }, { groups, ready: groupsReady }, sp] = await Promise.all([listContacts(supabase), loadContactGroups(supabase), searchParams]);
  const activeGroup = typeof sp.group === "string" ? (groups.find((g) => g.id === sp.group) ?? null) : null;
  // v6.15: who is on a card's guest list (they can't be deleted until taken off it), for the Delete confirm.
  const { data: invited } = await supabase.from("invitations").select("contact_id, cards(title)");
  const guestLists: Record<string, string[]> = {};
  for (const row of (invited ?? []) as { contact_id: string; cards: { title: string } | { title: string }[] | null }[]) {
    const title = first(row.cards)?.title;
    if (title && !(guestLists[row.contact_id] ??= []).includes(title)) guestLists[row.contact_id].push(title);
  }
  const shown = activeGroup ? contacts.filter((c) => activeGroup.memberIds.includes(c.id)) : contacts;

  return (
    <HostShell
      eyebrow="Contacts"
      title="Your guest list"
      subtitle="Add people once, then pick them for any card."
    >
      <div className="grid items-start gap-6 lg:grid-cols-[22rem_minmax(0,1fr)]">
        <div className="lg:sticky lg:top-24">
          <ContactForm />
        </div>

        <section>
          {error && (
            <p className="rounded-xl bg-berry/10 px-4 py-3 text-sm text-berry">
              Could not load your contacts: {error.message}
            </p>
          )}

          {!error && contacts.length === 0 && (
            <div className="surface flex flex-col items-center px-6 py-14 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-parchment text-berry">
                <Icon name="users" className="h-6 w-6" />
              </span>
              <h2 className="mt-4 font-display text-2xl font-semibold">No contacts yet</h2>
              <p className="mt-2 max-w-sm text-sm text-muted">
                Start with your must-haves: family, neighbors, and the friend who always brings dessert.
              </p>
            </div>
          )}

          {groupsReady && (
            <div className="surface mb-4 p-5" data-testid="groups-panel">
              <h2 className="flex items-center gap-2 font-display text-xl font-semibold">
                <Icon name="users" className="h-5 w-5 text-berry" />
                Your groups
              </h2>
              <p className="mt-1 mb-3 text-sm text-muted">Make a group once, like Family or Work, and invite everyone in it to any card with one tap.</p>
              <GroupChips groups={groups} total={contacts.length} active={activeGroup?.id ?? null} contacts={contacts} />
              {activeGroup && activeGroup.memberIds.length > 0 && (
                <Link href={"/cards/new?group=" + activeGroup.id} className="btn btn-pine mt-4" data-testid="invite-group">
                  <Icon name="send" className="h-4 w-4" />
                  Start a card for {activeGroup.name} ({activeGroup.memberIds.length})
                </Link>
              )}
            </div>
          )}
          {activeGroup && (
            <details className="surface mb-4 group">
              <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-5 py-3">
                <span className="text-sm font-semibold">Edit the {activeGroup.name} group</span>
                <Icon name="chevronRight" className="h-4 w-4 text-muted transition group-open:rotate-90" />
              </summary>
              <div className="border-t border-line/50 px-5 py-4">
                <EditGroupForm group={activeGroup} />
              </div>
            </details>
          )}
          {activeGroup && shown.length === 0 && (
            <p className="surface mb-4 px-5 py-4 text-sm text-muted">Nobody in {activeGroup.name} yet. Go to All, tick people, and choose Add to group.</p>
          )}
          {shown.length > 0 && <ContactList contacts={shown} groups={groups} activeGroup={activeGroup} groupsReady={groupsReady} guestLists={guestLists} />}
        </section>
      </div>
    </HostShell>
  );
}
