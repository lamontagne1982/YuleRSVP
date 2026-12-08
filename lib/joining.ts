import type { InviteType, JoinKey } from "@/lib/types";

/**
 * v6.6 joining model: one plain choice per guest (In person / Online / Either).
 * Stored as the card's three "system" invite types (migration 009), so
 * private.guest_caps stays the single source of truth for what a guest sees.
 */
export const JOIN_KEYS: JoinKey[] = ["in_person", "online", "either"];

export const JOIN_LABEL: Record<JoinKey, string> = {
  in_person: "In person",
  online: "Online",
  either: "Either",
};

export const JOIN_HINT: Record<JoinKey, string> = {
  in_person: "Comes to the party. Sees the address.",
  online: "Joins by video. Never sees the address.",
  either: "Can come in person or join online. Sees the address.",
};

/** The guest-facing sentence under the greeting (spec 3.8). */
export const JOIN_SENTENCE: Record<JoinKey, string> = {
  in_person: "You're invited to come in person.",
  online: "You're invited to join online.",
  either: "You're invited to come in person, or join online if plans change.",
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
  if (inPerson && online) return ["in_person", "online", "either"];
  return [];
}

export function typeIdFor(types: InviteType[], key: JoinKey): string | null {
  return types.find((t) => t.system_key === key && !t.retired_at)?.id ?? null;
}

export function joinKeyOf(types: InviteType[], typeId: string | null | undefined): JoinKey | null {
  const t = types.find((x) => x.id === typeId) ?? types.find((x) => x.is_default && !x.retired_at);
  return t?.system_key ?? null;
}
