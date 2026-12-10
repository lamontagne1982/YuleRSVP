"use client";

import { useEffect, useState } from "react";
import { AmazonDisclosureLine } from "@/components/amazon-product-card";
import { Icon } from "@/components/icons";
import { AMAZON_DISCLOSURE_LINE } from "@/lib/amazon";
import { GRAB_BAG_HOW, GRAB_CATEGORIES, budgetCents, grabBagHref } from "@/lib/grab-bag";
import { budgetLabel } from "./amazon-ideas";

function countClick() {
  try {
    navigator.sendBeacon?.("/api/aff/click", new Blob([JSON.stringify({ partner: "amazon", idea: "catalog" })], { type: "text/plain" }));
  } catch {
    /* counting is best effort */
  }
}

/**
 * v6.16 grab bag gift finder on the invitation: how it works, silly categories that open an Amazon search within
 * the card's budget, and a search box for anything silly. Search links only (nothing is named, so nothing is invented).
 */
export function GrabBagFinder({
  tag,
  budget,
  currency,
  onOpen,
  typeIn,
}: {
  tag: string | null;
  budget: number | string | null;
  currency: string | null;
  /** The demo tour only: handle the tap itself instead of opening Amazon. */
  onOpen?: (what: { kind: "category" | "search"; id: string; q: string }) => void;
  /** The demo tour only: type these words into the search box. */
  typeIn?: string;
}) {
  const [words, setWords] = useState("");
  useEffect(() => {
    if (!typeIn) return;
    let i = 0;
    let iv: number | undefined;
    const t = window.setTimeout(() => {
      iv = window.setInterval(() => {
        i += 1;
        setWords(typeIn.slice(0, i));
        if (i >= typeIn.length) window.clearInterval(iv);
      }, 70);
    }, 500);
    return () => {
      window.clearTimeout(t);
      window.clearInterval(iv);
    };
  }, [typeIn]);
  const limit = budgetLabel(typeof budget === "number" ? budget : Number(budget) || null, currency);
  const capped = budgetCents(budget, currency) !== null;
  const searchHref = grabBagHref(words, budget, currency, tag);
  return (
    <div className="mt-4" data-testid="grab-finder">
      <p className="flex items-start gap-2 text-sm font-semibold text-pine" data-testid="grab-how">
        <Icon name="gift" className="mt-0.5 h-4 w-4 shrink-0 text-berry" />
        {GRAB_BAG_HOW}
      </p>
      <h3 className="mt-4 font-display text-lg font-semibold text-pine">Find something gloriously silly</h3>
      <p className="text-xs text-muted">{capped && limit ? "Each search is already limited to " + limit + " and under." : "Pick a kind of silly and see what turns up on Amazon."}</p>
      <ul className="mt-3 grid grid-cols-2 gap-2 @lg:grid-cols-3" data-testid="grab-categories">
        {GRAB_CATEGORIES.map((c) => {
          const href = grabBagHref(c.search, budget, currency, tag);
          return (
            <li key={c.id} className="min-w-0">
              <a
                href={href ?? undefined}
                target="_blank"
                rel="noopener noreferrer sponsored"
                onClick={(e) => {
                  if (onOpen) {
                    e.preventDefault();
                    onOpen({ kind: "category", id: c.id, q: c.search });
                    return;
                  }
                  countClick();
                }}
                data-testid={"grab-cat-" + c.id}
                data-tour={"grab-cat-" + c.id}
                className="flex h-full min-h-20 flex-col justify-between rounded-2xl bg-white px-3.5 py-3 ring-1 ring-line/70 transition hover:ring-gold focus-visible:ring-2 focus-visible:ring-gold"
              >
                <span className="text-xl" aria-hidden="true">
                  {c.emoji}
                </span>
                <span className="mt-1 block text-[15px] leading-snug font-semibold text-pine">{c.label}</span>
                <span className="block text-xs text-muted">{c.hint}</span>
              </a>
            </li>
          );
        })}
      </ul>
      <form
        className="mt-3 flex flex-wrap gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (!searchHref) return;
          if (onOpen) {
            onOpen({ kind: "search", id: "search", q: words });
            return;
          }
          countClick();
          window.open(searchHref, "_blank", "noopener,noreferrer");
        }}
        data-testid="grab-search"
      >
        <label className="min-w-0 flex-1">
          <span className="sr-only">Search for anything silly</span>
          <input value={words} onChange={(e) => setWords(e.target.value)} maxLength={120} placeholder="Search for anything silly…" className="input" data-testid="grab-search-input" />
        </label>
        <button type="submit" className="btn btn-outline" disabled={!searchHref} data-testid="grab-search-go">
          Search Amazon
        </button>
      </form>
      <div className="mt-3">
        <AmazonDisclosureLine text={AMAZON_DISCLOSURE_LINE} />
      </div>
    </div>
  );
}
