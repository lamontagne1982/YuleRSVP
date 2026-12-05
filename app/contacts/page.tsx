import { Suspense } from "react";
import { ContactForm } from "@/components/contact-form";
import { DeleteContactButton } from "@/components/delete-contact-button";
import { HostShell } from "@/components/host-shell";
import { PageFallback } from "@/components/page-fallback";
import { requireUser } from "@/lib/auth";
import { listContacts } from "@/lib/queries";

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
      title="Contacts"
      subtitle="The people you invite. Add them once, then pick them for any card."
    >
      <ContactForm />

      {error && (
        <p className="mt-6 rounded-lg bg-[#7a1f1f]/10 px-3 py-2 text-sm text-[#7a1f1f]">
          Could not load your contacts: {error.message}
        </p>
      )}

      {!error && contacts.length === 0 && (
        <div className="mt-8 rounded-2xl border border-dashed border-[#c5b89a] bg-white/60 p-8 text-center">
          <h2 className="font-serif text-2xl">No contacts yet</h2>
          <p className="mt-2 text-sm text-[#4a5748]">
            Add your first guest above.
          </p>
        </div>
      )}

      {contacts.length > 0 && (
        <ul className="mt-8 divide-y divide-[#c5b89a]/50 overflow-hidden rounded-2xl border border-[#c5b89a] bg-white">
          {contacts.map((contact) => (
            <li
              key={contact.id}
              className="flex flex-wrap items-start justify-between gap-3 px-4 py-3"
            >
              <div className="min-w-0">
                <p className="font-medium">{contact.name}</p>
                <p className="text-sm text-[#4a5748]">
                  {[contact.email, contact.phone].filter(Boolean).join(" · ") ||
                    "No email or phone"}
                </p>
              </div>
              <DeleteContactButton contactId={contact.id} name={contact.name} />
            </li>
          ))}
        </ul>
      )}
    </HostShell>
  );
}
