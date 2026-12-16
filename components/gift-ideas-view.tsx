"use client";

import { useMemo, useState } from "react";
import { Icon } from "@/components/icons";
import { amazonSearchHref } from "@/lib/amazon";
import { CATALOG, DEPTS, type CatalogDept, type CatalogIdea } from "@/lib/gift-catalog";
import type { GiftProduct } from "@/lib/gift-products";

/**
 * v6.21: the gift view a guest sees once they know who they're shopping for.
 * Clean category tiles, the recipient's own wishes first, then ideas sorted by the
 * group's price limit and what the recipient asked for. Simple filters: price,
 * who it's for, interests. Every idea opens a real Amazon search.
 */

const TILE: Record<CatalogDept, { from: string; to: string; icon: "gift" | "star" | "heart" | "sparkle" }> = {
  kitchen: { from: "#f6e3c5", to: "#e9c48c", icon: "gift" },
  treats: { from: "#f8d9d2", to: "#e9a89a", icon: "heart" },
  apparel: { from: "#d9e6f2", to: "#a9c4de", icon: "star" },
  home: { from: "#e3ecd9", to: "#b9cfa6", icon: "gift" },
  toys: { from: "#f3e3b8", to: "#e0c373", icon: "sparkle" },
  selfcare: { from: "#eadff0", to: "#c9b3da", icon: "heart" },
  gadgets: { from: "#dfe3ea", to: "#b3bccb", icon: "star" },
};

type PriceFilter = "limit" | "under25" | "any";

const words = (s: string) => s.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 3);

export function GiftIdeasView({
  name,
  budget,
  budgetLabel,
  wishes,
  tag,
  onOpenStore,
  products,
  showName = true,
}: {
  name: string;
  budget: number | null;
  budgetLabel: string | null;
  wishes: { label: string; note?: string | null }[];
  tag: string | null;
  onOpenStore?: (href: string) => void;
  /** Filled later by a product source (see lib/gift-products.ts). */
  products?: Record<string, GiftProduct[]>;
  /** v6.24: false when the name is already shown just above (the revealed name card), so it isn't said twice. */
  showName?: boolean;
}) {
  const [price, setPrice] = useState<PriceFilter>(budget !== null ? "limit" : "any");
  const [who, setWho] = useState<"anyone" | "kid" | "teen" | "adult">("anyone");
  const [dept, setDept] = useState<CatalogDept | "all">("all");

  const wishWords = useMemo(() => new Set(wishes.flatMap((w) => words(w.label + " " + (w.note ?? "")))), [wishes]);

  const ideas = useMemo(() => {
    const max = price === "limit" && budget !== null ? budget : price === "under25" ? 25 : null;
    const score = (i: CatalogIdea) => {
      const hit = words(i.title + " " + i.blurb + " " + i.search + " " + i.bestFor).filter((w) => wishWords.has(w)).length;
      const fits = budget !== null && i.high <= budget ? 2 : 0;
      return hit * 5 + fits + (i.popular ? 1 : 0);
    };
    return CATALOG.filter((i) => (max === null || i.low <= max))
      .filter((i) => dept === "all" || i.dept === dept)
      .filter((i) =>
        who === "anyone" ? true : who === "kid" ? i.recipients.includes("kid") : who === "teen" ? i.recipients.includes("teen") : i.recipients.some((r) => r === "anyone" || r === "family" || r === "coworker"),
      )
      .sort((a, b) => score(b) - score(a) || a.low - b.low)
      .slice(0, 12);
  }, [price, budget, dept, who, wishWords]);

  const open = (e: React.MouseEvent, href: string) => {
    if (onOpenStore) {
      e.preventDefault();
      onOpenStore(href);
    }
  };
  const chip = (on: boolean) =>
    "shrink-0 rounded-full px-3.5 py-2 text-xs font-semibold ring-1 transition " + (on ? "bg-pine text-cream ring-pine" : "bg-white text-pine ring-line/70 hover:ring-pine/40");

  return (
    <div className="space-y-5 text-left" data-testid="gift-ideas-view">
      {showName ? (
        <div className="rounded-2xl bg-pine px-5 py-4 text-cream">
          <p className="text-[11px] font-semibold tracking-[0.2em] text-gold-300 uppercase">You&apos;re shopping for</p>
          <p className="font-display text-2xl font-semibold" data-testid="gift-ideas-name">{name}</p>
          {budgetLabel && <p className="mt-1 text-sm text-cream/80">Price limit: {budgetLabel}</p>}
        </div>
      ) : (
        budgetLabel && <p className="inline-flex rounded-full bg-pine px-3.5 py-1.5 text-sm font-semibold text-cream" data-testid="gift-ideas-limit">Price limit: {budgetLabel}</p>
      )}

      {wishes.length > 0 && (
        <section data-testid="gift-ideas-wishes">
          <h3 className="font-display text-lg font-semibold text-pine">What {name} asked for</h3>
          <ul className="mt-2 grid gap-2 sm:grid-cols-2">
            {wishes.map((w, i) => {
              const href = amazonSearchHref(w.label.slice(0, 120), null, tag);
              return (
                <li key={w.label + i}>
                  <a href={href} target="_blank" rel="sponsored noopener" onClick={(e) => open(e, href)} className="flex items-center justify-between gap-3 rounded-2xl bg-white px-4 py-3 ring-1 ring-line/60 hover:ring-pine/40" data-testid="gift-wish" data-tour={onOpenStore ? "wish-open-" + i : undefined}>
                    <span className="min-w-0">
                      <span className="block font-semibold text-pine">{w.label}</span>
                      {w.note && <span className="block text-xs text-muted">{w.note}</span>}
                    </span>
                    <Icon name="external" className="h-4 w-4 shrink-0 text-berry" />
                  </a>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <section>
        <h3 className="font-display text-lg font-semibold text-pine">Browse by category</h3>
        <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-4" role="group" aria-label="Categories" data-testid="gift-categories">
          {DEPTS.map((d) => {
            const t = TILE[d.id];
            const on = dept === d.id;
            const href = amazonSearchHref(d.label.toLowerCase() + " gifts" + (budget ? " under " + Math.round(budget) + " dollars" : ""), null, tag);
            return (
              <div key={d.id} className={"overflow-hidden rounded-2xl ring-1 transition " + (on ? "ring-2 ring-pine" : "ring-line/60")}>
                <button type="button" aria-pressed={on} onClick={() => setDept(on ? "all" : d.id)} className="block w-full text-left" data-testid={"gift-category-" + d.id}>
                  <span className="flex aspect-[5/3] items-center justify-center" style={{ background: `linear-gradient(135deg, ${t.from}, ${t.to})` }}>
                    <Icon name={t.icon} className="h-7 w-7 text-pine/70" />
                  </span>
                  <span className="block bg-white px-2.5 py-2 text-xs font-semibold text-pine">{d.label}</span>
                </button>
                <a href={href} target="_blank" rel="sponsored noopener" onClick={(e) => open(e, href)} className="sr-only">
                  Search {d.label} gifts on Amazon
                </a>
              </div>
            );
          })}
        </div>
      </section>

      <div className="flex flex-wrap gap-1.5" data-testid="gift-filters">
        <div className="flex gap-1.5" role="group" aria-label="Price">
          {budget !== null && (
            <button type="button" aria-pressed={price === "limit"} onClick={() => setPrice("limit")} className={chip(price === "limit")}>
              Within {budgetLabel ?? "the price limit"}
            </button>
          )}
          <button type="button" aria-pressed={price === "under25"} onClick={() => setPrice("under25")} className={chip(price === "under25")}>
            Under $25
          </button>
          <button type="button" aria-pressed={price === "any"} onClick={() => setPrice("any")} className={chip(price === "any")}>
            Any price
          </button>
        </div>
        <label className="sr-only" htmlFor="gift-who">Who it&apos;s for</label>
        <select id="gift-who" value={who} onChange={(e) => setWho(e.target.value as typeof who)} className="rounded-full bg-white px-3 py-2 text-xs font-semibold text-pine ring-1 ring-line/70" data-testid="gift-who">
          <option value="anyone">Who it&apos;s for: anyone</option>
          <option value="adult">Adults</option>
          <option value="teen">Teens</option>
          <option value="kid">Kids</option>
        </select>
      </div>

      <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3" data-testid="gift-ideas-list">
        {ideas.map((i) => {
          const t = TILE[i.dept];
          const real = products?.[i.id]?.[0];
          const href = real?.href ?? amazonSearchHref(i.search, i.amazonDept, tag);
          return (
            <li key={i.id}>
              <a href={href} target="_blank" rel="sponsored noopener" onClick={(e) => open(e, href)} className="flex h-full flex-col overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-line/60 transition hover:-translate-y-0.5 hover:shadow-lift motion-reduce:transform-none" data-testid="gift-idea" data-tour={onOpenStore ? "idea-open-" + i.id : undefined}>
                <span className="relative flex aspect-[4/3] items-center justify-center" style={{ background: `linear-gradient(135deg, ${t.from}, ${t.to})` }}>
                  {real?.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element -- product photos come from the product source later
                    <img src={real.imageUrl} alt="" className="h-full w-full object-contain" loading="lazy" />
                  ) : (
                    <Icon name={t.icon} className="h-8 w-8 text-pine/60" />
                  )}
                  <span className="absolute bottom-2 left-2 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-bold text-pine shadow-sm">
                    {real?.price ?? `about $${i.low}–${i.high}`}
                  </span>
                </span>
                <span className="flex flex-1 flex-col p-3">
                  <span className="font-display text-[0.95rem] leading-snug font-semibold text-pine">{real?.title ?? i.title}</span>
                  {real?.rating != null && <span className="text-xs text-muted">{real.rating.toFixed(1)} stars{real.reviewCount ? ` (${real.reviewCount})` : ""}</span>}
                  <span className="mt-auto inline-flex items-center gap-1 pt-2 text-xs font-semibold text-berry">
                    See it on Amazon
                    <Icon name="external" className="h-3 w-3" />
                  </span>
                </span>
              </a>
            </li>
          );
        })}
      </ul>
      {ideas.length === 0 && <p className="rounded-xl bg-parchment/70 px-4 py-3 text-sm text-muted">No ideas match those filters. Try any price or another category.</p>}
    </div>
  );
}
