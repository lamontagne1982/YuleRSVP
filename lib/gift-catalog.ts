/**
 * v6.9 curated gift ideas (editorial, data-driven). Each idea is a well-known kind of
 * holiday gift with a typical price band, who it suits and what it's best for. They
 * open an Amazon search for the idea (with the site's tag), never a specific product,
 * so nothing goes stale and no price, rating or review count is ever made up.
 *
 * Bands are typical street prices for the kind of gift, shown as "about $15–25".
 * "popular" marks the evergreen best sellers of the season (editorial, not live data).
 * Departments lean to Kitchen, Cozy clothes, Home, and Toys & games.
 */
/** Catalog departments (v6.10 adds treats, self-care and gadgets). */
export type CatalogDept = "kitchen" | "treats" | "apparel" | "home" | "toys" | "selfcare" | "gadgets";

export const DEPTS: { id: CatalogDept; label: string }[] = [
  { id: "kitchen", label: "Kitchen" },
  { id: "treats", label: "Treats" },
  { id: "apparel", label: "Cozy clothes" },
  { id: "home", label: "Home" },
  { id: "toys", label: "Games & toys" },
  { id: "selfcare", label: "Self-care" },
  { id: "gadgets", label: "Gadgets" },
];

export type BudgetBand = "under15" | "15to25" | "25to50" | "50plus";
export type Recipient = "anyone" | "family" | "coworker" | "kid" | "teen";

export type CatalogIdea = {
  id: string;
  title: string;
  /** One short line: what it is. */
  blurb: string;
  /** Typical low and high price in US dollars (for the band and the limit filter). */
  low: number;
  high: number;
  dept: CatalogDept;
  recipients: Recipient[];
  /** "Best for" in everyday words. */
  bestFor: string;
  /** A seasonal favorite (shown first). */
  popular?: boolean;
  /** What to search for on Amazon. */
  search: string;
  /** Amazon department for the search (i=). */
  amazonDept: string;
};

export const BANDS: { id: BudgetBand; label: string; min: number; max: number }[] = [
  { id: "under15", label: "Under $15", min: 0, max: 15 },
  { id: "15to25", label: "$15–25", min: 15, max: 25 },
  { id: "25to50", label: "$25–50", min: 25, max: 50 },
  { id: "50plus", label: "$50+", min: 50, max: Infinity },
];

export const RECIPIENTS: { id: Recipient; label: string }[] = [
  { id: "anyone", label: "Anyone" },
  { id: "family", label: "Family" },
  { id: "coworker", label: "Coworker" },
  { id: "kid", label: "Kid" },
  { id: "teen", label: "Teen" },
];

const K = "kitchen", A = "fashion", H = "garden", T = "toys-and-games", G = "grocery", B = "beauty", E = "electronics";

export const CATALOG: CatalogIdea[] = [
  // Kitchen
  { id: "cocoa-set", title: "Hot cocoa gift set", blurb: "Cocoa, marshmallows and a mug or two.", low: 15, high: 25, dept: "kitchen", recipients: ["anyone", "family", "coworker", "kid"], bestFor: "Cozy nights in", popular: true, search: "hot cocoa gift set", amazonDept: K },
  { id: "holiday-mug", title: "Holiday mug", blurb: "A cheerful mug for coffee, tea or cocoa.", low: 10, high: 15, dept: "kitchen", recipients: ["anyone", "coworker", "family", "teen"], bestFor: "Easy office swap", popular: true, search: "christmas mug", amazonDept: K },
  { id: "insulated-tumbler", title: "Insulated tumbler", blurb: "Keeps coffee hot on the commute.", low: 20, high: 35, dept: "kitchen", recipients: ["anyone", "coworker", "teen", "family"], bestFor: "People on the go", popular: true, search: "insulated tumbler with lid", amazonDept: K },
  { id: "cookie-cutters", title: "Holiday cookie cutter set", blurb: "Stars, trees and snowflakes for baking day.", low: 8, high: 15, dept: "kitchen", recipients: ["family", "kid", "anyone"], bestFor: "Bakers and families", search: "christmas cookie cutter set", amazonDept: K },
  { id: "pour-over", title: "Pour-over coffee set", blurb: "A simple dripper and filters for slow mornings.", low: 20, high: 35, dept: "kitchen", recipients: ["anyone", "coworker", "family"], bestFor: "Coffee lovers", search: "pour over coffee maker set", amazonDept: K },
  { id: "tea-sampler", title: "Tea sampler", blurb: "A box of loose teas or tea bags to try.", low: 12, high: 25, dept: "kitchen", recipients: ["anyone", "coworker", "family"], bestFor: "Tea drinkers", search: "tea sampler gift box", amazonDept: K },
  { id: "cast-iron", title: "Small cast iron skillet", blurb: "Lasts for decades with a little care.", low: 20, high: 30, dept: "kitchen", recipients: ["family", "anyone"], bestFor: "Home cooks", search: "cast iron skillet 8 inch", amazonDept: K },
  { id: "spice-set", title: "Spice gift set", blurb: "A handful of blends to try in new recipes.", low: 20, high: 40, dept: "kitchen", recipients: ["family", "anyone"], bestFor: "Home cooks", search: "spice gift set", amazonDept: K },
  { id: "milk-frother", title: "Handheld milk frother", blurb: "Cafe-style foam at home.", low: 10, high: 20, dept: "kitchen", recipients: ["anyone", "coworker", "family"], bestFor: "Latte fans", search: "handheld milk frother", amazonDept: K },
  { id: "dutch-oven", title: "Enameled Dutch oven", blurb: "For soups, stews and bread all winter.", low: 50, high: 90, dept: "kitchen", recipients: ["family"], bestFor: "Big family gifts", search: "enameled cast iron dutch oven", amazonDept: K },
  // Cozy clothes
  { id: "cozy-socks", title: "Cozy socks", blurb: "Soft, warm socks in a holiday pattern.", low: 10, high: 20, dept: "apparel", recipients: ["anyone", "coworker", "family", "teen", "kid"], bestFor: "A sure thing for anyone", popular: true, search: "christmas fuzzy socks women men", amazonDept: A },
  { id: "slippers", title: "Warm slippers", blurb: "Memory-foam or fleece-lined slippers.", low: 20, high: 40, dept: "apparel", recipients: ["family", "anyone"], bestFor: "Cold floors", popular: true, search: "memory foam slippers", amazonDept: A },
  { id: "beanie-gloves", title: "Knit hat and gloves", blurb: "A matching set for winter walks.", low: 15, high: 25, dept: "apparel", recipients: ["anyone", "teen", "family"], bestFor: "Winter walks", search: "knit beanie gloves set", amazonDept: A },
  { id: "scarf", title: "Soft winter scarf", blurb: "A warm, simple scarf that goes with everything.", low: 15, high: 30, dept: "apparel", recipients: ["anyone", "family", "coworker"], bestFor: "A classy safe bet", search: "soft winter scarf", amazonDept: A },
  { id: "family-pajamas", title: "Matching holiday pajamas", blurb: "For the Christmas morning photo.", low: 20, high: 45, dept: "apparel", recipients: ["family", "kid"], bestFor: "Family photos", popular: true, search: "matching family christmas pajamas", amazonDept: A },
  { id: "ugly-sweater", title: "Ugly holiday sweater", blurb: "The party favorite, the louder the better.", low: 25, high: 40, dept: "apparel", recipients: ["anyone", "coworker", "teen"], bestFor: "Office parties", popular: true, search: "ugly christmas sweater", amazonDept: A },
  { id: "plush-robe", title: "Plush robe", blurb: "A soft robe for slow weekend mornings.", low: 30, high: 50, dept: "apparel", recipients: ["family"], bestFor: "Someone who deserves a rest", search: "plush fleece robe", amazonDept: A },
  { id: "touch-gloves", title: "Touchscreen gloves", blurb: "Text without taking them off.", low: 10, high: 20, dept: "apparel", recipients: ["teen", "coworker", "anyone"], bestFor: "Phone in hand", search: "touchscreen winter gloves", amazonDept: A },
  // Home
  { id: "throw-blanket", title: "Sherpa throw blanket", blurb: "Big, soft and made for the couch.", low: 20, high: 40, dept: "home", recipients: ["anyone", "family", "teen"], bestFor: "Movie nights", popular: true, search: "sherpa fleece throw blanket", amazonDept: H },
  { id: "candle", title: "Scented candle", blurb: "Pine, cinnamon or vanilla for the season.", low: 12, high: 25, dept: "home", recipients: ["anyone", "coworker", "family"], bestFor: "Easy office swap", popular: true, search: "christmas scented candle", amazonDept: H },
  { id: "string-lights", title: "Fairy string lights", blurb: "Warm little lights for a room or a jar.", low: 10, high: 20, dept: "home", recipients: ["teen", "anyone", "family"], bestFor: "Dorm rooms and shelves", search: "fairy string lights battery", amazonDept: H },
  { id: "photo-frame", title: "Picture frame", blurb: "Add a favorite photo from this year.", low: 12, high: 25, dept: "home", recipients: ["family", "anyone"], bestFor: "Grandparents", search: "picture frame 5x7", amazonDept: H },
  { id: "digital-frame", title: "Digital photo frame", blurb: "The family can send photos to it from far away.", low: 50, high: 100, dept: "home", recipients: ["family"], bestFor: "Grandparents far away", popular: true, search: "wifi digital picture frame", amazonDept: H },
  { id: "succulent", title: "Little succulent planter", blurb: "Easy to keep alive on a desk or sill.", low: 12, high: 25, dept: "home", recipients: ["coworker", "anyone"], bestFor: "Desks and windowsills", search: "succulent planter gift", amazonDept: H },
  { id: "diffuser", title: "Essential oil diffuser", blurb: "A calm mist with a soft glow.", low: 20, high: 35, dept: "home", recipients: ["anyone", "coworker", "family"], bestFor: "Winding down", search: "essential oil diffuser", amazonDept: H },
  { id: "heated-throw", title: "Heated throw blanket", blurb: "Warm in seconds on chilly nights.", low: 40, high: 70, dept: "home", recipients: ["family"], bestFor: "People who are always cold", popular: true, search: "heated throw blanket", amazonDept: H },
  { id: "ornament", title: "Personalized ornament", blurb: "A name or a year on the tree for good.", low: 10, high: 20, dept: "home", recipients: ["family", "kid", "anyone"], bestFor: "Keepsakes", search: "personalized christmas ornament", amazonDept: H },
  // Toys & games
  { id: "card-game", title: "Party card game", blurb: "Quick to learn, good for a crowd.", low: 15, high: 25, dept: "toys", recipients: ["anyone", "teen", "family", "coworker"], bestFor: "Game night", popular: true, search: "party card game for adults and family", amazonDept: T },
  { id: "jigsaw", title: "1000-piece jigsaw puzzle", blurb: "A winter scene for long evenings.", low: 15, high: 25, dept: "toys", recipients: ["family", "anyone"], bestFor: "Slow afternoons", popular: true, search: "1000 piece jigsaw puzzle winter", amazonDept: T },
  { id: "family-board-game", title: "Family board game", blurb: "One everyone from 8 to 80 can play.", low: 20, high: 35, dept: "toys", recipients: ["family", "kid"], bestFor: "The whole family", search: "family board game", amazonDept: T },
  { id: "building-set", title: "Building brick set", blurb: "A small set to build on Christmas morning.", low: 15, high: 50, dept: "toys", recipients: ["kid", "teen"], bestFor: "Builders", popular: true, search: "building brick set kids", amazonDept: T },
  { id: "art-kit", title: "Kids' art kit", blurb: "Markers, crayons and paper in one case.", low: 15, high: 30, dept: "toys", recipients: ["kid"], bestFor: "Little artists", search: "kids art set case", amazonDept: T },
  { id: "plush", title: "Holiday plush toy", blurb: "A soft friend for the season.", low: 10, high: 20, dept: "toys", recipients: ["kid"], bestFor: "Little ones", search: "christmas plush toy", amazonDept: T },
  { id: "stem-kit", title: "Science kit", blurb: "Hands-on experiments for curious kids.", low: 20, high: 40, dept: "toys", recipients: ["kid", "teen"], bestFor: "Curious minds", search: "science kit for kids", amazonDept: T },
  { id: "fidget-puzzle", title: "Brain-teaser puzzles", blurb: "Metal or wooden puzzles to fiddle with.", low: 10, high: 20, dept: "toys", recipients: ["teen", "coworker", "anyone"], bestFor: "Puzzle fans", search: "brain teaser puzzles set", amazonDept: T },
  // Treats (v6.10)
  { id: "cookie-tin", title: "Butter cookie tin", blurb: "A classic blue tin of crisp butter cookies.", low: 10, high: 20, dept: "treats", recipients: ["anyone", "coworker", "family"], bestFor: "A sweet, easy win", popular: true, search: "danish butter cookies tin", amazonDept: G },
  { id: "chocolate-box", title: "Chocolate gift box", blurb: "An assortment of truffles to share or not.", low: 15, high: 30, dept: "treats", recipients: ["anyone", "coworker", "family"], bestFor: "Chocolate lovers", popular: true, search: "chocolate truffle gift box", amazonDept: G },
  { id: "popcorn-tin", title: "Gourmet popcorn tin", blurb: "Caramel, cheddar and kettle corn in one tin.", low: 20, high: 40, dept: "treats", recipients: ["family", "coworker", "anyone"], bestFor: "Office sharing", search: "gourmet popcorn tin", amazonDept: G },
  { id: "hot-sauce", title: "Hot sauce sampler", blurb: "A few small bottles from mild to wild.", low: 20, high: 35, dept: "treats", recipients: ["anyone", "coworker", "teen"], bestFor: "People who like it spicy", search: "hot sauce gift set", amazonDept: G },
  { id: "coffee-sampler", title: "Coffee sampler", blurb: "Small bags of beans from around the world.", low: 20, high: 35, dept: "treats", recipients: ["anyone", "coworker", "family"], bestFor: "Coffee lovers", search: "coffee sampler gift set", amazonDept: G },
  { id: "peppermint-bark", title: "Peppermint bark", blurb: "Layers of chocolate and crushed candy cane.", low: 12, high: 25, dept: "treats", recipients: ["anyone", "family", "coworker", "kid"], bestFor: "Holiday sweet tooth", search: "peppermint bark gift", amazonDept: G },
  // Self-care (v6.10)
  { id: "bath-set", title: "Bath and body gift set", blurb: "Bath salts, lotion and a fizzy bath bomb.", low: 15, high: 30, dept: "selfcare", recipients: ["anyone", "family", "coworker", "teen"], bestFor: "A night off", popular: true, search: "bath and body gift set", amazonDept: B },
  { id: "sleep-mask", title: "Silk sleep mask", blurb: "Soft, light and kind to tired eyes.", low: 10, high: 20, dept: "selfcare", recipients: ["anyone", "coworker", "family"], bestFor: "Light sleepers", search: "silk sleep mask", amazonDept: B },
  { id: "hand-cream", title: "Hand cream trio", blurb: "Three rich creams for dry winter hands.", low: 12, high: 25, dept: "selfcare", recipients: ["anyone", "coworker", "family"], bestFor: "Easy office swap", search: "hand cream gift set", amazonDept: B },
  { id: "neck-massager", title: "Neck and shoulder massager", blurb: "Gentle heat and kneading after a long day.", low: 30, high: 50, dept: "selfcare", recipients: ["family", "anyone"], bestFor: "Desk workers", search: "neck shoulder massager with heat", amazonDept: B },
  // Gadgets (v6.10)
  { id: "power-bank", title: "Portable phone charger", blurb: "A slim battery for long days out.", low: 20, high: 35, dept: "gadgets", recipients: ["anyone", "teen", "coworker", "family"], bestFor: "People on the go", popular: true, search: "slim portable charger power bank", amazonDept: E },
  { id: "mini-speaker", title: "Mini Bluetooth speaker", blurb: "Small, loud and splash-proof.", low: 25, high: 50, dept: "gadgets", recipients: ["teen", "anyone", "family"], bestFor: "Music in any room", search: "mini bluetooth speaker waterproof", amazonDept: E },
  { id: "phone-stand", title: "Phone stand", blurb: "Holds a phone up for calls and recipes.", low: 10, high: 20, dept: "gadgets", recipients: ["coworker", "anyone", "family"], bestFor: "Video calls", search: "adjustable phone stand desk", amazonDept: E },
  { id: "book-light", title: "Clip-on book light", blurb: "A warm light for reading in bed.", low: 10, high: 20, dept: "gadgets", recipients: ["anyone", "family", "teen", "kid"], bestFor: "Bedtime readers", search: "clip on book light rechargeable", amazonDept: E },
  { id: "wireless-charger", title: "Wireless charging pad", blurb: "Set the phone down and it charges.", low: 15, high: 30, dept: "gadgets", recipients: ["anyone", "coworker", "teen"], bestFor: "Nightstands and desks", search: "wireless charging pad", amazonDept: E },
  { id: "rc-car", title: "Remote control car", blurb: "Fast, sturdy and fun indoors or out.", low: 25, high: 50, dept: "toys", recipients: ["kid"], bestFor: "Kids with energy to spare", search: "remote control car kids", amazonDept: T },
];

export function bandOf(idea: Pick<CatalogIdea, "low" | "high">): BudgetBand {
  const mid = (idea.low + idea.high) / 2;
  return mid < 15 ? "under15" : mid < 25 ? "15to25" : mid < 50 ? "25to50" : "50plus";
}

/** "about $15–25" (a typical range, never a live price). */
export function priceBand(idea: Pick<CatalogIdea, "low" | "high">): string {
  return idea.high >= 100 ? "about $" + idea.low + "+" : "about $" + idea.low + "–" + idea.high;
}

/** The band a spending limit falls in (the default filter on a card with a limit). */
export function bandForLimit(limit: number | string | null | undefined): BudgetBand | null {
  const n = limit === null || limit === undefined || limit === "" ? NaN : Number(limit);
  if (!Number.isFinite(n) || n <= 0) return null;
  return n <= 15 ? "under15" : n <= 25 ? "15to25" : n <= 50 ? "25to50" : "50plus";
}

export type CatalogFilter = { band: BudgetBand | "limit" | "all"; recipient: Recipient; limit: number | null };

/**
 * Ideas for a filter, best first: within the limit, popular seasonal picks first,
 * then those that fit the price best (closest to the limit without going over).
 */
export function catalogFor(f: CatalogFilter): CatalogIdea[] {
  const fitsBand = (i: CatalogIdea) => {
    if (f.band === "all") return true;
    if (f.band === "limit") return f.limit === null || i.low <= f.limit;
    const b = BANDS.find((x) => x.id === f.band) as (typeof BANDS)[number];
    const mid = (i.low + i.high) / 2;
    return mid >= b.min && mid < b.max;
  };
  const fitsWho = (i: CatalogIdea) => f.recipient === "anyone" || i.recipients.includes(f.recipient);
  const score = (i: CatalogIdea) => (i.popular ? 100 : 0) + (f.limit ? 50 - Math.min(50, Math.abs(f.limit - i.high)) : 0);
  return CATALOG.filter((i) => fitsBand(i) && fitsWho(i)).sort((a, b) => score(b) - score(a) || a.low - b.low);
}

/** The picture for an idea (an illustration of the kind of gift, never a specific product). */
export function ideaImage(id: string): string {
  return "/gifts/" + id + ".webp";
}

/**
 * v6.10 price chips for the gift browser: the party's budget first (the default),
 * then a few simple ranges. An idea fits a range when its typical price (the middle of
 * its low-high range) does, so "Under $25" never shows a $20-35 idea.
 */
export type PriceChip = "limit" | "under15" | "under25" | "25to50" | "all";

export function priceChips(limit: number | null, limitLabel?: string | null): { id: PriceChip; label: string }[] {
  const chips: { id: PriceChip; label: string }[] = [];
  if (limit) chips.push({ id: "limit", label: "Up to " + (limitLabel || "$" + limit) });
  if (!limit || limit > 15) chips.push({ id: "under15", label: "Under $15" });
  if (!limit || limit > 25) chips.push({ id: "under25", label: "Under $25" });
  chips.push({ id: "25to50", label: "$25–50" });
  chips.push({ id: "all", label: "Any price" });
  return chips;
}

export function fitsPrice(idea: Pick<CatalogIdea, "low" | "high">, chip: PriceChip, limit: number | null): boolean {
  if (chip === "all") return true;
  const mid = (idea.low + idea.high) / 2;
  if (chip === "limit") return limit === null || mid <= limit;
  if (chip === "under15") return mid <= 15;
  if (chip === "under25") return mid <= 25;
  return mid >= 25 && mid <= 50;
}

/** Ideas for the browser, best first (popular, then closest to the budget). */
export function browseCatalog(f: { price: PriceChip; dept: CatalogDept | "all"; recipient: Recipient; limit: number | null }): CatalogIdea[] {
  const score = (i: CatalogIdea) => (i.popular ? 100 : 0) + (f.limit ? 50 - Math.min(50, Math.abs(f.limit - i.high)) : 0);
  return CATALOG.filter(
    (i) => fitsPrice(i, f.price, f.limit) && (f.dept === "all" || i.dept === f.dept) && (f.recipient === "anyone" || i.recipients.includes(f.recipient)),
  ).sort((a, b) => score(b) - score(a) || a.low - b.low);
}

export function catalogIdea(id: string | null | undefined): CatalogIdea | null {
  return CATALOG.find((i) => i.id === id) ?? null;
}

/** Default "who for" from the occasion: work-ish cards start on Coworker. */
export function defaultRecipient(category: string | null | undefined): Recipient {
  return category && /office|work/.test(category) ? "coworker" : "anyone";
}
