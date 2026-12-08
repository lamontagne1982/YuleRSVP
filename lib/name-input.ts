import { looksLikeHandle } from "@/lib/host-name";

/** Tidy a typed first or last name (no brackets, quotes, @ or control characters). */
export function cleanNamePart(v: unknown): string {
  return typeof v === "string" ? v.replace(/[\u0000-\u001f<>"\\@]/g, "").replace(/\s+/g, " ").trim().slice(0, 40) : "";
}

/** Problem with a first/last name pair, or null. First name is required; last name is strongly encouraged. */
export function hostNameProblem(first: string, last: string, { requireLast = false } = {}): string | null {
  if (!first) return "Please add your first name.";
  if (looksLikeHandle(first) || (last && /[0-9_]/.test(last))) return "Please use your real name, as your guests know you.";
  if (requireLast && !last) return "Please add your last name too.";
  return null;
}
