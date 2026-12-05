import { DESIGNS } from "@/lib/occasions";
import type { Attendance, AttendMode, CardDesign, DeliveryStyle, RsvpStatus } from "@/lib/types";

export const ATTENDANCE_LABELS: Record<Attendance, string> = {
  in_person: "In person",
  virtual: "Virtual",
  tentative: "Maybe",
  declined: "Can't make it",
  pending: "Awaiting reply",
};

/** Accepted replies without a mode (older data) count as in person. */
export function attendanceFrom(status: RsvpStatus | null | undefined, mode: AttendMode | null | undefined): Attendance {
  if (status === "accepted") return mode === "virtual" ? "virtual" : "in_person";
  return status ?? "pending";
}

export const DESIGN_LABELS: Record<CardDesign, string> = Object.fromEntries(DESIGNS.map((d) => [d.id, d.label]));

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
  attend_mode?: AttendMode | null;
  note: string | null;
  responded_at: string | null;
};

export type InvitationStatusEmbed = {
  responses:
    | Pick<ResponseEmbed, "status" | "attend_mode">
    | Pick<ResponseEmbed, "status" | "attend_mode">[]
    | null;
};

export type Tally = {
  total: number;
  /** in_person + virtual */
  accepted: number;
  in_person: number;
  virtual: number;
  declined: number;
  tentative: number;
  pending: number;
};

export function statusOf(invitation: InvitationStatusEmbed): RsvpStatus {
  return first(invitation.responses)?.status ?? "pending";
}

export function attendanceOf(invitation: InvitationStatusEmbed): Attendance {
  const r = first(invitation.responses);
  return attendanceFrom(r?.status, r?.attend_mode);
}

export function tallies(
  invitations: InvitationStatusEmbed[] | null | undefined,
): Tally {
  const counts: Tally = {
    total: 0,
    accepted: 0,
    in_person: 0,
    virtual: 0,
    declined: 0,
    tentative: 0,
    pending: 0,
  };
  for (const invitation of invitations ?? []) {
    counts.total += 1;
    const a = attendanceOf(invitation);
    counts[a] += 1;
    if (a === "in_person" || a === "virtual") counts.accepted += 1;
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
  live_room_enabled?: boolean;
  invitations: (InvitationStatusEmbed & { id: string })[] | null;
};

export type ContactListRow = {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  created_at: string;
};
