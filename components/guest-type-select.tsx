"use client";

import { useState, useTransition } from "react";
import { setGuestInviteType } from "@/app/cards/[id]/actions";
import { toast } from "@/components/toaster";

/** Per-guest invite type. Saves on change; the guest's link reflects it immediately. */
export function GuestTypeSelect({
  cardId,
  invitationId,
  name,
  value,
  types,
  label,
}: {
  cardId: string;
  invitationId: string;
  name: string;
  value: string | null;
  types: { id: string; name: string }[];
  /** v6.6: a visible label, e.g. "Can join:" for the joining choice. */
  label?: string;
}) {
  const [current, setCurrent] = useState(value ?? types[0]?.id ?? "");
  const [pending, start] = useTransition();
  return (
    <label className="mt-1 inline-flex max-w-full items-center gap-1.5 text-[11px] text-muted">
      {label ? (
        <span aria-hidden="true">{label}</span>
      ) : null}
      <span className="sr-only">{label ? `How ${name} can join` : `Invitation type for ${name}`}</span>
      <select
        value={current}
        disabled={pending}
        aria-busy={pending}
        onChange={(event) => {
          const next = event.target.value;
          const prev = current;
          setCurrent(next);
          start(async () => {
            let result = await setGuestInviteType(cardId, invitationId, next);
            if (result.needsConfirm) {
              if (window.confirm(result.needsConfirm)) result = await setGuestInviteType(cardId, invitationId, next, true);
              else {
                setCurrent(prev);
                return;
              }
            }
            if (result.ok) toast(result.message ?? "Saved");
            else {
              setCurrent(prev);
              toast(result.error ?? "Couldn't save", "error");
            }
          });
        }}
        className="max-w-[14rem] truncate rounded-full border border-line/70 bg-cream-50 px-2.5 py-1 text-[11px] font-semibold text-pine focus:border-pine focus:outline-none focus-visible:ring-4 focus-visible:ring-pine/15 disabled:opacity-60"
      >
        {types.map((t) => (
          <option key={t.id} value={t.id}>
            {t.name}
          </option>
        ))}
      </select>
    </label>
  );
}
