import "server-only";
import { ideaById, type GiftIdea } from "@/lib/gift-ideas";
import { PARTNER_LABEL, type AffiliatePartner, type ShopLink } from "@/lib/affiliate-shared";

/**
 * v6.7 shopping links (spec 9.2), behind AFFILIATE_ENABLED (default off).
 * - Off unless AFFILIATE_ENABLED is exactly "true": every function returns null
 *   and pages look exactly as before.
 * - Web pages only. Never used in emails, texts or link previews.
 * - Links go to a search page for the idea's generic phrase, never a product.
 * - Nothing about the guest (names, emails, tokens, card ids) is ever sent; the
 *   only sub-id is the word "wishlist".
 * - Amazon gets a direct link (Amazon forbids redirect pages); the others go
 *   through /go/<partner>/<ideaId>, which only accepts known partners and ideas.
 */
export function affiliateOn(): boolean {
  return (process.env.AFFILIATE_ENABLED ?? "").trim() === "true";
}

const SEARCH: Record<Exclude<AffiliatePartner, "amazon">, (q: string) => string> = {
  goldbelly: (q) => `https://www.goldbelly.com/search?q=${q}`,
  uncommon_goods: (q) => `https://www.uncommongoods.com/search?q=${q}`,
  etsy: (q) => `https://www.etsy.com/search?q=${q}`,
  target: (q) => `https://www.target.com/s?searchTerm=${q}`,
  bookshop: (q) => `https://bookshop.org/search?keywords=${q}`,
};

const TEMPLATE_ENV: Record<Exclude<AffiliatePartner, "amazon" | "bookshop">, string> = {
  goldbelly: "GOLDBELLY_LINK_TEMPLATE",
  uncommon_goods: "UNCOMMON_GOODS_LINK_TEMPLATE",
  etsy: "ETSY_LINK_TEMPLATE",
  target: "TARGET_LINK_TEMPLATE",
};

/** The site-wide Amazon tag (AMAZON_ASSOCIATE_TAG), or null. v6.8: hosts can also save their own. */
export function amazonTag(): string | null {
  const tag = (process.env.AMAZON_ASSOCIATE_TAG ?? "").trim();
  return /^[A-Za-z0-9-]{3,40}$/.test(tag) ? tag : null;
}

function template(partner: keyof typeof TEMPLATE_ENV): string | null {
  const t = (process.env[TEMPLATE_ENV[partner]] ?? "").trim();
  return t.startsWith("https://") && t.includes("{url}") && t.length < 600 ? t : null;
}

function bookshopId(): string | null {
  const id = (process.env.BOOKSHOP_AFFILIATE_ID ?? "").trim();
  return /^[0-9A-Za-z_-]{1,20}$/.test(id) ? id : null;
}

/** Is this partner set up (flag on and its env present)? */
export function partnerReady(partner: AffiliatePartner, hostAmazonTag?: string | null): boolean {
  if (!affiliateOn()) return false;
  if (partner === "amazon") return (hostAmazonTag || amazonTag()) !== null;
  if (partner === "bookshop") return bookshopId() !== null;
  return template(partner) !== null;
}

/** The best set-up partner for an idea (a fit first, Amazon as the general fallback). */
export function partnerFor(idea: GiftIdea, hostAmazonTag?: string | null): AffiliatePartner | null {
  const wanted: AffiliatePartner[] =
    idea.id === "regional-treat" ? ["goldbelly", "amazon"]
    : idea.id === "paperback" ? ["bookshop", "amazon"]
    : idea.id === "mug" || idea.id === "journal" ? ["etsy", "uncommon_goods", "amazon"]
    : idea.category === "home" ? ["uncommon_goods", "target", "amazon"]
    : ["amazon", "target"];
  return wanted.find((p) => partnerReady(p, hostAmazonTag)) ?? null;
}

/** Where /go/<partner>/<ideaId> sends the click (null = not allowed). */
export function partnerDestination(partner: AffiliatePartner, ideaId: string): string | null {
  const idea = ideaById(ideaId);
  if (!idea || !partnerReady(partner) || partner === "amazon") return null;
  const q = encodeURIComponent(idea.label);
  if (partner === "bookshop") return `${SEARCH.bookshop(q)}&affiliate=${encodeURIComponent(bookshopId() as string)}`;
  const t = template(partner);
  if (!t) return null;
  return t.replaceAll("{url}", encodeURIComponent(SEARCH[partner](q))).replaceAll("{subid}", "wishlist");
}

/**
 * A shopping link for one idea, or null (flag off, unknown idea, nothing set up).
 * v6.8: `hostAmazonTag` (the host's own Amazon tracking ID) wins over the site-wide tag.
 */
export function partnerLink(ideaId: string | null | undefined, hostAmazonTag?: string | null): ShopLink | null {
  if (!affiliateOn() || !ideaId) return null;
  const idea = ideaById(ideaId);
  if (!idea) return null;
  const partner = partnerFor(idea, hostAmazonTag);
  if (!partner) return null;
  const rel = "sponsored nofollow noopener";
  const label = `Find it on ${PARTNER_LABEL[partner]}`;
  if (partner === "amazon") {
    const href = `https://www.amazon.com/s?k=${encodeURIComponent(idea.label)}&tag=${encodeURIComponent((hostAmazonTag || amazonTag()) as string)}`;
    return { href, rel, partner, label, beacon: true, ideaId: idea.id };
  }
  return { href: `/go/${partner}/${idea.id}`, rel, partner, label, beacon: false, ideaId: idea.id };
}
