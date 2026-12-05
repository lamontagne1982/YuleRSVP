/** Usernames: 3-20 characters, lowercase letters, numbers and underscores. Mirrors migrations/003_v5.sql. */
export const USERNAME_PATTERN = /^[a-z0-9][a-z0-9_]{1,18}[a-z0-9]$/;

const RESERVED = new Set([
  "admin", "administrator", "root", "support", "help", "yulersvp", "yule", "rsvp",
  "santa", "host", "hosts", "guest", "guests", "invite", "invites", "login", "signin",
  "signup", "register", "account", "settings", "dashboard", "api", "auth", "null",
  "undefined", "me", "team", "staff", "moderator", "system", "official", "noreply",
  "no_reply", "mail", "email", "security", "billing", "owner", "everyone",
]);

export function normalizeUsername(value: string): string {
  return value.trim().replace(/^@/, "").toLowerCase();
}

/** A friendly problem with the username's shape, or null if it looks fine. */
export function usernameProblem(value: string): string | null {
  const name = normalizeUsername(value);
  if (name.length < 3) return "At least 3 characters.";
  if (name.length > 20) return "20 characters at most.";
  if (!/^[a-z0-9_]+$/.test(name)) return "Use letters, numbers and underscores only.";
  if (!USERNAME_PATTERN.test(name)) return "Start and end with a letter or number.";
  if (RESERVED.has(name)) return "That username is reserved. Please pick another.";
  return null;
}

/** Turn "Daniel Lamontagne" into a starting suggestion like "daniel_lamontagne". */
export function suggestUsername(from: string): string {
  const base = from
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .split("@")[0]
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 20)
    .replace(/_+$/g, "");
  return base.length >= 3 ? base : "";
}
