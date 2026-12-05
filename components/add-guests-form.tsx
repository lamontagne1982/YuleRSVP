"use client";

import { useActionState, useEffect } from "react";
import { addInvitations } from "@/app/cards/[id]/actions";
import { ContactPicker } from "@/components/contact-picker";
import { Icon } from "@/components/icons";
import { toast } from "@/components/toaster";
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
  const [state, formAction, pending] = useActionState(addInvitations, emptyAddGuests);

  useEffect(() => {
    if (state.message && !state.error) toast(state.message);
  }, [state]);

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="card_id" value={cardId} />
      <ContactPicker contacts={contacts} />

      {state.error && (
        <p role="alert" className="rounded-xl bg-berry/10 px-4 py-2.5 text-sm text-berry">
          {state.error}
        </p>
      )}

      <button type="submit" disabled={pending} className="btn btn-pine">
        <Icon name="plus" className="h-4 w-4" />
        {pending ? "Adding…" : "Add selected guests"}
      </button>
    </form>
  );
}
