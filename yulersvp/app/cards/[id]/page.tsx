import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AddGuestsForm } from "@/components/add-guests-form";
import { Avatar } from "@/components/avatar";
import { CardArt } from "@/components/card-art";
import { ConfirmButton } from "@/components/confirm-button";
import { FlashToast } from "@/components/flash-toast";
import { GuestShareLinks } from "@/components/guest-share-links";
import { HostShell } from "@/components/host-shell";
import { Icon } from "@/components/icons";
import { LocalTime } from "@/components/local-time";
import { PageFallback } from "@/components/page-fallback";
import { RsvpBar, RsvpLegend } from "@/components/rsvp-bar";
import { StatusBadge } from "@/components/status-badge";
import { WhenText } from "@/components/when-text";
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

export const metadata: Metadata = { title: "Card" };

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

const NOTICES: Record<string, { text: string; tone: "success" | "error" }> = {
  created: { text: "Card created. Now share each guest's link.", tone: "success" },
  removed: { text: "Guest removed", tone: "success" },
  invites_failed: {
    text: "Card created, but some guests couldn't be added. Try adding them below.",
    tone: "error",
  },
  remove_failed: { text: "We couldn't remove that guest. Please try again.", tone: "error" },
  delete_failed: { text: "We couldn't delete this card. Please try again.", tone: "error" },
};

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ notice?: string | string[] }>;
};

export default function CardDetailPage({ params, searchParams }: PageProps) {
  return (
    <Suspense fallback={<PageFallback label="Loading card…" />}>
      <CardDetail params={params} searchParams={searchParams} />
    </Suspense>
  );
}

function DetailRow({
  icon,
  label,
  children,
}: {
  icon: "calendar" | "pin" | "gift" | "envelope";
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex gap-3">
      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-parchment text-berry">
        <Icon name={icon} className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <dt className="text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">{label}</dt>
        <dd className="mt-0.5">{children}</dd>
      </div>
    </div>
  );
}

async function CardDetail({ params, searchParams }: PageProps) {
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const { notice } = await searchParams;
  const flash = typeof notice === "string" ? NOTICES[notice] : undefined;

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
  const replied = counts.total - counts.pending;
  const whenLabel = formatPartyWhen(card.party_date, card.party_time);
  const previewUrl = guests[0] ? inviteUrl(origin, guests[0].token) : null;

  return (
    <HostShell
      eyebrow={
        <Link href="/cards" className="inline-flex items-center gap-1 hover:text-berry">
          <Icon name="chevronRight" className="h-3 w-3 rotate-180" />
          All cards
        </Link>
      }
      title={card.title}
      subtitle={<WhenText date={card.party_date} time={card.party_time} />}
      actions={
        previewUrl && (
          <a href={previewUrl} target="_blank" rel="noopener noreferrer" className="btn btn-outline">
            <Icon name="eye" className="h-4 w-4" />
            Preview as guest
          </a>
        )
      }
    >
      {flash && <FlashToast message={flash.text} tone={flash.tone} />}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        {/* Card summary */}
        <section className="surface overflow-hidden">
          <div className="grid gap-0 sm:grid-cols-[13rem_minmax(0,1fr)]">
            <div className="flex items-center justify-center bg-parchment/70 p-6">
              <CardArt
                design={card.design}
                className="h-40 w-40 rounded-2xl shadow-card ring-4 ring-white sm:h-44 sm:w-44"
              />
            </div>
            <div className="p-6">
              <blockquote className="font-display text-2xl leading-snug text-pine">
                &ldquo;{card.greeting}&rdquo;
              </blockquote>
              <dl className="mt-6 grid gap-5 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <DetailRow icon="calendar" label="When">
                    <span className="font-display text-xl leading-snug">
                      <WhenText date={card.party_date} time={card.party_time} />
                    </span>
                  </DetailRow>
                </div>
                <DetailRow icon="pin" label="Where">
                  <span className="whitespace-pre-wrap">{card.party_address}</span>
                </DetailRow>
                {card.special_instructions && (
                  <DetailRow icon="gift" label="Good to know">
                    <span className="whitespace-pre-wrap text-muted">{card.special_instructions}</span>
                  </DetailRow>
                )}
              </dl>
              <div className="mt-6 flex flex-wrap gap-2">
                <span className="chip">{DESIGN_LABELS[card.design]}</span>
                <span className="chip">
                  <Icon
                    name={card.delivery_style === "animated_envelope" ? "envelope" : "eye"}
                    className="h-3.5 w-3.5"
                  />
                  {DELIVERY_LABELS[card.delivery_style]}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Replies summary */}
        <section className="surface flex flex-col p-6">
          <h2 className="font-display text-xl font-semibold">Replies</h2>
          <p className="mt-1 text-sm text-muted">
            {counts.total === 0
              ? "No guests on this card yet."
              : `${replied} of ${counts.total} ${counts.total === 1 ? "guest has" : "guests have"} replied`}
          </p>
          <p className="mt-5 font-display text-5xl leading-none font-semibold">
            {counts.accepted}
            <span className="ml-2 text-base font-normal text-muted">coming</span>
          </p>
          <RsvpBar counts={counts} className="mt-5 h-2.5" />
          <div className="mt-5">
            <RsvpLegend counts={counts} />
          </div>
        </section>
      </div>

      {/* Guests */}
      <section className="mt-10">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-semibold">Guests</h2>
            <p className="mt-1 max-w-2xl text-sm text-muted">
              Each guest has a private link. <strong className="font-semibold text-pine">Email</strong> and{" "}
              <strong className="font-semibold text-pine">Text</strong> open your own Mail or Messages with a
              friendly note ready to go. Nothing is sent automatically.
            </p>
          </div>
          {guests.length > 0 && (
            <a href="#add-guests" className="btn btn-sm btn-outline">
              <Icon name="plus" className="h-3.5 w-3.5" />
              Add guests
            </a>
          )}
        </div>

        {guests.length === 0 ? (
          <div className="surface mt-4 flex flex-col items-center px-6 py-12 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-parchment text-berry">
              <Icon name="users" className="h-6 w-6" />
            </span>
            <h3 className="mt-4 font-display text-xl font-semibold">Who&apos;s on the list?</h3>
            <p className="mt-1 max-w-sm text-sm text-muted">
              Add guests below. Each one gets a private link you can email, text, or copy.
            </p>
          </div>
        ) : (
          <div className="surface mt-4 overflow-hidden">
            <div className="hidden grid-cols-[minmax(0,1.1fr)_8.5rem_minmax(0,1fr)_19.75rem] gap-4 border-b border-line/50 bg-cream-50 px-5 py-3 text-[11px] font-semibold tracking-[0.16em] text-muted uppercase lg:grid">
              <span>Guest</span>
              <span>Reply</span>
              <span>Note</span>
              <span className="pr-12 text-right">Share invite</span>
            </div>
            <ul className="divide-y divide-line/40">
              {guests.map((guest) => {
                const response = first(guest.responses);
                const contact = first(guest.contacts);
                const url = inviteUrl(origin, guest.token);
                const status = statusOf(guest);
                return (
                  <li
                    key={guest.id}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-3 px-5 py-4 transition hover:bg-cream-50/70 lg:grid-cols-[minmax(0,1.1fr)_8.5rem_minmax(0,1fr)_19.75rem]"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <Avatar name={guest.recipient_name} />
                      <div className="min-w-0">
                        <p className="truncate font-semibold">{guest.recipient_name}</p>
                        <p className="truncate text-xs text-muted">
                          {[contact?.email, contact?.phone].filter(Boolean).join(" · ") ||
                            "No email or phone saved"}
                        </p>
                      </div>
                    </div>

                    <div className="justify-self-end lg:justify-self-start">
                      <StatusBadge status={status} />
                      <p className="mt-1 text-right text-[11px] text-muted lg:text-left">
                        <LocalTime iso={response?.responded_at ?? null} fallback="Not yet" />
                      </p>
                    </div>

                    <p className="col-span-2 line-clamp-3 text-sm text-muted italic lg:col-span-1">
                      {response?.note ? (
                        <>&ldquo;{response.note}&rdquo;</>
                      ) : (
                        <span className="text-muted/60 not-italic">No note</span>
                      )}
                    </p>

                    <div className="col-span-2 flex items-center gap-2 lg:col-span-1 lg:justify-end">
                      <GuestShareLinks
                        url={url}
                        recipientName={guest.recipient_name}
                        cardTitle={card.title}
                        when={whenLabel}
                        email={contact?.email ?? null}
                        phone={contact?.phone ?? null}
                      />
                      <form action={removeInvitation}>
                        <input type="hidden" name="card_id" value={card.id} />
                        <input type="hidden" name="invitation_id" value={guest.id} />
                        <ConfirmButton
                          message={`Remove ${guest.recipient_name} from this card? Their invite link will stop working and any reply will be deleted.`}
                          className="icon-btn text-muted hover:bg-berry/10 hover:text-berry"
                        >
                          <Icon name="trash" className="h-4 w-4" />
                          <span className="sr-only">Remove {guest.recipient_name}</span>
                        </ConfirmButton>
                      </form>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </section>

      {/* Add guests */}
      <section id="add-guests" className="surface mt-8 scroll-mt-24 p-6">
        <h2 className="font-display text-xl font-semibold">Add guests</h2>
        {contactsRes.contacts.length === 0 ? (
          <p className="mt-2 text-sm text-muted">
            You have no contacts yet.{" "}
            <Link href="/contacts" className="font-semibold text-berry hover:underline">
              Add contacts
            </Link>{" "}
            first.
          </p>
        ) : availableContacts.length === 0 ? (
          <p className="mt-2 text-sm text-muted">
            Every contact is already on this card.{" "}
            <Link href="/contacts" className="font-semibold text-berry hover:underline">
              Add another contact
            </Link>
            .
          </p>
        ) : (
          <div className="mt-4">
            <AddGuestsForm cardId={card.id} contacts={availableContacts} />
          </div>
        )}
      </section>

      {/* Danger zone */}
      <details className="group mt-8 rounded-2xl border border-berry/25 bg-berry/[0.03] [&_summary::-webkit-details-marker]:hidden">
        <summary className="flex cursor-pointer list-none items-center justify-between px-6 py-4 text-sm font-semibold text-berry">
          Delete this card
          <Icon name="chevronRight" className="h-4 w-4 transition group-open:rotate-90" />
        </summary>
        <div className="px-6 pb-5">
          <p className="text-sm text-muted">
            This removes the card, all of its invite links, and every reply. Your contacts are not deleted.
          </p>
          <form action={deleteCard} className="mt-3">
            <input type="hidden" name="card_id" value={card.id} />
            <ConfirmButton
              message={`Delete "${card.title}" and all of its invitations and replies? This cannot be undone.`}
              className="btn btn-primary btn-sm"
            >
              <Icon name="trash" className="h-3.5 w-3.5" />
              Delete card
            </ConfirmButton>
          </form>
        </div>
      </details>
    </HostShell>
  );
}
