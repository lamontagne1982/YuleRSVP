"use client";

import { AmazonDisclosureLine, AmazonProductCard } from "@/components/amazon-product-card";
import { Icon } from "@/components/icons";
import { amazonDisclosure, type AmazonPick, type InviteShop } from "@/lib/amazon";

/**
 * v6.8: "Gift ideas from Daniel" on the invitation. The host's Amazon picks as
 * product cards, plus a few department links when the host has an Amazon tag.
 * With onToggle (the guest's own wish list is open), each card can be added to
 * their list in one tap.
 */
export function AmazonIdeas({
  shop,
  hostFirst,
  onToggle,
  added,
  forList = false,
}: {
  shop: InviteShop;
  hostFirst: string | null;
  onToggle?: (pick: AmazonPick) => void;
  /** ASINs already on the guest's list. */
  added?: Set<string>;
  /** Shown inside the wish list (the wording says "your list"). */
  forList?: boolean;
}) {
  if (shop.picks.length === 0 && shop.browse.length === 0) return null;
  const who = hostFirst || "your host";
  return (
    <section className="mt-5 rounded-2xl bg-white/70 p-4 ring-1 ring-line/60" aria-labelledby="amazon-ideas-heading" data-testid="amazon-ideas">
      <h3 id="amazon-ideas-heading" className="flex items-center gap-2 font-display text-lg font-semibold text-pine">
        <Icon name="gift" className="h-4 w-4 text-berry" />
        {shop.picks.length ? "Gift ideas from " + (hostFirst || "your host") : "Need gift ideas?"}
      </h3>
      <p className="mt-0.5 text-sm text-muted">
        {shop.picks.length
          ? forList
            ? "Tap Add to my list for anything you'd like. View on Amazon opens the product in a new tab."
            : who.charAt(0).toUpperCase() + who.slice(1) + " picked these. View on Amazon opens the product in a new tab."
          : "A few departments on Amazon to browse for holiday gifts."}
      </p>
      {shop.tagged && (
        <div className="mt-2">
          <AmazonDisclosureLine text={amazonDisclosure(shop.earner, hostFirst)} />
        </div>
      )}
      {shop.picks.length > 0 && (
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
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
      )}
      {shop.browse.length > 0 && (
        <div className="mt-3">
          <p className="text-xs font-semibold text-muted">Browse holiday gifts on Amazon</p>
          <ul className="mt-1.5 flex flex-wrap gap-2">
            {shop.browse.map((b) => (
              <li key={b.id}>
                <a
                  href={b.href}
                  target="_blank"
                  rel="sponsored noopener"
                  title={b.examples}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-white px-3 py-1.5 text-xs font-semibold text-pine ring-1 ring-line/70 hover:ring-gold"
                >
                  {b.label}
                  <Icon name="external" className="h-3 w-3" />
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
