"use client";

import Link from "next/link";
import { useActionState } from "react";
import { createCard } from "@/app/cards/actions";
import { CardArt } from "@/components/card-art";
import { ContactPicker } from "@/components/contact-picker";
import { defaultCardForm } from "@/lib/form-state";
import { DELIVERY_LABELS, DESIGN_LABELS } from "@/lib/rsvp";
import type { CardDesign, DeliveryStyle } from "@/lib/types";

const inputClass =
  "mt-1 w-full rounded-lg border border-[#c5b89a] bg-white px-3 py-2 text-[#1a3a2a] outline-none focus:border-[#1a3a2a] focus:ring-2 focus:ring-[#1a3a2a]/20";

const DESIGNS: CardDesign[] = ["snowman", "christmas_tree"];
const DELIVERY: { value: DeliveryStyle; hint: string }[] = [
  {
    value: "animated_envelope",
    hint: "A sealed envelope addressed to each guest opens when they tap it.",
  },
  {
    value: "static_image",
    hint: "Guests see the card as soon as they open the link.",
  },
];

type FormContact = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
};

export function CardForm({ contacts }: { contacts: FormContact[] }) {
  const [state, formAction, pending] = useActionState(
    createCard,
    defaultCardForm,
  );
  const v = state.values;

  return (
    <form action={formAction} className="space-y-8">
      <section className="space-y-4 rounded-2xl border border-[#c5b89a] bg-white p-5 shadow-sm">
        <h2 className="font-serif text-xl">Card</h2>

        <label className="block text-sm font-medium">
          Title <span className="font-normal text-[#4a5748]">(just for you)</span>
          <input
            name="title"
            required
            maxLength={120}
            defaultValue={v.title}
            className={inputClass}
          />
        </label>

        <fieldset>
          <legend className="text-sm font-medium">Design</legend>
          <div className="mt-2 grid grid-cols-2 gap-3">
            {DESIGNS.map((design) => (
              <label key={design} className="cursor-pointer">
                <input
                  type="radio"
                  name="design"
                  value={design}
                  defaultChecked={v.design === design}
                  className="peer sr-only"
                />
                <span className="flex flex-col items-center gap-2 rounded-xl border-2 border-[#c5b89a] bg-[#f7f1e3] p-3 text-sm font-medium peer-checked:border-[#7a1f1f] peer-checked:ring-2 peer-checked:ring-[#7a1f1f]/30 peer-focus-visible:ring-2 peer-focus-visible:ring-[#1a3a2a]">
                  <CardArt design={design} className="h-28 w-28 rounded-lg" />
                  {DESIGN_LABELS[design]}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend className="text-sm font-medium">Delivery</legend>
          <div className="mt-2 grid gap-3 sm:grid-cols-2">
            {DELIVERY.map((option) => (
              <label key={option.value} className="cursor-pointer">
                <input
                  type="radio"
                  name="delivery_style"
                  value={option.value}
                  defaultChecked={v.delivery_style === option.value}
                  className="peer sr-only"
                />
                <span className="block h-full rounded-xl border-2 border-[#c5b89a] bg-[#f7f1e3] p-3 text-sm peer-checked:border-[#7a1f1f] peer-checked:ring-2 peer-checked:ring-[#7a1f1f]/30 peer-focus-visible:ring-2 peer-focus-visible:ring-[#1a3a2a]">
                  <span className="block font-medium">
                    {option.value === "animated_envelope"
                      ? DELIVERY_LABELS.animated_envelope
                      : "Straight to the card"}
                  </span>
                  <span className="mt-1 block text-xs text-[#4a5748]">
                    {option.hint}
                  </span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <label className="block text-sm font-medium">
          Greeting
          <textarea
            name="greeting"
            required
            rows={2}
            maxLength={500}
            defaultValue={v.greeting}
            className={inputClass}
          />
        </label>
      </section>

      <section className="space-y-4 rounded-2xl border border-[#c5b89a] bg-white p-5 shadow-sm">
        <h2 className="font-serif text-xl">Party details</h2>

        <label className="block text-sm font-medium">
          Address
          <textarea
            name="party_address"
            required
            rows={2}
            maxLength={300}
            defaultValue={v.party_address}
            className={inputClass}
          />
        </label>

        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-medium">
            Date
            <input
              name="party_date"
              type="date"
              required
              defaultValue={v.party_date}
              className={inputClass}
            />
          </label>
          <label className="block text-sm font-medium">
            Time <span className="font-normal text-[#4a5748]">(optional)</span>
            <input
              name="party_time"
              type="time"
              defaultValue={v.party_time}
              className={inputClass}
            />
          </label>
        </div>

        <label className="block text-sm font-medium">
          Special instructions{" "}
          <span className="font-normal text-[#4a5748]">
            (optional, e.g. grab bag: $20)
          </span>
          <textarea
            name="special_instructions"
            rows={2}
            maxLength={1000}
            defaultValue={v.special_instructions}
            className={inputClass}
          />
        </label>
      </section>

      <section className="space-y-3 rounded-2xl border border-[#c5b89a] bg-white p-5 shadow-sm">
        <h2 className="font-serif text-xl">Guests</h2>
        {contacts.length > 0 ? (
          <>
            <p className="text-sm text-[#4a5748]">
              Pick who to invite now. Each guest gets their own private link.
              You can add more later.
            </p>
            <ContactPicker contacts={contacts} defaultSelected={v.contact_ids} />
          </>
        ) : (
          <p className="text-sm text-[#4a5748]">
            You have no contacts yet.{" "}
            <Link
              href="/contacts"
              className="underline decoration-[#c9a227] underline-offset-4"
            >
              Add some contacts
            </Link>{" "}
            and then add them to this card from its page.
          </p>
        )}
      </section>

      {state.error && (
        <p
          role="alert"
          className="rounded-lg bg-[#7a1f1f]/10 px-3 py-2 text-sm text-[#7a1f1f]"
        >
          {state.error}
        </p>
      )}

      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-[#7a1f1f] px-5 py-2.5 font-medium text-[#f7f1e3] hover:bg-[#5c1616] disabled:opacity-60"
      >
        {pending ? "Creating…" : "Create card"}
      </button>
    </form>
  );
}
