"use client";

import { useRef, useState } from "react";
import { Avatar } from "@/components/avatar";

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
}: {
  contacts: PickerContact[];
  defaultSelected?: string[];
  name?: string;
}) {
  const listRef = useRef<HTMLUListElement>(null);
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();

  function setAll(checked: boolean) {
    listRef.current
      ?.querySelectorAll<HTMLInputElement>('li:not([hidden]) input[type="checkbox"]')
      .forEach((box) => {
        box.checked = checked;
      });
  }

  return (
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
        <span className="text-xs text-muted">
          {contacts.length} {contacts.length === 1 ? "contact" : "contacts"}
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
      <ul ref={listRef} className="max-h-72 divide-y divide-line/40 overflow-y-auto">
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
  );
}
