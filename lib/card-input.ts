import type { CardFormValues } from "@/lib/form-state";
import { defaultCardForm } from "@/lib/form-state";
import { CURRENCIES } from "@/lib/gift";
import { isValidTimeZone } from "@/lib/party-time";
import type { CardDesign, DeliveryStyle, GiftDelivery, GiftMode } from "@/lib/types";
import { formString, isClockTime, isIsoDate, isUuid } from "@/lib/validation";

const DESIGNS: readonly CardDesign[] = ["snowman", "christmas_tree"];
const DELIVERY_STYLES: readonly DeliveryStyle[] = ["static_image", "animated_envelope"];
const GIFT_MODES: readonly GiftMode[] = ["none", "grab_bag", "secret_santa"];
const GIFT_DELIVERY: readonly GiftDelivery[] = ["manual", "automatic"];

/** Columns a host may write on public.cards (never the ss_drawn_at / ss_locked_at draw state). */
export type CardWrite = {
  title: string;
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
  in_person: boolean;
  virtual_opens_minutes: number;
  gift_mode: GiftMode;
  gift_budget: number | null;
  gift_currency: string;
  gift_note: string | null;
  ss_delivery: GiftDelivery;
  ss_send_days_before: number;
};

export function readCardForm(formData: FormData): CardFormValues {
  const pick = <T extends string>(list: readonly T[], key: string, fallback: T) =>
    list.find((v) => v === formString(formData, key)) ?? fallback;
  const d = defaultCardForm.values;
  return {
    title: formString(formData, "title").trim(),
    design: pick(DESIGNS, "design", d.design),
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
    gift_mode: pick(GIFT_MODES, "gift_mode", d.gift_mode),
    gift_budget: formString(formData, "gift_budget").trim().replace(/^[$£€]/, ""),
    gift_currency: formString(formData, "gift_currency").trim().toUpperCase() || "USD",
    gift_note: formString(formData, "gift_note").trim(),
    ss_delivery: pick(GIFT_DELIVERY, "ss_delivery", d.ss_delivery),
    ss_send_days_before: formString(formData, "ss_send_days_before").trim() || "14",
    contact_ids: [...new Set(formData.getAll("contact_ids").filter(isUuid))],
  };
}

export function validateCard(v: CardFormValues): { error: string } | { row: CardWrite } {
  if (!v.title) return { error: "Please give the card a title." };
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
  if (!isValidTimeZone(v.timezone)) return { error: "Please choose the party's time zone." };
  if (v.special_instructions.length > 1000) return { error: "The special instructions are too long (1,000 characters max)." };

  let budget: number | null = null;
  if (v.gift_mode !== "none" && v.gift_budget) {
    budget = Number(v.gift_budget.replace(/,/g, ""));
    if (!Number.isFinite(budget) || budget <= 0 || budget > 100000) {
      return { error: "Enter a gift budget like 25 (or leave it blank)." };
    }
    budget = Math.round(budget * 100) / 100;
  }
  if (v.gift_mode === "secret_santa" && budget === null) {
    return { error: "Set a budget limit for the Secret Santa." };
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
      design: v.design,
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
      gift_mode: v.gift_mode,
      gift_budget: v.gift_mode === "none" ? null : budget,
      gift_currency: v.gift_currency,
      gift_note: v.gift_mode === "none" ? null : v.gift_note || null,
      ss_delivery: v.ss_delivery,
      ss_send_days_before: days,
    },
  };
}

/** Card row → form values (edit page). */
export function cardToFormValues(card: {
  title: string;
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
  gift_mode: GiftMode;
  gift_budget: number | string | null;
  gift_currency: string;
  gift_note: string | null;
  ss_delivery: GiftDelivery;
  ss_send_days_before: number;
}): CardFormValues {
  return {
    title: card.title,
    design: card.design,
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
    virtual_opens_minutes: String(card.virtual_opens_minutes ?? 30),
    gift_mode: card.gift_mode,
    gift_budget: card.gift_budget === null ? "" : String(Number(card.gift_budget)),
    gift_currency: card.gift_currency,
    gift_note: card.gift_note ?? "",
    ss_delivery: card.ss_delivery,
    ss_send_days_before: String(card.ss_send_days_before),
    contact_ids: [],
  };
}
