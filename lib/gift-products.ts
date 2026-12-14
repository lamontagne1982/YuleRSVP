/**
 * v6.21: where real product details (photo, price, rating) will come from later,
 * for example Amazon's Creators API or PA-API. Today there is no product source,
 * so every idea is a kind of gift that opens an Amazon search. When a source is
 * added, return products here and the gift view shows them without other changes.
 */
export type GiftProduct = {
  title: string;
  href: string;
  imageUrl?: string | null;
  price?: string | null;
  rating?: number | null;
  reviewCount?: number | null;
};

export type GiftProductSource = {
  /** Products for one idea's search, already within the price limit when possible. */
  forIdea(search: string, limit: number | null): Promise<GiftProduct[]>;
};

/** No product source yet. */
export const giftProductSource: GiftProductSource | null = null;
