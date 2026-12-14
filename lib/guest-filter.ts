import { attendanceOf, type InvitationStatusEmbed } from "@/lib/rsvp";

/**
 * v6.17: the host's guest-list filter. It reads the replies already stored (responses.status and
 * responses.attend_mode), so it needs no new column. The choice lives in the address as ?show=.
 * v6.21: more chips (grab bag, Secret Santa, texts). The old ?show= values keep working.
 */
export type GuestShow = "all" | "in_person" | "virtual" | "declined" | "pending" | "maybe" | "grab" | "santa" | "texts" | "notexts" | "bringing";

export const GUEST_SHOW_VALUES: readonly GuestShow[] = ["in_person", "virtual", "declined", "pending", "maybe", "grab", "santa", "texts", "notexts", "bringing"];

/** Everyday words for each filter, in the order the chips appear. "maybe" only shows when an older reply used it. */
export const GUEST_FILTER_LABELS: Record<GuestShow, string> = {
  in_person: "Coming in person",
  virtual: "Joining online",
  declined: "Can't make it",
  pending: "Haven't answered",
  maybe: "Maybe",
  grab: "Bringing a grab bag gift",
  santa: "In the Secret Santa",
  texts: "Getting texts",
  notexts: "Not getting texts",
  bringing: "Bringing something",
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
  const counts: GuestFilterCounts = { all: 0, in_person: 0, virtual: 0, declined: 0, pending: 0, maybe: 0, grab: 0, santa: 0, texts: 0, notexts: 0, bringing: 0 };
  for (const inv of invitations) {
    counts.all += 1;
    counts[showOf(inv)] += 1;
  }
  return counts;
}

export function matchesShow(invitation: InvitationStatusEmbed, show: GuestShow): boolean {
  return show === "all" || showOf(invitation) === show;
}

/** v6.21: the extra facts a row carries, for the new chips. */
export type GuestFlags = { grab: boolean; santa: boolean; texts: boolean; bringing: boolean };

export function matchesShowV621(invitation: InvitationStatusEmbed, show: GuestShow, flags: GuestFlags): boolean {
  if (show === "grab") return flags.grab;
  if (show === "santa") return flags.santa;
  if (show === "texts") return flags.texts;
  if (show === "notexts") return !flags.texts;
  if (show === "bringing") return flags.bringing;
  return matchesShow(invitation, show);
}
