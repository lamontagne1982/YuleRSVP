/**
 * How a host is named to guests (email From name, subjects, bodies, texts).
 * Never the raw email address. Order:
 *   1. profile display name
 *   2. username
 *   3. the first part of the name in the sign-up data
 *   4. a display name that is only the email's local part ("daniel.l"), tidied
 *   5. a neutral phrase
 */

export const NEUTRAL_HOST = "Someone who loves you";

const looksLikeEmail = (s: string) => /@/.test(s);
const clean = (s: string | null | undefined): string => (s ?? "").replace(/[\u0000-\u001f<>"\\]/g, "").replace(/\s+/g, " ").trim();
const usable = (s: string) => s.length > 0 && !looksLikeEmail(s) && !/^https?:/i.test(s);

function tidyHandle(s: string): string {
  return s
    .split(/[._-]+/)
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

export type HostNameInput = {
  displayName?: string | null;
  username?: string | null;
  /** Name from the sign-up form (auth metadata), if any. */
  signupName?: string | null;
  /** Used only to spot a display name that is just the email's local part; never returned. */
  email?: string | null;
};

export type HostName = {
  /** What to show guests: always safe to print. */
  name: string;
  /** True when there was no real name and the neutral phrase is used. */
  neutral: boolean;
};

export function resolveHostName(input: HostNameInput): HostName {
  const display = clean(input.displayName);
  const local = clean(input.email).split("@")[0]?.toLowerCase() ?? "";
  const displayIsHandle = Boolean(local) && display.toLowerCase() === local;

  if (usable(display) && !displayIsHandle) return { name: display.slice(0, 60), neutral: false };

  const username = clean(input.username);
  if (usable(username)) return { name: tidyHandle(username).slice(0, 60) || username, neutral: false };

  const signup = clean(input.signupName);
  if (usable(signup)) return { name: signup.split(" ")[0].slice(0, 60), neutral: false };

  if (usable(display) && /^[a-z][a-z._-]{1,30}$/i.test(display)) return { name: tidyHandle(display), neutral: false };

  return { name: NEUTRAL_HOST, neutral: true };
}

/** Guest-facing host name from the invite RPC: drops anything that looks like an email address. */
export function publicHostName(name: string | null | undefined): string | null {
  const n = clean(name);
  return usable(n) ? n : null;
}

/** RFC 5322 display-name: "Daniel via YuleRSVP". Quotes, brackets and control characters removed. */
export function viaDisplayName(host: HostName): string {
  const base = host.neutral ? "YuleRSVP" : `${host.name.slice(0, 40).trim()} via YuleRSVP`;
  return base;
}
