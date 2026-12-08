/**
 * Wish-list idea chips (spec 8.3). Categories, not products, so nothing goes
 * stale. `from` is a typical low price in US dollars, used only to hide ideas
 * above the spending limit (never shown). No links: shopping links stay off.
 */
export type IdeaCategory = "cozy" | "treats" | "books" | "home" | "selfcare" | "desk";

export type GiftIdea = { id: string; label: string; category: IdeaCategory; from: number };

export const IDEA_CATEGORIES: { id: IdeaCategory; label: string }[] = [
  { id: "cozy", label: "Cozy" },
  { id: "treats", label: "Treats" },
  { id: "books", label: "Books & games" },
  { id: "home", label: "Home" },
  { id: "selfcare", label: "Self-care" },
  { id: "desk", label: "Desk" },
];

export const GIFT_IDEAS: GiftIdea[] = [
  { id: "cozy-socks", label: "Cozy socks", category: "cozy", from: 10 },
  { id: "throw-blanket", label: "Soft throw blanket", category: "cozy", from: 25 },
  { id: "slippers", label: "Warm slippers", category: "cozy", from: 20 },
  { id: "hat-gloves", label: "Knit hat and gloves", category: "cozy", from: 15 },
  { id: "neck-wrap", label: "Heated neck wrap", category: "cozy", from: 20 },
  { id: "robe", label: "Plush robe", category: "cozy", from: 35 },
  { id: "coffee", label: "Coffee sampler", category: "treats", from: 20 },
  { id: "tea", label: "Tea sampler", category: "treats", from: 15 },
  { id: "cocoa", label: "Hot cocoa kit", category: "treats", from: 15 },
  { id: "chocolates", label: "Gourmet chocolates", category: "treats", from: 15 },
  { id: "popcorn", label: "Gourmet popcorn tin", category: "treats", from: 18 },
  { id: "baking-mix", label: "Cookie or baking mix", category: "treats", from: 15 },
  { id: "spiced-nuts", label: "Spiced nuts", category: "treats", from: 14 },
  { id: "regional-treat", label: "A regional treat shipped to the door", category: "treats", from: 50 },
  { id: "paperback", label: "A good paperback", category: "books", from: 12 },
  { id: "puzzle", label: "Jigsaw puzzle", category: "books", from: 18 },
  { id: "card-game", label: "Card game", category: "books", from: 12 },
  { id: "board-game", label: "Board game", category: "books", from: 25 },
  { id: "reading-light", label: "Reading light", category: "books", from: 12 },
  { id: "journal", label: "Journal and a nice pen", category: "books", from: 15 },
  { id: "candle", label: "Scented candle", category: "home", from: 15 },
  { id: "mug", label: "Handmade mug", category: "home", from: 18 },
  { id: "plant", label: "Little plant", category: "home", from: 20 },
  { id: "frame", label: "Picture frame", category: "home", from: 15 },
  { id: "towels", label: "Kitchen towels", category: "home", from: 12 },
  { id: "cutting-board", label: "Cutting board", category: "home", from: 25 },
  { id: "bath-set", label: "Bath set", category: "selfcare", from: 20 },
  { id: "lip-balm", label: "Lip balm set", category: "selfcare", from: 10 },
  { id: "hand-cream", label: "Hand cream set", category: "selfcare", from: 12 },
  { id: "face-masks", label: "Face mask set", category: "selfcare", from: 15 },
  { id: "diffuser", label: "Aroma diffuser", category: "selfcare", from: 25 },
  { id: "desk-plant", label: "Desk plant", category: "desk", from: 15 },
  { id: "tumbler", label: "Insulated tumbler", category: "desk", from: 20 },
  { id: "organizer", label: "Desk organizer", category: "desk", from: 18 },
  { id: "charger", label: "Wireless charger", category: "desk", from: 20 },
  { id: "wrist-rest", label: "Keyboard wrist rest", category: "desk", from: 15 },
  { id: "notebooks", label: "Notebook set", category: "desk", from: 12 },
];

/** Category order by occasion: work-ish cards lead with Desk and Treats. */
export function categoryOrder(category: string | null | undefined): IdeaCategory[] {
  if (category && category !== "christmas" && category !== "birthday") {
    return ["desk", "treats", "cozy", "books", "home", "selfcare"];
  }
  return ["cozy", "treats", "books", "home", "selfcare", "desk"];
}

/** Ideas within the limit (no limit: all), in the occasion's category order. */
export function ideasFor(budget: number | string | null | undefined, category?: string | null): GiftIdea[] {
  const limit = budget === null || budget === undefined || budget === "" ? null : Number(budget);
  const order = categoryOrder(category);
  return GIFT_IDEAS.filter((i) => limit === null || !Number.isFinite(limit) || limit <= 0 || i.from <= limit).sort(
    (a, b) => order.indexOf(a.category) - order.indexOf(b.category),
  );
}

export function ideaById(id: string | null | undefined): GiftIdea | null {
  return GIFT_IDEAS.find((i) => i.id === id) ?? null;
}

export const MAX_WISHES = 15;
