import type { GiftMode } from "@/lib/types";

export const GIFT_MODE_LABELS: Record<GiftMode, string> = {
  none: "No gift exchange",
  grab_bag: "Grab bag",
  secret_santa: "Secret Santa",
};

export const CURRENCIES = ["USD", "CAD", "GBP", "EUR", "AUD"] as const;

/** "$25" / "£20" (no cents when whole). */
export function formatBudget(amount: number | string | null | undefined, currency = "USD"): string | null {
  if (amount === null || amount === undefined || amount === "") return null;
  const value = typeof amount === "string" ? Number(amount) : amount;
  if (!Number.isFinite(value) || value <= 0) return null;
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: Number.isInteger(value) ? 0 : 2,
      minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    }).format(value);
  } catch {
    return `${value} ${currency}`;
  }
}

/** "Bring one wrapped gift around $25". */
export function grabBagLine(amount: number | string | null | undefined, currency = "USD"): string {
  const budget = formatBudget(amount, currency);
  return budget ? `Bring one wrapped gift around ${budget}` : "Bring one wrapped gift";
}

/** Normalizes a wishlist link (adds https:// to bare domains); returns null if unusable. */
export function normalizeWishUrl(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;
  const withScheme = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (!url.hostname.includes(".")) return null;
    return url.toString();
  } catch {
    return null;
  }
}

/** "amazon.com" from a URL, for compact link chips. */
export function linkHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}
