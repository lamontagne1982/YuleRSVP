"use client";

import { useState } from "react";
import { deleteContact, undoDeleteContact } from "@/app/contacts/actions";
import { Icon } from "@/components/icons";
import { toast } from "@/components/toaster";
import { deleteConfirm, UNDO_SECONDS } from "@/lib/contact-people";

/**
 * v6.15: the Delete confirm, shown right under the person's row (not a browser pop-up).
 * It names the person, says what disappears (contacts and every group), and what does not
 * (party guest lists: someone still invited can't be deleted at all). After Delete, an Undo
 * toast stays for ten seconds.
 */
export function DeleteConfirmPanel({
  contactId,
  name,
  groupNames,
  guestLists,
  onClose,
}: {
  contactId: string;
  name: string;
  groupNames: string[];
  guestLists: string[];
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const text = deleteConfirm(name, groupNames, guestLists);

  async function remove() {
    setBusy(true);
    setError(null);
    const fd = new FormData();
    fd.set("contact_id", contactId);
    const result = await deleteContact({ error: null }, fd);
    setBusy(false);
    if (result.error) {
      setError(result.error);
      return;
    }
    onClose();
    const snapshot = result.undo ?? null;
    toast(name + " deleted", "success", {
      ms: UNDO_SECONDS * 1000,
      action: snapshot
        ? {
            label: "Undo",
            onClick: async () => {
              const back = await undoDeleteContact(snapshot);
              if (back.error) toast(back.error, "error");
              else toast(name + " is back in your contacts" + (snapshot.groupIds.length ? " and their groups" : ""), "success");
            },
          }
        : undefined,
    });
  }

  return (
    <div role="alertdialog" aria-label={text.title} data-testid="delete-confirm" className="mt-3 rounded-xl border border-berry/30 bg-berry/5 p-4">
      <p className="font-semibold text-berry">{text.title}</p>
      <p className="mt-1 text-sm text-pine/90">{text.body}</p>
      {error && (
        <p role="alert" className="mt-2 text-sm text-berry">
          {error}
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {!text.blocked && (
          <button type="button" onClick={remove} disabled={busy} data-testid="delete-confirm-yes" className="btn btn-sm bg-berry text-white hover:bg-berry/90 disabled:opacity-60">
            <Icon name="trash" className="h-3.5 w-3.5" />
            {busy ? "Deleting…" : "Yes, delete " + name}
          </button>
        )}
        <button type="button" onClick={onClose} className="btn btn-outline btn-sm" data-testid="delete-confirm-no">
          {text.blocked ? "OK" : "Keep " + name}
        </button>
      </div>
    </div>
  );
}
