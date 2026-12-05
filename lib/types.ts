export type CardDesign = "snowman" | "christmas_tree";
export type DeliveryStyle = "static_image" | "animated_envelope";
export type RsvpStatus = "pending" | "accepted" | "declined" | "tentative";
/** Status a guest may submit. Pending is only the default before they respond. */
export type RsvpChoice = Exclude<RsvpStatus, "pending">;
export type GiftMode = "none" | "grab_bag" | "secret_santa";
export type GiftDelivery = "manual" | "automatic";
/** How an accepted guest is coming. */
export type AttendMode = "in_person" | "virtual";
/** What the guest picks on their invite. "tentative" is only kept for older replies. */
export type RsvpPick = "in_person" | "virtual" | "declined";
/** One label for a reply: in person, virtual, maybe (older replies), can't make it, or awaiting. */
export type Attendance = AttendMode | "tentative" | "declined" | "pending";

export type Profile = {
  id: string;
  display_name: string | null;
  /** Lowercase, unique. Null until chosen (added in migration 003). */
  username?: string | null;
  username_prompt_dismissed_at?: string | null;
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
  /** Optional end time (next day if not after the start). */
  party_end_time: string | null;
  /** IANA time zone the party date/time are in, e.g. America/New_York. */
  timezone: string;
  special_instructions: string | null;
  /** Virtual gathering on/off (the column kept its v4 name). */
  live_room_enabled: boolean;
  live_room_locked: boolean;
  /** Hosting in person (false = online-only gathering). Migration 003. */
  in_person: boolean;
  /** Minutes before the start that the virtual room opens. Migration 003. */
  virtual_opens_minutes: number;
  gift_mode: GiftMode;
  /** numeric(10,2) comes back as a number or string depending on the driver. */
  gift_budget: number | string | null;
  gift_currency: string;
  gift_note: string | null;
  ss_delivery: GiftDelivery;
  ss_send_days_before: number;
  ss_drawn_at: string | null;
  ss_locked_at: string | null;
  ss_host_can_view: boolean;
  created_at: string;
  updated_at: string;
};

export type Invitation = {
  id: string;
  card_id: string;
  contact_id: string;
  token: string;
  recipient_name: string;
  gift_opt_in: boolean;
  gift_opted_in_at: string | null;
  created_at: string;
};

export type ResponseRow = {
  id: string;
  invitation_id: string;
  status: RsvpStatus;
  attend_mode: AttendMode | null;
  note: string | null;
  responded_at: string | null;
  updated_at: string;
};

export type WishlistItem = { label: string; url: string | null };

export type PublicGift = {
  mode: GiftMode;
  budget: number | string | null;
  currency: string;
  note: string | null;
  delivery: GiftDelivery;
  send_days_before: number;
  drawn: boolean;
  locked: boolean;
  opt_in: boolean;
  participants: number;
  has_match: boolean;
  wishlist: WishlistItem[];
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
  party_end_time: string | null;
  timezone: string;
  special_instructions: string | null;
  host_name: string | null;
  rsvp_status: RsvpStatus;
  rsvp_mode: AttendMode | null;
  rsvp_note: string | null;
  in_person: boolean;
  live_room_enabled: boolean;
  virtual_opens_minutes: number;
  gift: PublicGift;
};

/** Result of public.respond_to_invite(p_token, p_choice, p_note). */
export type PublicRsvpResult = {
  rsvp_status: RsvpStatus;
  rsvp_mode: AttendMode | null;
  rsvp_note: string | null;
  responded_at: string | null;
};

/** Result of public.get_my_secret_santa(p_token): the giver's own match only. */
export type SecretSantaMatch = {
  recipient_name: string;
  budget: number | string | null;
  currency: string;
  note: string | null;
  wishlist: WishlistItem[];
};

/** Result of public.get_live_access(p_token), used by the live token route. */
export type LiveAccess = {
  invitation_id: string;
  card_id: string;
  recipient_name: string;
  host_name: string | null;
  live_room_enabled: boolean;
  live_room_locked: boolean;
  virtual_opens_minutes?: number;
  rsvp_status?: RsvpStatus;
  rsvp_mode?: AttendMode | null;
  starts_at: string;
  ends_at: string;
};
