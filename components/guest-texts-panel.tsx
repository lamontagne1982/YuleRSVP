"use client";

import { useRef, useState, useTransition } from "react";
import { sendGuestText, sendGuestTexts } from "@/app/cards/[id]/actions";
import { friendlyTextError } from "@/lib/messaging/sms-errors";
import { Avatar } from "@/components/avatar";
import { Icon } from "@/components/icons";
import { LocalTime } from "@/components/local-time";
import { toast } from "@/components/toaster";
import { invitationSms, MAX_INVITATION_TEXTS, optInWelcomeSms, reminderSms, santaSms } from "@/lib/messaging/sms-copy";

type Kind = "invitation" | "reminder" | "santa";

/** v6.3: opt-in is site-wide and set only by the guest's own checkbox. */
export type TextStatus = "not_opted_in" | "opted_in" | "unsubscribed" | "erased";

export type GuestTextRow = {
  invitationId: string;
  name: string;
  /** The number the guest gave on this invitation, else the phone you saved for them. */
  phone: string | null;
  phoneSource: "guest" | "contacts" | null;
  status: TextStatus;
  invitationCount: number;
  lastInvitationAt: string | null;
  reminderSentAt: string | null;
  santaSentAt: string | null;
  hasMatch: boolean;
  lastError: string | null;
};

export const TEXT_STATUS_LABEL: Record<TextStatus, string> = {
  not_opted_in: "Doesn't get texts",
  opted_in: "Gets texts",
  unsubscribed: "Unsubscribed",
  erased: "Erased their details",
};

export const TEXT_STATUS_TONE: Record<TextStatus, string> = {
  not_opted_in: "bg-line/30 text-muted",
  opted_in: "bg-pine/10 text-pine",
  unsubscribed: "bg-berry/10 text-berry",
  erased: "bg-line/30 text-muted",
};

const DAY = 24 * 60 * 60 * 1000;

function formatPhone(e164: string | null): string {
  const m = /^\+1(\d{3})(\d{3})(\d{4})$/.exec(e164 ?? "");
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : (e164 ?? "");
}

export function TextStatusChip({ status }: { status: TextStatus }) {
  return (
    <span className={`invite-chip py-0.5 text-[10px] ${TEXT_STATUS_TONE[status]}`}>
      <Icon name="message" className="h-3 w-3" />
      {TEXT_STATUS_LABEL[status]}
    </span>
  );
}

/** Small disabled-reason line under a button. */
function Why({ children }: { children: React.ReactNode }) {
  return <p className="mt-1 max-w-[16rem] text-[11px] leading-snug text-muted">{children}</p>;
}

function useSend(cardId: string) {
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const busy = useRef(false);
  const send = (key: string, jobs: { invitationId: string; kind: Kind }[], quiet = false) => {
    if (busy.current || jobs.length === 0) return;
    busy.current = true;
    setPendingKey(key);
    startTransition(async () => {
      let sent = 0;
      let lastError: string | null = null;
      let lastMessage: string | null = null;
      try {
        if (jobs.length > 1) {
          // v6.8: one request; the server texts each guest in turn.
          const result = await sendGuestTexts(cardId, jobs.map((j) => j.invitationId), jobs[0].kind);
          toast(result.error ?? result.message ?? "Sent.", result.error ? "error" : "success");
          return;
        }
        for (const j of jobs) {
          const result = await sendGuestText(cardId, j.invitationId, j.kind);
          if (result.error) lastError = result.error;
          else {
            sent += 1;
            lastMessage = result.message ?? null;
          }
        }
        if (jobs.length === 1) {
          if (lastError) toast(lastError, "error");
          else if (!quiet) toast(lastMessage ?? "Sent.", "success");
        } else if (sent) toast(`Texted ${sent} of ${jobs.length} guests.${lastError ? ` Some didn't send: ${lastError}` : ""}`, lastError ? "error" : "success");
        else toast(lastError ?? "Nothing was sent.", "error");
      } catch {
        toast("Something went wrong. Please try again.", "error");
      } finally {
        busy.current = false;
        setPendingKey(null);
      }
    });
  };
  return { pendingKey, send };
}

export function GuestTextsPanel({
  cardId,
  rows,
  configured,
  schemaReady,
  partyTime,
  partyDayLabel,
  isPartyDay,
  partyOver,
  secretSanta,
  now,
  hostName = null,
}: {
  /** v6.12: the host's name as texts sign it ("Sent via YuleRSVP by …"). */
  hostName?: string | null;
  cardId: string;
  rows: GuestTextRow[];
  configured: boolean;
  schemaReady: boolean;
  /** "7pm" / "7:30pm", or null when the card has no start time. */
  partyTime: string | null;
  partyDayLabel: string;
  isPartyDay: boolean;
  partyOver: boolean;
  secretSanta: boolean;
  /** Server render time (ms), so the 24-hour rule renders the same on server and client. */
  now: number;
}) {
  const { pendingKey, send } = useSend(cardId);
  const blocked = !configured || !schemaReady || partyOver;
  const counts = rows.reduce(
    (acc, r) => ({ ...acc, [r.status]: (acc[r.status] ?? 0) + 1 }),
    {} as Partial<Record<TextStatus, number>>,
  );
  const notYetTexted = rows.filter((r) => r.status === "opted_in" && r.invitationCount === 0);
  // v6.12: one click on party day, the registered "The party is today at 7pm" text to everyone opted in.
  const notReminded = isPartyDay && partyTime ? rows.filter((r) => r.status === "opted_in" && !r.reminderSentAt) : [];
  const optedRows = rows.filter((r) => r.status === "opted_in");
  const notChosen = rows.filter((r) => r.status === "not_opted_in");
  const unsubscribed = rows.filter((r) => r.status === "unsubscribed");
  const erased = rows.filter((r) => r.status === "erased");

  return (
    <section className="mt-10" id="texts" aria-labelledby="texts-heading">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 id="texts-heading" className="font-display text-2xl font-semibold">Texts</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Guests choose texts themselves with an optional checkbox on their invitation page. Opting in is one-time and works for every YuleRSVP party.
          </p>
        </div>
        <p className="flex flex-wrap gap-1.5 text-xs" aria-label="Text status summary">
          <span className={`invite-chip py-0.5 ${TEXT_STATUS_TONE.opted_in}`}>{counts.opted_in ?? 0} get texts</span>
          <span className={`invite-chip py-0.5 ${TEXT_STATUS_TONE.not_opted_in}`}>{counts.not_opted_in ?? 0} don&apos;t get texts</span>
          <span className={`invite-chip py-0.5 ${TEXT_STATUS_TONE.unsubscribed}`}>{counts.unsubscribed ?? 0} unsubscribed</span>
        </p>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-line/60 bg-white/70 p-4 text-sm">
          <p className="flex items-center gap-2 font-semibold text-pine">
            <Icon name="mail" className="h-4 w-4 text-berry" /> Doesn&apos;t get texts? Email the invitation.
          </p>
          <p className="mt-1 text-muted">
            Use <strong className="font-semibold text-pine">Send invite</strong> in the guest list. Their invitation page has a “Get texts about parties” checkbox they can tick if they want texts.
          </p>
        </div>
        <div className="rounded-2xl border border-pine/30 bg-pine/5 p-4 text-sm">
          <p className="flex items-center gap-2 font-semibold text-pine">
            <Icon name="message" className="h-4 w-4 text-berry" /> Gets texts? Text them directly.
          </p>
          <p className="mt-1 text-muted">
            No email needed: text the invitation link instead, then a party-day reminder{secretSanta ? " and their Secret Santa notice" : ""}. Only you can choose to send these.
          </p>
        </div>
      </div>

      {!schemaReady && (
        <div role="note" className="mt-4 rounded-2xl border border-gold/60 bg-parchment px-4 py-3 text-sm text-pine">
          <strong className="font-semibold">Almost ready:</strong> texting needs the site&apos;s latest database update (see UPDATE-6.3.md).
        </div>
      )}
      {schemaReady && !configured && (
        <div role="note" className="mt-4 rounded-2xl border border-gold/60 bg-parchment px-4 py-3 text-sm text-pine">
          Texting isn&apos;t turned on for this site yet (it needs the Twilio settings; the README&apos;s “Texts” section has the steps). Email invitations work as usual.
        </div>
      )}
      {partyOver && (
        <p className="mt-4 text-sm text-muted">This party is over, so texts are off for this card.</p>
      )}

      <details className="group mt-4 rounded-2xl border border-line/60 bg-white/70 [&_summary::-webkit-details-marker]:hidden">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-sm font-semibold text-pine">
          <span className="flex items-center gap-2"><Icon name="eye" className="h-4 w-4 text-berry" /> See exactly what guests receive</span>
          <Icon name="chevronRight" className="h-4 w-4 shrink-0 transition group-open:rotate-90" />
        </summary>
        <ol className="grid gap-3 px-4 pb-4 text-sm">
          {[
            ["Once, right after a guest opts in (sent by YuleRSVP)", optInWelcomeSms(hostName)],
            ["Invitation text (you choose to send)", invitationSms("their-private-link", hostName)],
            ["Party-day reminder (you choose to send)", reminderSms(partyTime ?? "[start time]", "their-private-link", hostName)],
            ...(secretSanta ? [["Secret Santa notice (you choose to send)", santaSms("their-private-link", hostName)]] : []),
          ].map(([label, body]) => (
            <li key={label}>
              <p className="text-[11px] font-semibold tracking-[0.14em] text-muted uppercase">{label}</p>
              <p className="mt-1 rounded-2xl rounded-tl-sm bg-cream-50 px-3 py-2 break-words text-pine ring-1 ring-line/60">{body}</p>
            </li>
          ))}
        </ol>
      </details>

      {notYetTexted.length > 1 && (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            className="btn btn-sm btn-pine"
            disabled={blocked || pendingKey !== null}
            onClick={() => send("all", notYetTexted.map((r) => ({ invitationId: r.invitationId, kind: "invitation" as const })))}
          >
            <Icon name="send" className="h-3.5 w-3.5" />
            {pendingKey === "all" ? "Sending…" : `Text the invitation to ${notYetTexted.length} guests who get texts`}
          </button>
          <span className="text-xs text-muted">Only guests who get texts and haven&apos;t been texted for this party.</span>
        </div>
      )}

      {notReminded.length > 0 && (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl bg-pine/5 px-4 py-3 ring-1 ring-pine/20" data-testid="party-day-text-all">
          <button
            type="button"
            className="btn btn-sm btn-pine h-auto whitespace-normal text-left"
            disabled={blocked || pendingKey !== null}
            onClick={() => {
              if (!window.confirm("Text “The party is today at " + partyTime + "” to " + notReminded.length + (notReminded.length === 1 ? " guest" : " guests") + " who get texts?")) return;
              send("remind-all", notReminded.map((r) => ({ invitationId: r.invitationId, kind: "reminder" as const })));
            }}
          >
            <Icon name="clock" className="h-3.5 w-3.5" />
            {pendingKey === "remind-all" ? "Sending…" : `Text the party-day reminder to the ${notReminded.length} who get texts`}
          </button>
          <span className="text-xs text-muted">Says “The party is today at {partyTime}” with their link. Once per guest.</span>
        </div>
      )}

      {/* v6.7 (spec 3.6): only opted-in guests get a row; everyone else is one plain line. */}
      {(notChosen.length > 0 || unsubscribed.length > 0 || erased.length > 0) && (
        <div className="mt-4 space-y-2 text-sm text-muted" data-testid="texts-summary">
          {notChosen.length > 0 && (
            <p className="rounded-2xl bg-white/70 px-4 py-3 ring-1 ring-line/60">
              <strong className="font-semibold text-pine">
                {notChosen.length} {notChosen.length === 1 ? "guest hasn't" : "guests haven't"} chosen texts:
              </strong>{" "}
              {nameList(notChosen.map((r) => r.name))}. They&apos;ll get your invitation by email, with a box to join texts on their invitation page.
            </p>
          )}
          {unsubscribed.length > 0 && (
            <p className="rounded-2xl bg-white/70 px-4 py-3 ring-1 ring-line/60">
              <strong className="font-semibold text-pine">
                {unsubscribed.length} {unsubscribed.length === 1 ? "guest" : "guests"} unsubscribed:
              </strong>{" "}
              {nameList(unsubscribed.map((r) => r.name))}. YuleRSVP won&apos;t text them unless they opt in again. Email still works.
            </p>
          )}
          {erased.length > 0 && (
            <p className="rounded-2xl bg-white/70 px-4 py-3 ring-1 ring-line/60">
              {nameList(erased.map((r) => r.name))} erased their details, so they can&apos;t be texted.
            </p>
          )}
        </div>
      )}

      {optedRows.length === 0 ? null : (
        <ul className="surface mt-4 divide-y divide-line/40 overflow-hidden">
          {optedRows.map((r) => {
            const k = (kind: Kind) => `${r.invitationId}:${kind}`;
            const sinceLast = r.lastInvitationAt ? now - new Date(r.lastInvitationAt).getTime() : Infinity;
            const inviteWhy =
              r.invitationCount >= MAX_INVITATION_TEXTS
                ? `Sent ${MAX_INVITATION_TEXTS} times, the most allowed.`
                : sinceLast < DAY
                  ? "Sent. You can resend once every 24 hours."
                  : null;
            const reminderWhy = !partyTime
              ? "Add a start time to the card to send this. The text includes it."
              : r.reminderSentAt
                ? "Reminder sent."
                : !isPartyDay
                  ? `Available on the party day (${partyDayLabel}). The text says “today”.`
                  : null;
            const santaWhy = r.santaSentAt ? "Secret Santa text sent." : !r.hasMatch ? "Available once names are drawn and locked and this guest has a match." : null;
            const canSend = r.status === "opted_in" && !blocked;

            return (
              <li key={r.invitationId} className="grid gap-3 px-4 py-4 sm:px-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] lg:items-start">
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar name={r.name} />
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{r.name}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                      <TextStatusChip status={r.status} />
                      {r.phone && r.status !== "erased" && <span className="tabular-nums">{formatPhone(r.phone)}</span>}
                    </p>
                    {r.status === "opted_in" && r.invitationCount > 0 && (
                      <p className="mt-1 text-[11px] text-muted">
                        Invitation texted {r.invitationCount}× · last <LocalTime iso={r.lastInvitationAt} />
                      </p>
                    )}
                  </div>
                </div>

                <div className="min-w-0">
                  {r.status === "not_opted_in" && (
                    <p className="text-sm text-muted">
                      Email them the invitation. They can tick “Get texts about parties” on their invitation page to get texts.
                    </p>
                  )}
                  {r.status === "unsubscribed" && (
                    <p className="text-sm text-muted">
                      They replied STOP or turned texts off. YuleRSVP won&apos;t text this number unless they opt in again. Email still works.
                    </p>
                  )}
                  {r.status === "erased" && <p className="text-sm text-muted">This guest erased their details, so they can&apos;t be texted.</p>}

                  <div className="mt-2 flex flex-wrap items-start gap-2">
                    <div>
                      <button
                        type="button"
                        className="btn btn-sm btn-pine"
                        disabled={!canSend || Boolean(inviteWhy) || pendingKey !== null}
                        onClick={() => send(k("invitation"), [{ invitationId: r.invitationId, kind: "invitation" }])}
                      >
                        <Icon name="send" className="h-3.5 w-3.5" />
                        {pendingKey === k("invitation") ? "Sending…" : r.invitationCount > 0 ? "Resend invitation text" : "Text invitation"}
                      </button>
                      {r.status === "opted_in" && inviteWhy && <Why>{inviteWhy}</Why>}
                    </div>
                    <div>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline"
                        disabled={!canSend || Boolean(reminderWhy) || pendingKey !== null}
                        onClick={() => send(k("reminder"), [{ invitationId: r.invitationId, kind: "reminder" }])}
                      >
                        <Icon name="clock" className="h-3.5 w-3.5" />
                        {pendingKey === k("reminder") ? "Sending…" : "Party-day reminder"}
                      </button>
                      {r.status === "opted_in" && reminderWhy && <Why>{reminderWhy}</Why>}
                    </div>
                    {secretSanta && (
                      <div>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline"
                          disabled={!canSend || Boolean(santaWhy) || pendingKey !== null}
                          onClick={() => send(k("santa"), [{ invitationId: r.invitationId, kind: "santa" }])}
                        >
                          <Icon name="gift" className="h-3.5 w-3.5" />
                          {pendingKey === k("santa") ? "Sending…" : "Secret Santa text"}
                        </button>
                        {r.status === "opted_in" && santaWhy && <Why>{santaWhy}</Why>}
                      </div>
                    )}
                  </div>
                  {r.lastError && r.status === "opted_in" && (
                    <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-snug text-berry" data-testid="text-last-error">
                      <Icon name="alert" className="mt-px h-3 w-3 shrink-0" /> Last text didn&apos;t go through. {friendlyTextError(r.lastError)}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** "Uncle Bob, Priya and Sam" (first 6 names, then "and 4 more"). */
function nameList(names: string[]): string {
  const shown = names.slice(0, 6);
  const extra = names.length - shown.length;
  if (extra > 0) return `${shown.join(", ")} and ${extra} more`;
  if (shown.length <= 1) return shown.join("");
  return `${shown.slice(0, -1).join(", ")} and ${shown[shown.length - 1]}`;
}
