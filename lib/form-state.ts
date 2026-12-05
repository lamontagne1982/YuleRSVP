import type { CardDesign, DeliveryStyle } from "@/lib/types";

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
  special_instructions: string;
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
    special_instructions: "",
    contact_ids: [],
  },
};

export type AddGuestsState = { error: string | null; message: string | null };

export const emptyAddGuests: AddGuestsState = { error: null, message: null };
