/**
 * v6.20 "Find my invitation" (home page) and "Parties you're invited to" (dashboard):
 * what a guest may see about their OWN invitation. Safe for client and server.
 * The server builds these from public.find_my_invitations / my_invitations_v620 (017).
 */

export type FoundInvitation = {
  /** The name on this invitation ("Aunt Linda"): it's the person who typed the email or phone. */
  guestName: string;
  title: string;
  /** The host's full name ("Daniel Lamontagne"), or null when they haven't added one. */
  host: string | null;
  /** "Friday, December 25, 2026" */
  date: string;
  /** "1:00 PM" or null */
  time: string | null;
  /** "New York time" */
  zone: string | null;
  /** Their own private link: /invite/<token>. */
  inviteUrl: string;
  /** The video party, on party day, when they can join by video. */
  joinUrl: string | null;
  status: "accepted" | "tentative" | "declined" | "pending";
  statusLabel: string;
  inPerson: boolean;
  online: boolean;
  /** The phone line and this party's 7-digit code (only when dial-in is on and they can join by video). */
  phone: { display: string; number: string; code: string } | null;
  today: boolean;
  past: boolean;
};

export type FindResult =
  | { status: "match"; items: FoundInvitation[] }
  | { status: "no_match" | "invalid" | "limited" | "unavailable" | "error" };

export const STATUS_LABEL: Record<FoundInvitation["status"], string> = {
  accepted: "You said you're coming",
  tentative: "You said maybe",
  declined: "You said you can't make it",
  pending: "You haven't replied yet",
};

/** "tel:+15551234567" for a call button. */
export function telHref(number: string): string {
  return "tel:" + number.replace(/[^0-9+]/g, "");
}

/** "1234567" -> "123 4567", easier to read aloud and type. */
export function spacedCode(code: string): string {
  return /^[0-9]{7}$/.test(code) ? code.slice(0, 3) + " " + code.slice(3) : code;
}

/** "(555) 201-3344" for a US number on file; anything else as typed. */
export function displayContactPhone(raw: string | null | undefined): string | null {
  const v = (raw ?? "").trim();
  if (!v) return null;
  const d = v.replace(/\D/g, "");
  const us = d.length === 10 ? d : d.length === 11 && d.startsWith("1") ? d.slice(1) : null;
  return us ? "(" + us.slice(0, 3) + ") " + us.slice(3, 6) + "-" + us.slice(6) : v;
}
