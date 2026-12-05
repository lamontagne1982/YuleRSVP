"use client";

import { useActionState } from "react";
import { deleteContact } from "@/app/contacts/actions";
import { ConfirmButton } from "@/components/confirm-button";

export function DeleteContactButton({
  contactId,
  name,
}: {
  contactId: string;
  name: string;
}) {
  const [state, formAction, pending] = useActionState(deleteContact, {
    error: null,
  });

  return (
    <form action={formAction} className="text-right">
      <input type="hidden" name="contact_id" value={contactId} />
      <ConfirmButton
        message={`Delete ${name} from your contacts?`}
        disabled={pending}
        className="rounded-md border border-[#c5b89a] px-2.5 py-1 text-xs text-[#7a1f1f] hover:border-[#7a1f1f] disabled:opacity-60"
      >
        {pending ? "Deleting…" : "Delete"}
      </ConfirmButton>
      {state.error && (
        <p
          role="alert"
          className="mt-2 max-w-xs text-left text-xs text-[#7a1f1f]"
        >
          {state.error}
        </p>
      )}
    </form>
  );
}
