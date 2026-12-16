import type { CardFormValues } from "@/lib/form-state";
import { defaultCardForm } from "@/lib/form-state";
import { CURRENCIES } from "@/lib/gift";
import { isValidTimeZone } from "@/lib/party-time";
import { parseTypeDrafts } from "@/lib/invite-types";
import { categoryOf, designOf, effectsFor, exchangeAllowed, honoreeAgeAsked, honoreeGiftsOn, isCategory, isDesign, isEffect, isIntensity, type CategoryId, type EffectId, type EffectIntensity } from "@/lib/occasions";
import type { CardDesign, DeliveryStyle, GiftDelivery, GiftMode } from "@/lib/types";
import { formString, isClockTime, isIsoDate, isUuid } from "@/lib/validation";
import { defaultHandoff, giftName, joinByCheck } from "@/lib/gift-v2";
import type { GiftHandoff } from "@/lib/types";

const DELIVERY_STYLES: readonly DeliveryStyle[] = ["static_image", "animated_envelope"];
const GIFT_DELIVERY: readonly GiftDelivery[] = ["manual", "automatic"];

/** Columns a host may write on public.cards (never the ss_drawn_at / ss_locked_at draw state). */
export type CardWrite = {
  title: string;
  category: CategoryId;
  design: CardDesign;
  effect: EffectId;
  effect_intensity: EffectIntensity;
  effect_sound: boolean;
  honoree_name: string | null;
  honoree_age: number | null;
  delivery_style: DeliveryStyle;
  greeting: string;
  party_address: string;
  party_date: string;
  party_time: string | null;
  party_end_time: string | null;
  timezone: string;
  special_instructions: string | null;
  live_room_enabled: boolean;
  in_person: boolean;
  virtual_opens_minutes: number;
  gift_mode: GiftMode;
  gift_grab_bag: boolean;
  gift_secret_santa: boolean;
  gift_budget: number | null;
  gift_currency: string;
  gift_note: string | null;
  ss_delivery: GiftDelivery;
  ss_send_days_before: number;
  /** v6.11: replies (and joining the gift exchange) close after this day. */
  reply_by: string;
};

/** Gift flags → the legacy single gift_mode (Secret Santa wins). */
export function giftModeOf(grabBag: boolean, secretSanta: boolean): GiftMode {
  return secretSanta ? "secret_santa" : grabBag ? "grab_bag" : "none";
}

export function readCardForm(formData: FormData): CardFormValues {
  const pick = <T extends string>(list: readonly T[], key: string, fallback: T) =>
    list.find((v) => v === formString(formData, key)) ?? fallback;
  const d = defaultCardForm.values;
  const category = isCategory(formString(formData, "category")) ? (formString(formData, "category") as CategoryId) : d.category;
  const design = formString(formData, "design");
  const effect = formString(formData, "effect");
  const intensity = formString(formData, "effect_intensity");
  const grabBag = formString(formData, "gift_grab_bag") === "on";
  const secretSanta = formString(formData, "gift_secret_santa") === "on";
  const typesJson = formString(formData, "invite_types");
  const parsedTypes = parseTypeDrafts(typesJson);
  return {
    title: formString(formData, "title").trim(),
    category,
    design: isDesign(design) ? design : designOf(null).id,
    effect: isEffect(effect) ? effect : categoryOf(category).defaultEffect,
    effect_intensity: isIntensity(intensity) ? intensity : "medium",
    effect_sound: formString(formData, "effect_sound") === "on",
    honoree_name: formString(formData, "honoree_name").trim(),
    honoree_age: formString(formData, "honoree_age").trim(),
    delivery_style: pick(DELIVERY_STYLES, "delivery_style", d.delivery_style),
    greeting: formString(formData, "greeting").trim(),
    party_address: formString(formData, "party_address").trim(),
    party_date: formString(formData, "party_date").trim(),
    party_time: formString(formData, "party_time").trim(),
    party_end_time: formString(formData, "party_end_time").trim(),
    timezone: formString(formData, "timezone").trim(),
    special_instructions: formString(formData, "special_instructions").trim(),
    live_room_enabled: formString(formData, "live_room_enabled") === "on",
    in_person: formString(formData, "in_person") === "on",
    virtual_opens_minutes: formString(formData, "virtual_opens_minutes").trim() || "30",
    gift_mode: giftModeOf(grabBag, secretSanta),
    gift_grab_bag: grabBag,
    gift_secret_santa: secretSanta,
    gift_budget: formString(formData, "gift_budget").trim().replace(/^[$£€]/, ""),
    gift_currency: formString(formData, "gift_currency").trim().toUpperCase() || "USD",
    gift_note: formString(formData, "gift_note").trim(),
    ss_delivery: pick(GIFT_DELIVERY, "ss_delivery", d.ss_delivery),
    ss_send_days_before: formString(formData, "ss_send_days_before").trim() || "14",
    contact_ids: [...new Set(formData.getAll("contact_ids").filter(isUuid))],
    invite_types: "types" in parsedTypes ? parsedTypes.types : [],
    new_guest_type: formString(formData, "new_guest_type") || "0",
    joining: formString(formData, "joining") === "1" ? "1" : "",
    join_in_person_note: formString(formData, "join_in_person_note").trim(),
    join_online_note: formString(formData, "join_online_note").trim(),
    new_guest_join: formString(formData, "new_guest_join"),
    gift_v2: formString(formData, "gift_v2") === "1" ? "1" : "",
    ss_handoff: formString(formData, "ss_handoff"),
    ss_join_by: formString(formData, "ss_join_by").trim(),
    reply_by: formString(formData, "reply_by").trim(),
    ss_everyone_in: formString(formData, "ss_everyone_in") === "on",
    ss_auto_draw: formString(formData, "ss_auto_draw") === "on",
    ss_hold_for_review: formString(formData, "ss_hold_for_review") === "on",
    ss_wishlists: formString(formData, "ss_wishlists") === "on",
    party_morning_email: formString(formData, "party_morning_email") === "on",
    morning_v67: formString(formData, "morning_v67") === "1" ? "1" : "",
    virtual_opens_anchor: formString(formData, "virtual_opens_anchor").trim(),
    opens_v616: formString(formData, "opens_v616") === "1" ? "1" : "",
    welcome_on: formString(formData, "welcome_on") === "on",
    welcome_text: formString(formData, "welcome_text").slice(0, 400),
    message_format: formString(formData, "message_format") === "basic" ? "basic" : "plain",
    welcome_v616: formString(formData, "welcome_v616") === "1" ? "1" : "",
    quick_start: formString(formData, "quick_start").slice(0, 30),
    v622: formString(formData, "v622") === "1" ? "1" : "",
    honoree_gifts: formString(formData, "honoree_gifts") === "on",
    bring_list: formString(formData, "bring_list") === "on",
    // A JSON error is reported by validateCard via this marker.
    ...("error" in parsedTypes ? { _typesError: parsedTypes.error } : {}),
  } as CardFormValues;
}

export function validateCard(input: CardFormValues): { error: string } | { row: CardWrite } {
  let v = input;
  const typesError = (v as CardFormValues & { _typesError?: string })._typesError;
  if (typesError) return { error: typesError };
  if (!v.title) return { error: "Please give the card a title." };
  const cat = categoryOf(v.category);
  if (v.honoree_name.length > 60) {
    return { error: v.category === "birthday" ? "The birthday person's name is too long (60 characters max)." : "That name is too long (60 characters max)." };
  }
  let age: number | null = null;
  if (v.category === "birthday" && v.honoree_age) {
    age = Number(v.honoree_age);
    if (!Number.isInteger(age) || age < 0 || age > 130) return { error: "Enter the age as a whole number, like 7." };
  }
  if (v.title.length > 120) return { error: "That title is too long." };
  if (!v.greeting) return { error: "Please write a greeting." };
  if (v.greeting.length > 500) return { error: "That greeting is too long (500 characters max)." };
  if (!v.in_person && !v.live_room_enabled) {
    return { error: "Choose in person, a virtual gathering, or both." };
  }
  if (v.in_person && !v.party_address) return { error: "Please enter the party address (or turn off In person)." };
  if (v.party_address.length > 300) return { error: "That address is too long." };
  const opens = Number(v.virtual_opens_minutes);
  if (!Number.isInteger(opens) || opens < 0 || opens > 240) {
    return { error: "Choose when the virtual room opens." };
  }
  if (!isIsoDate(v.party_date)) return { error: "Please choose a valid party date." };
  if (v.party_time && !isClockTime(v.party_time)) return { error: "Please choose a valid start time, or leave it blank." };
  if (v.party_end_time && !isClockTime(v.party_end_time)) return { error: "Please choose a valid end time, or leave it blank." };
  const replyBy = v.reply_by || v.party_date;
  if (!isIsoDate(replyBy)) return { error: "Please choose a valid reply-by date." };
  if (replyBy > v.party_date) return { error: "The reply-by date can't be after the party." };
  if (!isValidTimeZone(v.timezone)) return { error: "Please choose the party's time zone." };
  if (v.special_instructions.length > 1000) return { error: "The special instructions are too long (1,000 characters max)." };

  // v6.22: kinds with gifts for the guest of honor have no gift exchange or grab bag, and Celebration of Life has
  // no gift features at all (migration 019 also enforces that one in the database).
  if (!exchangeAllowed(v.category)) {
    v = { ...v, gift_grab_bag: false, gift_secret_santa: false, gift_budget: "", gift_note: "" };
  }
  // v6.22: some kinds offer only some opening effects (Celebration of Life: None or Petals).
  if (!effectsFor(v.category).some((e) => e.id === v.effect)) v = { ...v, effect: "none" };
  const giftOn = v.gift_grab_bag || v.gift_secret_santa;
  let budget: number | null = null;
  if (giftOn && v.gift_budget) {
    budget = Number(v.gift_budget.replace(/,/g, ""));
    if (!Number.isFinite(budget) || budget <= 0 || budget > 100000) {
      return { error: "Enter a gift budget like 25 (or leave it blank)." };
    }
    budget = Math.round(budget * 100) / 100;
  }
  if (v.gift_secret_santa && budget === null) {
    return { error: "Set a budget limit for the " + (giftName(v.category) === "Secret Santa" ? "Secret Santa" : "gift exchange") + "." };
  }
  if (!(CURRENCIES as readonly string[]).includes(v.gift_currency)) return { error: "Choose a currency." };
  if (v.gift_note.length > 300) return { error: "The gift note is too long (300 characters max)." };
  const days = Number(v.ss_send_days_before);
  if (!Number.isInteger(days) || days < 1 || days > 60) {
    return { error: "Send matches between 1 and 60 days before the party." };
  }

  return {
    row: {
      title: v.title,
      category: v.category,
      design: v.design,
      effect: v.effect,
      effect_intensity: v.effect_intensity,
      effect_sound: v.effect_sound,
      honoree_name: cat.honoree ? v.honoree_name || null : null,
      honoree_age: honoreeAgeAsked(v.category) ? age : null,
      delivery_style: v.delivery_style,
      greeting: v.greeting,
      party_address: v.party_address,
      party_date: v.party_date,
      party_time: v.party_time || null,
      party_end_time: v.party_end_time || null,
      timezone: v.timezone,
      special_instructions: v.special_instructions || null,
      live_room_enabled: v.live_room_enabled,
      in_person: v.in_person,
      virtual_opens_minutes: opens,
      gift_mode: giftModeOf(v.gift_grab_bag, v.gift_secret_santa),
      gift_grab_bag: v.gift_grab_bag,
      gift_secret_santa: v.gift_secret_santa,
      gift_budget: giftOn ? budget : null,
      gift_currency: v.gift_currency,
      gift_note: giftOn ? v.gift_note || null : null,
      ss_delivery: v.ss_delivery,
      ss_send_days_before: days,
      reply_by: replyBy,
    },
  };
}

export type GiftV2Write = {
  ss_handoff: GiftHandoff;
  ss_join_by: string | null;
  ss_everyone_in: boolean;
  ss_auto_draw: boolean;
  ss_hold_for_review: boolean;
  ss_wishlists: boolean;
};

const HANDOFFS: readonly GiftHandoff[] = ["party", "mail", "mixed"];

/**
 * v6.6 gift settings (only when the form showed them and GIFT_V2 is on).
 * `drawn` = names are already drawn, so the join-by date is no longer checked.
 * `allowEmpty` = an older card that never had a join-by date may keep none
 * (it then works as before: the host draws names by hand).
 */
export function validateGiftV2(v: CardFormValues, drawn = false, allowEmpty = false): { error: string } | { cols: GiftV2Write } {
  const handoff = (HANDOFFS as readonly string[]).includes(v.ss_handoff ?? "")
    ? (v.ss_handoff as GiftHandoff)
    : defaultHandoff(v.in_person, v.live_room_enabled);
  let joinBy: string | null = null;
  if (v.gift_secret_santa) {
    // v6.11: the gift exchange closes with replies.
    joinBy = v.reply_by || v.ss_join_by || v.party_date || null;
    if (!joinBy && !allowEmpty) return { error: "Pick a join-by date for the gift exchange." };
    if (joinBy && !drawn) {
      const check = joinByCheck(joinBy, v.party_date, handoff);
      if (check.error) return { error: check.error };
    }
  }
  return {
    cols: {
      ss_handoff: handoff,
      ss_join_by: joinBy,
      // v6.11: matching is always automatic and guests join after they reply.
      ss_everyone_in: false,
      ss_auto_draw: true,
      ss_hold_for_review: false,
      ss_wishlists: v.ss_wishlists !== false,
    },
  };
}

/** Card row → form values (edit page). */
export function cardToFormValues(card: {
  title: string;
  category?: string | null;
  effect?: string | null;
  effect_intensity?: string | null;
  effect_sound?: boolean | null;
  honoree_name?: string | null;
  honoree_age?: number | null;
  gift_grab_bag?: boolean | null;
  gift_secret_santa?: boolean | null;
  design: CardDesign;
  delivery_style: DeliveryStyle;
  greeting: string;
  party_address: string;
  party_date: string;
  party_time: string | null;
  party_end_time: string | null;
  timezone: string;
  special_instructions: string | null;
  live_room_enabled: boolean;
  in_person?: boolean | null;
  virtual_opens_minutes?: number | null;
  virtual_opens_lead?: number | null;
  virtual_opens_anchor?: string | null;
  welcome_on?: boolean | null;
  welcome_text?: string | null;
  message_format?: string | null;
  gift_mode: GiftMode;
  gift_budget: number | string | null;
  gift_currency: string;
  gift_note: string | null;
  ss_delivery: GiftDelivery;
  ss_send_days_before: number;
  ss_handoff?: GiftHandoff | null;
  ss_join_by?: string | null;
  reply_by?: string | null;
  ss_everyone_in?: boolean | null;
  ss_auto_draw?: boolean | null;
  ss_hold_for_review?: boolean | null;
  ss_wishlists?: boolean | null;
  party_morning_email?: boolean | null;
  honoree_gifts?: boolean | null;
}): CardFormValues {
  const category = isCategory(card.category) ? card.category : "christmas";
  return {
    title: card.title,
    category,
    design: card.design,
    effect: isEffect(card.effect) ? card.effect : categoryOf(category).defaultEffect,
    effect_intensity: isIntensity(card.effect_intensity) ? card.effect_intensity : "medium",
    effect_sound: card.effect_sound === true,
    honoree_name: card.honoree_name ?? "",
    honoree_age: card.honoree_age == null ? "" : String(card.honoree_age),
    delivery_style: card.delivery_style,
    greeting: card.greeting,
    party_address: card.party_address,
    party_date: card.party_date,
    party_time: card.party_time?.slice(0, 5) ?? "",
    party_end_time: card.party_end_time?.slice(0, 5) ?? "",
    timezone: card.timezone,
    special_instructions: card.special_instructions ?? "",
    live_room_enabled: card.live_room_enabled,
    in_person: card.in_person ?? true,
    virtual_opens_minutes: String(card.virtual_opens_lead ?? card.virtual_opens_minutes ?? 30),
    virtual_opens_anchor: card.virtual_opens_anchor ?? "",
    welcome_on: card.welcome_on === true,
    welcome_text: card.welcome_text ?? "",
    message_format: card.message_format === "basic" ? "basic" : "plain",
    gift_mode: card.gift_mode,
    gift_grab_bag: card.gift_grab_bag ?? card.gift_mode === "grab_bag",
    gift_secret_santa: card.gift_secret_santa ?? card.gift_mode === "secret_santa",
    gift_budget: card.gift_budget === null ? "" : String(Number(card.gift_budget)),
    gift_currency: card.gift_currency,
    gift_note: card.gift_note ?? "",
    ss_delivery: card.ss_delivery,
    ss_send_days_before: String(card.ss_send_days_before),
    contact_ids: [],
    invite_types: [],
    new_guest_type: "0",
    ss_handoff: card.ss_handoff ?? "",
    ss_join_by: card.ss_join_by ?? "",
    reply_by: card.reply_by ?? card.ss_join_by ?? "",
    ss_everyone_in: card.ss_everyone_in === true,
    ss_auto_draw: card.ss_auto_draw !== false,
    ss_hold_for_review: card.ss_hold_for_review === true,
    ss_wishlists: card.ss_wishlists !== false,
    party_morning_email: card.party_morning_email !== false,
    honoree_gifts: honoreeGiftsOn(category, card.honoree_gifts),
  };
}
