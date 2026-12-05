"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { createCard } from "@/app/cards/actions";
import { CardArt } from "@/components/card-art";
import { ContactPicker } from "@/components/contact-picker";
import { Icon } from "@/components/icons";
import { WhenText } from "@/components/when-text";
import { defaultCardForm } from "@/lib/form-state";
import { DESIGN_LABELS } from "@/lib/rsvp";
import type { CardDesign, DeliveryStyle } from "@/lib/types";

const DESIGNS: CardDesign[] = ["snowman", "christmas_tree"];
const DELIVERY: { value: DeliveryStyle; title: string; hint: string }[] = [
  {
    value: "animated_envelope",
    title: "Animated envelope",
    hint: "A wax-sealed envelope addressed to each guest opens when they tap it.",
  },
  {
    value: "static_image",
    title: "Straight to the card",
    hint: "Guests see the card as soon as they open the link.",
  },
];

type FormContact = {
  id: string;
  name: string;
  email: string | null;
  phone: string | null;
};

type Preview = {
  design: CardDesign;
  greeting: string;
  party_date: string;
  party_time: string;
  party_address: string;
};

function Section({ title, step, children }: { title: string; step: number; children: React.ReactNode }) {
  return (
    <section className="surface p-6">
      <h2 className="flex items-center gap-3 font-display text-xl font-semibold">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-pine text-xs font-semibold text-gold-300">
          {step}
        </span>
        {title}
      </h2>
      <div className="mt-5 space-y-5">{children}</div>
    </section>
  );
}

export function CardForm({ contacts }: { contacts: FormContact[] }) {
  const [state, formAction, pending] = useActionState(createCard, defaultCardForm);
  const v = state.values;
  const [preview, setPreview] = useState<Preview>({
    design: v.design,
    greeting: v.greeting,
    party_date: v.party_date,
    party_time: v.party_time,
    party_address: v.party_address,
  });

  function onFormChange(event: React.FormEvent<HTMLFormElement>) {
    const data = new FormData(event.currentTarget);
    const read = (key: string) => {
      const value = data.get(key);
      return typeof value === "string" ? value : "";
    };
    setPreview({
      design: read("design") === "christmas_tree" ? "christmas_tree" : "snowman",
      greeting: read("greeting"),
      party_date: read("party_date"),
      party_time: read("party_time"),
      party_address: read("party_address"),
    });
  }

  return (
    <form
      action={formAction}
      onChange={onFormChange}
      className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]"
    >
      <div className="space-y-6">
        <Section step={1} title="Card">
          <label className="field-label">
            Title <span className="font-normal text-muted">(only you see this)</span>
            <input name="title" required maxLength={120} defaultValue={v.title} className="input" />
          </label>

          <fieldset>
            <legend className="field-label">Design</legend>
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
                  <span className="flex flex-col items-center gap-2 rounded-2xl border-2 border-line/70 bg-cream-50 p-3 text-sm font-semibold transition peer-checked:border-berry peer-checked:bg-white peer-checked:shadow-card peer-focus-visible:ring-4 peer-focus-visible:ring-gold/40">
                    <CardArt design={design} className="h-28 w-28 rounded-xl" />
                    {DESIGN_LABELS[design]}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset>
            <legend className="field-label">How guests open it</legend>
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
                  <span className="block h-full rounded-2xl border-2 border-line/70 bg-cream-50 p-4 text-sm transition peer-checked:border-berry peer-checked:bg-white peer-checked:shadow-card peer-focus-visible:ring-4 peer-focus-visible:ring-gold/40">
                    <span className="flex items-center gap-2 font-semibold">
                      <Icon name={option.value === "animated_envelope" ? "envelope" : "eye"} className="h-4 w-4 text-berry" />
                      {option.title}
                    </span>
                    <span className="mt-1 block text-xs leading-relaxed text-muted">{option.hint}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <label className="field-label">
            Greeting
            <textarea name="greeting" required rows={2} maxLength={500} defaultValue={v.greeting} className="input" />
          </label>
        </Section>

        <Section step={2} title="Party details">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="field-label">
              Date
              <input name="party_date" type="date" required defaultValue={v.party_date} className="input" />
            </label>
            <label className="field-label">
              Time <span className="font-normal text-muted">(optional)</span>
              <input name="party_time" type="time" defaultValue={v.party_time} className="input" />
            </label>
          </div>
          <label className="field-label">
            Address
            <textarea name="party_address" required rows={2} maxLength={300} defaultValue={v.party_address} className="input" />
          </label>
          <label className="field-label">
            Special instructions <span className="font-normal text-muted">(optional, e.g. grab bag: $20)</span>
            <textarea
              name="special_instructions"
              rows={2}
              maxLength={1000}
              defaultValue={v.special_instructions}
              className="input"
            />
          </label>
        </Section>

        <Section step={3} title="Guests">
          {contacts.length > 0 ? (
            <>
              <p className="-mt-2 text-sm text-muted">
                Pick who to invite now. Each guest gets their own private link, and you can add more later.
              </p>
              <ContactPicker contacts={contacts} defaultSelected={v.contact_ids} />
            </>
          ) : (
            <p className="-mt-2 rounded-xl bg-cream-50 px-4 py-3 text-sm text-muted">
              You haven&apos;t saved any contacts yet.{" "}
              <Link href="/contacts" className="font-semibold text-berry hover:underline">
                Add contacts
              </Link>
              , then add guests from the card&apos;s page.
            </p>
          )}
        </Section>

        {state.error && (
          <p role="alert" className="rounded-xl bg-berry/10 px-4 py-3 text-sm text-berry">
            {state.error}
          </p>
        )}

        <div className="flex items-center gap-3">
          <button type="submit" disabled={pending} className="btn btn-primary btn-lg">
            {pending ? "Creating…" : "Create card"}
          </button>
          <Link href="/cards" className="btn btn-outline btn-lg">
            Cancel
          </Link>
        </div>
      </div>

      {/* Live preview */}
      <aside className="lg:sticky lg:top-24">
        <p className="eyebrow mb-3">Live preview</p>
        <div className="rounded-[1.6rem] bg-cream p-1.5 shadow-lift ring-1 ring-gold/40">
          <div className="rounded-[1.25rem] border border-gold/40 bg-white/40 px-5 pt-6 pb-6 text-center">
            <p className="text-[10px] font-semibold tracking-[0.3em] text-berry uppercase">You&apos;re invited</p>
            <CardArt design={preview.design} className="mx-auto mt-4 h-36 w-36 rounded-2xl shadow-md ring-2 ring-gold/40" />
            <p className="mt-4 font-display text-2xl leading-snug text-pine">
              {preview.greeting.trim() || "Your greeting"}
            </p>
            <div className="mt-4 rounded-xl bg-parchment px-3 py-2.5">
              <p className="text-[10px] font-semibold tracking-[0.2em] text-berry uppercase">When</p>
              <p className="mt-0.5 font-display text-lg text-pine">
                {preview.party_date ? (
                  <WhenText date={preview.party_date} time={preview.party_time || null} />
                ) : (
                  <span className="text-muted">Pick a date</span>
                )}
              </p>
            </div>
            <p className="mt-3 text-sm whitespace-pre-wrap text-muted">
              {preview.party_address.trim() || "Party address"}
            </p>
          </div>
        </div>
      </aside>
    </form>
  );
}
