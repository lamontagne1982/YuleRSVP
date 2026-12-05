"use client";

import { useActionState } from "react";
import { deleteContact } from "@/app/contacts/actions";
import { ConfirmButton } from "@/components/confirm-button";
import { Icon } from "@/components/icons";
import { toast } from "@/components/toaster";
import type { DeleteContactState } from "@/lib/form-state";

export function DeleteContactButton({ contactId, name }: { contactId: string; name: string }) {
  const [state, formAction, pending] = useActionState(
    async (prev: DeleteContactState, formData: FormData) => {
      const result = await deleteContact(prev, formData);
      if (!result.error) toast(`${name} deleted`);
      return result;
    },
    { error: null },
  );

  return (
    <form action={formAction} className="flex flex-col items-end">
      <input type="hidden" name="contact_id" value={contactId} />
      <ConfirmButton
        message={`Delete ${name} from your contacts?`}
        disabled={pending}
        className="icon-btn text-muted hover:bg-berry/10 hover:text-berry disabled:opacity-50"
      >
        <Icon name="trash" className="h-4 w-4" />
        <span className="sr-only">{pending ? "Deleting…" : `Delete ${name}`}</span>
      </ConfirmButton>
      {state.error && (
        <p role="alert" className="mt-2 max-w-xs rounded-lg bg-berry/10 px-3 py-2 text-left text-xs text-berry">
          {state.error}
        </p>
      )}
    </form>
  );
}
