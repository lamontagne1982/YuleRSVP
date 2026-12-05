import type { Metadata } from "next";
import { Suspense } from "react";
import { Avatar } from "@/components/avatar";
import { ContactForm } from "@/components/contact-form";
import { DeleteContactButton } from "@/components/delete-contact-button";
import { HostShell } from "@/components/host-shell";
import { Icon } from "@/components/icons";
import { PageFallback } from "@/components/page-fallback";
import { requireUser } from "@/lib/auth";
import { listContacts } from "@/lib/queries";

export const metadata: Metadata = { title: "Contacts" };

export default function ContactsPage() {
  return (
    <Suspense fallback={<PageFallback label="Loading your contacts…" />}>
      <Contacts />
    </Suspense>
  );
}

async function Contacts() {
  const { supabase } = await requireUser();
  const { contacts, error } = await listContacts(supabase);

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

          {contacts.length > 0 && (
            <div className="surface overflow-hidden">
              <div className="flex items-center justify-between border-b border-line/50 bg-cream-50 px-5 py-3">
                <p className="text-sm font-semibold">
                  {contacts.length} {contacts.length === 1 ? "contact" : "contacts"}
                </p>
              </div>
              <ul className="divide-y divide-line/40">
                {contacts.map((contact) => (
                  <li key={contact.id} className="flex items-center gap-4 px-5 py-3.5 hover:bg-cream-50/70">
                    <Avatar name={contact.name} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-semibold">{contact.name}</p>
                      <p className="flex flex-wrap gap-x-4 text-sm text-muted">
                        {contact.email && (
                          <span className="inline-flex min-w-0 items-center gap-1.5">
                            <Icon name="mail" className="h-3.5 w-3.5 shrink-0" />
                            <span className="truncate">{contact.email}</span>
                          </span>
                        )}
                        {contact.phone && (
                          <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                            <Icon name="message" className="h-3.5 w-3.5 shrink-0" />
                            {contact.phone}
                          </span>
                        )}
                        {!contact.email && !contact.phone && <span>No email or phone</span>}
                      </p>
                    </div>
                    <DeleteContactButton contactId={contact.id} name={contact.name} />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>
    </HostShell>
  );
}
