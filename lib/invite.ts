import { DEFAULT_TIME_ZONE, opensMinutes, safeTimeZone } from "@/lib/party-time";
import { isEffect, isIntensity } from "@/lib/occasions";
import { publicHostName } from "@/lib/host-name";
import type { PublicGift, PublicInvite } from "@/lib/types";

const NO_GIFT: PublicGift = {
  mode: "none",
  grab_bag: false,
  secret_santa: false,
  shipping_address: null,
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
  const inPerson = raw.in_person ?? true;
  const virtual = raw.live_room_enabled === true;
  const rawGift = (raw.gift ?? {}) as Partial<PublicGift>;
  const gift: PublicGift = {
    ...NO_GIFT,
    ...rawGift,
    grab_bag: rawGift.grab_bag ?? rawGift.mode === "grab_bag",
    secret_santa: rawGift.secret_santa ?? rawGift.mode === "secret_santa",
    shipping_address: rawGift.shipping_address ?? null,
  };
  const address = typeof raw.party_address === "string" && raw.party_address.trim() ? raw.party_address : null;
  // v6.8: the grab bag is an in-person swap. A guest who can only join online can
  // still do Secret Santa, but never sees the grab bag (migration 011 enforces this
  // in the database too; this keeps older databases right).
  const canComeInPerson = (raw.invite_type?.in_person ?? inPerson) === true;
  if (!canComeInPerson) {
    gift.grab_bag = false;
    if (gift.mode === "grab_bag") gift.mode = "none";
  }
  const inviteType = raw.invite_type ? { ...raw.invite_type, grab_bag: raw.invite_type.grab_bag && canComeInPerson } : null;
  return {
    ...(raw as PublicInvite),
    // Guests never see an email address where the host's name belongs.
    host_name: publicHostName(raw.host_name as string | null | undefined),
    category: typeof raw.category === "string" ? raw.category : "christmas",
    design: typeof raw.design === "string" ? raw.design : "snowman",
    effect: isEffect(raw.effect) ? raw.effect : "snow",
    effect_intensity: isIntensity(raw.effect_intensity) ? raw.effect_intensity : "medium",
    effect_sound: raw.effect_sound === true,
    honoree_name: raw.honoree_name ?? null,
    honoree_age: typeof raw.honoree_age === "number" ? raw.honoree_age : null,
    party_address: address,
    party_in_person: raw.party_in_person ?? inPerson,
    invite_type: inviteType ?? {
      name: null,
      note: null,
      in_person: inPerson,
      virtual,
      sees_address: inPerson && !!address,
      grab_bag: gift.grab_bag,
      secret_santa: gift.secret_santa,
    },
    sms: raw.sms ?? { opted_in: false, phone_last4: null, opted_out: false },
    email_opted_out: raw.email_opted_out === true,
    party_end_time: raw.party_end_time ?? null,
    timezone: safeTimeZone(raw.timezone ?? DEFAULT_TIME_ZONE),
    rsvp_status: raw.rsvp_status ?? "pending",
    rsvp_mode: raw.rsvp_mode ?? (raw.rsvp_status === "accepted" ? (raw.in_person === false ? "virtual" : "in_person") : null),
    rsvp_note: raw.rsvp_note ?? null,
    in_person: inPerson,
    live_room_enabled: virtual,
    virtual_opens_minutes: opensMinutes(raw.virtual_opens_minutes),
    gift,
  };
}
