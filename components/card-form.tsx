"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { updateCard } from "@/app/cards/[id]/actions";
import { createCard } from "@/app/cards/actions";
import { CardArt } from "@/components/card-art";
import { ContactPicker } from "@/components/contact-picker";
import { Icon, type IconName } from "@/components/icons";
import { TimezoneSelect } from "@/components/timezone-select";
import { WhenText } from "@/components/when-text";
import { defaultCardForm, type CardFormValues } from "@/lib/form-state";
import { CURRENCIES, grabBagLine } from "@/lib/gift";
import { DESIGN_LABELS } from "@/lib/rsvp";
import type { CardDesign, DeliveryStyle, GiftDelivery, GiftMode } from "@/lib/types";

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
const GIFT_MODES: { value: GiftMode; title: string; hint: string; icon: IconName }[] = [
  { value: "none", title: "None", hint: "No gifts this year.", icon: "x" },
  { value: "grab_bag", title: "Grab bag", hint: "Everyone brings one wrapped gift.", icon: "gift" },
  { value: "secret_santa", title: "Secret Santa", hint: "Guests opt in, you draw names.", icon: "shuffle" },
];

const OPENS_OPTIONS = [
  { value: "0", label: "At the start time" },
  { value: "15", label: "15 minutes before" },
  { value: "30", label: "30 minutes before" },
  { value: "60", label: "1 hour before" },
  { value: "120", label: "2 hours before" },
];

/** A big on/off tile for one way of gathering. */
function FormatToggle({
  name,
  checked,
  onChange,
  icon,
  title,
  hint,
  children,
}: {
  name: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  icon: IconName;
  title: string;
  hint: string;
  children?: React.ReactNode;
}) {
  return (
    <div
      className={`rounded-2xl border-2 p-4 transition ${
        checked ? "border-pine bg-white shadow-card" : "border-line/70 bg-cream-50"
      }`}
    >
      <label className="flex cursor-pointer items-start gap-3">
        <span className="relative mt-0.5 inline-flex shrink-0">
          <input
            type="checkbox"
            name={name}
            checked={checked}
            onChange={(event) => onChange(event.target.checked)}
            className="peer sr-only"
          />
          <span className="h-6 w-11 rounded-full bg-line/70 transition peer-checked:bg-pine peer-focus-visible:ring-4 peer-focus-visible:ring-gold/40" />
          <span className="absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition peer-checked:translate-x-5" />
        </span>
        <span className="min-w-0">
          <span className="flex items-center gap-2 text-sm font-semibold">
            <Icon name={icon} className="h-4 w-4 text-berry" />
            {title}
          </span>
          <span className="mt-1 block text-xs leading-relaxed text-muted">{hint}</span>
        </span>
      </label>
      {children && <div className={checked ? "mt-4" : "hidden"}>{children}</div>}
    </div>
  );
}

type FormContact = { id: string; name: string; email: string | null; phone: string | null };

type Preview = {
  design: CardDesign;
  greeting: string;
  party_date: string;
  party_time: string;
  party_address: string;
  gift_mode: GiftMode;
  gift_budget: string;
  gift_currency: string;
};

function Section({
  title,
  step,
  hint,
  children,
}: {
  title: string;
  step: number;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="surface p-6">
      <h2 className="flex items-center gap-3 font-display text-xl font-semibold">
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-pine text-xs font-semibold text-gold-300">
          {step}
        </span>
        {title}
      </h2>
      {hint && <p className="mt-1.5 pl-10 text-sm text-muted">{hint}</p>}
      <div className="mt-5 space-y-5">{children}</div>
    </section>
  );
}

function OptionCard({
  name,
  value,
  checked,
  onSelect,
  disabled,
  children,
}: {
  name: string;
  value: string;
  checked: boolean;
  onSelect?: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className={disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"}>
      <input
        type="radio"
        name={name}
        value={value}
        defaultChecked={checked}
        onChange={onSelect}
        disabled={disabled}
        className="peer sr-only"
      />
      <span className="block h-full rounded-2xl border-2 border-line/70 bg-cream-50 p-4 text-sm transition peer-checked:border-berry peer-checked:bg-white peer-checked:shadow-card peer-focus-visible:ring-4 peer-focus-visible:ring-gold/40">
        {children}
      </span>
    </label>
  );
}

export function CardForm({
  contacts = [],
  mode = "create",
  cardId,
  initialValues,
  giftLocked = false,
}: {
  contacts?: FormContact[];
  mode?: "create" | "edit";
  cardId?: string;
  initialValues?: CardFormValues;
  /** Secret Santa draw is locked: the gift mode cannot change. */
  giftLocked?: boolean;
}) {
  const [state, formAction, pending] = useActionState(mode === "edit" ? updateCard : createCard, {
    error: null,
    values: initialValues ?? defaultCardForm.values,
  });
  const v = state.values;
  const [giftMode, setGiftMode] = useState<GiftMode>(v.gift_mode);
  const [ssDelivery, setSsDelivery] = useState<GiftDelivery>(v.ss_delivery);
  const [inPerson, setInPerson] = useState(v.in_person);
  const [virtual, setVirtual] = useState(v.live_room_enabled);
  const [preview, setPreview] = useState<Preview>({
    design: v.design,
    greeting: v.greeting,
    party_date: v.party_date,
    party_time: v.party_time,
    party_address: v.party_address,
    gift_mode: v.gift_mode,
    gift_budget: v.gift_budget,
    gift_currency: v.gift_currency,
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
      gift_mode: (read("gift_mode") || giftMode) as GiftMode,
      gift_budget: read("gift_budget"),
      gift_currency: read("gift_currency") || "USD",
    });
  }

  const cancelHref = mode === "edit" && cardId ? `/cards/${cardId}` : "/cards";

  return (
    <form action={formAction} onChange={onFormChange} className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
      {cardId && <input type="hidden" name="card_id" value={cardId} />}
      {giftLocked && <input type="hidden" name="gift_mode" value={giftMode} />}
      <div className="min-w-0 space-y-6">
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
                  <input type="radio" name="design" value={design} defaultChecked={v.design === design} className="peer sr-only" />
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
                <OptionCard key={option.value} name="delivery_style" value={option.value} checked={v.delivery_style === option.value}>
                  <span className="flex items-center gap-2 font-semibold">
                    <Icon name={option.value === "animated_envelope" ? "envelope" : "eye"} className="h-4 w-4 text-berry" />
                    {option.title}
                  </span>
                  <span className="mt-1 block text-xs leading-relaxed text-muted">{option.hint}</span>
                </OptionCard>
              ))}
            </div>
          </fieldset>

          <label className="field-label">
            Greeting
            <textarea name="greeting" required rows={2} maxLength={500} defaultValue={v.greeting} className="input" />
          </label>
        </Section>

        <Section step={2} title="When and where" hint="Invite the people you love, near and far.">
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="field-label">
              Date
              <input name="party_date" type="date" required defaultValue={v.party_date} className="input" />
            </label>
            <label className="field-label">
              Starts <span className="font-normal text-muted">(optional)</span>
              <input name="party_time" type="time" defaultValue={v.party_time} className="input" />
            </label>
            <label className="field-label">
              Ends <span className="font-normal text-muted">(optional)</span>
              <input name="party_end_time" type="time" defaultValue={v.party_end_time} className="input" />
            </label>
          </div>
          <label className="field-label">
            Time zone
            <TimezoneSelect defaultValue={v.timezone} />
          </label>
          <fieldset>
            <legend className="field-label">How will everyone gather?</legend>
            <p className="mt-0.5 text-xs text-muted">Pick one or both. Guests choose how they&apos;ll join when they RSVP.</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <FormatToggle
                name="in_person"
                checked={inPerson}
                onChange={setInPerson}
                icon="pin"
                title="In person"
                hint="At your home or a venue."
              >
                <label className="field-label">
                  Address
                  <textarea
                    name="party_address"
                    required={inPerson}
                    rows={2}
                    maxLength={300}
                    defaultValue={v.party_address}
                    className="input"
                    placeholder={"12 Holly Lane\nMaplewood, NJ"}
                  />
                </label>
              </FormatToggle>
              <FormatToggle
                name="live_room_enabled"
                checked={virtual}
                onChange={setVirtual}
                icon="video"
                title="Add a virtual gathering"
                hint="A private video room for family who can't be there. It closes when the party ends."
              >
                <label className="field-label">
                  Room opens
                  <select name="virtual_opens_minutes" defaultValue={v.virtual_opens_minutes} className="input">
                    {OPENS_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                  <span className="mt-1 block text-xs font-normal text-muted">You can open it as the host any time.</span>
                </label>
              </FormatToggle>
            </div>
            {!inPerson && !virtual && (
              <p role="alert" className="mt-3 rounded-xl bg-berry/10 px-4 py-2.5 text-sm text-berry">
                Turn on in person, a virtual gathering, or both.
              </p>
            )}
            {!virtual && <input type="hidden" name="virtual_opens_minutes" value={v.virtual_opens_minutes} />}
          </fieldset>
          <label className="field-label">
            Special instructions <span className="font-normal text-muted">(optional, e.g. parking or what to bring)</span>
            <textarea name="special_instructions" rows={2} maxLength={1000} defaultValue={v.special_instructions} className="input" />
          </label>
        </Section>

        <Section step={3} title="Gift exchange" hint="Shown on every invitation. You can change this until names are locked.">
          <div className="grid gap-3 sm:grid-cols-3">
            {GIFT_MODES.map((option) => (
              <OptionCard
                key={option.value}
                name={giftLocked ? "gift_mode_locked" : "gift_mode"}
                value={option.value}
                checked={v.gift_mode === option.value}
                onSelect={() => setGiftMode(option.value)}
                disabled={giftLocked && option.value !== giftMode}
              >
                <span className="flex items-center gap-2 font-semibold">
                  <Icon name={option.icon} className="h-4 w-4 text-berry" />
                  {option.title}
                </span>
                <span className="mt-1 block text-xs leading-relaxed text-muted">{option.hint}</span>
              </OptionCard>
            ))}
          </div>
          {giftLocked && (
            <p className="flex items-center gap-2 rounded-xl bg-parchment/70 px-4 py-2.5 text-sm text-muted">
              <Icon name="lock" className="h-4 w-4 text-berry" />
              Names are locked, so the gift exchange type can&apos;t change. Reset the draw on the card page to change it.
            </p>
          )}

          {giftMode !== "none" && (
            <div className="grid gap-4 sm:grid-cols-[12rem_minmax(0,1fr)]">
              <label className="field-label">
                {giftMode === "secret_santa" ? "Budget limit" : "Budget"}
                <span className="mt-1 flex overflow-hidden rounded-xl border border-line/80 bg-white focus-within:border-pine focus-within:ring-4 focus-within:ring-pine/10">
                  <select
                    name="gift_currency"
                    defaultValue={v.gift_currency}
                    aria-label="Currency"
                    className="border-r border-line/70 bg-cream-50 px-2 text-sm outline-none"
                  >
                    {CURRENCIES.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                  <input
                    name="gift_budget"
                    inputMode="decimal"
                    placeholder="25"
                    defaultValue={v.gift_budget}
                    required={giftMode === "secret_santa"}
                    className="w-full min-w-0 px-3 py-2.5 outline-none"
                  />
                </span>
              </label>
              <label className="field-label">
                Theme or note <span className="font-normal text-muted">(optional)</span>
                <input
                  name="gift_note"
                  maxLength={300}
                  defaultValue={v.gift_note}
                  placeholder={giftMode === "grab_bag" ? "Cozy things: mugs, socks, cocoa" : "Handmade gifts welcome"}
                  className="input"
                />
              </label>
            </div>
          )}

          {giftMode === "secret_santa" && (
            <div className="space-y-4 rounded-2xl border border-line/60 bg-cream-50/70 p-4">
              <p className="text-sm font-semibold">How should guests get their match?</p>
              <div className="grid gap-3 sm:grid-cols-2">
                <OptionCard name="ss_delivery" value="manual" checked={v.ss_delivery === "manual"} onSelect={() => setSsDelivery("manual")}>
                  <span className="flex items-center gap-2 font-semibold">
                    <Icon name="link" className="h-4 w-4 text-berry" />
                    On their invitation
                  </span>
                  <span className="mt-1 block text-xs leading-relaxed text-muted">
                    Each guest reveals their match on their invite. You share the links as usual.
                  </span>
                </OptionCard>
                <OptionCard name="ss_delivery" value="automatic" checked={v.ss_delivery === "automatic"} onSelect={() => setSsDelivery("automatic")}>
                  <span className="flex items-center gap-2 font-semibold">
                    <Icon name="send" className="h-4 w-4 text-berry" />
                    Email and text them
                  </span>
                  <span className="mt-1 block text-xs leading-relaxed text-muted">
                    We send each guest a link to their reveal, plus a reminder 3 days before.
                  </span>
                </OptionCard>
              </div>
              {ssDelivery === "automatic" ? (
                <label className="field-label">
                  Send matches
                  <span className="mt-1 flex items-center gap-2 text-sm font-normal">
                    <input
                      name="ss_send_days_before"
                      type="number"
                      min={1}
                      max={60}
                      defaultValue={v.ss_send_days_before}
                      className="input mt-0 w-20 text-center"
                    />
                    days before the party
                  </span>
                  <span className="mt-1 block text-xs font-normal text-muted">
                    Sent once names are locked, to each participant&apos;s saved email and phone.
                  </span>
                </label>
              ) : (
                <input type="hidden" name="ss_send_days_before" value={v.ss_send_days_before} />
              )}
            </div>
          )}
        </Section>

        {mode === "create" && (
          <Section step={4} title="Guests">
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
        )}

        {state.error && (
          <p role="alert" className="rounded-xl bg-berry/10 px-4 py-3 text-sm text-berry">
            {state.error}
          </p>
        )}

        <div className="flex items-center gap-3">
          <button type="submit" disabled={pending} className="btn btn-primary btn-lg">
            {pending ? (mode === "edit" ? "Saving…" : "Creating…") : mode === "edit" ? "Save changes" : "Create card"}
          </button>
          <Link href={cancelHref} className="btn btn-outline btn-lg">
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
            <p className="mt-4 font-display text-2xl leading-snug text-pine">{preview.greeting.trim() || "Your greeting"}</p>
            <div className="mt-4 rounded-xl bg-pine px-3 py-2.5 text-cream">
              <p className="text-[10px] font-semibold tracking-[0.2em] text-gold-300 uppercase">When</p>
              <p className="mt-0.5 font-display text-lg">
                {preview.party_date ? (
                  <WhenText date={preview.party_date} time={preview.party_time || null} />
                ) : (
                  <span className="text-cream/60">Pick a date</span>
                )}
              </p>
            </div>
            {inPerson && (
              <p className="mt-3 text-sm whitespace-pre-wrap text-muted">{preview.party_address.trim() || "Party address"}</p>
            )}
            {virtual && (
              <p className="mt-3 flex items-center justify-center gap-2 rounded-xl bg-frost/10 px-3 py-2 text-xs font-medium text-frost">
                <Icon name="video" className="h-3.5 w-3.5" />
                {inPerson ? "Join in person or virtually" : "A virtual gathering"}
              </p>
            )}
            {giftMode !== "none" && (
              <p className="mt-3 flex items-center justify-center gap-2 rounded-xl bg-parchment/80 px-3 py-2 text-xs font-medium text-pine">
                <Icon name={giftMode === "secret_santa" ? "shuffle" : "gift"} className="h-3.5 w-3.5 text-berry" />
                {giftMode === "secret_santa" ? "Secret Santa" : grabBagLine(preview.gift_budget, preview.gift_currency)}
              </p>
            )}
          </div>
        </div>
      </aside>
    </form>
  );
}
