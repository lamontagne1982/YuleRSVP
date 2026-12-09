"use client";

import { useState } from "react";
import { Icon, type IconName } from "@/components/icons";
import { AMAZON_DISCLOSURE_LINE, amazonSearchHref } from "@/lib/amazon";
import { BANDS, RECIPIENTS, bandForLimit, catalogFor, priceBand, type BudgetBand, type CatalogIdea, type Recipient } from "@/lib/gift-catalog";
import { AmazonDisclosureLine } from "@/components/amazon-product-card";

const DEPT: Record<CatalogIdea["dept"], { icon: IconName; tone: string; label: string }> = {
  kitchen: { icon: "heart", tone: "bg-berry/10 text-berry", label: "Kitchen" },
  apparel: { icon: "star", tone: "bg-gold/15 text-gold-900", label: "Cozy clothes" },
  home: { icon: "sparkle", tone: "bg-pine/10 text-pine", label: "Home" },
  toys: { icon: "smile", tone: "bg-frost/10 text-frost", label: "Toys & games" },
};

function countClick(idea: string) {
  try {
    navigator.sendBeacon?.("/api/aff/click", new Blob([JSON.stringify({ partner: "amazon", idea: "catalog" })], { type: "text/plain" }));
  } catch {
    /* counting is best effort */
  }
  void idea;
}

/**
 * v6.9 curated gift ideas: a few clean cards, filtered by budget and who it's for.
 * "See it on Amazon" opens an Amazon search for the idea (site tag on the link).
 * With onAdd (a Secret Santa wish list), "Add to my list" puts it on the guest's list.
 */
export function GiftCatalog({
  tag,
  limit,
  limitLabel,
  onAdd,
  added,
  title = "Popular gift ideas",
  subtitle,
  start = 4,
}: {
  tag: string | null;
  /** The card's spending limit in dollars (null: none). */
  limit: number | null;
  /** "$30", shown on the default filter. */
  limitLabel?: string | null;
  onAdd?: (idea: CatalogIdea, href: string) => void;
  /** Idea ids already on the guest's list. */
  added?: Set<string>;
  title?: string;
  subtitle?: string;
  /** Cards shown before "Show more ideas". */
  start?: number;
}) {
  const [band, setBand] = useState<BudgetBand | "limit" | "all">(limit ? "limit" : "all");
  const [who, setWho] = useState<Recipient>("anyone");
  const [shown, setShown] = useState(start);
  const ideas = catalogFor({ band, recipient: who, limit });
  const visible = ideas.slice(0, shown);
  const limitBand = bandForLimit(limit);
  const bandChips: { id: BudgetBand | "limit" | "all"; label: string }[] = [
    ...(limit ? [{ id: "limit" as const, label: "Up to " + (limitLabel || "$" + limit) }] : [{ id: "all" as const, label: "Any price" }]),
    ...BANDS.filter((b) => !limit || b.min < limit || b.id === limitBand).map((b) => ({ id: b.id, label: b.label })),
  ];
  const chip = (on: boolean) =>
    "shrink-0 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 transition " + (on ? "bg-pine text-cream ring-pine" : "bg-white text-pine ring-line/70 hover:ring-pine/40");

  return (
    <section className="@container mt-4 min-w-0 rounded-2xl bg-white/70 p-3 ring-1 ring-line/60 sm:p-4" data-testid="gift-catalog" aria-label={title}>
      <h3 className="flex items-center gap-2 font-display text-lg font-semibold text-pine">
        <Icon name="gift" className="h-4 w-4 text-berry" />
        {title}
      </h3>
      {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}

      <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1" role="group" aria-label="Price">
        {bandChips.map((b) => (
          <button key={b.id} type="button" aria-pressed={band === b.id} onClick={() => { setBand(b.id); setShown(start); }} className={chip(band === b.id)}>
            {b.label}
          </button>
        ))}
      </div>
      <div className="mt-1.5 flex gap-1.5 overflow-x-auto pb-1" role="group" aria-label="Who it's for">
        {RECIPIENTS.map((r) => (
          <button key={r.id} type="button" aria-pressed={who === r.id} onClick={() => { setWho(r.id); setShown(start); }} className={chip(who === r.id)}>
            {r.id === "anyone" ? "For anyone" : r.label}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <p className="mt-3 text-sm text-muted">No ideas in that price range for this person yet. Try another price.</p>
      ) : (
        <ul className="mt-3 grid gap-2 @lg:grid-cols-2">
          {visible.map((idea) => {
            const href = amazonSearchHref(idea.search, idea.amazonDept, tag);
            const on = added?.has(idea.id) ?? false;
            const d = DEPT[idea.dept];
            return (
              <li key={idea.id} className="flex gap-3 rounded-2xl bg-white p-3 ring-1 ring-line/60" data-testid="catalog-card">
                <span aria-hidden="true" className={"flex h-12 w-12 shrink-0 items-center justify-center rounded-xl " + d.tone}>
                  <Icon name={d.icon} className="h-5 w-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm leading-snug font-semibold text-pine">{idea.title}</p>
                  <p className="text-xs leading-snug text-muted">{idea.blurb}</p>
                  <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px]">
                    <span className="rounded-full bg-cream-50 px-2 py-0.5 font-semibold text-pine ring-1 ring-line/60">{priceBand(idea)}</span>
                    <span className="rounded-full bg-cream-50 px-2 py-0.5 text-muted ring-1 ring-line/60">Best for: {idea.bestFor}</span>
                    {idea.popular && <span className="rounded-full bg-gold/15 px-2 py-0.5 font-semibold text-gold-900">Holiday favorite</span>}
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    <a
                      href={href}
                      target="_blank"
                      rel="sponsored noopener"
                      onClick={() => countClick(idea.id)}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-full bg-pine px-3 py-1.5 text-xs font-semibold text-cream hover:bg-pine/90"
                    >
                      See it on Amazon
                      <Icon name="external" className="h-3 w-3" />
                    </a>
                    {onAdd && (
                      <button
                        type="button"
                        aria-pressed={on}
                        onClick={() => onAdd(idea, href)}
                        className={"inline-flex min-h-9 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 transition " + (on ? "bg-pine/10 text-pine ring-pine/40" : "bg-white text-pine ring-line/70 hover:ring-gold")}
                      >
                        <Icon name={on ? "check" : "plus"} className="h-3 w-3" strokeWidth={2.6} />
                        {on ? "On my list" : "Add to my list"}
                      </button>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        {ideas.length > shown ? (
          <button type="button" onClick={() => setShown((n) => n + 6)} className="btn btn-sm btn-outline">
            Show more ideas ({ideas.length - shown})
          </button>
        ) : (
          <span />
        )}
        <p className="text-[11px] text-muted">Prices are typical ranges. Amazon shows today&apos;s price.</p>
      </div>
      {tag && (
        <div className="mt-2">
          <AmazonDisclosureLine text={AMAZON_DISCLOSURE_LINE} />
        </div>
      )}
    </section>
  );
}
