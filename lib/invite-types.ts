import type { InviteTypeDraft } from "@/lib/form-state";
import type { InviteType } from "@/lib/types";

/**
 * Invite types ("who gets what"): each guest on a card belongs to one type.
 * What a guest can do = their type's switches AND what the card offers. The
 * database enforces this (private.guest_caps); this file only drives the UI.
 */

export const MAX_INVITE_TYPES = 8;

/** The warm default note for "Drop in, no pressure" (the same words migration 016 stores). */
export const DROP_IN_NOTE = "We'd love to see you, even for a few minutes. Just use your link when it's time. No gift needed, no pressure.";

export type Preset = { key: string; title: string; hint: string; draft: Omit<InviteTypeDraft, "is_default"> };

export const PRESETS: Preset[] = [
  {
    key: "hybrid",
    title: "In person + virtual backup",
    hint: "Sees the address; can hop on the video room if plans change.",
    draft: { name: "In person + virtual backup", can_attend_in_person: true, can_join_virtually: true, sees_address: true, gift_grab_bag: true, gift_secret_santa: true, guest_note: "" },
  },
  {
    key: "in_person",
    title: "In person only",
    hint: "Sees the address. No video room.",
    draft: { name: "In person", can_attend_in_person: true, can_join_virtually: false, sees_address: true, gift_grab_bag: true, gift_secret_santa: true, guest_note: "" },
  },
  {
    key: "virtual",
    title: "Virtual only",
    hint: "Joins by video. Never receives the address.",
    draft: { name: "Virtual only", can_attend_in_person: false, can_join_virtually: true, sees_address: false, gift_grab_bag: false, gift_secret_santa: false, guest_note: "" },
  },
  {
    key: "virtual_gifts",
    title: "Virtual + gift exchange",
    hint: "Joins by video and can join the Secret Santa from afar.",
    draft: { name: "Virtual + gift exchange", can_attend_in_person: false, can_join_virtually: true, sees_address: false, gift_grab_bag: false, gift_secret_santa: true, guest_note: "" },
  },
  {
    key: "drop_in",
    title: "Drop in, no pressure",
    hint: "Joins by video or phone. Never sees the address. No gifts.",
    draft: { name: "Drop in, no pressure", can_attend_in_person: false, can_join_virtually: true, sees_address: false, gift_grab_bag: false, gift_secret_santa: false, guest_note: DROP_IN_NOTE },
  },
];

export function presetDraft(key: string, isDefault = false): InviteTypeDraft {
  const p = PRESETS.find((x) => x.key === key) ?? PRESETS[0];
  return { ...p.draft, is_default: isDefault };
}

/** The single type a card starts with, matching its formats (same rule as the database). */
export function defaultTypeFor(inPerson: boolean, virtual: boolean): InviteTypeDraft {
  if (inPerson && virtual) return presetDraft("hybrid", true);
  if (inPerson) return presetDraft("in_person", true);
  return { ...presetDraft("virtual", true), name: "Virtual", gift_grab_bag: true, gift_secret_santa: true };
}

export function typeToDraft(t: InviteType): InviteTypeDraft {
  return {
    id: t.id,
    name: t.name,
    can_attend_in_person: t.can_attend_in_person,
    can_join_virtually: t.can_join_virtually,
    sees_address: t.sees_address,
    gift_grab_bag: t.gift_grab_bag,
    gift_secret_santa: t.gift_secret_santa,
    guest_note: t.guest_note ?? "",
    is_default: t.is_default,
  };
}

/** Parse the JSON the form posts. Returns cleaned drafts or an error. */
export function parseTypeDrafts(json: string): { types: InviteTypeDraft[] } | { error: string } {
  if (!json.trim()) return { types: [] };
  let raw: unknown;
  try {
    raw = JSON.parse(json);
  } catch {
    return { error: "The invite types couldn't be read. Please try again." };
  }
  if (!Array.isArray(raw)) return { error: "The invite types couldn't be read. Please try again." };
  if (raw.length > MAX_INVITE_TYPES) return { error: `Keep it to ${MAX_INVITE_TYPES} invite types.` };
  const seen = new Set<string>();
  const types: InviteTypeDraft[] = [];
  for (const item of raw as Record<string, unknown>[]) {
    const name = String(item?.name ?? "").trim();
    if (!name) return { error: "Every invite type needs a name." };
    if (name.length > 60) return { error: "Invite type names can be up to 60 characters." };
    const key = name.toLowerCase();
    if (seen.has(key)) return { error: `Two invite types are both called "${name}".` };
    seen.add(key);
    const inPerson = item.can_attend_in_person === true;
    const virtual = item.can_join_virtually === true;
    if (!inPerson && !virtual) return { error: `"${name}" needs in person, virtual, or both.` };
    const note = String(item.guest_note ?? "").trim();
    if (note.length > 500) return { error: `The note for "${name}" is too long (500 characters max).` };
    types.push({
      id: typeof item.id === "string" && /^[0-9a-f-]{36}$/i.test(item.id) ? item.id : undefined,
      name,
      can_attend_in_person: inPerson,
      can_join_virtually: virtual,
      sees_address: inPerson || item.sees_address === true,
      gift_grab_bag: item.gift_grab_bag === true,
      gift_secret_santa: item.gift_secret_santa === true,
      guest_note: note,
      is_default: item.is_default === true,
    });
  }
  if (types.length && !types.some((t) => t.is_default)) types[0].is_default = true;
  let seenDefault = false;
  for (const t of types) {
    if (t.is_default && seenDefault) t.is_default = false;
    if (t.is_default) seenDefault = true;
  }
  return { types };
}

export type CardOffers = { in_person: boolean; virtual: boolean; grab_bag: boolean; secret_santa: boolean };

/** What a guest of this type can actually do on this card. */
export function effective(t: Pick<InviteTypeDraft, "can_attend_in_person" | "can_join_virtually" | "sees_address" | "gift_grab_bag" | "gift_secret_santa">, card: CardOffers) {
  return {
    in_person: t.can_attend_in_person && card.in_person,
    virtual: t.can_join_virtually && card.virtual,
    sees_address: t.sees_address && card.in_person,
    // v6.8: the grab bag is an in-person swap, so it needs someone who can come in person.
    grab_bag: t.gift_grab_bag && card.grab_bag && t.can_attend_in_person && card.in_person,
    secret_santa: t.gift_secret_santa && card.secret_santa,
  };
}

/** Short badges for a type, e.g. ["In person", "Can also drop in", "Grab bag"]. v6.24: Gatherings say drop in, never virtual. */
export function typeBadges(t: Parameters<typeof effective>[0], card: CardOffers, santaWord = "Secret Santa"): string[] {
  const e = effective(t, card);
  const out: string[] = [];
  if (e.in_person) out.push("In person");
  if (e.virtual) out.push(card.in_person ? (e.in_person ? "Can also drop in" : "Drops in by video or phone") : "Online");
  if (!e.in_person && !e.sees_address && card.in_person) out.push("No address");
  if (e.sees_address && !e.in_person) out.push("Sees address");
  if (e.grab_bag) out.push("Grab bag");
  if (e.secret_santa) out.push(santaWord);
  return out;
}

/** A warning if a type can't do anything on this card (e.g. virtual-only but the card has no video room). */
export function typeWarning(t: Parameters<typeof effective>[0] & { name: string }, card: CardOffers): string | null {
  const e = effective(t, card);
  if (!e.in_person && !e.virtual) {
    if (t.can_join_virtually && !card.virtual) return `"${t.name}" is virtual, but this card has no virtual gathering. Turn it on in When and where.`;
    if (t.can_attend_in_person && !card.in_person) return `"${t.name}" is in person, but this card is online only.`;
    return `"${t.name}" can't attend in person or virtually with these settings.`;
  }
  return null;
}
