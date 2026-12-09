"use client";

import { useActionState, useEffect } from "react";
import { addInvitations } from "@/app/cards/[id]/actions";
import { ContactPicker, type QuickGroup } from "@/components/contact-picker";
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
  joining = false,
  groups = [],
  invitedCount = 0,
}: {
  cardId: string;
  contacts: AvailableContact[];
  /** The card's invite types (first = default). */
  types?: { id: string; name: string; is_default: boolean; summary: string }[];
  /** v6.6: types are the joining choices (In person / Online / Either): show radios. */
  joining?: boolean;
  /** v6.7: quick-add chips. */
  groups?: QuickGroup[];
  invitedCount?: number;
}) {
  const [state, formAction, pending] = useActionState(addInvitations, emptyAddGuests);

  useEffect(() => {
    if (state.message && !state.error) toast(state.message);
  }, [state]);

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="card_id" value={cardId} />
      <ContactPicker contacts={contacts} groups={groups} invitedCount={invitedCount} joiningDefaults={joining && types.length > 1} />
      {joining && types.length > 1 && (
        <fieldset>
          <legend className="text-sm font-semibold">How can they join?</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {types.map((t) => (
              <label
                key={t.id}
                className="flex min-h-11 cursor-pointer items-center gap-2 rounded-full bg-white px-4 py-2 text-sm ring-1 ring-line/70 has-[:checked]:bg-pine has-[:checked]:text-cream has-[:checked]:ring-pine has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-gold/40"
              >
                <input type="radio" name="invite_type_id" value={t.id} defaultChecked={t.is_default} className="sr-only" />
                <span className="font-semibold">{t.name}</span>
              </label>
            ))}
          </div>
          <span className="mt-1 block text-xs text-muted">You can change anyone&apos;s choice later in the guest list.</span>
        </fieldset>
      )}
      {!joining && types.length > 1 && (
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
