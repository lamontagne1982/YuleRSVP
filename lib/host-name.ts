/**
 * How a host is named to guests (email From name, subjects, bodies, previews).
 * v6.5: only a real name the host typed (first + last name on their profile).
 * Never a username, an email address or the first part of one. With no name,
 * callers use neutral wording ("You're invited", "Your host").
 *
 * Formats:
 *   full  "Daniel Lamontagne"  private, addressed to one guest (invite page, email)
 *   short "Daniel L."          shared surfaces (the live room). v6.20: link previews use the full name
 *   first "Daniel"             friendly copy ("Ask Daniel to add me")
 */

export const NEUTRAL_HOST = "Your host";

const clean = (s: string | null | undefined): string =>
  (s ?? "").replace(/[\u0000-\u001f<>"\\]/g, "").replace(/\s+/g, " ").trim();

/** True when a "name" is really a handle: an email, URL, or has digits/underscores/dots between letters. */
export function looksLikeHandle(s: string | null | undefined): boolean {
  const n = clean(s);
  return !n || /@/.test(n) || /^(https?:|www\.)/i.test(n) || /[0-9_]/.test(n) || /[A-Za-z]\.[A-Za-z]/.test(n) || !/\p{L}/u.test(n);
}

export type HostNames = { full: string; short: string; first: string };

/** Split a clean full name into the three formats, or null if it isn't a usable name. */
export function hostNames(full: string | null | undefined): HostNames | null {
  const n = clean(full).slice(0, 80);
  if (looksLikeHandle(n)) return null;
  const parts = n.split(" ");
  const first = parts[0];
  const short = parts.length > 1 ? `${first} ${parts[parts.length - 1].charAt(0).toUpperCase()}.` : first;
  return { full: n, short, first };
}

export type HostNameInput = {
  firstName?: string | null;
  lastName?: string | null;
  /** profiles.display_name: kept in step with first/last by the database (v6.5). */
  displayName?: string | null;
  /** Ignored for naming (kept so older callers compile). */
  username?: string | null;
  signupName?: string | null;
  email?: string | null;
};

export type HostName = {
  /** Full name, or the neutral phrase. Always safe to print. */
  name: string;
  short: string;
  first: string;
  /** True when there is no real name and neutral wording is used. */
  neutral: boolean;
};

export function resolveHostName(input: HostNameInput): HostName {
  const typed = [clean(input.firstName), clean(input.lastName)].filter(Boolean).join(" ");
  // Exact copies of the email's first part or the username are what the old v4 default
  // wrote; a capitalized "Daniel" with daniel@… was typed by a person and is kept.
  const local = clean(input.email).split("@")[0] ?? "";
  const candidates = [typed, clean(input.displayName), clean(input.signupName)];
  for (const c of candidates) {
    if (!c) continue;
    if (c !== typed && (c === local || c.replace(/\s/g, "") === local || c === clean(input.username))) continue;
    const n = hostNames(c);
    if (n) return { name: n.full, short: n.short, first: n.first, neutral: false };
  }
  return { name: NEUTRAL_HOST, short: NEUTRAL_HOST, first: NEUTRAL_HOST, neutral: true };
}

/** Guest-facing host name from an RPC (already clean in the database): drops anything handle-like. */
export function publicHostName(name: string | null | undefined): string | null {
  return hostNames(name)?.full ?? null;
}

/** Friendly first name from an RPC host_name, or null. */
export function hostFirstName(name: string | null | undefined): string | null {
  return hostNames(name)?.first ?? null;
}

/** "Daniel L." from an RPC host_name, or null. */
export function hostShortName(name: string | null | undefined): string | null {
  return hostNames(name)?.short ?? null;
}

/** RFC 5322 display-name: "Daniel Lamontagne via YuleRSVP", or "YuleRSVP" with no name. */
export function viaDisplayName(host: HostName): string {
  return host.neutral ? "YuleRSVP" : `${host.name.slice(0, 40).trim()} via YuleRSVP`;
}

/** v6.6: the host tapped "Later" on the name prompt within the last 14 days. */
export function nameLaterActive(laterAt: string | null | undefined, now = Date.now()): boolean {
  if (!laterAt) return false;
  const t = new Date(laterAt).getTime();
  return Number.isFinite(t) && now - t < 14 * 86_400_000;
}
