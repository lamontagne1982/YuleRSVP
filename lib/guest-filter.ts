import { attendanceOf, type InvitationStatusEmbed } from "@/lib/rsvp";

/**
 * v6.17: the host's guest-list filter. It reads the replies already stored (responses.status and
 * responses.attend_mode), so it needs no new column. The choice lives in the address as ?show=.
 */
export type GuestShow = "all" | "in_person" | "virtual" | "declined" | "pending" | "maybe";

export const GUEST_SHOW_VALUES: readonly GuestShow[] = ["in_person", "virtual", "declined", "pending", "maybe"];

/** Everyday words for each filter, in the order the chips appear. "maybe" only shows when an older reply used it. */
export const GUEST_FILTER_LABELS: Record<GuestShow, string> = {
  in_person: "In person",
  virtual: "By video or phone",
  declined: "Can't make it",
  pending: "Haven't answered",
  maybe: "Maybe",
  all: "Everyone",
};

/** Anything that isn't a known value (or is missing or repeated) means everyone. */
export function parseShow(value: string | string[] | undefined | null): GuestShow {
  const v = Array.isArray(value) ? value[0] : value;
  return GUEST_SHOW_VALUES.find((s) => s === v) ?? "all";
}

export function showOf(invitation: InvitationStatusEmbed): Exclude<GuestShow, "all"> {
  const a = attendanceOf(invitation);
  return a === "tentative" ? "maybe" : a;
}

export type GuestFilterCounts = Record<GuestShow, number>;

export function filterCounts(invitations: InvitationStatusEmbed[]): GuestFilterCounts {
  const counts: GuestFilterCounts = { all: 0, in_person: 0, virtual: 0, declined: 0, pending: 0, maybe: 0 };
  for (const inv of invitations) {
    counts.all += 1;
    counts[showOf(inv)] += 1;
  }
  return counts;
}

export function matchesShow(invitation: InvitationStatusEmbed, show: GuestShow): boolean {
  return show === "all" || showOf(invitation) === show;
}
