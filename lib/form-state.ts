import type { CategoryId, EffectId, EffectIntensity } from "@/lib/occasions";
import type { CardDesign, DeliveryStyle, GiftDelivery, GiftMode } from "@/lib/types";

/** One invite type as edited in the card form (id is set for saved types). */
export type InviteTypeDraft = {
  id?: string;
  name: string;
  can_attend_in_person: boolean;
  can_join_virtually: boolean;
  sees_address: boolean;
  gift_grab_bag: boolean;
  gift_secret_santa: boolean;
  guest_note: string;
  is_default: boolean;
};

export type ContactFormState = {
  error: string | null;
  ok: boolean;
  values: { name: string; phone: string; email: string };
};

export const emptyContactForm: ContactFormState = {
  error: null,
  ok: false,
  values: { name: "", phone: "", email: "" },
};

export type DeleteContactState = { error: string | null; undo?: import("@/lib/contact-people").DeletedContact | null };

export type CardFormValues = {
  title: string;
  category: CategoryId;
  design: CardDesign;
  effect: EffectId;
  effect_intensity: EffectIntensity;
  effect_sound: boolean;
  honoree_name: string;
  honoree_age: string;
  delivery_style: DeliveryStyle;
  greeting: string;
  party_address: string;
  party_date: string;
  party_time: string;
  party_end_time: string;
  /** "" means "use the host's browser zone" (filled in on the client). */
  timezone: string;
  special_instructions: string;
  live_room_enabled: boolean;
  in_person: boolean;
  virtual_opens_minutes: string;
  gift_mode: GiftMode;
  gift_grab_bag: boolean;
  gift_secret_santa: boolean;
  gift_budget: string;
  gift_currency: string;
  gift_note: string;
  ss_delivery: GiftDelivery;
  ss_send_days_before: string;
  contact_ids: string[];
  /** Who-gets-what groups. Empty = one default type matching the card. */
  invite_types: InviteTypeDraft[];
  /** Index into invite_types for guests picked on the create form. */
  new_guest_type: string;
  /* v6.6 joining choice (In person / Online / Either). */
  /** "1" when the card uses the joining choice instead of custom invite types. */
  joining?: string;
  join_in_person_note?: string;
  join_online_note?: string;
  /** Joining choice for guests picked on the create form. */
  new_guest_join?: string;
  /* v6.22 */
  /** "1" when the form showed the v6.22 choices (gift ideas for the guest of honor, who's bringing what). */
  v622?: string;
  /** Show "Gifts for <name>" on the invitation (honoree kinds; Birthday only when turned on). */
  honoree_gifts?: boolean;
  /** Ask guests who's bringing what (create form, kinds with no gifts by default). */
  bring_list?: boolean;
  /* v6.6 gift exchange (GIFT_V2). */
  /** "1" when the form showed the v2 gift settings. */
  gift_v2?: string;
  ss_handoff?: string;
  ss_join_by?: string;
  /** v6.11 (migration 014): one date that closes replies and joining the gift exchange. Empty = the party date. */
  reply_by?: string;
  ss_everyone_in?: boolean;
  ss_auto_draw?: boolean;
  ss_hold_for_review?: boolean;
  ss_wishlists?: boolean;
  /* v6.7 */
  /** Party-morning email to online guests (migration 010). */
  party_morning_email?: boolean;
  /** "1" when the form showed the party-morning switch (so an older database is left alone). */
  morning_v67?: string;
  /** v6.16: the room opens N minutes before this moment key ("" = the start). */
  virtual_opens_anchor?: string;
  /** "1" when the form carried the v6.16 room-opening fields (so an older database is left alone). */
  opens_v616?: string;
  /** v6.16: the optional welcome line near the top of the invitation. */
  welcome_on?: boolean;
  welcome_text?: string;
  /** v6.24 (021): "basic" once the note uses the formatting toolbar. */
  message_format?: "plain" | "basic";
  /** "1" when the form showed the welcome control (so an older database is left alone). */
  welcome_v616?: string;
  /** Quick start used on New card ("reunion" also makes the suggested breakout rooms). */
  quick_start?: string;
};

export type CardFormState = {
  error: string | null;
  values: CardFormValues;
};

export const defaultCardForm: CardFormState = {
  error: null,
  values: {
    title: "Christmas party",
    category: "christmas",
    design: "snowman",
    effect: "snow",
    effect_intensity: "medium",
    effect_sound: false,
    honoree_name: "",
    honoree_age: "",
    delivery_style: "animated_envelope",
    greeting: "You're invited to our Christmas party!",
    party_address: "",
    party_date: "",
    party_time: "",
    party_end_time: "",
    timezone: "",
    special_instructions: "",
    live_room_enabled: false,
    in_person: true,
    virtual_opens_minutes: "30",
    gift_mode: "none",
    gift_grab_bag: false,
    gift_secret_santa: false,
    gift_budget: "",
    gift_currency: "USD",
    gift_note: "",
    ss_delivery: "manual",
    ss_send_days_before: "14",
    contact_ids: [],
    invite_types: [],
    new_guest_type: "0",
  },
};

export type AddGuestsState = { error: string | null; message: string | null };

export const emptyAddGuests: AddGuestsState = { error: null, message: null };

/** Result of a small host action (draw, lock, toggles). */
export type ActionResult = { ok: boolean; message: string | null; error: string | null };
export const idleAction: ActionResult = { ok: false, message: null, error: null };
