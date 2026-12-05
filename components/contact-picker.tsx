"use client";

import { useRef } from "react";

type PickerContact = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
};

/** A checklist of contacts. Submits every checked box as `contact_ids`. */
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

  function setAll(checked: boolean) {
    listRef.current
      ?.querySelectorAll<HTMLInputElement>('input[type="checkbox"]')
      .forEach((box) => {
        box.checked = checked;
      });
  }

  return (
    <div className="rounded-xl border border-[#c5b89a] bg-white">
      <div className="flex items-center justify-between border-b border-[#c5b89a]/60 px-3 py-2 text-xs">
        <span className="text-[#4a5748]">
          {contacts.length} {contacts.length === 1 ? "contact" : "contacts"}
        </span>
        <span className="flex gap-3">
          <button
            type="button"
            onClick={() => setAll(true)}
            className="underline decoration-[#c9a227] underline-offset-4"
          >
            Select all
          </button>
          <button
            type="button"
            onClick={() => setAll(false)}
            className="underline decoration-[#c9a227] underline-offset-4"
          >
            Clear
          </button>
        </span>
      </div>
      <ul
        ref={listRef}
        className="max-h-64 divide-y divide-[#c5b89a]/40 overflow-y-auto"
      >
        {contacts.map((contact) => (
          <li key={contact.id}>
            <label className="flex cursor-pointer items-center gap-3 px-3 py-2 hover:bg-[#f7f1e3]">
              <input
                type="checkbox"
                name={name}
                value={contact.id}
                defaultChecked={defaultSelected.includes(contact.id)}
                className="h-4 w-4 accent-[#7a1f1f]"
              />
              <span className="font-medium">{contact.name}</span>
              <span className="truncate text-xs text-[#4a5748]">
                {contact.email ?? contact.phone ?? ""}
              </span>
            </label>
          </li>
        ))}
      </ul>
    </div>
  );
}
