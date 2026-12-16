"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon } from "@/components/icons";
import { AMAZON_DISCLOSURE_LINE, amazonSearchHref } from "@/lib/amazon";
import {
  AGES,
  CATALOG,
  DEPTS,
  RECIPIENTS,
  SORTS,
  browseCatalog,
  type AgeBand,
  type CatalogSort,
  ideaImage,
  priceBand,
  priceChips,
  type CatalogDept,
  type CatalogIdea,
  type PriceChip,
  type Recipient,
} from "@/lib/gift-catalog";
import { AmazonDisclosureLine } from "@/components/amazon-product-card";

function countClick() {
  try {
    navigator.sendBeacon?.("/api/aff/click", new Blob([JSON.stringify({ partner: "amazon", idea: "catalog" })], { type: "text/plain" }));
  } catch {
    /* counting is best effort */
  }
}

const chipClass = (on: boolean) =>
  "shrink-0 rounded-full px-3.5 py-2 text-xs font-semibold ring-1 transition active:scale-95 " +
  (on ? "bg-pine text-cream ring-pine shadow-sm" : "bg-white text-pine ring-line/70 hover:ring-pine/40");

/** "Budget up to $30": stays in view while a guest is wishing or shopping. */
export function BudgetPill({ label, word = "Secret Santa" }: { label: string | null; word?: string }) {
  if (!label) return null;
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-pine px-3 py-1.5 text-xs font-semibold text-cream shadow-sm" data-testid="budget-pill">
      <Icon name="gift" className="h-3.5 w-3.5 text-gold-300" />
      {word} budget: up to {label}
    </span>
  );
}

/**
 * One gift idea as a large card: a picture of the kind of gift, the typical price,
 * who it suits, and the two things you can do with it.
 */
export function GiftIdeaCard({
  idea,
  tag,
  limit,
  added = false,
  onAdd,
  note,
  size = "lg",
  onOpen,
}: {
  idea: CatalogIdea;
  tag: string | null;
  limit: number | null;
  added?: boolean;
  onAdd?: (idea: CatalogIdea, href: string) => void;
  /** The guest's own note (size, color), on the Santa's view. */
  note?: string | null;
  size?: "lg" | "sm";
  /** v6.24 tour: the "See it on Amazon" button opens the tour's example page instead of a link (one control, no nesting). */
  onOpen?: () => void;
}) {
  const href = amazonSearchHref(idea.search, idea.amazonDept, tag);
  const fits = limit !== null && idea.high <= limit;
  return (
    <article
      className={
        "group relative flex h-full flex-col overflow-hidden rounded-2xl bg-white text-left ring-1 shadow-sm transition duration-300 hover:-translate-y-1 hover:shadow-lift motion-reduce:transform-none " +
        (added ? "ring-2 ring-pine" : "ring-line/60")
      }
      data-testid="catalog-card"
      data-idea={idea.id}
    >
      <div className="relative aspect-[4/3] overflow-hidden bg-[#f7f1e6]">
        {/* eslint-disable-next-line @next/next/no-img-element -- small static illustrations; no optimizer needed */}
        <img
          src={ideaImage(idea.id)}
          alt=""
          loading="lazy"
          decoding="async"
          className="h-full w-full object-cover transition duration-500 ease-out group-hover:scale-[1.06] motion-reduce:transform-none"
        />
        <span className="absolute bottom-2 left-2 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-bold text-pine shadow-sm">{priceBand(idea)}</span>
        {idea.popular && size === "lg" && (
          <span className="absolute top-2 left-2 rounded-full bg-gold px-2.5 py-1 text-[10px] font-bold tracking-wide text-pine uppercase shadow-sm">Holiday favorite</span>
        )}
        {added && (
          <span className="gb-pop absolute top-2 right-2 flex h-8 w-8 items-center justify-center rounded-full bg-pine text-cream shadow-md" aria-hidden="true">
            <Icon name="check" className="h-4 w-4" strokeWidth={2.8} />
          </span>
        )}
      </div>
      <div className={"flex flex-1 flex-col " + (size === "lg" ? "p-3.5" : "p-3")}>
        <h4 className={"font-display leading-snug font-semibold text-pine " + (size === "lg" ? "text-[1.05rem]" : "text-[0.95rem]")}>{idea.title}</h4>
        <p className="mt-0.5 line-clamp-2 text-xs leading-snug text-muted">{note || idea.blurb}</p>
        {size === "lg" && (
          <p className="mt-1.5 text-[11px] text-muted">
            Best for: <span className="font-semibold text-pine">{idea.bestFor}</span>
            {fits && <span className="ml-1.5 font-semibold text-pine">· Fits the budget</span>}
          </p>
        )}
        <div className="mt-auto flex flex-wrap gap-1.5 pt-3">
          {onAdd && (
            <button
              type="button"
              aria-pressed={added}
              onClick={() => onAdd(idea, href)}
              className={
                "inline-flex min-h-9 flex-1 items-center justify-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition active:scale-95 " +
                (added ? "bg-pine/10 text-pine ring-1 ring-pine/40" : "bg-berry text-cream hover:bg-berry/90")
              }
            >
              <Icon name={added ? "check" : "plus"} className="h-3 w-3" strokeWidth={2.6} />
              {added ? "On my list" : "Add to my list"}
            </button>
          )}
          {onOpen ? (
            <button
              type="button"
              onClick={onOpen}
              className="inline-flex min-h-9 flex-1 items-center justify-center gap-1 rounded-full bg-pine px-3 py-1.5 text-xs font-semibold text-cream transition hover:bg-pine/90 active:scale-95"
              data-tour={"idea-" + idea.id}
              aria-label={"See " + idea.title + " on Amazon"}
            >
              See it on Amazon
              <Icon name="external" className="h-3 w-3" />
            </button>
          ) : (
          <a
            href={href}
            target="_blank"
            rel="sponsored noopener"
            onClick={countClick}
            className={
              "inline-flex min-h-9 items-center justify-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold transition active:scale-95 " +
              (onAdd ? "text-pine ring-1 ring-line/70 hover:ring-pine/40" : "flex-1 bg-pine text-cream hover:bg-pine/90")
            }
            aria-label={"See " + idea.title + " on Amazon"}
          >
            {onAdd ? "Amazon" : "See it on Amazon"}
            <Icon name="external" className="h-3 w-3" />
          </a>
          )}
        </div>
      </div>
    </article>
  );
}

export type Filters = { price: PriceChip; dept: CatalogDept | "all"; who: Recipient; age: AgeBand | "all"; sort: CatalogSort };
const browse = (f: Filters, limit: number | null, dept: CatalogDept | "all" = f.dept) =>
  browseCatalog({ price: f.price, dept, recipient: f.who, limit, age: f.age, sort: f.sort });

/** v6.12: the small selects (kind, who, age, sort) shared by the inline list and the big view. */
function MoreFilters({ filters, setFilters, limit, showKind = true }: { filters: Filters; setFilters: (f: Filters) => void; limit: number | null; showKind?: boolean }) {
  const sel = "input h-9 w-auto max-w-full py-0 text-xs";
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2" data-tour="catalog-more-filters" data-testid="catalog-more-filters">
      {showKind && (
        <label className="flex items-center gap-1.5 text-xs font-semibold text-muted">
          Kind
          <select value={filters.dept} onChange={(e) => setFilters({ ...filters, dept: e.target.value as CatalogDept | "all" })} className={sel} data-testid="filter-kind">
            {[{ id: "all" as const, label: "All gifts" }, ...DEPTS].map((d) => (
              <option key={d.id} value={d.id}>
                {d.label} ({browse(filters, limit, d.id).length})
              </option>
            ))}
          </select>
        </label>
      )}
      <label className="flex items-center gap-1.5 text-xs font-semibold text-muted">
        For
        <select value={filters.who} onChange={(e) => setFilters({ ...filters, who: e.target.value as Recipient })} className={sel} data-testid="filter-who">
          {RECIPIENTS.map((r) => (
            <option key={r.id} value={r.id}>
              {r.id === "anyone" ? "Anyone" : r.label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex items-center gap-1.5 text-xs font-semibold text-muted">
        Age
        <select value={filters.age} onChange={(e) => setFilters({ ...filters, age: e.target.value as AgeBand | "all" })} className={sel} data-testid="filter-age">
          {AGES.map((a) => (
            <option key={a.id} value={a.id}>
              {a.label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex items-center gap-1.5 text-xs font-semibold text-muted">
        Sort
        <select value={filters.sort} onChange={(e) => setFilters({ ...filters, sort: e.target.value as CatalogSort })} className={sel} data-testid="filter-sort">
          {SORTS.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

function PriceChips({ limit, limitLabel, value, onChange }: { limit: number | null; limitLabel?: string | null; value: PriceChip; onChange: (p: PriceChip) => void }) {
  return (
    <div className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]" role="group" aria-label="Price">
      {priceChips(limit, limitLabel).map((c) => (
        <button key={c.id} type="button" aria-pressed={value === c.id} onClick={() => onChange(c.id)} className={chipClass(value === c.id)}>
          {c.label}
        </button>
      ))}
    </div>
  );
}

/**
 * v6.10 the full-screen gift browser: big picture cards, departments, price chips
 * (the party's budget first) and who it's for. The budget stays in the header.
 */
export function GiftBrowser({
  open,
  onClose,
  tag,
  limit,
  limitLabel,
  filters,
  setFilters,
  onAdd,
  added,
  title,
  word,
}: {
  open: boolean;
  onClose: () => void;
  tag: string | null;
  limit: number | null;
  limitLabel?: string | null;
  filters: Filters;
  setFilters: (f: Filters) => void;
  onAdd?: (idea: CatalogIdea, href: string) => void;
  added?: Set<string>;
  title: string;
  word: string;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const [page, setPage] = useState(20);
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open, onClose]);
  if (!open || typeof document === "undefined") return null;

  const ideas = browse(filters, limit);
  const countIn = (d: CatalogDept | "all") => browse(filters, limit, d).length;
  const listCount = added?.size ?? 0;
  const shown = ideas.slice(0, page);

  return createPortal(
    <div className="gb-overlay fixed inset-0 z-50 flex flex-col bg-cream-50 text-pine" role="dialog" aria-modal="true" aria-label={title} data-testid="gift-browser">
      <header className="shrink-0 border-b border-line/60 bg-cream-50/95 backdrop-blur">
        <div className="mx-auto w-full max-w-7xl px-4 pt-3 pb-2 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-xl leading-tight font-semibold sm:text-2xl">{title}</h2>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <BudgetPill label={limitLabel ?? null} word={word} />
                <span className="text-xs text-muted">{ideas.length} {ideas.length === 1 ? "idea" : "ideas"}</span>
              </div>
            </div>
            <button ref={closeRef} type="button" onClick={onClose} className="btn btn-pine btn-sm shrink-0" data-testid="gift-browser-done">
              {onAdd ? (listCount ? "Done · " + listCount + " on my list" : "Done") : "Close"}
            </button>
          </div>
          <div className="mt-3 flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]" role="tablist" aria-label="Kinds of gifts">
            {[{ id: "all" as const, label: "All gifts" }, ...DEPTS].map((d) => {
              const n = countIn(d.id);
              const on = filters.dept === d.id;
              return (
                <button key={d.id} type="button" role="tab" aria-selected={on} disabled={!n && !on} onClick={() => setFilters({ ...filters, dept: d.id })} className={chipClass(on) + " disabled:opacity-40"}>
                  {d.label} <span className={on ? "text-cream/70" : "text-muted"}>{n}</span>
                </button>
              );
            })}
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <PriceChips limit={limit} limitLabel={limitLabel} value={filters.price} onChange={(price) => setFilters({ ...filters, price })} />
            <MoreFilters filters={filters} setFilters={setFilters} limit={limit} showKind={false} />
          </div>
        </div>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain" data-gift-scroll="">
        <div className="mx-auto w-full max-w-7xl px-4 py-5 sm:px-6">
          {ideas.length === 0 ? (
            <p className="rounded-2xl bg-white px-4 py-6 text-center text-sm text-muted ring-1 ring-line/60">Nothing here at that price. Try another price or kind of gift.</p>
          ) : (
            <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
              {shown.map((idea, i) => (
                <li key={idea.id} className="gb-in" style={{ animationDelay: Math.min(i % 20, 12) * 35 + "ms" }}>
                  <GiftIdeaCard idea={idea} tag={tag} limit={limit} onAdd={onAdd} added={added?.has(idea.id)} />
                </li>
              ))}
            </ul>
          )}
          {ideas.length > shown.length && (
            <div className="mt-5 text-center">
              <button type="button" className="btn btn-outline" onClick={() => setPage((p) => p + 20)} data-testid="gift-browser-more">
                Show more ({ideas.length - shown.length} left)
              </button>
            </div>
          )}
          <div className="mt-6 space-y-1.5 pb-4">
            <p className="text-[11px] text-muted">Pictures show the kind of gift. Prices are typical ranges; Amazon shows today&apos;s products and prices.</p>
            {tag && <AmazonDisclosureLine text={AMAZON_DISCLOSURE_LINE} />}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
}

/**
 * Gift ideas inline. v6.12: a compact filter bar (price chips, then "More filters" for
 * kind, who it's for, age and sort), six ideas at a time with "Show more", and "See all"
 * for the big view. 122 ideas; prices are typical ranges, never live prices.
 */
export function GiftCatalog({
  tag,
  limit,
  limitLabel,
  onAdd,
  added,
  title = "Popular gift ideas",
  subtitle,
  word = "Secret Santa",
  pill = true,
  initialPrice,
  pageSize = 6,
  onOpenIdea,
  onFilter,
}: {
  /** Show the budget pill (off when the wish list above already shows it). */
  pill?: boolean;
  tag: string | null;
  /** The card's spending limit in dollars (null: none). */
  limit: number | null;
  /** "$30", shown on the default filter and the budget pill. */
  limitLabel?: string | null;
  onAdd?: (idea: CatalogIdea, href: string) => void;
  /** Idea ids already on the guest's list. */
  added?: Set<string>;
  title?: string;
  subtitle?: string;
  /** "Secret Santa" or "gift exchange", for the budget pill. */
  word?: string;
  /** Kept for older callers. */
  start?: number;
  /** v6.12: the starting price chip (default: the budget). */
  initialPrice?: PriceChip;
  /** v6.12: ideas shown before "Show more". */
  pageSize?: number;
  /** v6.12 (tour): called instead of opening Amazon. */
  onOpenIdea?: (idea: CatalogIdea) => void;
  /** v6.12 (tour): a filter changed. */
  onFilter?: (f: Filters) => void;
}) {
  const [filters, setFiltersRaw] = useState<Filters>({ price: initialPrice ?? (limit ? "limit" : "all"), dept: "all", who: "anyone", age: "all", sort: "best" });
  const [open, setOpen] = useState(false);
  const [more, setMore] = useState(false);
  const [count, setCount] = useState(pageSize);
  const setFilters = (f: Filters) => {
    setFiltersRaw(f);
    setCount(pageSize);
    onFilter?.(f);
  };
  const ideas = browse(filters, limit);
  const row = ideas.slice(0, count);
  const extra = (filters.dept !== "all" ? 1 : 0) + (filters.who !== "anyone" ? 1 : 0) + (filters.age !== "all" ? 1 : 0) + (filters.sort !== "best" ? 1 : 0);

  return (
    <section className="@container mt-4 min-w-0 rounded-2xl bg-white/70 p-3 ring-1 ring-line/60 sm:p-4" data-testid="gift-catalog" data-tour="gift-catalog" aria-label={title}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="flex items-center gap-2 font-display text-lg font-semibold text-pine">
            <Icon name="gift" className="h-4 w-4 text-berry" />
            {title}
          </h3>
          {subtitle && <p className="mt-0.5 text-sm text-muted">{subtitle}</p>}
        </div>
        {pill && <BudgetPill label={limitLabel ?? null} word={word} />}
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2" data-tour="catalog-filters" data-testid="catalog-filters">
        <div className="min-w-0 flex-1">
          <PriceChips limit={limit} limitLabel={limitLabel} value={filters.price} onChange={(price) => setFilters({ ...filters, price })} />
        </div>
        <button type="button" onClick={() => setMore((m) => !m)} aria-expanded={more} className={chipClass(more || extra > 0)} data-tour="catalog-more" data-testid="catalog-more">
          <Icon name="settings" className="mr-1 inline h-3.5 w-3.5" />
          {more ? "Fewer filters" : extra ? "Filters · " + extra : "More filters"}
        </button>
      </div>
      {more && (
        <div className="mt-2 rounded-xl bg-cream/60 p-2.5">
          <MoreFilters filters={filters} setFilters={setFilters} limit={limit} />
        </div>
      )}
      <p className="mt-2 text-xs text-muted" data-testid="catalog-count">
        {ideas.length} {ideas.length === 1 ? "idea" : "ideas"}
        {extra || filters.price !== (limit ? "limit" : "all") ? " match" : ""}
      </p>

      {row.length === 0 ? (
        <p className="mt-3 text-sm text-muted">No ideas match. Try another price, or fewer filters.</p>
      ) : (
        <ul className="mt-2 grid grid-cols-2 gap-2.5 @md:grid-cols-3" data-testid="gift-row" data-tour="catalog-list">
          {row.map((idea) => (
            <li key={idea.id} className="gb-in min-w-0">
              {onOpenIdea ? (
                <GiftIdeaCard idea={idea} tag={null} limit={limit} size="sm" onOpen={() => onOpenIdea(idea)} />
              ) : (
                <GiftIdeaCard idea={idea} tag={tag} limit={limit} onAdd={onAdd} added={added?.has(idea.id)} size="sm" />
              )}
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          {ideas.length > row.length && (
            <button type="button" onClick={() => setCount((c) => c + pageSize)} className="btn btn-sm btn-outline" data-testid="catalog-show-more" data-tour="catalog-show-more">
              Show {Math.min(pageSize, ideas.length - row.length)} more
            </button>
          )}
          {!onOpenIdea && ideas.length > pageSize && (
            <button type="button" onClick={() => setOpen(true)} className="btn btn-sm btn-ghost" data-testid="gift-browse-all">
              <Icon name="grid" className="h-3.5 w-3.5" />
              See all {ideas.length} in a big view
            </button>
          )}
        </div>
        <p className="text-[11px] text-muted">Typical prices. Amazon shows today&apos;s.</p>
      </div>
      {tag && (
        <div className="mt-2">
          <AmazonDisclosureLine text={AMAZON_DISCLOSURE_LINE} />
        </div>
      )}
      {!onOpenIdea && (
        <GiftBrowser
          open={open}
          onClose={() => setOpen(false)}
          tag={tag}
          limit={limit}
          limitLabel={limitLabel}
          filters={filters}
          setFilters={setFilters}
          onAdd={onAdd}
          added={added}
          title={onAdd ? "Pick a few things you'd love" : title}
          word={word}
        />
      )}
    </section>
  );
}

/** Catalog ideas on a wish list, by stored idea_id ("cat-cocoa-set"). */
export function catalogFromWishId(ideaId: string | null | undefined): CatalogIdea | null {
  if (!ideaId || !ideaId.startsWith("cat-")) return null;
  return CATALOG.find((i) => i.id === ideaId.slice(4)) ?? null;
}
