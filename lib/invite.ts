import { DEFAULT_TIME_ZONE, opensMinutes, safeTimeZone } from "@/lib/party-time";
import type { PublicGift, PublicInvite } from "@/lib/types";

const NO_GIFT: PublicGift = {
  mode: "none",
  budget: null,
  currency: "USD",
  note: null,
  delivery: "manual",
  send_days_before: 14,
  drawn: false,
  locked: false,
  opt_in: false,
  participants: 0,
  has_match: false,
  wishlist: [],
};

/**
 * Fill in anything an older database doesn't return yet (before migrations 002 / 003),
 * so the invite page renders instead of crashing.
 */
export function normalizeInvite(raw: Partial<PublicInvite> & Record<string, unknown>): PublicInvite {
  return {
    ...(raw as PublicInvite),
    party_address: typeof raw.party_address === "string" ? raw.party_address : "",
    party_end_time: raw.party_end_time ?? null,
    timezone: safeTimeZone(raw.timezone ?? DEFAULT_TIME_ZONE),
    rsvp_status: raw.rsvp_status ?? "pending",
    rsvp_mode: raw.rsvp_mode ?? (raw.rsvp_status === "accepted" ? (raw.in_person === false ? "virtual" : "in_person") : null),
    rsvp_note: raw.rsvp_note ?? null,
    in_person: raw.in_person ?? true,
    live_room_enabled: raw.live_room_enabled === true,
    virtual_opens_minutes: opensMinutes(raw.virtual_opens_minutes),
    gift: { ...NO_GIFT, ...(raw.gift ?? {}) },
  };
}
