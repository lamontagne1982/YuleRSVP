"use client";

import { AmazonDisclosureLine, AmazonProductCard } from "@/components/amazon-product-card";
import { GiftCatalog } from "@/components/gift-catalog";
import { Icon } from "@/components/icons";
import { AMAZON_DISCLOSURE_LINE, type AmazonPick, type InviteShop } from "@/lib/amazon";
import type { CatalogIdea } from "@/lib/gift-catalog";

export function budgetLabel(budget: number | null | undefined, currency: string | null | undefined): string | null {
  if (!budget || budget <= 0) return null;
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: currency || "USD", maximumFractionDigits: 0 }).format(budget);
  } catch {
    return "$" + budget;
  }
}

/**
 * Gift ideas on the invitation (v6.9): the host's own Amazon picks (if any) as product
 * cards, then the curated catalog filtered to the card's spending limit. With onToggle /
 * onAddIdea (the guest's own wish list is open), each idea can be added in one tap.
 */
export function AmazonIdeas({
  shop,
  hostFirst,
  budget = null,
  currency = "USD",
  onToggle,
  added,
  onAddIdea,
  addedIdeas,
  forList = false,
  catalogTitle,
  catalogSubtitle,
  word = "Secret Santa",
}: {
  /** "Secret Santa" or "gift exchange", for the budget pill (v6.10). */
  word?: string;
  shop: InviteShop;
  hostFirst: string | null;
  budget?: number | string | null;
  currency?: string | null;
  onToggle?: (pick: AmazonPick) => void;
  /** ASINs already on the guest's list. */
  added?: Set<string>;
  onAddIdea?: (idea: CatalogIdea, href: string) => void;
  addedIdeas?: Set<string>;
  /** Shown inside the wish list (the wording says "your list"). */
  forList?: boolean;
  catalogTitle?: string;
  catalogSubtitle?: string;
}) {
  const who = hostFirst || "your host";
  const limitNum = typeof budget === "number" ? budget : Number(budget) || null;
  const limitLabel = budgetLabel(limitNum, currency);
  return (
    <div className="mt-5 grid min-w-0 grid-cols-1 gap-4">
      {shop.picks.length > 0 && (
        <section className="@container min-w-0 rounded-2xl bg-white/70 p-4 ring-1 ring-line/60" aria-labelledby="amazon-ideas-heading" data-testid="amazon-ideas">
          <h3 id="amazon-ideas-heading" className="flex items-center gap-2 font-display text-lg font-semibold text-pine">
            <Icon name="gift" className="h-4 w-4 text-berry" />
            Gift ideas from {who}
          </h3>
          <p className="mt-0.5 text-sm text-muted">
            {forList
              ? "Tap Add to my list for anything you'd like. View on Amazon opens the product in a new tab."
              : who.charAt(0).toUpperCase() + who.slice(1) + " picked these. View on Amazon opens the product in a new tab."}
          </p>
          <div className="mt-2">
            <AmazonDisclosureLine text={AMAZON_DISCLOSURE_LINE} />
          </div>
          <ul className="mt-3 grid gap-2 @lg:grid-cols-2">
            {shop.picks.map((p) => {
              const on = added?.has(p.asin) ?? false;
              return (
                <li key={p.id}>
                  <AmazonProductCard asin={p.asin} title={p.title} price={p.price} href={p.href} tagged={shop.tagged} images={shop.images} category={p.category}>
                    {onToggle && (
                      <button
                        type="button"
                        aria-pressed={on}
                        onClick={() => onToggle(p)}
                        className={"inline-flex min-h-9 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 transition " + (on ? "bg-pine/10 text-pine ring-pine/40" : "bg-white text-pine ring-line/70 hover:ring-gold")}
                      >
                        <Icon name={on ? "check" : "plus"} className="h-3 w-3" strokeWidth={2.6} />
                        {on ? "On my list" : "Add to my list"}
                      </button>
                    )}
                  </AmazonProductCard>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      <GiftCatalog
        tag={shop.tag}
        limit={limitNum && limitNum > 0 ? limitNum : null}
        limitLabel={limitLabel}
        onAdd={onAddIdea}
        added={addedIdeas}
        title={catalogTitle}
        subtitle={catalogSubtitle}
        word={word}
        pill={!forList}
      />
    </div>
  );
}
