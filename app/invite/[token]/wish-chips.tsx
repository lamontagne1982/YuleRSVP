"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { formatBudget, normalizeWishUrl } from "@/lib/gift";
import { AmazonProductCard } from "@/components/amazon-product-card";
import type { CatalogIdea } from "@/lib/gift-catalog";
import { amazonProductHref, amazonSearchHref, asinFromStoredUrl, canonicalAmazonUrl, cleanPrice, looksLikeAmazon, type AmazonPick, type InviteShop } from "@/lib/amazon";
import { AmazonIdeas } from "./amazon-ideas";
import { BudgetPill, catalogFromWishId } from "@/components/gift-catalog";
import { ideaImage } from "@/lib/gift-catalog";
import { IDEA_CATEGORIES, ideasFor, MAX_WISHES, type IdeaCategory } from "@/lib/gift-ideas";
import type { WishlistItem } from "@/lib/types";
import { lookupAmazonLink, saveWishlist } from "./actions";

type Status = "idle" | "saving" | "saved" | "error";

/**
 * v6.6 wish list (spec 8.1): tap idea chips grouped by budget, or add "Something
 * else" with an optional link and size/color. Autosaves after a short pause.
 * Only the guest's own Secret Santa can read it (enforced in the database).
 */
export function WishChips({
  token,
  initial,
  budget,
  currency,
  category,
  giftWord,
  shop = null,
  hostFirst = null,
  catalog = true,
}: {
  /** v6.9: show the curated gift ideas (off once names are drawn; the giver's own ideas show above). */
  catalog?: boolean;
  token: string;
  initial: WishlistItem[];
  /** v6.8 Amazon gift ideas and links (null: off, or migration 011 not run yet). */
  shop?: InviteShop | null;
  hostFirst?: string | null;
  budget: number | string | null;
  currency: string;
  category: string;
  giftWord: string;
}) {
  // Typed prices come back separately (migration 011), so they survive the next autosave.
  const [picks, setPicks] = useState<WishlistItem[]>(() =>
    initial.map((w) => (w.url && !w.price && shop?.myPrices[w.url] ? { ...w, price: shop.myPrices[w.url] } : w)),
  );
  const [status, setStatus] = useState<Status>("idle");
  const [filter, setFilter] = useState<IdeaCategory | "all">("all");
  const [other, setOther] = useState("");
  const [link, setLink] = useState("");
  const [note, setNote] = useState("");
  const [price, setPrice] = useState("");
  const [looking, setLooking] = useState(false);
  const [showLink, setShowLink] = useState(false);
  const [showNote, setShowNote] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const latest = useRef(picks);
  // v6.11: "Saved ✓" on each item the server has confirmed.
  const keyOf = (w: WishlistItem) => (w.idea_id || w.url || w.label) + "|" + (w.note ?? "");
  const [savedKeys, setSavedKeys] = useState<Set<string>>(() => new Set(initial.map(keyOf)));
  const first = useRef(true);

  const ideas = ideasFor(budget, category);
  const shown = filter === "all" ? ideas : ideas.filter((i) => i.category === filter);
  const cats = IDEA_CATEGORIES.filter((c) => ideas.some((i) => i.category === c.id));
  const limit = formatBudget(budget, currency);
  const pickedIds = new Set(picks.map((p) => p.idea_id).filter(Boolean));
  const pickedAsins = new Set(picks.map((p) => asinFromStoredUrl(p.url)).filter((a): a is string => Boolean(a)));
  const amazonLink = shop !== null && looksLikeAmazon(link || (/^(https?:\/\/|www\.)\S+$/i.test(other.trim()) ? other : ""));

  async function save(list: WishlistItem[]) {
    setStatus("saving");
    const result = await saveWishlist(token, list);
    if (result.error) {
      setStatus("error");
      setSaveError(result.error);
      return;
    }
    setSaveError(null);
    setSavedKeys(new Set(list.map(keyOf)));
    if (latest.current === list) setStatus("saved");
  }

  useEffect(() => {
    latest.current = picks;
    if (first.current) {
      first.current = false;
      return;
    }
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => void save(picks), 600);
    return () => {
      if (timer.current) clearTimeout(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- save is stable enough; picks drives autosave
  }, [picks]);

  function toggleIdea(id: string, label: string) {
    setError(null);
    setPicks((list) => {
      if (list.some((p) => p.idea_id === id)) return list.filter((p) => p.idea_id !== id);
      if (list.length >= MAX_WISHES) {
        setError(`Your list holds ${MAX_WISHES} items.`);
        return list;
      }
      return [...list, { label, url: null, kind: "idea", idea_id: id }];
    });
  }

  /** v6.9 curated idea: stored as an Amazon search link (tagged with the site tag when shown). */
  function toggleCatalog(idea: CatalogIdea) {
    setError(null);
    const id = "cat-" + idea.id;
    if (picks.some((p) => p.idea_id === id)) {
      setPicks((list) => list.filter((p) => p.idea_id !== id));
      return;
    }
    if (picks.length >= MAX_WISHES) {
      setError(`Your list holds ${MAX_WISHES} items.`);
      return;
    }
    setPicks((list) => [...list, { label: idea.title, url: amazonSearchHref(idea.search, idea.amazonDept, null), kind: "idea", idea_id: id }]);
  }

  function toggleAmazon(pick: AmazonPick) {
    setError(null);
    const url = canonicalAmazonUrl(pick.asin);
    if (picks.some((p) => p.url === url)) {
      setPicks((list) => list.filter((p) => p.url !== url));
      return;
    }
    if (picks.length >= MAX_WISHES) {
      setError(`Your list holds ${MAX_WISHES} items.`);
      return;
    }
    setPicks((list) => [...list, { label: pick.title, url, kind: "custom", price: pick.price }]);
  }

  async function addOther(event: React.FormEvent) {
    event.preventDefault();
    if (looking) return;
    setError(null);
    let label = other.trim();
    let url = link.trim();
    // Pasting a link into the main field moves it to the link field (an Amazon link is read right away).
    if (!url && /^(https?:\/\/|www\.)\S+$/i.test(label)) {
      url = label;
      label = "";
      if (!(shop && looksLikeAmazon(url))) {
        setLink(url);
        setOther("");
        setShowLink(true);
        setError("What is it? Add a few words, like “blue scarf”.");
        return;
      }
    }
    if (picks.length >= MAX_WISHES) {
      setError(`Your list holds ${MAX_WISHES} items.`);
      return;
    }
    let clean: string | null = null;
    if (url && shop && looksLikeAmazon(url)) {
      // v6.8: Amazon links are stored as the plain product page, so they link the same way for everyone.
      setLooking(true);
      const found = await lookupAmazonLink(token, url);
      setLooking(false);
      if (found.error || !found.data) {
        setLink(url);
        setShowLink(true);
        setError(found.error ?? "We couldn't read that Amazon link.");
        return;
      }
      clean = found.data.url;
      if (!label && found.data.titleHint) label = found.data.titleHint;
      if (!label) {
        setLink(clean);
        setOther("");
        setShowLink(true);
        setError("Got the Amazon link. What is it? Add a few words, like “cozy throw blanket”.");
        return;
      }
    } else if (url) {
      clean = normalizeWishUrl(url);
      if (!clean) {
        setError("That link doesn't look right.");
        return;
      }
    }
    if (!label) return;
    if (label.length > 200) label = label.slice(0, 200);
    const typedPrice = clean ? cleanPrice(price) : null;
    setPicks((list) => [...list, { label, url: clean, kind: "custom", note: note.trim() || null, ...(typedPrice ? { price: typedPrice } : {}) }]);
    setOther("");
    setLink("");
    setNote("");
    setPrice("");
  }

  return (
    <div className="mt-5" data-testid="wish-chips">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-display text-lg font-semibold text-pine">
          Your wish list <span className="font-sans text-sm font-normal text-muted">(optional)</span>
        </p>
        <BudgetPill label={limit} word={giftWord === "Secret Santa" ? "Secret Santa" : "Gift"} />
      </div>
      <p className="text-sm text-muted">Add two or three things you&apos;d love, or skip it. A good guess works too. Only your {giftWord} will see this.</p>

      {shop && catalog && (
        <AmazonIdeas
          shop={shop}
          hostFirst={hostFirst}
          budget={typeof budget === "number" ? budget : Number(budget) || null}
          currency={currency}
          onToggle={toggleAmazon}
          added={pickedAsins}
          onAddIdea={(idea) => toggleCatalog(idea)}
          addedIdeas={new Set([...pickedIds].filter((x): x is string => typeof x === "string" && x.startsWith("cat-")).map((x) => x.slice(4)))}
          forList
          catalogTitle="Ideas to add to your list"
          catalogSubtitle={"Tap Add to my list and your " + giftWord + " gets a link to it."}
          word={giftWord === "Secret Santa" ? "Secret Santa" : "Gift"}
        />
      )}

      {!shop && (<>
      <div className="mt-3 flex items-center gap-2 overflow-x-auto pb-1 text-xs" role="group" aria-label="Idea categories">
        <span className="shrink-0 font-semibold text-muted">{limit ? `Ideas up to ${limit}` : "Ideas"}</span>
        {[{ id: "all" as const, label: "All" }, ...cats].map((c) => (
          <button
            key={c.id}
            type="button"
            aria-pressed={filter === c.id}
            onClick={() => setFilter(c.id)}
            className={`shrink-0 rounded-full px-3 py-1.5 font-semibold ring-1 transition ${filter === c.id ? "bg-pine text-cream ring-pine" : "bg-white text-pine ring-line/70 hover:ring-pine/40"}`}
          >
            {c.label}
          </button>
        ))}
      </div>

      <ul className="mt-3 flex flex-wrap gap-2">
        {shown.map((idea) => {
          const on = pickedIds.has(idea.id);
          return (
            <li key={idea.id}>
              <button
                type="button"
                aria-pressed={on}
                onClick={() => toggleIdea(idea.id, idea.label)}
                className={`inline-flex min-h-11 items-center gap-1.5 rounded-full px-4 py-2 text-sm font-semibold ring-1 transition ${on ? "bg-pine text-cream ring-pine" : "bg-white text-pine ring-line/70 hover:ring-gold"}`}
              >
                <Icon name={on ? "check" : "plus"} className="h-3.5 w-3.5" strokeWidth={2.6} />
                {idea.label}
              </button>
            </li>
          );
        })}
      </ul>
      </>)}

      <div className="mt-5">
        <p className="text-sm font-semibold text-pine">Your picks ({picks.length})</p>
        {picks.length === 0 ? (
          <p className="mt-1 text-sm text-muted">Nothing yet. Tap an idea above.</p>
        ) : (
          <ul className="mt-2 divide-y divide-line/50 rounded-2xl bg-white ring-1 ring-line/60">
            {picks.map((p, i) => {
              const asin = shop ? asinFromStoredUrl(p.url) : null;
              if (asin && shop) {
                return (
                  <li key={`a-${asin}-${i}`} className="px-2 py-2">
                    <AmazonProductCard asin={asin} title={p.label} price={p.price ?? null} note={p.note ?? null} href={amazonProductHref(asin, shop.tag)} tagged={shop.tagged} images={shop.images} compact>
                      <button
                        type="button"
                        onClick={() => setPicks((list) => list.filter((_, j) => j !== i))}
                        className="inline-flex min-h-9 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold text-muted ring-1 ring-line/70 hover:bg-berry/10 hover:text-berry"
                        aria-label={`Remove ${p.label}`}
                      >
                        <Icon name="x" className="h-3 w-3" />
                        Remove
                      </button>
                    </AmazonProductCard>
                  </li>
                );
              }
              return (
              <li key={`${p.idea_id ?? "c"}-${i}`} className="flex items-center gap-3 px-4 py-2.5">
                {catalogFromWishId(p.idea_id) && (
                  // eslint-disable-next-line @next/next/no-img-element -- small static illustration
                  <img src={ideaImage(catalogFromWishId(p.idea_id)!.id)} alt="" className="h-11 w-14 shrink-0 rounded-lg bg-[#f7f1e6] object-cover" />
                )}
                <span className="min-w-0 flex-1 text-sm">
                  <span className="text-pine">{p.label}</span>
                  {savedKeys.has(keyOf(p)) && (
                    <span className="ml-2 inline-flex items-center gap-0.5 rounded-full bg-pine/10 px-2 py-0.5 align-middle text-[10px] font-semibold text-pine" data-testid="wish-saved">
                      Saved ✓
                    </span>
                  )}
                  {p.note && <span className="block text-xs text-muted">{p.note}</span>}
                  {p.url && <span className="block truncate text-xs text-muted">{p.idea_id?.startsWith("cat-") ? "Amazon search" : p.url}</span>}
                </span>
                <button
                  type="button"
                  onClick={() => setPicks((list) => list.filter((_, j) => j !== i))}
                  className="icon-btn h-9 w-9 text-muted hover:bg-berry/10 hover:text-berry"
                  aria-label={`Remove ${p.label}`}
                >
                  <Icon name="x" className="h-4 w-4" />
                </button>
              </li>
              );
            })}
          </ul>
        )}
        {(() => {
          const n = picks.filter((p) => savedKeys.has(keyOf(p))).length;
          if (!n) return null;
          return (
            <p className="mt-2 flex items-center gap-1.5 text-sm font-semibold text-pine" data-testid="wish-summary">
              <Icon name="check" className="h-4 w-4" strokeWidth={2.6} />
              {n} {n === 1 ? "idea" : "ideas"} saved. Your {giftWord} can see {n === 1 ? "it" : "them"}.
            </p>
          );
        })()}
        {picks.length > 0 && picks.length < 3 && <p className="mt-1 text-xs text-muted">Two or three ideas give your {giftWord} a nice choice. Totally optional.</p>}
        {picks.length >= 8 && <p className="mt-1.5 text-xs text-muted">A handful of ideas is plenty.</p>}
      </div>

      <form onSubmit={addOther} className="mt-4">
        <div className="flex gap-2">
          <label className="min-w-0 flex-1">
            <span className="sr-only">Something else</span>
            <input value={other} onChange={(e) => setOther(e.target.value)} maxLength={shop ? 2000 : 200} placeholder={shop ? "Something else, or paste an Amazon link" : "Something else"} className="input" />
          </label>
          <button type="submit" className="btn btn-outline" disabled={looking || (!other.trim() && !(shop && link.trim() && looksLikeAmazon(link)))}>
            {looking ? "Reading…" : "Add"}
          </button>
        </div>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs">
          {!showLink && (
            <button type="button" className="font-semibold text-berry hover:underline" onClick={() => setShowLink(true)}>
              Add a link
            </button>
          )}
          {!showNote && (
            <button type="button" className="font-semibold text-berry hover:underline" onClick={() => setShowNote(true)}>
              Add a size or color
            </button>
          )}
        </div>
        {showLink && (
          <label className="field-label mt-2">
            Link <span className="font-normal text-muted">(optional)</span>
            <input value={link} onChange={(e) => setLink(e.target.value)} inputMode="url" maxLength={500} placeholder="https://" className="input" />
          </label>
        )}
        {amazonLink && (
          <label className="field-label mt-2">
            Price you saw <span className="font-normal text-muted">(optional)</span>
            <input value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" maxLength={12} placeholder="$24" className="input" />
            <span className="mt-1 block text-xs font-normal text-muted">Amazon prices change. Your {giftWord} sees today&apos;s price on Amazon.</span>
          </label>
        )}
        {showNote && (
          <label className="field-label mt-2">
            Size or color <span className="font-normal text-muted">(optional)</span>
            <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={120} placeholder="Size M, dark green" className="input" />
          </label>
        )}
      </form>

      <p className="mt-3 min-h-5 text-xs" role="status" aria-live="polite">
        {error ? (
          <span className="text-berry">{error}</span>
        ) : status === "saving" ? (
          <span className="text-muted">Saving…</span>
        ) : status === "saved" ? (
          <span className="inline-flex items-center gap-1 font-semibold text-pine"><Icon name="check" className="h-3.5 w-3.5" /> Saved</span>
        ) : status === "error" ? (
          <span className="text-berry">
            Couldn&apos;t save{saveError ? `: ${saveError}` : "."}{" "}
            <button type="button" className="font-semibold underline" onClick={() => void save(picks)}>Try again</button>
          </span>
        ) : null}
      </p>
    </div>
  );
}
