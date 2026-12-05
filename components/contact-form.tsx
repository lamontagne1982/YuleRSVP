"use client";

import { useActionState } from "react";
import { addContact } from "@/app/contacts/actions";
import { emptyContactForm } from "@/lib/form-state";

const inputClass =
  "mt-1 w-full rounded-lg border border-[#c5b89a] bg-white px-3 py-2 text-[#1a3a2a] outline-none focus:border-[#1a3a2a] focus:ring-2 focus:ring-[#1a3a2a]/20";

export function ContactForm() {
  const [state, formAction, pending] = useActionState(
    addContact,
    emptyContactForm,
  );

  return (
    <form
      action={formAction}
      className="rounded-2xl border border-[#c5b89a] bg-white p-5 shadow-sm"
    >
      <h2 className="font-serif text-xl">Add a contact</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        <label className="block text-sm font-medium">
          Name <span className="text-[#7a1f1f]">*</span>
          <input
            name="name"
            required
            maxLength={120}
            autoComplete="off"
            defaultValue={state.values.name}
            className={inputClass}
          />
        </label>
        <label className="block text-sm font-medium">
          Phone
          <input
            name="phone"
            type="tel"
            maxLength={40}
            autoComplete="off"
            defaultValue={state.values.phone}
            className={inputClass}
          />
        </label>
        <label className="block text-sm font-medium">
          Email
          <input
            name="email"
            type="email"
            autoComplete="off"
            defaultValue={state.values.email}
            className={inputClass}
          />
        </label>
      </div>

      {state.error && (
        <p
          role="alert"
          className="mt-4 rounded-lg bg-[#7a1f1f]/10 px-3 py-2 text-sm text-[#7a1f1f]"
        >
          {state.error}
        </p>
      )}
      {state.ok && !state.error && (
        <p
          role="status"
          className="mt-4 rounded-lg bg-[#1a3a2a]/10 px-3 py-2 text-sm text-[#1a3a2a]"
        >
          Contact added.
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="mt-4 rounded-lg bg-[#7a1f1f] px-4 py-2 text-sm font-medium text-[#f7f1e3] hover:bg-[#5c1616] disabled:opacity-60"
      >
        {pending ? "Saving…" : "Add contact"}
      </button>
    </form>
  );
}
