"use client";

import { useTransition } from "react";
import { giftSetExcluded } from "@/app/cards/[id]/gift-actions";
import { toast } from "@/components/toaster";

/** Guest row: leave someone out of the gift exchange (or put them back). */
export function GiftExcludeButton({
  cardId,
  invitationId,
  name,
  excluded,
  giftWord,
}: {
  cardId: string;
  invitationId: string;
  name: string;
  excluded: boolean;
  giftWord: string;
}) {
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      aria-busy={pending}
      className="mt-1 text-[11px] font-semibold text-muted underline underline-offset-2 hover:text-berry disabled:opacity-60"
      onClick={() => {
        if (!excluded && !window.confirm(`Leave ${name} out of the ${giftWord}? They won't be able to join it.`)) return;
        start(async () => {
          const r = await giftSetExcluded(cardId, invitationId, !excluded);
          if (r.ok) toast(r.message ?? "Saved");
          else toast(r.error ?? "Couldn't save", "error");
        });
      }}
    >
      {excluded ? `Let ${name} join the ${giftWord}` : `Leave out of the ${giftWord}`}
    </button>
  );
}
