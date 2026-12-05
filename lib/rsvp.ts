import type { CardDesign, DeliveryStyle, RsvpStatus } from "@/lib/types";

export const STATUS_LABELS: Record<RsvpStatus, string> = {
  accepted: "Accepted",
  declined: "Declined",
  tentative: "Tentative",
  pending: "Awaiting reply",
};

export const DESIGN_LABELS: Record<CardDesign, string> = {
  snowman: "Snowman",
  christmas_tree: "Christmas Tree",
};

export const DELIVERY_LABELS: Record<DeliveryStyle, string> = {
  static_image: "Show the card right away",
  animated_envelope: "Animated envelope",
};

/** PostgREST returns a to-one embed as an object, but be tolerant of an array. */
export function first<T>(value: T | T[] | null | undefined): T | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

export type ResponseEmbed = {
  status: RsvpStatus;
  note: string | null;
  responded_at: string | null;
};

export type InvitationStatusEmbed = {
  responses:
    | Pick<ResponseEmbed, "status">
    | Pick<ResponseEmbed, "status">[]
    | null;
};

export type Tally = {
  total: number;
  accepted: number;
  declined: number;
  tentative: number;
  pending: number;
};

export function statusOf(invitation: InvitationStatusEmbed): RsvpStatus {
  return first(invitation.responses)?.status ?? "pending";
}

export function tallies(
  invitations: InvitationStatusEmbed[] | null | undefined,
): Tally {
  const counts: Tally = {
    total: 0,
    accepted: 0,
    declined: 0,
    tentative: 0,
    pending: 0,
  };
  for (const invitation of invitations ?? []) {
    counts.total += 1;
    counts[statusOf(invitation)] += 1;
  }
  return counts;
}

/** Row shape for the card lists: cards(invitations(responses(status))). */
export type CardListRow = {
  id: string;
  title: string;
  design: CardDesign;
  party_date: string;
  party_time: string | null;
  invitations: (InvitationStatusEmbed & { id: string })[] | null;
};

export type ContactListRow = {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  created_at: string;
};
