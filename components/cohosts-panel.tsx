"use client";

import { useActionState, useState, useTransition } from "react";
import { inviteCohost, removeCohost, resendCohostInvite } from "@/app/cards/[id]/v621-actions";
import { Icon } from "@/components/icons";
import { toast } from "@/components/toaster";

export type CohostItem = { id: string; email: string; accepted: boolean; emailed_at?: string | null; email_error?: string | null; sends?: number };

/** "Emailed Dec 14" in the reader's own time. */
function emailedLabel(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? "Emailed" : "Emailed " + d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

/**
 * v6.21: co-hosts. The creator adds a co-host by email; the co-host signs in with their own
 * account. Only the creator can remove a co-host.
 * v6.24: adding a co-host emails them a link (no account needed first), with Send the invitation again.
 */
export function CohostsPanel({ cardId, items, isOwner, ready, canEmail = false }: { cardId: string; items: CohostItem[]; isOwner: boolean; ready: boolean; canEmail?: boolean }) {
  const [state, action, pending] = useActionState(inviteCohost, { ok: false, message: null, error: null });
  const [busy, start] = useTransition();
  const [removed, setRemoved] = useState<string[]>([]);
  const shown = items.filter((i) => !removed.includes(i.id));
  return (
    <section id="cohosts" className="scroll-mt-24" data-testid="cohosts-panel">
      <h3 className="flex items-center gap-2 font-display text-lg font-semibold text-pine">
        <Icon name="users" className="h-4 w-4 text-berry" />
        Co-hosts
      </h3>
      <p className="mt-1 text-sm text-muted">
        We email your co-host a link. If they&apos;re new to YuleRSVP, they only add their name and a password. A co-host can see replies, copy and share the invite link, send invitations and reminders, and add or remove guests.
        Only you can delete the party or remove a co-host.
      </p>
      {!ready ? (
        <p className="mt-3 text-sm text-muted">Co-hosts need the site&apos;s latest database update (migrations/018_v6.21.sql).</p>
      ) : (
        <>
          {shown.length > 0 && (
            <ul className="mt-3 divide-y divide-line/40 rounded-2xl ring-1 ring-line/60" data-testid="cohost-list">
              {shown.map((c) => (
                <li key={c.id} className="flex flex-wrap items-center gap-2 px-4 py-2.5 text-sm" data-testid="cohost-row">
                  <span className="min-w-0 flex-1 break-all font-medium text-pine">{c.email}</span>
                  <span className={"rounded-full px-2.5 py-0.5 text-[11px] font-semibold " + (c.accepted ? "bg-pine/10 text-pine" : c.email_error ? "bg-berry/10 text-berry" : "bg-gold/20 text-gold-900")} data-testid="cohost-status">
                    {c.accepted ? "Helping" : c.email_error ? "The email didn't go through" : c.emailed_at ? emailedLabel(c.emailed_at) + ", not joined yet" : "Invited, not joined yet"}
                  </span>
                  {isOwner && !c.accepted && canEmail && (
                    <button
                      type="button"
                      disabled={busy}
                      className="min-h-9 text-xs font-semibold text-pine hover:underline"
                      data-testid="cohost-resend"
                      onClick={() =>
                        start(async () => {
                          const r = await resendCohostInvite(cardId, c.id);
                          toast(r.ok ? (r.message ?? "Sent") : (r.error ?? "We couldn't send it."), r.ok ? "success" : "error");
                        })
                      }
                    >
                      Send the invitation again
                    </button>
                  )}
                  {isOwner && (
                    <button
                      type="button"
                      disabled={busy}
                      className="min-h-9 text-xs font-semibold text-berry hover:underline"
                      data-testid="cohost-remove"
                      onClick={() => {
                        if (!window.confirm("Remove " + c.email + " as a co-host?")) return;
                        start(async () => {
                          const r = await removeCohost(cardId, c.id);
                          if (!r.ok) toast(r.error ?? "Couldn't remove that co-host.", "error");
                          else setRemoved((x) => [...x, c.id]);
                        });
                      }}
                    >
                      Remove co-host
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
          {isOwner ? (
            <form action={action} className="mt-3 flex flex-col gap-2 sm:flex-row">
              <input type="hidden" name="card_id" value={cardId} />
              <label className="sr-only" htmlFor="cohost-email">
                Co-host&apos;s email address
              </label>
              <input id="cohost-email" name="email" type="email" required placeholder="Co-host's email address" className="input h-11 min-w-0 flex-1" data-testid="cohost-email" />
              <button type="submit" disabled={pending} className="btn btn-pine h-11 shrink-0" data-testid="cohost-add">
                {pending ? "Adding…" : canEmail ? "Add and email them" : "Add a co-host"}
              </button>
            </form>
          ) : (
            <p className="mt-3 text-sm text-muted" data-testid="cohost-note">
              You&apos;re a co-host of this party. Only the person who created it can add or remove co-hosts, or delete it.
            </p>
          )}
          {state.error && (
            <p role="alert" className="mt-2 text-sm text-berry" data-testid="cohost-result">
              {state.error}
            </p>
          )}
          {state.ok && state.message && (
            <p role="status" className="mt-2 text-sm text-pine" data-testid="cohost-result">
              {state.message}
            </p>
          )}
        </>
      )}
    </section>
  );
}
