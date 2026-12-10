"use client";

import { useRef, useState } from "react";
import { Avatar } from "@/components/avatar";
import type { JoiningDefault } from "@/lib/contact-groups";

/** v6.7 quick-add chip: a contact group, or "Last party's guests". */
export type QuickGroup = { id: string; name: string; memberIds: string[]; defaultJoining?: JoiningDefault | null };

type PickerContact = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
};

/** A searchable checklist of contacts. Submits every checked box as `contact_ids`. */
export function ContactPicker({
  contacts,
  defaultSelected = [],
  name = "contact_ids",
  groups = [],
  invitedCount = 0,
  joiningDefaults = false,
}: {
  contacts: PickerContact[];
  defaultSelected?: string[];
  name?: string;
  /** v6.7: "Quick add" chips (contact groups and Last party's guests). */
  groups?: QuickGroup[];
  /** Contacts already on the card (not listed; mentioned on the chips). */
  invitedCount?: number;
  /** The card offers both ways to join: a group's default way to join is applied. */
  joiningDefaults?: boolean;
}) {
  const listRef = useRef<HTMLUListElement>(null);
  const [query, setQuery] = useState("");
  const [chosen, setChosen] = useState(() => new Set(defaultSelected.filter((id) => contacts.some((c) => c.id === id))));
  // Per chip: the contacts that chip ticked (so tapping it again unticks only those).
  const [chipAdded, setChipAdded] = useState<Record<string, string[]>>({});
  const q = query.trim().toLowerCase();
  const listed = new Set(contacts.map((c) => c.id));

  function readChosen() {
    const next = new Set<string>();
    listRef.current?.querySelectorAll<HTMLInputElement>('input[type="checkbox"]').forEach((box) => {
      if (box.checked) next.add(box.value);
    });
    setChosen(next);
  }

  function setAll(checked: boolean) {
    listRef.current
      ?.querySelectorAll<HTMLInputElement>('li:not([hidden]) input[type="checkbox"]')
      .forEach((box) => {
        box.checked = checked;
      });
    if (!checked) setChipAdded({});
    readChosen();
  }

  function toggleChip(g: QuickGroup) {
    const boxes = new Map<string, HTMLInputElement>();
    listRef.current?.querySelectorAll<HTMLInputElement>('input[type="checkbox"]').forEach((box) => boxes.set(box.value, box));
    const added = chipAdded[g.id];
    if (added) {
      for (const id of added) {
        const stillWanted = Object.entries(chipAdded).some(([k, ids]) => k !== g.id && ids.includes(id));
        const box = boxes.get(id);
        if (box && !stillWanted) box.checked = false;
      }
      setChipAdded((m) => {
        const next = { ...m };
        delete next[g.id];
        return next;
      });
    } else {
      const ticked: string[] = [];
      for (const id of g.memberIds) {
        const box = boxes.get(id);
        if (box && !box.checked) {
          box.checked = true;
          ticked.push(id);
        }
      }
      setChipAdded((m) => ({ ...m, [g.id]: ticked }));
    }
    readChosen();
  }

  // Group defaults for chosen people: the first chip used that has one wins.
  const defaults: Record<string, JoiningDefault> = {};
  const notes: string[] = [];
  if (joiningDefaults) {
    for (const g of groups) {
      if (!g.defaultJoining || !chipAdded[g.id]) continue;
      let n = 0;
      for (const id of g.memberIds) {
        if (chosen.has(id) && !defaults[id]) {
          defaults[id] = g.defaultJoining;
          n++;
        }
      }
      if (n > 0) notes.push(`${g.name} will join ${g.defaultJoining === "online" ? "online" : g.defaultJoining === "in_person" ? "in person" : g.defaultJoining === "drop_in" ? "drop in, no pressure" : "either way"}`);
    }
  }
  const usable = groups.filter((g) => g.memberIds.length > 0);

  return (
    <div className="space-y-3">
      {usable.length > 0 && (
        <div data-testid="quick-add">
          <p className="text-sm font-semibold">Quick add</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {usable.map((g) => {
              const available = g.memberIds.filter((id) => listed.has(id)).length;
              const on = Boolean(chipAdded[g.id]);
              return (
                <button
                  key={g.id}
                  type="button"
                  onClick={() => toggleChip(g)}
                  disabled={available === 0}
                  aria-pressed={on}
                  title={available === 0 ? "Everyone in this group is already invited" : undefined}
                  className={`inline-flex min-h-11 items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold ring-1 transition disabled:opacity-50 ${
                    on ? "bg-pine text-cream ring-pine" : "bg-white text-pine ring-line/70 hover:ring-pine"
                  }`}
                >
                  {g.name}
                  <span className={`rounded-full px-1.5 text-xs ${on ? "bg-white/20" : "bg-parchment"}`}>{available}</span>
                </button>
              );
            })}
          </div>
          <p className="mt-1.5 text-xs text-muted">
            Tap a group to tick everyone in it; tap again to untick them.
            {invitedCount > 0 ? " People already on this card aren't listed again." : ""}
          </p>
        </div>
      )}
      {Object.keys(defaults).length > 0 && <input type="hidden" name="group_joining" value={JSON.stringify(defaults)} />}
    <div className="overflow-hidden rounded-2xl border border-line/80 bg-white">
      <div className="flex flex-wrap items-center gap-3 border-b border-line/50 bg-cream-50 px-3 py-2.5">
        {contacts.length > 6 && (
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search contacts"
            aria-label="Search contacts"
            className="min-w-0 flex-1 rounded-lg border border-line/70 bg-white px-3 py-1.5 text-sm outline-none focus:border-pine"
          />
        )}
        <span className="text-xs text-muted" aria-live="polite">
          {chosen.size > 0 ? `${chosen.size} ${chosen.size === 1 ? "guest" : "guests"} chosen` : `${contacts.length} ${contacts.length === 1 ? "contact" : "contacts"}`}
        </span>
        <span className="ml-auto flex gap-1 text-xs font-semibold">
          <button type="button" onClick={() => setAll(true)} className="rounded-md px-2 py-1 text-berry hover:bg-berry/5">
            Select all
          </button>
          <button type="button" onClick={() => setAll(false)} className="rounded-md px-2 py-1 text-muted hover:bg-line/20">
            Clear
          </button>
        </span>
      </div>
      <ul ref={listRef} onChange={readChosen} className="max-h-72 divide-y divide-line/40 overflow-y-auto">
        {contacts.map((contact) => {
          const hidden =
            q.length > 0 &&
            !`${contact.name} ${contact.email ?? ""} ${contact.phone ?? ""}`.toLowerCase().includes(q);
          return (
            <li key={contact.id} hidden={hidden}>
              <label className="flex cursor-pointer items-center gap-3 px-3 py-2.5 transition hover:bg-cream-50 has-[:checked]:bg-gold/10">
                <input
                  type="checkbox"
                  name={name}
                  value={contact.id}
                  defaultChecked={defaultSelected.includes(contact.id)}
                  className="h-4 w-4 shrink-0 accent-berry"
                />
                <Avatar name={contact.name} className="h-8 w-8 text-xs" />
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{contact.name}</span>
                  <span className="block truncate text-xs text-muted">
                    {[contact.email, contact.phone].filter(Boolean).join(" · ") || "No email or phone"}
                  </span>
                </span>
              </label>
            </li>
          );
        })}
      </ul>
    </div>
      {notes.length > 0 && (
        <p className="rounded-xl bg-pine/5 px-3 py-2 text-xs text-pine">
          {notes.join(". ")}. You can change anyone later in the guest list.
        </p>
      )}
    </div>
  );
}
