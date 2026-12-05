/**
 * Validate a `?from=` value so the "Back" link can only point inside this site.
 * Accepts a same-origin relative path like `/invite/abc123`; rejects absolute
 * URLs, protocol-relative `//evil.com`, backslashes and control characters.
 */
export function safeReturnPath(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const value = raw.trim();
  if (!value || value.length > 512) return null;
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) return null;
  if (/[\\\u0000-\u001f\u007f]/.test(value)) return null;
  try {
    const base = "https://yulersvp.invalid";
    const url = new URL(value, base);
    if (url.origin !== base) return null;
    if (url.pathname.startsWith("/santa")) return null; // no loops back to the tracker
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return null;
  }
}

export function backLinkFor(raw: unknown): { href: string; label: string } {
  const path = safeReturnPath(raw);
  if (!path) return { href: "/", label: "Back to YuleRSVP" };
  if (path.startsWith("/invite/")) return { href: path, label: "Back to my invitation" };
  if (path.startsWith("/cards/")) return { href: path, label: "Back to my card" };
  return { href: path, label: "Back" };
}
