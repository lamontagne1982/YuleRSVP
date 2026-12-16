"use client";

import { ShowMeHow } from "@/components/show-me-how";
import { WelcomeControl } from "@/components/welcome-control";
import { RichNoteField } from "@/components/rich-toolbar";
import Link from "next/link";
import { startTransition, useActionState, useState } from "react";
import { updateCard } from "@/app/cards/[id]/actions";
import { createCard } from "@/app/cards/actions";
import { CardArt } from "@/components/card-art";
import { ContactPicker, type QuickGroup } from "@/components/contact-picker";
import { QuickStartRow } from "@/components/quick-starts";
import { Icon, type IconName } from "@/components/icons";
import { RoomOpensControl } from "@/components/room-opens-control";
import type { Moment } from "@/lib/moments";
import { TimezoneSelect } from "@/components/timezone-select";
import { InviteTypesEditor } from "@/components/invite-types-editor";
import { GiftV2Settings } from "@/components/gift-v2-settings";
import { giftName, longDay } from "@/lib/gift-v2";
import { JOIN_KEYS, joinHintFor, joinLabelFor } from "@/lib/joining";
import { OpeningEffect, playOpeningSound } from "@/components/opening-effect";
import { WhenText } from "@/components/when-text";
import { defaultCardForm, type CardFormValues, type InviteTypeDraft } from "@/lib/form-state";
import { CURRENCIES, grabBagLine } from "@/lib/gift";
import { defaultTypeFor, effective, type CardOffers } from "@/lib/invite-types";
import { OccasionPicker } from "@/components/occasion-picker";
import {
  INTENSITIES,
  categoryOf,
  designsFor,
  effectsFor,
  exchangeAllowed,
  honoreeAgeAsked,
  honoreeAsk,
  honoreeFirstName,
  honoreeGiftsOn,
  honoreeLine,
  type CategoryId,
  type EffectId,
  type EffectIntensity,
} from "@/lib/occasions";
import type { DeliveryStyle, GiftDelivery } from "@/lib/types";

const EFFECT_ICONS: Record<EffectId, IconName> = {
  snow: "sparkle",
  sparkles: "star",
  confetti: "sparkle",
  gold_dust: "sparkle",
  petals: "heart",
  balloons: "smile",
  none: "x",
};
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
  hideSwitch = false,
}: {
  name: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  icon: IconName;
  title: string;
  hint: string;
  children?: React.ReactNode;
  /** v6.11: the party format chooser decides; this just holds the details. */
  hideSwitch?: boolean;
}) {
  if (hideSwitch) {
    return (
      <>
        {checked && <input type="hidden" name={name} value="on" />}
        {checked && children && (
          <div className="rounded-2xl border border-line/70 bg-white p-4">
            <p className="mb-3 flex items-center gap-2 text-sm font-semibold">
              <Icon name={icon} className="h-4 w-4 text-berry" />
              {title}
            </p>
            {children}
          </div>
        )}
      </>
    );
  }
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

type FormContact = { id: string; name: string; email: string | null; phone: string | null };

function Seg<T extends string>({
  name,
  value,
  options,
  onChange,
  label,
}: {
  name: string;
  value: T;
  options: { id: T; label: string }[];
  onChange: (next: T) => void;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex rounded-xl bg-cream-50 p-1 ring-1 ring-line/60">
      {options.map((o) => (
        <label key={o.id} className="cursor-pointer">
          <input type="radio" name={name} value={o.id} checked={value === o.id} onChange={() => onChange(o.id)} className="peer sr-only" />
          <span className="block rounded-lg px-3 py-1.5 text-xs font-semibold text-muted transition peer-checked:bg-white peer-checked:text-pine peer-checked:shadow-sm peer-focus-visible:ring-2 peer-focus-visible:ring-gold/50">
            {o.label}
          </span>
        </label>
      ))}
    </div>
  );
}

export function CardForm({
  contacts = [],
  mode = "create",
  cardId,
  initialValues,
  giftLocked = false,
  guestCounts,
  giftV2 = false,
  giftDrawn = false,
  joining = false,
  morningReady = false,
  welcomeReady = false,
  opensMoments = null,
  quickStart = null,
  groups = [],
}: {
  contacts?: FormContact[];
  mode?: "create" | "edit";
  cardId?: string;
  initialValues?: CardFormValues;
  /** Secret Santa draw is locked: Secret Santa can't be switched off. */
  giftLocked?: boolean;
  /** Guests per invite type id (edit mode). */
  guestCounts?: Record<string, number>;
  /** v6.6: GIFT_V2 is on, so show the join-by date and the other gift settings. */
  giftV2?: boolean;
  /** v6.6: names are already drawn (the join-by date can't change). */
  giftDrawn?: boolean;
  /** v6.6: the card uses In person / Online / Either instead of custom invite types. */
  joining?: boolean;
  /** v6.7: migration 010 ran, so the party-morning email switch can be saved. */
  morningReady?: boolean;
  /** v6.16 (016 ran): the welcome line can be saved. */
  welcomeReady?: boolean;
  /** v6.16 (016 ran): the card's moments, so the room can open before one of them. Null = start only. */
  opensMoments?: Moment[] | null;
  /** v6.7: the quick start this New card form was filled from (null = none picked). */
  quickStart?: string | null;
  /** v6.7: quick-add chips on the Guests step. */
  groups?: QuickGroup[];
}) {
  const [state, formAction, pending] = useActionState(mode === "edit" ? updateCard : createCard, {
    error: null,
    values: initialValues ?? defaultCardForm.values,
  });
  const v = state.values;
  const [category, setCategory] = useState<CategoryId>(v.category);
  const [design, setDesign] = useState<string>(v.design);
  const [title, setTitle] = useState(v.title);
  const [greeting, setGreeting] = useState(v.greeting);
  const [honoreeName, setHonoreeName] = useState(v.honoree_name);
  const [honoreeAge, setHonoreeAge] = useState(v.honoree_age);
  const [effect, setEffect] = useState<EffectId>(v.effect);
  const [intensity, setIntensity] = useState<EffectIntensity>(v.effect_intensity);
  const [sound, setSound] = useState(v.effect_sound);
  const [playKey, setPlayKey] = useState(0);
  const [grabBag, setGrabBag] = useState(v.gift_grab_bag);
  // v6.22: gifts for the guest of honor (honoree kinds: on by default; Birthday: off by default).
  const [honoreeGifts, setHonoreeGifts] = useState(v.honoree_gifts ?? honoreeGiftsOn(v.category, null));
  // v6.22: who's bringing what, offered on a new card of a kind with no gifts by default (checked for a Gathering).
  const [bringList, setBringList] = useState(v.bring_list ?? true);
  const [secretSanta, setSecretSanta] = useState(v.gift_secret_santa || giftLocked);
  const [ssDelivery, setSsDelivery] = useState<GiftDelivery>(v.ss_delivery);
  const [inPerson, setInPerson] = useState(v.in_person);
  const [virtual, setVirtual] = useState(v.live_room_enabled);
  const [types, setTypes] = useState<InviteTypeDraft[]>(() =>
    v.invite_types.length ? v.invite_types : [defaultTypeFor(v.in_person, v.live_room_enabled)],
  );
  const [previewType, setPreviewType] = useState(0);
  const [newGuestType, setNewGuestType] = useState(v.new_guest_type);
  const [details, setDetails] = useState({
    party_date: v.party_date,
    reply_by: v.reply_by ?? "",
    party_time: v.party_time,
    party_address: v.party_address,
    gift_budget: v.gift_budget,
    gift_currency: v.gift_currency,
  });

  const cat = categoryOf(category);
  const designs = designsFor(category);
  const offers: CardOffers = { in_person: inPerson, virtual, grab_bag: grabBag, secret_santa: secretSanta };
  const giftOn = grabBag || secretSanta;
  const shownType = types[Math.min(previewType, types.length - 1)] ?? types[0];
  const shown = shownType ? effective(shownType, offers) : { in_person: inPerson, virtual, sees_address: inPerson, grab_bag: grabBag, secret_santa: secretSanta };

  function chooseCategory(next: CategoryId) {
    if (next === category) return;
    const prev = categoryOf(category);
    const nc = categoryOf(next);
    // Swap in the new occasion's wording only where the host hasn't typed their own.
    if (!title.trim() || title === prev.defaultTitle) setTitle(nc.defaultTitle);
    if (!greeting.trim() || greeting === prev.defaultGreeting) setGreeting(nc.defaultGreeting);
    if (effect === prev.defaultEffect || !effectsFor(next).some((e) => e.id === effect)) setEffect(nc.defaultEffect);
    // v6.22: gift ideas for the guest of honor follow the kind's default until the host changes them.
    if (honoreeGifts === honoreeGiftsOn(prev.id, null)) setHonoreeGifts(honoreeGiftsOn(next, null));
    if (!designsFor(next).some((d) => d.id === design)) setDesign(designsFor(next)[0].id);
    // v6.22: guest-of-honor kinds and Celebration of Life have no gift exchange or grab bag.
    if (!exchangeAllowed(next) && !giftLocked) {
      setGrabBag(false);
      setSecretSanta(false);
    }
    setCategory(next);
  }

  /** Keep a single untouched default type in step with the card's formats. */
  function setFormats(nextInPerson: boolean, nextVirtual: boolean) {
    setInPerson(nextInPerson);
    setVirtual(nextVirtual);
    if (types.length === 1 && !types[0].id) {
      const was = defaultTypeFor(inPerson, virtual);
      const t = types[0];
      const untouched =
        t.name === was.name && t.can_attend_in_person === was.can_attend_in_person && t.can_join_virtually === was.can_join_virtually && !t.guest_note;
      if (untouched) setTypes([defaultTypeFor(nextInPerson, nextVirtual)]);
    }
  }

  function onFormChange(event: React.FormEvent<HTMLFormElement>) {
    const data = new FormData(event.currentTarget);
    const read = (key: string) => {
      const value = data.get(key);
      return typeof value === "string" ? value : "";
    };
    setDetails({
      party_date: read("party_date"),
      reply_by: read("reply_by"),
      party_time: read("party_time"),
      party_address: read("party_address"),
      gift_budget: read("gift_budget"),
      gift_currency: read("gift_currency") || "USD",
    });
  }

  /**
   * v6.9: submit through the action ourselves. A plain <form action> makes React reset the
   * form after every attempt, which un-ticks controlled switches (Secret Santa, grab bag,
   * in person / online) and clears typed values when the server sends back an error, so the
   * next save quietly dropped those settings.
   */
  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLElement | null;
    const data = new FormData(event.currentTarget, submitter && submitter.getAttribute("name") ? submitter : undefined);
    startTransition(() => formAction(data));
  }

  function preview() {
    setPlayKey((k) => k + 1);
    if (sound) playOpeningSound(effect);
  }

  const cancelHref = mode === "edit" && cardId ? `/cards/${cardId}` : "/cards";
  const ageNum = /^\d{1,3}$/.test(honoreeAge) ? Number(honoreeAge) : null;
  const honoree = honoreeLine(category, honoreeName, ageNum);
  const honoreeFirst = honoreeFirstName(honoreeName);
  let step = 0;

  return (
    <form action={formAction} onSubmit={onSubmit} onChange={onFormChange} className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
      {cardId && <input type="hidden" name="card_id" value={cardId} />}
      <input type="hidden" name="category" value={category} />
      <input type="hidden" name="invite_types" value={JSON.stringify(types)} />
      {joining && <input type="hidden" name="joining" value="1" />}
      {giftLocked && <input type="hidden" name="gift_secret_santa" value="on" />}
      {v.quick_start && <input type="hidden" name="quick_start" value={v.quick_start} />}
      <input type="hidden" name="v622" value="1" />
      <div className="min-w-0 space-y-6">
        {mode === "create" && <QuickStartRow active={quickStart} category={category} />}
        <Section step={++step} title="Occasion and design">
          <OccasionPicker category={category} onChoose={chooseCategory} />

          {cat.honoree && (
            <div className={honoreeAgeAsked(category) ? "grid gap-4 sm:grid-cols-[minmax(0,1fr)_8rem]" : "grid gap-4"}>
              <label className="field-label">
                {honoreeAsk(category)}
                <input
                  name="honoree_name"
                  value={honoreeName}
                  onChange={(e) => setHonoreeName(e.target.value)}
                  maxLength={60}
                  placeholder={cat.honoreePlaceholder ?? "Maya"}
                  className="input"
                  data-testid="honoree-name"
                />
              </label>
              {honoreeAgeAsked(category) && (
              <label className="field-label">
                Turning <span className="font-normal text-muted">(optional)</span>
                <input
                  name="honoree_age"
                  value={honoreeAge}
                  onChange={(e) => setHonoreeAge(e.target.value.replace(/\D/g, "").slice(0, 3))}
                  inputMode="numeric"
                  placeholder="7"
                  className="input"
                />
              </label>
              )}
            </div>
          )}

          <fieldset>
            <legend className="field-label">Design</legend>
            <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {designs.map((d) => (
                <label key={d.id} className="cursor-pointer">
                  <input
                    type="radio"
                    name="design"
                    value={d.id}
                    checked={design === d.id}
                    onChange={() => setDesign(d.id)}
                    className="peer sr-only"
                  />
                  <span className="flex flex-col items-center gap-2 rounded-2xl border-2 border-line/70 bg-cream-50 p-2.5 text-center text-xs font-semibold transition peer-checked:border-berry peer-checked:bg-white peer-checked:shadow-card peer-focus-visible:ring-4 peer-focus-visible:ring-gold/40">
                    <CardArt design={d.id} age={ageNum} name={honoreeName || null} className="aspect-square w-full rounded-xl" />
                    {d.label}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <label className="field-label">
            Title <span className="font-normal text-muted">(shown small above the card)</span>
            <input name="title" required maxLength={120} value={title} onChange={(e) => setTitle(e.target.value)} className="input" />
          </label>
          <label className="field-label">
            Greeting
            <textarea
              name="greeting"
              required
              rows={2}
              maxLength={500}
              value={greeting}
              onChange={(e) => setGreeting(e.target.value)}
              className="input"
            />
          </label>
        </Section>

        <Section step={++step} title="The opening" hint="What guests see the moment they open their link.">
          <fieldset>
            <legend className="field-label">Presentation</legend>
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
          <fieldset>
            <legend className="field-label">Opening effect</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {effectsFor(category).map((e) => (
                <label key={e.id} className="cursor-pointer">
                  <input
                    type="radio"
                    name="effect"
                    value={e.id}
                    checked={effect === e.id}
                    onChange={() => setEffect(e.id)}
                    className="peer sr-only"
                  />
                  <span className="flex items-center gap-1.5 rounded-full border border-line/70 bg-cream-50 px-3.5 py-2 text-sm font-semibold text-pine transition peer-checked:border-pine peer-checked:bg-pine peer-checked:text-cream peer-focus-visible:ring-4 peer-focus-visible:ring-gold/40">
                    <Icon name={EFFECT_ICONS[e.id]} className="h-3.5 w-3.5" />
                    {e.label}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
          {effect !== "none" && (
            <div className="flex flex-wrap items-center gap-4">
              <Seg name="effect_intensity" value={intensity} options={INTENSITIES} onChange={setIntensity} label="Intensity" />
              <label className="flex cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  name="effect_sound"
                  checked={sound}
                  onChange={(e) => setSound(e.target.checked)}
                  className="h-4 w-4 accent-[var(--color-pine)]"
                />
                <Icon name="volume" className="h-4 w-4 text-berry" />
                Soft chime when it opens
              </label>
              <button type="button" onClick={preview} className="btn btn-sm btn-outline">
                <Icon name="play" className="h-3.5 w-3.5" />
                Preview opening
              </button>
            </div>
          )}
          {effect === "none" && <input type="hidden" name="effect_intensity" value={intensity} />}
          <p className="text-xs text-muted">
            Sound is off unless you turn it on, and only plays after the guest taps. Guests who prefer reduced motion see a still card.
          </p>
        </Section>

        <span id="when" className="block scroll-mt-24" aria-hidden="true" />
        <Section step={++step} title="When and where" hint="Invite the people you love, near and far.">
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
          <label className="field-label max-w-xs">
            Reply by <span className="font-normal text-muted">(optional)</span>
            <input
              name="reply_by"
              type="date"
              defaultValue={v.reply_by ?? ""}
              max={details.party_date || undefined}
              data-testid="reply-by"
              className="input"
            />
            <span className="mt-1 block text-xs font-normal text-muted">
              {details.reply_by && details.party_date && details.reply_by < details.party_date
                ? `Replies${secretSanta ? " and joining the gift exchange" : ""} close after ${longDay(details.reply_by)}.`
                : `Leave empty and replies${secretSanta ? " (and joining the gift exchange)" : ""} stay open until the party.`}
            </span>
          </label>
          <label className="field-label">
            Time zone
            <TimezoneSelect defaultValue={v.timezone} />
            <span className="mt-1 block text-xs font-normal text-muted">Guests in other time zones also see the time in their own.</span>
          </label>
          <fieldset>
            <legend className="field-label flex w-full items-center justify-between gap-2">
              What kind of party?
              <ShowMeHow part="online-cooking-party" />
            </legend>
            {/* v6.21: the kind of party, saved with the card (migration 018). */}
            <input type="hidden" name="party_kind" value={inPerson ? "gathering" : "online"} />
            <div className="mt-2 grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="Party format" data-testid="party-format">
              {([
                { id: "hybrid", label: "A Gathering: in person, with drop-in by video or phone", hint: "Guests come over. Family who can't be there drop in by video or phone to say hi.", icon: "pin" as IconName, on: inPerson && virtual },
                { id: "online", label: "An Online Party", hint: "Everyone joins by video at one start time. Great for a cooking party.", icon: "video" as IconName, on: !inPerson && virtual },
              ]).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  role="radio"
                  aria-checked={f.on}
                  data-format={f.id}
                  onClick={() => (f.id === "hybrid" ? setFormats(true, true) : setFormats(false, true))}
                  className={`flex items-start gap-3 rounded-2xl border-2 p-4 text-left transition ${f.on ? "border-pine bg-white shadow-card" : "border-line/70 bg-cream-50 hover:border-pine/40"}`}
                >
                  <span className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${f.on ? "bg-pine text-cream" : "bg-parchment text-berry"}`}>
                    <Icon name={f.icon} className="h-4 w-4" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-pine">{f.label}</span>
                    <span className="mt-0.5 block text-xs leading-relaxed text-muted">{f.hint}</span>
                  </span>
                </button>
              ))}
            </div>
            <p className="mt-2 text-xs text-muted">
              {inPerson && !virtual ? (
                <>
                  In person only, no video call.{" "}
                  <button type="button" className="font-semibold text-berry hover:underline" onClick={() => setFormats(true, true)}>
                    Add the call back
                  </button>
                </>
              ) : (
                <button type="button" className="font-semibold text-muted hover:text-berry hover:underline" onClick={() => setFormats(true, false)} data-format="in_person_only">
                  No video call? In person only
                </button>
              )}
            </p>
            <div className="mt-3 grid gap-3">
              <FormatToggle
                hideSwitch
                name="in_person"
                checked={inPerson}
                onChange={(next) => setFormats(next, virtual)}
                icon="pin"
                title="Where"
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
                  <span className="mt-1 flex items-center gap-1.5 text-xs font-normal text-muted">
                    <Icon name="lock" className="h-3 w-3" />
                    Only sent to guests who come in person. Guests who drop in by video or phone never receive it.
                  </span>
                </label>
              </FormatToggle>
              <FormatToggle
                hideSwitch
                name="live_room_enabled"
                checked={virtual}
                onChange={(next) => setFormats(inPerson, next)}
                icon="video"
                title={inPerson ? "The video call" : "The video party"}
                hint="A cozy private video room for family who can't be there. It closes when the party ends."
              >
                {opensMoments ? (
                  <div className="field-label" data-testid="form-room-opens">
                    Room opens
                    <input type="hidden" name="opens_v616" value="1" />
                    <div className="mt-1">
                      <RoomOpensControl
                        name="virtual_opens_minutes"
                        lead={Number(v.virtual_opens_minutes) || 0}
                        anchor={v.virtual_opens_anchor || null}
                        moments={opensMoments}
                        startTime={v.party_time || null}
                      />
                    </div>
                  </div>
                ) : (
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
                )}
                {morningReady && (
                  <>
                    <input type="hidden" name="morning_v67" value="1" />
                    <label className="mt-3 flex cursor-pointer items-start gap-3">
                      <input type="checkbox" name="party_morning_email" defaultChecked={v.party_morning_email !== false} className="mt-1 h-5 w-5 shrink-0 accent-pine" />
                      <span>
                        <span className="block text-sm font-semibold">Email online guests the morning of the party</span>
                        <span className="block text-xs text-muted">
                          One short email with the room time and a Join the room button, to guests joining online and anyone who hasn&rsquo;t replied. Never by text.
                        </span>
                      </span>
                    </label>
                  </>
                )}
              </FormatToggle>
            </div>
            {!inPerson && !virtual && (
              <p role="alert" className="mt-3 rounded-xl bg-berry/10 px-4 py-2.5 text-sm text-berry">
                Choose a Gathering or an Online Party.
              </p>
            )}
            {!virtual && <input type="hidden" name="virtual_opens_minutes" value={v.virtual_opens_minutes} />}
            {!virtual && opensMoments && (
              <>
                <input type="hidden" name="opens_v616" value="1" />
                <input type="hidden" name="virtual_opens_anchor" value={v.virtual_opens_anchor ?? ""} />
              </>
            )}
          </fieldset>
          <div className="field-label">
            <span>
              Special instructions <span className="font-normal text-muted">(optional, shown to every guest)</span>
            </span>
            <RichNoteField
              name="special_instructions"
              rows={3}
              maxLength={1000}
              defaultValue={v.special_instructions}
              format={v.message_format === "basic" ? "basic" : "plain"}
              placeholder={inPerson ? "Dress cozy! Bring a dish to share." : "Grab a mug of cocoa and join us."}
            />
            <span className="mt-1 block text-xs font-normal text-muted">
              {joining
                ? "Directions or parking for in-person guests? Put them in the note for in-person guests below."
                : "Directions or parking for in-person guests? Put them in the in-person invite type\u2019s note instead."}
            </span>
          </div>
          {welcomeReady && <WelcomeControl on={v.welcome_on === true} text={v.welcome_text ?? ""} />}
        </Section>

        {cat.giftSetup === "none" ? (
          <>
            {/* v6.22: Celebration of Life has no gift features at all. */}
            <input type="hidden" name="ss_delivery" value={ssDelivery} />
            <input type="hidden" name="ss_send_days_before" value={v.ss_send_days_before} />
          </>
        ) : (
        <Section
          step={++step}
          title={
            cat.giftSetup === "honoree"
              ? honoreeFirst
                ? "Gifts for " + honoreeFirst
                : "Gifts for the guest of honor"
              : cat.giftSetup === "potluck"
                ? "Who's bringing what"
                : "Gift exchange"
          }
          hint={cat.giftSetup !== "exchange" || joining ? "Optional." : "Optional. Choose which invite types take part in the next step."}
        >
          {cat.giftSetup === "honoree" && (
            <div data-testid="honoree-gifts-setting">
              <FormatToggle
                name="honoree_gifts"
                checked={honoreeGifts}
                onChange={setHonoreeGifts}
                icon="gift"
                title="Show gift ideas"
                hint={
                  "Guests see gift ideas for " +
                  (honoreeFirst || "the guest of honor") +
                  " on their invitation. Nobody draws names: anyone can pick an idea or bring something of their own."
                }
              />
            </div>
          )}
          {cat.giftSetup === "potluck" && mode === "create" && (
            <div data-testid="bring-list-setting">
              <FormatToggle
                name="bring_list"
                checked={bringList}
                onChange={setBringList}
                icon="check"
                title="Ask guests who's bringing what"
                hint="Guests can say what they're bringing when they reply. You can change this on the card page."
              />
            </div>
          )}
          {cat.giftSetup === "potluck" && (
            <p className="text-sm text-muted">No gifts needed. If you&apos;d like, you can still add a gift exchange or a grab bag.</p>
          )}
          {cat.giftSetup !== "honoree" && (
          <div className="grid gap-3 sm:grid-cols-2">
            <FormatToggle
              name="gift_grab_bag"
              checked={grabBag}
              onChange={setGrabBag}
              icon="gift"
              title="Grab bag"
              hint="Everyone at the party brings one wrapped gift."
            />
            <FormatToggle
              name={giftLocked ? "gift_secret_santa_locked" : "gift_secret_santa"}
              checked={secretSanta}
              onChange={(next) => !giftLocked && setSecretSanta(next)}
              icon="shuffle"
              title={giftName(category)}
              hint={
                giftV2
                  ? "Guests join after they reply. As soon as 3 people are in, everyone sees their person. Works in person or by mail."
                  : category === "christmas"
                    ? "Guests opt in, you draw names. Far-away guests can share a mailing address."
                    : "A secret gift swap: guests opt in, you draw names."
              }
            />
          </div>
          )}
          {cat.giftHint && cat.giftSetup === "exchange" && <p className="text-sm text-muted" data-testid="gift-hint">{cat.giftHint}</p>}
          {category === "birthday" && (
            <div data-testid="honoree-gifts-setting">
              <FormatToggle
                name="honoree_gifts"
                checked={honoreeGifts}
                onChange={setHonoreeGifts}
                icon="cake"
                title={honoreeFirst ? "Gift ideas for " + honoreeFirst : "Gift ideas for the birthday person"}
                hint="Off unless you turn it on. Guests see birthday gift ideas on their invitation."
              />
            </div>
          )}
          {giftLocked && (
            <p className="flex items-center gap-2 rounded-xl bg-parchment/70 px-4 py-2.5 text-sm text-muted">
              <Icon name="lock" className="h-4 w-4 text-berry" />
              Names are locked, so {giftName(category)} stays on. Reset the draw on the card page to change it.
            </p>
          )}

          {giftOn && (
            <div className="grid gap-4 sm:grid-cols-[12rem_minmax(0,1fr)]">
              <label className="field-label">
                {secretSanta ? (giftV2 ? "Spending limit" : "Budget limit") : "Budget"}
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
                    required={secretSanta}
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
                  placeholder={secretSanta ? "Handmade gifts welcome" : "Cozy things: mugs, socks, cocoa"}
                  className="input"
                />
              </label>
            </div>
          )}

          {secretSanta && giftV2 && (
            <div id="gift-settings" className="scroll-mt-24">
              <p className="mb-3 text-xs text-muted">Everyone in the {giftName(category, true)} sees the spending limit.</p>
              <GiftV2Settings
                giftWord={giftName(category, true)}
                partyDate={details.party_date}
                replyBy={details.reply_by || details.party_date}
                timeZone={v.timezone}
                inPerson={inPerson}
                online={virtual}
                drawn={giftDrawn}
                requireJoinBy={mode === "create" || Boolean(v.ss_join_by)}
                initial={{
                  handoff: v.ss_handoff ?? "",
                  joinBy: v.ss_join_by ?? "",
                  everyoneIn: v.ss_everyone_in === true,
                  autoDraw: v.ss_auto_draw !== false,
                  hold: v.ss_hold_for_review === true,
                  wishlists: v.ss_wishlists !== false,
                }}
              />
              <input type="hidden" name="ss_delivery" value={ssDelivery} />
              <input type="hidden" name="ss_send_days_before" value={v.ss_send_days_before} />
            </div>
          )}
          {secretSanta && !giftV2 && (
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
                    Email them
                  </span>
                  <span className="mt-1 block text-xs leading-relaxed text-muted">
                    We email each guest a link to their reveal, plus a reminder 3 days before. Guests who get texts can also get a text about their match from Texts on the card page.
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
                </label>
              ) : (
                <input type="hidden" name="ss_send_days_before" value={v.ss_send_days_before} />
              )}
            </div>
          )}
          {!secretSanta && (
            <>
              <input type="hidden" name="ss_delivery" value={ssDelivery} />
              <input type="hidden" name="ss_send_days_before" value={v.ss_send_days_before} />
            </>
          )}
        </Section>
        )}

        {joining ? (
          <section id="joining" className="scroll-mt-24">
            <Section
              step={++step}
              title="How guests can join"
              hint={
                inPerson && virtual
                  ? "Each guest gets one simple choice. You pick it when you add them, and can change it any time."
                  : "Add a note for your guests if you like."
              }
            >
              {inPerson && virtual && (
                <ul className="grid gap-2 sm:grid-cols-2">
                  {JOIN_KEYS.map((k) => (
                    <li key={k} className="rounded-2xl bg-cream-50 px-4 py-3 ring-1 ring-line/60">
                      <p className="text-sm font-semibold text-pine">{joinLabelFor(k, inPerson)}</p>
                      <p className="mt-0.5 text-xs leading-relaxed text-muted">{joinHintFor(k, inPerson, { giftWord: giftName(category), noExchange: !exchangeAllowed(category) })}</p>
                    </li>
                  ))}
                </ul>
              )}
              {inPerson && (
                <label className="field-label">
                  Note for guests coming in person <span className="font-normal text-muted">(optional)</span>
                  <textarea
                    name="join_in_person_note"
                    rows={2}
                    maxLength={500}
                    defaultValue={v.join_in_person_note ?? ""}
                    className="input"
                    placeholder="Park on Maple Street. Ring the side door."
                  />
                  {virtual && <span className="mt-1 block text-xs font-normal text-muted">Shown to guests coming in person, including those with online as a backup.</span>}
                </label>
              )}
              {virtual && (
                <label className="field-label">
                  Note for guests joining online <span className="font-normal text-muted">(optional)</span>
                  <textarea
                    name="join_online_note"
                    rows={2}
                    maxLength={500}
                    defaultValue={v.join_online_note ?? ""}
                    className="input"
                    placeholder="We'll set up a laptop by the tree so you can see everyone."
                  />
                </label>
              )}
            </Section>
          </section>
        ) : (
        <section id="invite-types" className="scroll-mt-24">
          <Section
            step={++step}
            title="Who gets what"
            hint="Invite types let one card send different invitations: who sees the address, who joins by video, and who's in the gift exchange."
          >
            <InviteTypesEditor types={types} onChange={setTypes} offers={offers} guestCounts={guestCounts} santaWord={giftName(category)} />
          </Section>
        </section>
        )}

        {mode === "create" && (
          <Section step={++step} title="Guests">
            {contacts.length > 0 ? (
              <>
                <p className="-mt-2 text-sm text-muted">
                  Pick who to invite now. Each guest gets their own private link, and you can add more later.
                </p>
                {joining && inPerson && virtual && (
                  <fieldset>
                    <legend className="text-sm font-semibold">How can they join?</legend>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {JOIN_KEYS.map((k) => (
                        <label
                          key={k}
                          className="flex min-h-11 cursor-pointer items-center rounded-full bg-white px-4 py-2 text-sm ring-1 ring-line/70 has-[:checked]:bg-pine has-[:checked]:text-cream has-[:checked]:ring-pine has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-gold/40"
                        >
                          <input type="radio" name="new_guest_join" value={k} defaultChecked={(v.new_guest_join || "either") === k} className="sr-only" />
                          <span className="font-semibold">{joinLabelFor(k, inPerson)}</span>
                        </label>
                      ))}
                    </div>
                    <span className="mt-1 block text-xs text-muted">You can change anyone&apos;s choice later on the card page.</span>
                  </fieldset>
                )}
                {!joining && types.length > 1 && (
                  <label className="field-label">
                    Invite them as
                    <select name="new_guest_type" value={newGuestType} onChange={(e) => setNewGuestType(e.target.value)} className="input">
                      {types.map((t, i) => (
                        <option key={i} value={String(i)}>
                          {t.name || `Type ${i + 1}`}
                        </option>
                      ))}
                    </select>
                    <span className="mt-1 block text-xs font-normal text-muted">You can change anyone&apos;s type later on the card page.</span>
                  </label>
                )}
                <ContactPicker contacts={contacts} defaultSelected={v.contact_ids} groups={groups} joiningDefaults={joining && inPerson && virtual} />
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
        <div className="mb-3 flex items-center justify-between gap-2">
          <p className="eyebrow">Live preview</p>
          {effect !== "none" && (
            <button type="button" onClick={preview} className="inline-flex items-center gap-1 text-xs font-semibold text-berry hover:underline">
              <Icon name="play" className="h-3 w-3" />
              Play opening
            </button>
          )}
        </div>
        {types.length > 1 && (
          <label className="mb-3 flex items-center gap-2 text-xs whitespace-nowrap text-muted">
            Preview as
            <select
              value={String(Math.min(previewType, types.length - 1))}
              onChange={(e) => setPreviewType(Number(e.target.value))}
              className="input mt-0 py-1.5 text-xs"
            >
              {types.map((t, i) => (
                <option key={i} value={i}>
                  {t.name || `Type ${i + 1}`}
                </option>
              ))}
            </select>
          </label>
        )}
        <div className="relative overflow-hidden rounded-[1.6rem] p-1.5 shadow-lift ring-1 ring-gold/40" style={{ background: cat.theme.pageBg }}>
          <div className="rounded-[1.25rem] border border-gold/40 bg-cream px-5 pt-6 pb-6 text-center">
            <p className="text-[10px] font-semibold tracking-[0.3em] uppercase" style={{ color: cat.theme.accent }}>
              {cat.eyebrow}
            </p>
            {title.trim() && <p className="mt-1 text-sm text-pine/70">{title}</p>}
            <CardArt design={design} age={ageNum} name={honoreeName || null} className="mx-auto mt-4 h-36 w-36 rounded-2xl shadow-md ring-2 ring-gold/40" />
            {honoree && <p className="mt-3 font-display text-lg font-semibold text-pine">{honoree}</p>}
            <p className="mt-3 font-display text-2xl leading-snug text-pine">{greeting.trim() || "Your greeting"}</p>
            <div className="mt-4 rounded-xl px-3 py-2.5" style={{ background: cat.theme.panel, color: cat.theme.panelText }}>
              <p className="text-[10px] font-semibold tracking-[0.2em] uppercase" style={{ color: cat.theme.panelLabel }}>
                When
              </p>
              <p className="mt-0.5 font-display text-lg">
                {details.party_date ? (
                  <WhenText date={details.party_date} time={details.party_time || null} />
                ) : (
                  <span className="opacity-60">Pick a date</span>
                )}
              </p>
            </div>
            {shown.sees_address ? (
              <p className="mt-3 text-sm whitespace-pre-wrap text-muted">{details.party_address.trim() || "Party address"}</p>
            ) : inPerson ? (
              <p className="mt-3 rounded-xl bg-frost/10 px-3 py-2 text-xs text-frost">Virtual invitation: no address shown</p>
            ) : null}
            {shown.virtual && (
              <p className="mt-3 flex items-center justify-center gap-2 rounded-xl bg-frost/10 px-3 py-2 text-xs font-medium text-frost">
                <Icon name="video" className="h-3.5 w-3.5" />
                {shown.in_person ? "In person, and can also drop in by video or phone" : "Joining by video"}
              </p>
            )}
            {shown.grab_bag && (
              <p className="mt-3 flex items-center justify-center gap-2 rounded-xl bg-parchment/80 px-3 py-2 text-xs font-medium text-pine">
                <Icon name="gift" className="h-3.5 w-3.5 text-berry" />
                {grabBagLine(details.gift_budget, details.gift_currency)}
              </p>
            )}
            {shown.secret_santa && (
              <p className="mt-3 flex items-center justify-center gap-2 rounded-xl bg-parchment/80 px-3 py-2 text-xs font-medium text-pine">
                <Icon name="shuffle" className="h-3.5 w-3.5 text-berry" />
                {giftName(category)}
              </p>
            )}
            {shownType?.guest_note.trim() && (
              <p className="mt-3 rounded-xl bg-parchment/70 px-3 py-2 text-left text-xs whitespace-pre-wrap text-pine">
                {shownType.guest_note}
              </p>
            )}
          </div>
          <div className="pointer-events-none absolute inset-0 z-10">
            <OpeningEffect effect={effect} intensity={intensity} playKey={playKey} contained origin={{ x: 0.5, y: 0.3 }} />
          </div>
        </div>
      </aside>
    </form>
  );
}
