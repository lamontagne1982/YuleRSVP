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
  types = [],
}: {
  cardId: string;
  contacts: AvailableContact[];
  /** The card's invite types (first = default). */
  types?: { id: string; name: string; is_default: boolean; summary: string }[];
}) {
  const [state, formAction, pending] = useActionState(addInvitations, emptyAddGuests);

  useEffect(() => {
    if (state.message && !state.error) toast(state.message);
  }, [state]);

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="card_id" value={cardId} />
      <ContactPicker contacts={contacts} />
      {types.length > 1 && (
        <label className="field-label max-w-md">
          Invite them as
          <select name="invite_type_id" defaultValue={types.find((t) => t.is_default)?.id ?? types[0].id} className="input">
            {types.map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
                {t.summary ? ` (${t.summary})` : ""}
              </option>
            ))}
          </select>
          <span className="mt-1 block text-xs font-normal text-muted">You can change anyone&apos;s invitation later in the guest list.</span>
        </label>
      )}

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
