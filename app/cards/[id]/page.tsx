import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AddGuestsForm } from "@/components/add-guests-form";
import { CardArt } from "@/components/card-art";
import { ConfirmButton } from "@/components/confirm-button";
import { GuestShareLinks } from "@/components/guest-share-links";
import { HostShell } from "@/components/host-shell";
import { LocalTime } from "@/components/local-time";
import { PageFallback } from "@/components/page-fallback";
import { StatusBadge } from "@/components/status-badge";
import { requireUser } from "@/lib/auth";
import { formatPartyWhen } from "@/lib/format";
import { listContacts } from "@/lib/queries";
import {
  DELIVERY_LABELS,
  DESIGN_LABELS,
  first,
  statusOf,
  tallies,
  type ResponseEmbed,
} from "@/lib/rsvp";
import { getSiteOrigin, inviteUrl } from "@/lib/site";
import type { Card } from "@/lib/types";
import { isUuid } from "@/lib/validation";
import { deleteCard, removeInvitation } from "./actions";

type GuestRow = {
  id: string;
  token: string;
  recipient_name: string;
  contact_id: string;
  created_at: string;
  contacts:
    | { email: string | null; phone: string | null }
    | { email: string | null; phone: string | null }[]
    | null;
  responses: ResponseEmbed | ResponseEmbed[] | null;
};

const NOTICES: Record<string, string> = {
  invites_failed:
    "Your card was created, but we couldn't add every guest. You can add them below.",
  remove_failed: "We couldn't remove that guest. Please try again.",
  delete_failed: "We couldn't delete this card. Please try again.",
};

export default function CardDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ notice?: string | string[] }>;
}) {
  return (
    <Suspense fallback={<PageFallback label="Loading card…" />}>
      <CardDetail params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function CardDetail({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ notice?: string | string[] }>;
}) {
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const { notice } = await searchParams;
  const noticeText =
    typeof notice === "string" ? (NOTICES[notice] ?? null) : null;

  const { supabase } = await requireUser();

  const [cardRes, guestsRes, contactsRes, origin] = await Promise.all([
    supabase.from("cards").select("*").eq("id", id).maybeSingle<Card>(),
    supabase
      .from("invitations")
      .select(
        "id, token, recipient_name, contact_id, created_at, contacts(email, phone), responses(status, note, responded_at)",
      )
      .eq("card_id", id)
      .order("created_at", { ascending: true })
      .returns<GuestRow[]>(),
    listContacts(supabase),
    getSiteOrigin(),
  ]);

  const card = cardRes.data;
  if (!card) notFound();

  const guests = guestsRes.data ?? [];
  const invitedContactIds = new Set(guests.map((g) => g.contact_id));
  const availableContacts = contactsRes.contacts.filter(
    (contact) => !invitedContactIds.has(contact.id),
  );
  const counts = tallies(guests);
  const whenLabel = formatPartyWhen(card.party_date, card.party_time);

  return (
    <HostShell
      title={card.title}
      subtitle={whenLabel}
      actions={
        <Link
          href="/cards"
          className="rounded-lg border border-[#1a3a2a] px-4 py-2 text-sm font-medium hover:bg-white"
        >
          All cards
        </Link>
      }
    >
      {noticeText && (
        <p
          role="status"
          className="mb-6 rounded-lg bg-[#c9a227]/25 px-3 py-2 text-sm text-[#5c4a08]"
        >
          {noticeText}
        </p>
      )}

      {/* Card summary */}
      <section className="flex flex-col gap-5 rounded-2xl border border-[#c5b89a] bg-white p-5 shadow-sm sm:flex-row">
        <CardArt
          design={card.design}
          className="h-36 w-36 shrink-0 rounded-xl"
        />
        <dl className="grid flex-1 gap-3 text-sm sm:grid-cols-2">
          <div className="sm:col-span-2">
            <dt className="text-xs uppercase tracking-wide text-[#4a5748]">
              Greeting
            </dt>
            <dd className="font-serif text-lg">{card.greeting}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-[#4a5748]">
              When
            </dt>
            <dd className="font-serif text-xl leading-snug text-[#1a3a2a]">
              {whenLabel}
            </dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-[#4a5748]">
              Where
            </dt>
            <dd className="whitespace-pre-wrap">{card.party_address}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-[#4a5748]">
              Design · delivery
            </dt>
            <dd>
              {DESIGN_LABELS[card.design]} · {DELIVERY_LABELS[card.delivery_style]}
            </dd>
          </div>
          {card.special_instructions && (
            <div className="sm:col-span-2">
              <dt className="text-xs uppercase tracking-wide text-[#4a5748]">
                Special instructions
              </dt>
              <dd className="whitespace-pre-wrap">{card.special_instructions}</dd>
            </div>
          )}
        </dl>
      </section>

      {/* Tallies */}
      <dl className="mt-6 grid grid-cols-2 gap-3 text-sm sm:grid-cols-5">
        {(
          [
            ["Guests", counts.total],
            ["Accepted", counts.accepted],
            ["Declined", counts.declined],
            ["Tentative", counts.tentative],
            ["Pending", counts.pending],
          ] as const
        ).map(([label, value]) => (
          <div
            key={label}
            className="rounded-xl bg-[#1a3a2a]/10 px-3 py-2.5"
          >
            <dt className="text-xs text-[#4a5748]">{label}</dt>
            <dd className="text-xl font-semibold">{value}</dd>
          </div>
        ))}
      </dl>

      {/* Guests */}
      <section className="mt-8">
        <h2 className="font-serif text-2xl">Guests and replies</h2>
        <p className="mt-1 text-sm text-[#4a5748]">
          YuleRSVP does not send invitations for you. Copy a link, or use Email
          or Text to open a prefilled message in your Mail or Messages app.
        </p>
        {guests.length === 0 ? (
          <p className="mt-3 rounded-2xl border border-dashed border-[#c5b89a] bg-white/60 p-6 text-center text-sm text-[#4a5748]">
            No guests yet. Add contacts below to create their private invite
            links.
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto rounded-2xl border border-[#c5b89a] bg-white">
            <table className="w-full min-w-[40rem] text-left text-sm">
              <thead className="border-b border-[#c5b89a]/60 text-xs uppercase tracking-wide text-[#4a5748]">
                <tr>
                  <th className="px-4 py-3 font-medium">Guest</th>
                  <th className="px-4 py-3 font-medium">Reply</th>
                  <th className="px-4 py-3 font-medium">Note</th>
                  <th className="px-4 py-3 font-medium">Invite link</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-[#c5b89a]/40">
                {guests.map((guest) => {
                  const response = first(guest.responses);
                  const contact = first(guest.contacts);
                  const url = inviteUrl(origin, guest.token);
                  return (
                    <tr key={guest.id} className="align-top">
                      <td className="px-4 py-3">
                        <p className="font-medium">{guest.recipient_name}</p>
                        <p className="text-xs text-[#4a5748]">
                          {[contact?.email, contact?.phone]
                            .filter(Boolean)
                            .join(" · ")}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={statusOf(guest)} />
                        <p className="mt-1 text-xs text-[#4a5748]">
                          <LocalTime iso={response?.responded_at ?? null} />
                        </p>
                      </td>
                      <td className="max-w-[14rem] whitespace-pre-wrap px-4 py-3 text-[#4a5748]">
                        {response?.note || "—"}
                      </td>
                      <td className="px-4 py-3">
                        <code className="block max-w-[14rem] truncate text-xs text-[#4a5748]">
                          {url}
                        </code>
                        <GuestShareLinks
                          url={url}
                          recipientName={guest.recipient_name}
                          cardTitle={card.title}
                          when={whenLabel}
                          email={contact?.email ?? null}
                          phone={contact?.phone ?? null}
                        />
                      </td>
                      <td className="px-4 py-3 text-right">
                        <form action={removeInvitation}>
                          <input type="hidden" name="card_id" value={card.id} />
                          <input
                            type="hidden"
                            name="invitation_id"
                            value={guest.id}
                          />
                          <ConfirmButton
                            message={`Remove ${guest.recipient_name} from this card? Their invite link will stop working and any reply will be deleted.`}
                            className="rounded-md border border-[#c5b89a] px-2.5 py-1 text-xs text-[#7a1f1f] hover:border-[#7a1f1f]"
                          >
                            Remove
                          </ConfirmButton>
                        </form>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Add guests */}
      <section className="mt-8 rounded-2xl border border-[#c5b89a] bg-white p-5 shadow-sm">
        <h2 className="font-serif text-xl">Add guests</h2>
        {contactsRes.contacts.length === 0 ? (
          <p className="mt-2 text-sm text-[#4a5748]">
            You have no contacts yet.{" "}
            <Link
              href="/contacts"
              className="underline decoration-[#c9a227] underline-offset-4"
            >
              Add contacts
            </Link>{" "}
            first.
          </p>
        ) : availableContacts.length === 0 ? (
          <p className="mt-2 text-sm text-[#4a5748]">
            Every contact is already on this card.{" "}
            <Link
              href="/contacts"
              className="underline decoration-[#c9a227] underline-offset-4"
            >
              Add another contact
            </Link>
            .
          </p>
        ) : (
          <div className="mt-3">
            <AddGuestsForm cardId={card.id} contacts={availableContacts} />
          </div>
        )}
      </section>

      {/* Danger zone */}
      <section className="mt-8 rounded-2xl border border-[#7a1f1f]/40 bg-[#7a1f1f]/5 p-5">
        <h2 className="font-serif text-xl text-[#7a1f1f]">Delete this card</h2>
        <p className="mt-1 text-sm text-[#4a5748]">
          This removes the card, all of its invite links, and every reply. Your
          contacts are not deleted.
        </p>
        <form action={deleteCard} className="mt-3">
          <input type="hidden" name="card_id" value={card.id} />
          <ConfirmButton
            message={`Delete "${card.title}" and all of its invitations and replies? This cannot be undone.`}
            className="rounded-lg bg-[#7a1f1f] px-4 py-2 text-sm font-medium text-[#f7f1e3] hover:bg-[#5c1616]"
          >
            Delete card
          </ConfirmButton>
        </form>
      </section>
    </HostShell>
  );
}
