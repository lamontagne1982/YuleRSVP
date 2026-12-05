import type { CardDesign, DeliveryStyle, GiftDelivery, GiftMode } from "@/lib/types";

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

export type DeleteContactState = { error: string | null };

export type CardFormValues = {
  title: string;
  design: CardDesign;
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
  gift_budget: string;
  gift_currency: string;
  gift_note: string;
  ss_delivery: GiftDelivery;
  ss_send_days_before: string;
  contact_ids: string[];
};

export type CardFormState = {
  error: string | null;
  values: CardFormValues;
};

export const defaultCardForm: CardFormState = {
  error: null,
  values: {
    title: "Christmas party",
    design: "snowman",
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
    gift_budget: "",
    gift_currency: "USD",
    gift_note: "",
    ss_delivery: "manual",
    ss_send_days_before: "14",
    contact_ids: [],
  },
};

export type AddGuestsState = { error: string | null; message: string | null };

export const emptyAddGuests: AddGuestsState = { error: null, message: null };

/** Result of a small host action (draw, lock, toggles). */
export type ActionResult = { ok: boolean; message: string | null; error: string | null };
export const idleAction: ActionResult = { ok: false, message: null, error: null };
