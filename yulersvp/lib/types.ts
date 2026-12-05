export type CardDesign = "snowman" | "christmas_tree";
export type DeliveryStyle = "static_image" | "animated_envelope";
export type RsvpStatus = "pending" | "accepted" | "declined" | "tentative";
/** Status a guest may submit. Pending is only the default before they respond. */
export type RsvpChoice = Exclude<RsvpStatus, "pending">;

export type Profile = {
  id: string;
  display_name: string | null;
  created_at: string;
  updated_at: string;
};

export type Contact = {
  id: string;
  owner_id: string;
  name: string;
  phone: string | null;
  email: string | null;
  created_at: string;
  updated_at: string;
};

export type Card = {
  id: string;
  owner_id: string;
  title: string;
  design: CardDesign;
  delivery_style: DeliveryStyle;
  greeting: string;
  party_address: string;
  /** ISO calendar date, YYYY-MM-DD. Do not parse as a UTC timestamp. */
  party_date: string;
  /** 24-hour time from Postgres, usually HH:MM:SS. */
  party_time: string | null;
  special_instructions: string | null;
  created_at: string;
  updated_at: string;
};

export type Invitation = {
  id: string;
  card_id: string;
  contact_id: string;
  token: string;
  recipient_name: string;
  created_at: string;
};

export type ResponseRow = {
  id: string;
  invitation_id: string;
  status: RsvpStatus;
  note: string | null;
  responded_at: string | null;
  updated_at: string;
};

/** Result of public.get_public_invite(p_token). Null if the token is unknown. */
export type PublicInvite = {
  recipient_name: string;
  design: CardDesign;
  delivery_style: DeliveryStyle;
  greeting: string;
  party_address: string;
  party_date: string;
  party_time: string | null;
  special_instructions: string | null;
  host_name: string | null;
  rsvp_status: RsvpStatus;
  rsvp_note: string | null;
};

/** Result of public.submit_public_rsvp(p_token, p_status, p_note). */
export type PublicRsvpResult = {
  rsvp_status: RsvpStatus;
  rsvp_note: string | null;
  responded_at: string | null;
};
