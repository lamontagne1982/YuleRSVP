import { effective, type CardOffers } from "@/lib/invite-types";
import type { InviteType } from "@/lib/types";

/**
 * v6.16: who is in which gift, at a glance, and what happens when guests move.
 * The database (private.guest_caps) is the source of truth; this mirrors it for the card page.
 */

type GuestLite = { invite_type_id: string | null };

export type GiftCounts = { total: number; grab_bag: number; secret_santa: number; drop_in: number; in_person: number; address: number };

/** One guest's gifts, from their type and what the card offers. */
export function giftsFor(type: InviteType | null | undefined, offers: CardOffers) {
  if (!type) return { grab_bag: false, secret_santa: false, drop_in: false, in_person: false };
  const e = effective(type, offers);
  const dropIn = type.system_key === "drop_in" || (!e.in_person && !e.sees_address && !e.grab_bag && !e.secret_santa);
  return { grab_bag: e.grab_bag, secret_santa: e.secret_santa, drop_in: dropIn, in_person: e.in_person };
}

export function giftCounts(guests: GuestLite[], types: InviteType[], offers: CardOffers): GiftCounts {
  const byId = new Map(types.map((t) => [t.id, t]));
  const fallback = types.find((t) => t.is_default && !t.retired_at) ?? types.find((t) => !t.retired_at) ?? null;
  const out: GiftCounts = { total: guests.length, grab_bag: 0, secret_santa: 0, drop_in: 0, in_person: 0, address: 0 };
  for (const g of guests) {
    const t = byId.get(g.invite_type_id ?? "") ?? fallback;
    const x = giftsFor(t, offers);
    if (x.grab_bag) out.grab_bag += 1;
    if (x.secret_santa) out.secret_santa += 1;
    if (x.drop_in) out.drop_in += 1;
    if (x.in_person) out.in_person += 1;
  }
  return out;
}

const people = (n: number) => `${n} ${n === 1 ? "person" : "people"}`;

/** "Grab bag: 8 people · Secret Santa: 6 · Drop in: 2" (only the parts this card offers). */
export function giftSummaryLine(c: GiftCounts, offers: CardOffers, santaWord = "Secret Santa"): string {
  const parts: string[] = [];
  if (offers.grab_bag) parts.push(`Grab bag: ${people(c.grab_bag)}`);
  if (offers.secret_santa) parts.push(`${santaWord}: ${c.secret_santa}`);
  if (c.drop_in > 0) parts.push(`Drop in: ${c.drop_in}`);
  return parts.join(" \u00b7 ");
}

export type MoveVerdict = "ok" | "confirm" | "blocked";

/**
 * Moving guests to a type without Secret Santa.
 * leaving = guests who have joined the Secret Santa and would lose it.
 * Locked: refuse (the database refuses too). Drawn but not locked: ask first (the draw is cleared).
 */
export function moveVerdict(leaving: number, drawn: boolean, locked: boolean): MoveVerdict {
  if (leaving <= 0) return "ok";
  if (locked) return "blocked";
  if (drawn) return "confirm";
  return "ok";
}

export function moveWarning(leaving: number, verdict: MoveVerdict, typeName: string, santaWord = "Secret Santa"): string | null {
  const ss = santaWord === "Secret Santa" ? "Secret Santa" : "gift exchange";
  const who = leaving === 1 ? "1 guest is" : `${leaving} guests are`;
  if (verdict === "blocked") {
    return `${who} in the locked ${ss} draw, so nobody was moved. Reset the draw first, then move them to ${typeName}.`;
  }
  if (verdict === "confirm") {
    return `${who} in the ${ss}. Moving them to ${typeName} takes them out and clears the draw, so you'll draw again. Move anyway?`;
  }
  return null;
}
