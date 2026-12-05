"use client";

import { useActionState, useEffect, useRef } from "react";
import { addContact } from "@/app/contacts/actions";
import { Icon } from "@/components/icons";
import { toast } from "@/components/toaster";
import { emptyContactForm } from "@/lib/form-state";

export function ContactForm() {
  const [state, formAction, pending] = useActionState(addContact, emptyContactForm);
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (state.ok) {
      toast("Contact saved");
      nameRef.current?.focus();
    }
  }, [state]);

  return (
    <form action={formAction} className="surface p-6">
      <h2 className="font-display text-xl font-semibold">Add a contact</h2>
      <p className="mt-1 text-sm text-muted">
        Add an email or phone so you can share their invite in one tap.
      </p>
      <div className="mt-5 space-y-4">
        <label className="field-label">
          Name <span className="text-berry">*</span>
          <input
            ref={nameRef}
            name="name"
            required
            maxLength={120}
            autoComplete="off"
            placeholder="Aunt Mabel"
            defaultValue={state.values.name}
            className="input"
          />
        </label>
        <label className="field-label">
          Email
          <input
            name="email"
            type="email"
            autoComplete="off"
            placeholder="mabel@example.com"
            defaultValue={state.values.email}
            className="input"
          />
        </label>
        <label className="field-label">
          Mobile phone
          <input
            name="phone"
            type="tel"
            maxLength={40}
            autoComplete="off"
            placeholder="+1 555 123 4567"
            defaultValue={state.values.phone}
            className="input"
          />
        </label>
      </div>

      {state.error && (
        <p role="alert" className="mt-4 rounded-xl bg-berry/10 px-4 py-2.5 text-sm text-berry">
          {state.error}
        </p>
      )}

      <button type="submit" disabled={pending} className="btn btn-primary mt-5 w-full">
        <Icon name="plus" className="h-4 w-4" />
        {pending ? "Saving…" : "Add contact"}
      </button>
    </form>
  );
}
