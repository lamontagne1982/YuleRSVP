/**
 * v6.16 grab bag gift finder: silly categories and a free search, each an Amazon search link that carries the
 * site's Associate tag and the card's budget as a price ceiling. Search links only: no product is named, so no
 * ASIN is ever invented. Amazon's price filter is rh=p_36:<min cents>-<max cents> (checked on amazon.com: a
 * "-2500" ceiling returned nothing over $24.99; low-price/high-price are rewritten to the same filter).
 * The Amazon tag belongs to the site (never a host); the disclosure line says so.
 */

export type GrabCategory = { id: string; label: string; hint: string; search: string; emoji: string };

export const GRAB_CATEGORIES: GrabCategory[] = [
  { id: "gag", label: "Gag gifts", hint: "Guaranteed groans", search: "funny gag gifts white elephant", emoji: "😂" },
  { id: "elephant", label: "White elephant favorites", hint: "The ones everyone fights over", search: "best white elephant gifts", emoji: "🐘" },
  { id: "gadgets", label: "Ridiculous gadgets", hint: "Useless, delightful", search: "ridiculous funny novelty gadgets", emoji: "🤖" },
  { id: "cardholder", label: "Funny gift card holders", hint: "Like a gift card in a toilet plunger", search: "funny gift card holder novelty", emoji: "🪠" },
  { id: "edible", label: "Edible oddities", hint: "Weird snacks and candy", search: "weird novelty candy funny snacks gift", emoji: "🍬" },
  { id: "holiday", label: "Holiday silliness", hint: "Festive and a little much", search: "funny silly holiday gifts", emoji: "🎄" },
];

/** The budget as Amazon's price ceiling in cents (USD only; null for no limit, another currency, or nonsense). */
export function budgetCents(budget: number | string | null | undefined, currency: string | null | undefined): number | null {
  if ((currency ?? "USD").toUpperCase() !== "USD") return null;
  const n = typeof budget === "number" ? budget : Number(budget);
  return Number.isFinite(n) && n > 0 && n < 100000 ? Math.round(n * 100) : null;
}

/** Words to search for: trimmed, no control characters, at most 120 characters; null when empty. */
export function cleanSearch(raw: string | null | undefined): string | null {
  const t = (raw ?? "").replace(/[\u0000-\u001f\u007f<>]/g, " ").replace(/\s+/g, " ").trim().slice(0, 120);
  return t.length > 0 ? t : null;
}

/** https://www.amazon.com/s?k=gift+card+plunger&rh=p_36%3A-3000&tag=yulersvp-20 */
export function grabBagHref(search: string, budget: number | string | null | undefined, currency: string | null | undefined, tag: string | null): string | null {
  const k = cleanSearch(search);
  if (!k) return null;
  const params = new URLSearchParams({ k });
  const cents = budgetCents(budget, currency);
  if (cents) params.set("rh", "p_36:-" + cents);
  if (tag) params.set("tag", tag);
  return "https://www.amazon.com/s?" + params.toString();
}

/** The one how-it-works line (grab bag is for people at the party; online guests do Secret Santa instead). */
export const GRAB_BAG_HOW = "Ship it to yourself, wrap it, and bring it to the party.";
