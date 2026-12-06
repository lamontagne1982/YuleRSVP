"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { sendGuestText } from "@/app/cards/[id]/actions";
import { Avatar } from "@/components/avatar";
import { Icon } from "@/components/icons";
import { LocalTime } from "@/components/local-time";
import { toast } from "@/components/toaster";
import { confirmRequestSms, invitationSms, MAX_CONFIRM_REQUESTS, reminderSms, santaSms } from "@/lib/messaging/sms-copy";

type Kind = "confirm_request" | "invitation" | "reminder" | "santa";

export type TextStatus = "not_texted" | "pending" | "confirmed" | "unsubscribed" | "erased";

export type GuestTextRow = {
  invitationId: string;
  name: string;
  /** The number the host entered for texts, else the contact's saved phone (prefill only). */
  phone: string | null;
  savedPhone: string | null;
  status: TextStatus;
  confirmCount: number;
  lastConfirmAt: string | null;
  confirmedAt: string | null;
  invitationSent: boolean;
  reminderSentAt: string | null;
  santaSentAt: string | null;
  hasMatch: boolean;
  lastError: string | null;
};

export const TEXT_STATUS_LABEL: Record<TextStatus, string> = {
  not_texted: "Not texted",
  pending: "Confirmation sent",
  confirmed: "Confirmed (YES)",
  unsubscribed: "Unsubscribed",
  erased: "Erased their details",
};

export const TEXT_STATUS_TONE: Record<TextStatus, string> = {
  not_texted: "bg-line/30 text-muted",
  pending: "bg-gold/15 text-pine",
  confirmed: "bg-pine/10 text-pine",
  unsubscribed: "bg-berry/10 text-berry",
  erased: "bg-line/30 text-muted",
};

const DAY = 24 * 60 * 60 * 1000;

function formatPhone(e164: string | null): string {
  const m = /^\+1(\d{3})(\d{3})(\d{4})$/.exec(e164 ?? "");
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : (e164 ?? "");
}

/** Prefill from the address book: "+1 555 201 2222" -> "(555) 201-2222" (other formats left as typed). */
function tidySaved(phone: string | null): string {
  const d = (phone ?? "").replace(/\D/g, "");
  if (d.length === 10) return formatPhone(`+1${d}`);
  if (d.length === 11 && d.startsWith("1")) return formatPhone(`+${d}`);
  return phone ?? "";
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
  return <p className="mt-1 text-[11px] leading-snug text-muted">{children}</p>;
}

function useSend(cardId: string) {
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const busy = useRef(false);
  const send = (key: string, invitationId: string, kind: Kind, phone?: string, onDone?: () => void) => {
    if (busy.current) return;
    busy.current = true;
    setPendingKey(key);
    startTransition(async () => {
      try {
        const result = await sendGuestText(cardId, invitationId, kind, phone ?? null);
        if (result.error) toast(result.error, "error");
        else {
          toast(result.message ?? "Sent.", "success");
          onDone?.();
        }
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
  hostName,
  configured,
  schemaReady,
  partyTime,
  partyDayLabel,
  isPartyDay,
  partyOver,
  secretSanta,
  now,
}: {
  cardId: string;
  rows: GuestTextRow[];
  /** Null when the host has no display name: texting is blocked until they add one. */
  hostName: string | null;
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
  const [editing, setEditing] = useState<Record<string, string>>({});
  const blocked = !hostName || !configured || !schemaReady || partyOver;
  const counts = rows.reduce(
    (acc, r) => ({ ...acc, [r.status]: (acc[r.status] ?? 0) + 1 }),
    {} as Partial<Record<TextStatus, number>>,
  );

  return (
    <section className="mt-10" id="texts" aria-labelledby="texts-heading">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 id="texts-heading" className="font-display text-2xl font-semibold">Texts</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted">
            Text a guest their invitation. YuleRSVP sends <strong className="font-semibold text-pine">one message asking them to reply YES</strong>.
            Their invitation link goes out automatically when they do. Reminders and Secret Santa texts go only to guests who replied YES.
          </p>
        </div>
        <p className="flex flex-wrap gap-1.5 text-xs" aria-label="Text status summary">
          <span className={`invite-chip py-0.5 ${TEXT_STATUS_TONE.confirmed}`}>{counts.confirmed ?? 0} confirmed</span>
          <span className={`invite-chip py-0.5 ${TEXT_STATUS_TONE.pending}`}>{counts.pending ?? 0} waiting for YES</span>
          <span className={`invite-chip py-0.5 ${TEXT_STATUS_TONE.unsubscribed}`}>{counts.unsubscribed ?? 0} unsubscribed</span>
        </p>
      </div>

      {!schemaReady && (
        <div role="note" className="mt-4 rounded-2xl border border-gold/60 bg-parchment px-4 py-3 text-sm text-pine">
          <strong className="font-semibold">One more step:</strong> run <code>migrations/005_v6.2.sql</code> in the Supabase SQL editor to turn on texting.
        </div>
      )}
      {schemaReady && !configured && (
        <div role="note" className="mt-4 rounded-2xl border border-gold/60 bg-parchment px-4 py-3 text-sm text-pine">
          <strong className="font-semibold">Texting isn&apos;t switched on yet.</strong> Add the Twilio settings in Vercel and redeploy. Until then these buttons stay off.
        </div>
      )}
      {!hostName && (
        <div role="note" className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gold/60 bg-parchment px-4 py-3 text-sm text-pine">
          <p>
            <strong className="font-semibold">Add your name to send texts.</strong> The text starts with your name, so guests know who invited them.
          </p>
          <Link href="/account" className="btn btn-sm btn-outline">Set my name</Link>
        </div>
      )}
      {partyOver && (
        <div role="note" className="mt-4 rounded-2xl border border-line/60 bg-white/70 px-4 py-3 text-sm text-muted">
          This party has already happened, so texting is closed.
        </div>
      )}

      <details className="group mt-4 rounded-2xl border border-line/60 bg-white/70 [&_summary::-webkit-details-marker]:hidden">
        <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-semibold text-pine">
          <span className="flex items-center gap-2"><Icon name="eye" className="h-4 w-4 text-berry" /> See exactly what guests receive</span>
          <Icon name="chevronRight" className="h-4 w-4 transition group-open:rotate-90" />
        </summary>
        <ol className="grid gap-3 px-4 pb-4 text-sm">
          {[
            ["When you tap Text invite", confirmRequestSms(hostName ?? "[Your name]")],
            ["Automatically, after they reply YES", invitationSms("their-private-link")],
            ["Party-day reminder (you choose to send)", reminderSms(partyTime ?? "[start time]", "their-private-link")],
            ...(secretSanta ? [["Secret Santa notice (you choose to send)", santaSms("their-private-link")]] : []),
          ].map(([label, body]) => (
            <li key={label}>
              <p className="text-[11px] font-semibold tracking-[0.14em] text-muted uppercase">{label}</p>
              <p className="mt-1 rounded-2xl rounded-tl-sm bg-cream-50 px-3 py-2 break-words text-pine ring-1 ring-line/60">{body}</p>
            </li>
          ))}
        </ol>
      </details>

      {rows.length === 0 ? null : (
        <ul className="surface mt-4 divide-y divide-line/40 overflow-hidden">
          {rows.map((r) => {
            const k = (kind: Kind) => `${r.invitationId}:${kind}`;
            const isEditing = editing[r.invitationId] !== undefined;
            const phoneValue = editing[r.invitationId] ?? "";
            const startEdit = () => setEditing((e) => ({ ...e, [r.invitationId]: formatPhone(r.phone) || tidySaved(r.savedPhone) }));
            const stopEdit = () => setEditing((e) => { const n = { ...e }; delete n[r.invitationId]; return n; });
            const sinceLast = r.lastConfirmAt ? now - new Date(r.lastConfirmAt).getTime() : Infinity;
            const resendWhy =
              r.confirmCount >= MAX_CONFIRM_REQUESTS
                ? `You've sent the most allowed (${MAX_CONFIRM_REQUESTS}). Share their link another way.`
                : sinceLast < DAY
                  ? "You can resend once every 24 hours."
                  : null;
            const reminderWhy = !partyTime
              ? "Add a start time to the card to send this. The text includes it."
              : r.reminderSentAt
                ? "Reminder sent."
                : !isPartyDay
                  ? `Available on the party day (${partyDayLabel}). The text says “today”.`
                  : null;
            const santaWhy = r.santaSentAt ? "Secret Santa text sent." : !r.hasMatch ? "Available once names are drawn and locked and this guest has a match." : null;

            return (
              <li key={r.invitationId} className="grid gap-3 px-5 py-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:items-start">
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar name={r.name} />
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{r.name}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                      <TextStatusChip status={r.status} />
                      {r.phone && r.status !== "erased" && <span className="tabular-nums">{formatPhone(r.phone)}</span>}
                    </p>
                    {r.status === "pending" && (
                      <p className="mt-1 text-[11px] text-muted">
                        {r.confirmCount} of {MAX_CONFIRM_REQUESTS} sent · last <LocalTime iso={r.lastConfirmAt} />
                      </p>
                    )}
                    {r.status === "confirmed" && (
                      <p className="mt-1 text-[11px] text-muted">
                        Replied YES <LocalTime iso={r.confirmedAt} />
                        {r.invitationSent ? " · invitation link sent" : ""}
                      </p>
                    )}
                  </div>
                </div>

                <div className="min-w-0">
                  {(r.status === "not_texted" || isEditing) && (
                    <form
                      className="flex flex-wrap items-end gap-2"
                      onSubmit={(event) => {
                        event.preventDefault();
                        const value = isEditing ? phoneValue : (new FormData(event.currentTarget).get("phone") as string);
                        send(k("confirm_request"), r.invitationId, "confirm_request", value, stopEdit);
                      }}
                    >
                      <label className="field-label min-w-[12rem] flex-1">
                        <span className="text-xs">Guest&apos;s mobile number</span>
                        <input
                          name="phone"
                          type="tel"
                          inputMode="tel"
                          autoComplete="off"
                          className="input"
                          placeholder="(555) 123-4567"
                          defaultValue={isEditing ? undefined : formatPhone(r.phone) || tidySaved(r.savedPhone)}
                          value={isEditing ? phoneValue : undefined}
                          onChange={isEditing ? (e) => setEditing((s) => ({ ...s, [r.invitationId]: e.target.value })) : undefined}
                          disabled={blocked}
                        />
                      </label>
                      <button type="submit" className="btn btn-sm btn-pine" disabled={blocked || pendingKey !== null}>
                        <Icon name="message" className="h-3.5 w-3.5" />
                        {pendingKey === k("confirm_request") ? "Sending…" : "Text invite"}
                      </button>
                      {isEditing && (
                        <button type="button" className="btn btn-sm btn-outline" onClick={stopEdit}>Cancel</button>
                      )}
                      <p className="w-full text-[11px] text-muted">US and Canadian numbers. Sends one message asking them to reply YES.</p>
                    </form>
                  )}

                  {r.status === "pending" && !isEditing && (
                    <div className="flex flex-wrap items-start gap-2">
                      <div>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline"
                          disabled={blocked || Boolean(resendWhy) || pendingKey !== null}
                          onClick={() => send(k("confirm_request"), r.invitationId, "confirm_request")}
                        >
                          <Icon name="refresh" className="h-3.5 w-3.5" />
                          {pendingKey === k("confirm_request") ? "Sending…" : "Resend confirmation"}
                        </button>
                        {resendWhy && <Why>{resendWhy}</Why>}
                      </div>
                      <button type="button" className="inline-flex items-center gap-1.5 self-center px-2 py-1.5 text-xs font-semibold text-berry hover:underline disabled:opacity-50" onClick={startEdit} disabled={blocked}>
                        <Icon name="edit" className="h-3.5 w-3.5" />
                        Change number
                      </button>
                    </div>
                  )}

                  {r.status === "confirmed" && (
                    <div className="flex flex-wrap items-start gap-2">
                      {!r.invitationSent && (
                        <div>
                          <button
                            type="button"
                            className="btn btn-sm btn-pine"
                            disabled={blocked || pendingKey !== null}
                            onClick={() => send(k("invitation"), r.invitationId, "invitation")}
                          >
                            <Icon name="send" className="h-3.5 w-3.5" />
                            {pendingKey === k("invitation") ? "Sending…" : "Resend invitation link"}
                          </button>
                          <Why>The automatic invitation text didn&apos;t go through.</Why>
                        </div>
                      )}
                      <div>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline"
                          disabled={blocked || Boolean(reminderWhy) || pendingKey !== null}
                          onClick={() => send(k("reminder"), r.invitationId, "reminder")}
                        >
                          <Icon name="clock" className="h-3.5 w-3.5" />
                          {pendingKey === k("reminder") ? "Sending…" : "Send party-day reminder"}
                        </button>
                        {reminderWhy && <Why>{reminderWhy}</Why>}
                      </div>
                      {secretSanta && (
                        <div>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline"
                            disabled={blocked || Boolean(santaWhy) || pendingKey !== null}
                            onClick={() => send(k("santa"), r.invitationId, "santa")}
                          >
                            <Icon name="gift" className="h-3.5 w-3.5" />
                            {pendingKey === k("santa") ? "Sending…" : "Send Secret Santa text"}
                          </button>
                          {santaWhy && <Why>{santaWhy}</Why>}
                        </div>
                      )}
                    </div>
                  )}

                  {r.status === "unsubscribed" && (
                    <p className="text-sm text-muted">
                      They replied STOP or turned texts off. YuleRSVP won&apos;t text this number unless they reply START.
                    </p>
                  )}
                  {r.status === "erased" && <p className="text-sm text-muted">This guest erased their details, so they can&apos;t be texted.</p>}
                  {r.lastError && r.status !== "unsubscribed" && r.status !== "erased" && (
                    <p className="mt-2 flex items-center gap-1.5 text-[11px] text-berry">
                      <Icon name="alert" className="h-3 w-3" /> Last text didn&apos;t go through.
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
