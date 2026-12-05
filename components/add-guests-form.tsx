"use client";

import { useActionState } from "react";
import { addInvitations } from "@/app/cards/[id]/actions";
import { ContactPicker } from "@/components/contact-picker";
import { emptyAddGuests } from "@/lib/form-state";

type AvailableContact = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
};

export function AddGuestsForm({
  cardId,
  contacts,
}: {
  cardId: string;
  contacts: AvailableContact[];
}) {
  const [state, formAction, pending] = useActionState(
    addInvitations,
    emptyAddGuests,
  );

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="card_id" value={cardId} />
      <ContactPicker contacts={contacts} />

      {state.error && (
        <p
          role="alert"
          className="rounded-lg bg-[#7a1f1f]/10 px-3 py-2 text-sm text-[#7a1f1f]"
        >
          {state.error}
        </p>
      )}
      {state.message && !state.error && (
        <p
          role="status"
          className="rounded-lg bg-[#1a3a2a]/10 px-3 py-2 text-sm text-[#1a3a2a]"
        >
          {state.message}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-[#1a3a2a] px-4 py-2 text-sm font-medium text-[#f7f1e3] hover:bg-[#12261c] disabled:opacity-60"
      >
        {pending ? "Adding…" : "Add selected guests"}
      </button>
    </form>
  );
}
