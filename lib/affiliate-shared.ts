/**
 * v6.7 shopping links (spec 9). Browser-safe types and wording only; the link
 * building (which reads server env) is in lib/affiliate.ts.
 */
export const AFFILIATE_PARTNERS = ["amazon", "goldbelly", "uncommon_goods", "etsy", "target", "bookshop"] as const;
export type AffiliatePartner = (typeof AFFILIATE_PARTNERS)[number];

export const PARTNER_LABEL: Record<AffiliatePartner, string> = {
  amazon: "Amazon",
  goldbelly: "Goldbelly",
  uncommon_goods: "Uncommon Goods",
  etsy: "Etsy",
  target: "Target",
  bookshop: "Bookshop.org",
};

/** A built shopping link for one idea. */
export type ShopLink = {
  href: string;
  rel: string;
  partner: AffiliatePartner;
  label: string;
  /** Amazon: a direct link (no redirect page), so the click is counted with a beacon. */
  beacon: boolean;
  ideaId: string;
};

/** Always-visible text above the first shopping link (FTC: clear, close to the links). */
export const SHOP_DISCLOSURE = "Shopping links. We may earn a small commission if you buy through them. It never changes your price.";
export const AMAZON_DISCLOSURE = "As an Amazon Associate, YuleRSVP earns from qualifying purchases. Your price is the same.";
export const IDEA_ID_RE = /^[a-z0-9_-]{1,40}$/;

export function isPartner(value: unknown): value is AffiliatePartner {
  return typeof value === "string" && (AFFILIATE_PARTNERS as readonly string[]).includes(value);
}
