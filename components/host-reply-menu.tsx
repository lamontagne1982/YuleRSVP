"use client";

import { useState, useTransition } from "react";
import { hostSetReply, type HostReplyChoice } from "@/app/cards/[id]/v69-actions";
import { hostSetGiftMarks } from "@/app/cards/[id]/v621-actions";
import { Icon } from "@/components/icons";
import { toast } from "@/components/toaster";

/**
 * v6.9: "Mark reply" on a guest row, for people who answered in person, by phone or by
 * text. Opens a row of choices under the guest (no popover to get clipped). The guest
 * can still change it on their invitation; their own reply replaces this one.
 * v6.21: called "Mark as coming". When the party has a grab bag or a Secret Santa, the
 * same panel lets the host tick "Bringing a grab bag gift" and "In the Secret Santa".
 */
export function HostReplyMenu({
  cardId,
  invitationId,
  name,
  inPerson,
  virtual,
  current,
  gifts,
  dropIn = false,
}: {
  cardId: string;
  invitationId: string;
  name: string;
  inPerson: boolean;
  virtual: boolean;
  current: HostReplyChoice;
  gifts?: { grab: boolean; grabOn: boolean; santa: boolean; santaOn: boolean; grabWord?: string; santaWord?: string } | null;
  /** v6.21: on a Gathering, guests who aren't there in person "drop in" by video or phone. */
  dropIn?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [grabOn, setGrabOn] = useState(Boolean(gifts?.grabOn));
  const [santaOn, setSantaOn] = useState(Boolean(gifts?.santaOn));
  const choices: { id: HostReplyChoice; label: string }[] = [
    ...(inPerson ? [{ id: "in_person" as const, label: virtual ? "Coming in person" : "Coming" }] : []),
    ...(virtual ? [{ id: "virtual" as const, label: dropIn && inPerson ? "Dropping in by video or phone" : inPerson ? "Joining online" : "Joining" }] : []),
    { id: "tentative", label: "Maybe" },
    { id: "declined", label: "Can't make it" },
    { id: "pending", label: "No reply yet" },
  ];
  const first = name.trim().split(/\s+/)[0] || name;
  const mark = (secretSanta: boolean | null, grabBag: boolean | null) =>
    start(async () => {
      const r = await hostSetGiftMarks(cardId, invitationId, secretSanta, grabBag);
      if (!r.ok) {
        toast(r.error ?? "Couldn't save that.", "error");
        return;
      }
      if (secretSanta !== null) setSantaOn(secretSanta);
      if (grabBag !== null) setGrabOn(grabBag);
    });
  return (
    <>
      <button
        type="button"
        className="btn btn-sm btn-outline"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        data-testid="mark-reply"
        title={"Did " + first + " tell you in person, by phone or by text? Mark it here."}
      >
        <Icon name="check" className="h-3.5 w-3.5" />
        Mark as coming
      </button>
      {open && (
        <div className="basis-full rounded-2xl bg-cream-50 px-3 py-3 ring-1 ring-line/60" role="group" aria-label={"Mark " + first + "'s reply"} data-testid="mark-panel">
          <p className="text-xs text-muted">Did {first} tell you in person, by phone or by text? Pick their answer. They can still change it on their invitation.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {choices.map((c) => (
              <button
                key={c.id}
                type="button"
                disabled={pending}
                aria-pressed={current === c.id}
                data-testid={"mark-" + c.id}
                onClick={() =>
                  start(async () => {
                    const r = await hostSetReply(cardId, invitationId, c.id);
                    if (!r.ok) {
                      toast(r.error ?? "Couldn't save that reply.", "error");
                      return;
                    }
                    toast(c.id === "pending" ? first + "'s reply cleared" : first + ": " + c.label);
                    if (!gifts || (!gifts.grab && !gifts.santa)) setOpen(false);
                  })
                }
                className={"min-h-9 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 transition disabled:opacity-60 " + (current === c.id ? "bg-pine text-cream ring-pine" : "bg-white text-pine ring-line/70 hover:ring-pine/40")}
              >
                {c.label}
              </button>
            ))}
          </div>
          {gifts && (gifts.grab || gifts.santa) && (
            <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 border-t border-line/50 pt-3 text-sm text-pine">
              {gifts.grab && (
                <label className="inline-flex items-center gap-2">
                  <input type="checkbox" className="h-4 w-4 accent-berry" checked={grabOn} disabled={pending} onChange={(e) => mark(null, e.target.checked)} data-testid="mark-grab" />
                  Bringing a {gifts.grabWord ?? "grab bag"} gift
                </label>
              )}
              {gifts.santa && (
                <label className="inline-flex items-center gap-2">
                  <input type="checkbox" className="h-4 w-4 accent-berry" checked={santaOn} disabled={pending} onChange={(e) => mark(e.target.checked, null)} data-testid="mark-santa" />
                  {gifts.santaWord && gifts.santaWord !== "Secret Santa" ? "In the gift exchange" : "In the Secret Santa"}
                </label>
              )}
              <button type="button" className="ml-auto text-xs font-semibold text-berry hover:underline" onClick={() => setOpen(false)}>
                Done
              </button>
            </div>
          )}
        </div>
      )}
    </>
  );
}
