"use client";

import { useState, useTransition } from "react";
import { setGroupInviteType } from "@/app/cards/[id]/actions";
import { toast } from "@/components/toaster";

/**
 * v6.16: "Who joins what". A one-line summary of the gifts, and a way to put a whole contact group
 * (Family, Extended family) on one choice at once. Santa safety is handled in the action:
 * a locked draw refuses the move, an unlocked draw asks first.
 */
export function GroupGiftsBar({
  cardId,
  summary,
  groups,
  types,
}: {
  cardId: string;
  summary: string;
  groups: { id: string; name: string; count: number }[];
  types: { id: string; name: string; hint: string }[];
}) {
  const [groupId, setGroupId] = useState("");
  const [typeId, setTypeId] = useState("");
  const [pending, start] = useTransition();
  const type = types.find((t) => t.id === typeId);

  function apply(confirm: boolean) {
    start(async () => {
      const result = await setGroupInviteType(cardId, groupId, typeId, confirm);
      if (result.needsConfirm) {
        if (window.confirm(result.needsConfirm)) apply(true);
        return;
      }
      if (result.ok) {
        toast(result.message ?? "Saved");
        setGroupId("");
      } else toast(result.error ?? "Couldn't save", "error");
    });
  }

  return (
    <section className="surface mt-4 p-4 sm:p-5" aria-labelledby="gifts-who-heading" data-testid="group-gifts-bar">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 id="gifts-who-heading" className="font-display text-lg font-semibold">
          Who joins what
        </h3>
        <p className="text-sm font-semibold text-pine" data-testid="gift-summary" aria-live="polite">
          {summary}
        </p>
      </div>
      <p className="mt-1 text-sm text-muted">
        Put a whole group in the gift exchange, or on Drop in, no pressure (video or phone, no address, no gifts). You can still change one guest at a time below.
      </p>
      {groups.length > 0 ? (
        <form
          className="mt-3 flex flex-wrap items-end gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (groupId && typeId) apply(false);
          }}
        >
          <label className="field-label min-w-[10rem] flex-1">
            Group
            <select className="input" value={groupId} onChange={(e) => setGroupId(e.target.value)} aria-label="Group to change">
              <option value="">Pick a group</option>
              {groups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name} ({g.count} on this card)
                </option>
              ))}
            </select>
          </label>
          <label className="field-label min-w-[10rem] flex-1">
            Can join
            <select className="input" value={typeId} onChange={(e) => setTypeId(e.target.value)} aria-label="Choice for the whole group">
              <option value="">Pick a choice</option>
              {types.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="btn btn-primary btn-sm" disabled={!groupId || !typeId || pending} aria-busy={pending}>
            {pending ? "Applying…" : "Apply to the group"}
          </button>
          {type?.hint ? <p className="w-full text-xs text-muted">{type.hint}</p> : null}
        </form>
      ) : (
        <p className="mt-2 text-xs text-muted">Save guests as a contact group (for example Family) and you can change the whole group here in one step.</p>
      )}
    </section>
  );
}
