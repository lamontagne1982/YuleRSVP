"use client";

import { useState, useTransition } from "react";
import { hostSetReply, type HostReplyChoice } from "@/app/cards/[id]/v69-actions";
import { Icon } from "@/components/icons";
import { toast } from "@/components/toaster";

/**
 * v6.9: "Mark reply" on a guest row, for people who answered in person, by phone or by
 * text. Opens a row of choices under the guest (no popover to get clipped). The guest
 * can still change it on their invitation; their own reply replaces this one.
 */
export function HostReplyMenu({
  cardId,
  invitationId,
  name,
  inPerson,
  virtual,
  current,
}: {
  cardId: string;
  invitationId: string;
  name: string;
  inPerson: boolean;
  virtual: boolean;
  current: HostReplyChoice;
}) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const choices: { id: HostReplyChoice; label: string }[] = [
    ...(inPerson ? [{ id: "in_person" as const, label: virtual ? "Coming in person" : "Coming" }] : []),
    ...(virtual ? [{ id: "virtual" as const, label: inPerson ? "Joining online" : "Coming (online)" }] : []),
    { id: "tentative", label: "Maybe" },
    { id: "declined", label: "Can't come" },
    { id: "pending", label: "No reply yet" },
  ];
  const first = name.trim().split(/\s+/)[0] || name;
  return (
    <>
      <button
        type="button"
        className="btn btn-sm btn-outline"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        data-testid="mark-reply"
        title={"Got " + first + "'s answer in person, by phone or by text? Mark it here."}
      >
        <Icon name="check" className="h-3.5 w-3.5" />
        Mark reply
      </button>
      {open && (
        <div className="basis-full rounded-2xl bg-cream-50 px-3 py-3 ring-1 ring-line/60" role="group" aria-label={"Mark " + first + "'s reply"}>
          <p className="text-xs text-muted">{first} told you in person or by phone? Pick their answer. They can still change it on their invitation.</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {choices.map((c) => (
              <button
                key={c.id}
                type="button"
                disabled={pending}
                aria-pressed={current === c.id}
                onClick={() =>
                  start(async () => {
                    const r = await hostSetReply(cardId, invitationId, c.id);
                    if (!r.ok) {
                      toast(r.error ?? "Couldn't save that reply.", "error");
                      return;
                    }
                    toast(c.id === "pending" ? first + "'s reply cleared" : first + ": " + c.label);
                    setOpen(false);
                  })
                }
                className={"min-h-9 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 transition disabled:opacity-60 " + (current === c.id ? "bg-pine text-cream ring-pine" : "bg-white text-pine ring-line/70 hover:ring-pine/40")}
              >
                {c.label}
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
