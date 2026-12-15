import type { InviteType, JoinKey } from "@/lib/types";

/**
 * v6.6 joining model: one plain choice per guest (In person / Online / Either).
 * Stored as the card's three "system" invite types (migration 009), so
 * private.guest_caps stays the single source of truth for what a guest sees.
 */
export const JOIN_KEYS: JoinKey[] = ["in_person", "online", "either", "drop_in"];

/** v6.8: plainer names for the host (stored names stay "In person" / "Online" / "Either"). */
export const JOIN_LABEL: Record<JoinKey, string> = {
  in_person: "In person",
  online: "Online only",
  either: "In person, online as backup",
  drop_in: "Drop in, no pressure",
};

export const JOIN_HINT: Record<JoinKey, string> = {
  in_person: "Comes to the party. Sees the address. Can join the grab bag and Secret Santa.",
  online: "Joins by video and never sees the address. Can do Secret Santa from afar, but not the in-person grab bag.",
  either: "Plans to come in person and sees the address. The video room is there if plans change. Can join the grab bag and Secret Santa.",
  drop_in: "Joins by video or phone, never sees the address. No gifts, no grab bag, no Secret Santa. A warm note says there is no pressure.",
};

/** The guest-facing sentence under the greeting (spec 3.8). */
export const JOIN_SENTENCE: Record<JoinKey, string> = {
  in_person: "You're invited to come in person.",
  online: "You're invited to join online.",
  either: "You're invited to come in person, or join online if plans change.",
  drop_in: "You're invited to drop in by video or phone, even for a few minutes.",
};

/** Types still in use (retired groups are hidden for 30 days after a switch). */
export function activeTypes(types: InviteType[]): InviteType[] {
  return types.filter((t) => !t.retired_at);
}

/**
 * A card uses the simple choice when every active type is one of the three
 * joining choices. Cards that still use custom groups keep the older editor.
 * On a database before migration 009 (no system_key at all) this is false.
 */
export function usesJoiningChoice(types: InviteType[]): boolean {
  const active = activeTypes(types);
  return active.length > 0 && active.every((t) => Boolean(t.system_key));
}

/** The joining choices that make sense for this card (one way = nothing to choose). */
export function joinChoicesFor(inPerson: boolean, online: boolean): JoinKey[] {
  if (inPerson && online) return ["in_person", "online", "either", "drop_in"];
  return [];
}

export function typeIdFor(types: InviteType[], key: JoinKey): string | null {
  return types.find((t) => t.system_key === key && !t.retired_at)?.id ?? null;
}

export function joinKeyOf(types: InviteType[], typeId: string | null | undefined): JoinKey | null {
  const t = types.find((x) => x.id === typeId) ?? types.find((x) => x.is_default && !x.retired_at);
  return t?.system_key ?? null;
}

/**
 * v6.21: on a Gathering the video and phone add-on isn't a separate "virtual" party, it simply lets
 * people drop in on the real party. So guests whose stored choice is "Online only" or "Drop in"
 * are shown as "Drop in by video or phone", and "In person, online as backup" becomes
 * "In person, and can drop in". Stored values don't change, so old data stays compatible.
 */
export const GATHERING_JOIN_LABEL: Record<JoinKey, string> = {
  in_person: "In person",
  online: "Drop in by video or phone",
  either: "In person, and can drop in",
  drop_in: "Drop in by video or phone",
};

export const GATHERING_JOIN_HINT: Record<JoinKey, string> = {
  in_person: "Comes to the party. Sees the address. Can join the grab bag and Secret Santa.",
  online: "Drops in on the party by video or phone to say hi. Never sees the address.",
  either: "Plans to come in person and sees the address. Can drop in by video or phone if plans change.",
  drop_in: "Drops in on the party by video or phone, even for a few minutes. Never sees the address. No gifts, no grab bag, no Secret Santa.",
};

export function joinLabelFor(key: JoinKey, gathering: boolean): string {
  return gathering ? GATHERING_JOIN_LABEL[key] : JOIN_LABEL[key];
}
export function joinHintFor(key: JoinKey, gathering: boolean, kind?: { giftWord?: string; noExchange?: boolean }): string {
  const h = gathering ? GATHERING_JOIN_HINT[key] : JOIN_HINT[key];
  return kind ? hintForKind(h, kind) : h;
}

/**
 * v6.22: the hints name Secret Santa, which is only right for Christmas. Other kinds say "gift exchange",
 * and kinds without a gift exchange (guest of honor, Celebration of Life) drop the gift clause.
 */
export function hintForKind(h: string, kind: { giftWord?: string; noExchange?: boolean }): string {
  if (kind.noExchange) {
    return h
      .replace(" Can join the grab bag and Secret Santa.", "")
      .replace(" Can do Secret Santa from afar, but not the in-person grab bag.", "")
      .replace(" No gifts, no grab bag, no Secret Santa.", "");
  }
  if (!kind.giftWord || kind.giftWord === "Secret Santa") return h;
  return h
    .replace("the grab bag and Secret Santa", "the grab bag and the gift exchange")
    .replace("Can do Secret Santa from afar", "Can do the gift exchange from afar")
    .replace("no Secret Santa", "no gift exchange");
}
