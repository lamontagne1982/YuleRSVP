import type { ShopLink } from "@/lib/affiliate-shared";
/** A design id from lib/occasions.ts (cards.design is validated text since migration 004). */
export type CardDesign = string;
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
  /** v6.5 (migration 008): the name guests see. display_name is kept in step by the database. */
  first_name?: string | null;
  last_name?: string | null;
  /** Lowercase, unique. Null until chosen (added in migration 003). */
  username?: string | null;
  username_prompt_dismissed_at?: string | null;
  /** Host finished or skipped the first-run tour (migration 004). */
  tutorial_done_at?: string | null;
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
  /** v6.4 shared invite link (/i/<share_code>); missing before migrations/007_v6.4.sql. */
  share_code?: string | null;
  share_enabled?: boolean | null;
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
  /** v6.16 (016): the host's choice, N minutes before the anchor moment (null anchor = the start). virtual_opens_minutes stays the derived minutes before the start. */
  virtual_opens_lead?: number | null;
  virtual_opens_anchor?: string | null;
  /** v6.16 (016): the optional welcome line on the invitation; null text = standard wording. */
  welcome_on?: boolean;
  welcome_text?: string | null;
  /** v6.24 (021): how the note for guests is shown. */
  message_format?: string | null;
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
  /** Migration 004: occasion, opening effect and birthday details. */
  category?: string;
  effect?: string;
  effect_intensity?: string;
  effect_sound?: boolean;
  honoree_name?: string | null;
  honoree_age?: number | null;
  /** Migration 004: both gift exchanges can be offered (gift_mode mirrors them). */
  gift_grab_bag?: boolean;
  gift_secret_santa?: boolean;
  /** Migration 009 (gift exchange v2; used when GIFT_V2=true). */
  ss_join_by?: string | null;
  /** v6.11 (migration 014): replies and joining close after this day. */
  reply_by?: string | null;
  ss_handoff?: GiftHandoff | null;
  ss_auto_draw?: boolean;
  ss_hold_for_review?: boolean;
  ss_everyone_in?: boolean;
  ss_wishlists?: boolean;
  /** v6.7 (migration 010): party-morning email to online guests. */
  party_morning_email?: boolean;
  ss_draw_note?: "short" | "households" | null;
  created_at: string;
  updated_at: string;
};

/** Where Secret Santa gifts go (migration 009). */
export type GiftHandoff = "party" | "mail" | "mixed";

/** The joining choices (migration 009; "drop_in" added in 016). */
export type JoinKey = "in_person" | "online" | "either" | "drop_in";

/** One "who gets what" group on a card (public.invite_types, migration 004). */
export type InviteType = {
  id: string;
  card_id: string;
  name: string;
  position: number;
  is_default: boolean;
  can_attend_in_person: boolean;
  can_join_virtually: boolean;
  sees_address: boolean;
  gift_grab_bag: boolean;
  gift_secret_santa: boolean;
  guest_note: string | null;
  /** Migration 009: one of the three joining choices (null = a custom group). */
  system_key?: JoinKey | null;
  /** Migration 009: hidden after "Switch to the simpler setup" (kept 30 days for undo). */
  retired_at?: string | null;
};

export type Invitation = {
  id: string;
  card_id: string;
  contact_id: string;
  token: string;
  recipient_name: string;
  gift_opt_in: boolean;
  gift_opted_in_at: string | null;
  invite_type_id?: string | null;
  sms_opt_in_at?: string | null;
  sms_opt_out_at?: string | null;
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

export type WishlistItem = {
  label: string;
  url: string | null;
  /** Migration 009: "idea" (a tapped chip) or "custom" (typed). */
  kind?: "idea" | "custom";
  idea_id?: string | null;
  /** A size or color ("size M"). */
  note?: string | null;
  /** v6.8 (migration 011): a price the guest typed for a linked wish, like "$24". */
  price?: string | null;
};

/** Gift exchange v2 extras for one guest (public.get_invite_gift_v2). */
export type GiftQuestion = { id: string; mine: boolean; body: string; answer: string | null };
export type InviteGiftV2 = {
  join_by: string | null;
  /** True only after the join-by date (v6.10: a draw no longer closes joining). */
  closed: boolean;
  /** v6.10 (migration 013): people who join after the draw are matched right away. */
  instant?: boolean;
  handoff: GiftHandoff | null;
  auto_draw: boolean;
  wishlists: boolean;
  excluded: boolean;
  added_by_host: boolean;
  people: number;
  i_have_gift: boolean;
  has_santa: boolean;
  my_gift_arrived: boolean;
  with_giftee: GiftQuestion[];
  with_santa: GiftQuestion[];
  /** v6.7 "Ask to join" status (pending / approved / dismissed), null when never asked. */
  join_request?: string | null;
  /* v6.11 (migration 014) */
  v611?: boolean;
  reply_by?: string | null;
  is_host?: boolean;
  /** People still needed before the circle starts (0 once it has). */
  need?: number;
  /** This guest has their person. */
  matched?: boolean;
  revealed?: boolean;
  bought_note?: string | null;
};

/** v6.11 the guest's own mailing address, in parts (get_my_gift_address / save_gift_address). */
export type GiftAddress = {
  full_name?: string | null;
  street?: string | null;
  unit?: string | null;
  city?: string | null;
  region?: string | null;
  postal?: string | null;
  address?: string | null;
  confirmed_at?: string | null;
  updated_at?: string | null;
  /** saved = their own for this party; earlier = from an earlier party with the same host (to confirm). */
  source: "saved" | "earlier" | null;
  /** They're asked for one (joining from afar or a mail exchange). */
  asked: boolean;
};

export type PublicGift = {
  /** What this guest sees: secret_santa if they may join it, else grab_bag, else none. */
  mode: GiftMode;
  grab_bag: boolean;
  secret_santa: boolean;
  /** The guest's own private shipping address (virtual Secret Santa). */
  shipping_address: string | null;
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

/** The guest's invite type with the card's limits applied (server-computed). */
export type PublicInviteType = {
  name: string | null;
  note: string | null;
  in_person: boolean;
  virtual: boolean;
  sees_address: boolean;
  grab_bag: boolean;
  secret_santa: boolean;
};

/** Result of public.get_public_invite(p_token). Null if the token is unknown. */
export type PublicInvite = {
  recipient_name: string;
  title?: string;
  category: string;
  design: CardDesign;
  effect: string;
  effect_intensity: string;
  effect_sound: boolean;
  honoree_name: string | null;
  honoree_age: number | null;
  delivery_style: DeliveryStyle;
  greeting: string;
  /** Null unless this guest's invite type may see it (enforced in the RPC). */
  party_address: string | null;
  party_date: string;
  party_time: string | null;
  party_end_time: string | null;
  timezone: string;
  special_instructions: string | null;
  host_name: string | null;
  rsvp_status: RsvpStatus;
  rsvp_mode: AttendMode | null;
  rsvp_note: string | null;
  /** The party has an in-person gathering (for "virtual only" wording). */
  party_in_person: boolean;
  /** This guest may attend in person. */
  in_person: boolean;
  /** This guest may join the virtual gathering. */
  live_room_enabled: boolean;
  virtual_opens_minutes: number;
  invite_type: PublicInviteType;
  sms: { opted_in: boolean; phone_last4: string | null; opted_out: boolean };
  email_opted_out: boolean;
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
  /** The recipient's shipping address, if they're joining from afar and shared one. */
  ship_to?: string | null;
  /** Migration 009. */
  handoff?: GiftHandoff | null;
  wishlist: WishlistItem[];
  /** v6.7 shopping links (AFFILIATE_ENABLED only; absent when off). Index-matched to wishlist. */
  shop?: (ShopLink | null)[];
  /** v6.7: ideas with shopping links when the list is empty (AFFILIATE_ENABLED only). */
  suggestions?: { label: string; link: ShopLink }[];
  /** v6.8 Amazon wishes: product links (with the host's tag when set) and typed prices, by stored url. */
  amazon?: { links: Record<string, string>; prices: Record<string, string>; tagged: boolean; images: boolean; tag: string | null };
  /* v6.11 (migration 014) */
  ship?: { full_name: string | null; street: string | null; unit: string | null; city: string | null; region: string | null; postal: string | null; updated_at: string | null } | null;
  bought?: boolean;
  bought_at?: string | null;
  bought_note?: string | null;
  party_date?: string;
  last_year?: { title: string | null; party_date: string; items: (WishlistItem & { price?: string | null })[] } | null;
  /** The site's Amazon tag (for referral links in the shopping view). */
  tag?: string | null;
};

/** Result of public.get_live_access(p_token), used by the live token route. */
export type LiveAccess = {
  invitation_id: string;
  card_id: string;
  recipient_name: string;
  host_name: string | null;
  live_room_enabled: boolean;
  /** Migration 004: this guest's invite type includes the virtual gathering. */
  can_join_virtually?: boolean;
  /** The card has a video room at all (vs. not part of this guest's invitation). */
  party_has_room?: boolean;
  invite_type?: string | null;
  title?: string;
  category?: string;
  live_room_locked: boolean;
  virtual_opens_minutes?: number;
  rsvp_status?: RsvpStatus;
  rsvp_mode?: AttendMode | null;
  starts_at: string;
  ends_at: string;
};
