"use client";

import { useMemo, useState } from "react";
import { GiftIdeasView } from "@/components/gift-ideas-view";
import { Icon } from "@/components/icons";
import { toast } from "@/components/toaster";
import { BudgetPill, catalogFromWishId } from "@/components/gift-catalog";
import { AMAZON_DISCLOSURE_LINE, amazonSearchHref, tagAmazonUrl } from "@/lib/amazon";
import { ideaImage, priceBand } from "@/lib/gift-catalog";

/**
 * v6.11 the giver's shopping view, shared by the real invitation and the demo tour:
 * their person's wishes filtered right here (price chips, "Within the budget",
 * This year / Last year), each opening the store through the site's referral link,
 * the mailing address split into parts with a Copy button each, and
 * "I bought the gift" → "Shopping done ✓".
 */

export type ShopWish = { label: string; url?: string | null; kind?: string | null; idea_id?: string | null; note?: string | null; price?: string | null };
export type ShipParts = { full_name?: string | null; street?: string | null; unit?: string | null; city?: string | null; region?: string | null; postal?: string | null };
export type ShipField = "full_name" | "street" | "unit" | "city" | "region" | "postal" | "all";

type Chip = "under25" | "25to50" | "50plus" | null;
const CHIPS: { id: Exclude<Chip, null>; label: string }[] = [
  { id: "under25", label: "Under $25" },
  { id: "25to50", label: "$25–50" },
  { id: "50plus", label: "$50+" },
];

/** A wish's typical price in dollars (the middle of a catalog range, or a typed price), or null. */
export function wishPrice(w: ShopWish): number | null {
  const idea = catalogFromWishId(w.idea_id);
  if (idea) return (idea.low + idea.high) / 2;
  const m = /([0-9]+(?:\.[0-9]{1,2})?)/.exec((w.price ?? "").replace(/,/g, ""));
  return m ? Number(m[1]) : null;
}

/** The store link for a wish, always through the site's tag (never a tag a guest pasted). */
export function wishHref(w: ShopWish, tag: string | null): string {
  const idea = catalogFromWishId(w.idea_id);
  if (idea) return amazonSearchHref(idea.search, idea.amazonDept, tag);
  const tagged = tagAmazonUrl(w.url ?? null, tag);
  if (tagged) return tagged;
  if (w.url && /^https?:\/\//.test(w.url)) return w.url;
  return amazonSearchHref(w.label.slice(0, 120), null, tag);
}

function fits(p: number | null, chip: Chip, budget: number | null, within: boolean): boolean {
  if (p === null) return chip === null;
  if (within && budget !== null && p > budget) return false;
  if (chip === "under25") return p < 25;
  if (chip === "25to50") return p >= 25 && p <= 50;
  if (chip === "50plus") return p > 50;
  return true;
}

const chipClass = (on: boolean) =>
  "shrink-0 rounded-full px-3.5 py-2 text-xs font-semibold ring-1 transition active:scale-95 " +
  (on ? "bg-pine text-cream ring-pine shadow-sm" : "bg-white text-pine ring-line/70 hover:ring-pine/40");

const FIELDS: { id: Exclude<ShipField, "all">; label: string; auto: string }[] = [
  { id: "full_name", label: "Full name", auto: "shipping name" },
  { id: "street", label: "Street", auto: "shipping address-line1" },
  { id: "unit", label: "Apt / Unit", auto: "shipping address-line2" },
  { id: "city", label: "City", auto: "shipping address-level2" },
  { id: "region", label: "State", auto: "shipping address-level1" },
  { id: "postal", label: "ZIP", auto: "shipping postal-code" },
];

export function shipAllText(s: ShipParts): string {
  return [s.full_name, [s.street, s.unit].filter(Boolean).join(", "), [s.city, [s.region, s.postal].filter(Boolean).join(" ")].filter(Boolean).join(", ")]
    .filter((x) => x && String(x).trim())
    .join("\n");
}

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const area = document.createElement("textarea");
    area.value = text;
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    document.execCommand("copy");
    document.body.removeChild(area);
  }
}

/** Shipping details in parts, each with its own Copy button, plus "Copy all". */
export function ShipDetails({ name, ship, onCopy, updatedAt }: { name: string; ship: ShipParts; onCopy?: (f: ShipField, text: string) => void; updatedAt?: string | null }) {
  const [copied, setCopied] = useState<ShipField | null>(null);
  const copy = async (f: ShipField, text: string) => {
    await copyText(text);
    setCopied(f);
    onCopy?.(f, text);
    if (!onCopy) toast(f === "all" ? "Address copied" : "Copied");
    window.setTimeout(() => setCopied((c) => (c === f ? null : c)), 1800);
  };
  return (
    <div className="rounded-2xl bg-white p-4 text-left text-sm shadow-sm ring-1 ring-gold/50" data-testid="ship-details">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.2em] text-berry uppercase">
          <Icon name="pin" className="h-3.5 w-3.5" />
          Ship {name}&apos;s gift to
        </p>
        <button type="button" onClick={() => copy("all", shipAllText(ship))} className="inline-flex items-center gap-1 rounded-full bg-pine px-3 py-1.5 text-[11px] font-semibold text-cream" data-testid="copy-all">
          <Icon name={copied === "all" ? "check" : "copy"} className="h-3 w-3" />
          {copied === "all" ? "Copied" : "Copy all"}
        </button>
      </div>
      <dl className="mt-2 divide-y divide-line/50">
        {FIELDS.map((f) => {
          const v = (ship[f.id] ?? "").trim();
          if (!v) return null;
          return (
            <div key={f.id} className="flex items-center gap-3 py-1.5" data-field={f.id}>
              <dt className="w-20 shrink-0 text-[11px] text-muted">{f.label}</dt>
              <dd className="min-w-0 flex-1 truncate font-medium text-pine">{v}</dd>
              <button
                type="button"
                onClick={() => copy(f.id, v)}
                aria-label={"Copy " + f.label.toLowerCase()}
                data-testid={"copy-" + f.id}
                className={"inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold ring-1 transition active:scale-95 " + (copied === f.id ? "bg-pine/10 text-pine ring-pine/40" : "text-pine ring-line/70 hover:ring-pine/40")}
              >
                <Icon name={copied === f.id ? "check" : "copy"} className="h-3 w-3" />
                {copied === f.id ? "Copied" : "Copy"}
              </button>
            </div>
          );
        })}
      </dl>
      <p className="mt-2 text-xs text-muted">Copy these into the store&apos;s checkout so it arrives at the right door.</p>
      <p className="mt-1 flex items-center gap-1 text-[11px] text-muted">
        <Icon name="lock" className="h-3 w-3" />
        Only you can see this.{updatedAt ? " Updated " + new Date(updatedAt).toLocaleDateString(undefined, { month: "short", day: "numeric" }) + "." : ""}
      </p>
    </div>
  );
}

/** "I bought the gift" → "Shopping done ✓" (can be undone). */
export function BoughtToggle({ bought, pending, onChange, note }: { bought: boolean; pending?: boolean; onChange: (on: boolean) => void; note?: string | null }) {
  if (bought) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-pine px-4 py-3 text-cream shadow-sm" data-testid="shopping-done" role="status">
        <span className="flex items-center gap-2 font-display text-lg font-semibold">
          <span className="gb-pop flex h-7 w-7 items-center justify-center rounded-full bg-gold text-pine">
            <Icon name="check" className="h-4 w-4" strokeWidth={3} />
          </span>
          Shopping done ✓
        </span>
        {note && <span className="w-full text-xs text-cream/80">{note}</span>}
        <button type="button" disabled={pending} onClick={() => onChange(false)} className="text-xs font-semibold text-cream/80 underline-offset-2 hover:underline">
          Undo
        </button>
      </div>
    );
  }
  return (
    <button type="button" disabled={pending} onClick={() => onChange(true)} className="btn btn-lg btn-pine w-full" data-testid="bought-gift">
      <Icon name="gift" className="h-5 w-5" />
      {pending ? "Saving…" : "I bought the gift"}
    </button>
  );
}

export function GiftShopView({
  name,
  budget,
  budgetLabel,
  giftWord = "Secret Santa",
  wishes,
  lastYear,
  tag,
  ship,
  shipUpdatedAt,
  bought,
  boughtNote,
  pending,
  onBought,
  onOpenStore,
  onCopy,
  chip: chipProp,
  onChip,
}: {
  name: string;
  budget: number | null;
  budgetLabel: string | null;
  giftWord?: string;
  wishes: ShopWish[];
  lastYear?: { title?: string | null; items: ShopWish[] } | null;
  tag: string | null;
  ship?: ShipParts | null;
  shipUpdatedAt?: string | null;
  bought: boolean;
  boughtNote?: string | null;
  pending?: boolean;
  onBought: (on: boolean) => void;
  /** The tour opens its sample store instead of following the link. */
  onOpenStore?: (w: ShopWish | null, href: string) => void;
  onCopy?: (f: ShipField, text: string) => void;
  chip?: Chip;
  onChip?: (c: Chip) => void;
}) {
  const [ownChip, setOwnChip] = useState<Chip>(null);
  const chip = chipProp !== undefined ? chipProp : ownChip;
  const setChip = (c: Chip) => (onChip ? onChip(c) : setOwnChip(c));
  const [within, setWithin] = useState(budget !== null);
  const hasLast = Boolean(lastYear && lastYear.items.length);
  const [year, setYear] = useState<"this" | "last">(wishes.length || !hasLast ? "this" : "last");
  const list = year === "last" && lastYear ? lastYear.items : wishes;
  const shown = useMemo(() => list.filter((w) => fits(wishPrice(w), chip, budget, within)), [list, chip, budget, within]);
  const shopAny = amazonSearchHref("gift ideas" + (budget ? " under " + Math.round(budget) + " dollars" : ""), null, tag);
  const open = (e: React.MouseEvent, w: ShopWish | null, href: string) => {
    if (onOpenStore) {
      e.preventDefault();
      onOpenStore(w, href);
    }
  };

  return (
    <div className="space-y-4 text-left" data-testid="gift-shop">
      {/* v6.21: the clean gift view, shown right under the revealed name. */}
      <GiftIdeasView name={name} showName={false} budget={budget} budgetLabel={budgetLabel} wishes={wishes} tag={tag} onOpenStore={onOpenStore ? (href) => onOpenStore(null, href) : undefined} />
      <details className="rounded-2xl bg-white/60 ring-1 ring-line/60" data-testid="shop-more">
        <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-pine">See {name}&apos;s full wish list and older lists</summary>
        <div className="space-y-4 px-3 pb-4">
      <div className="sticky top-0 z-[1] -mx-1 space-y-2 bg-cream/95 px-1 py-2 backdrop-blur">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <BudgetPill label={budgetLabel} word={giftWord} />
          {hasLast && (
            <div className="inline-flex rounded-full bg-white p-0.5 ring-1 ring-line/70" role="group" aria-label="Which list">
              {(["this", "last"] as const).map((y) => (
                <button key={y} type="button" aria-pressed={year === y} onClick={() => setYear(y)} className={"rounded-full px-3 py-1.5 text-[11px] font-semibold " + (year === y ? "bg-pine text-cream" : "text-pine")}>
                  {y === "this" ? "This year" : "Last year"}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]" role="group" aria-label="Price" data-testid="shop-chips">
          {budget !== null && (
            <button type="button" aria-pressed={within} onClick={() => setWithin((v) => !v)} className={chipClass(within)} data-testid="chip-within">
              {within ? "✓ " : ""}Within the budget
            </button>
          )}
          {CHIPS.map((c) => (
            <button key={c.id} type="button" aria-pressed={chip === c.id} onClick={() => setChip(chip === c.id ? null : c.id)} className={chipClass(chip === c.id)} data-testid={"chip-" + c.id}>
              {c.label}
            </button>
          ))}
        </div>
      </div>

      <p className="text-[11px] font-semibold tracking-[0.2em] text-muted uppercase" aria-live="polite">
        {year === "last" ? name + "'s list last year" + (lastYear?.title ? " (" + lastYear.title + ")" : "") : name + "'s wish list"} · {shown.length} of {list.length}
      </p>
      {list.length === 0 ? (
        <p className="rounded-xl bg-parchment/70 px-4 py-3 text-sm text-muted">{name} hasn&apos;t added any wishes yet. A good guess is fine, or ask them a question below.</p>
      ) : shown.length === 0 ? (
        <p className="rounded-xl bg-parchment/70 px-4 py-3 text-sm text-muted">Nothing on the list in that price range. Try another chip.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-2.5" data-testid="shop-list">
          {shown.map((w, i) => {
            const idea = catalogFromWishId(w.idea_id);
            const href = wishHref(w, tag);
            const p = wishPrice(w);
            return (
              <li key={w.label + i} className="gb-in" style={{ "--d": i * 40 + "ms" } as React.CSSProperties}>
                <a
                  href={href}
                  target="_blank"
                  rel="sponsored noopener"
                  onClick={(e) => open(e, w, href)}
                  className="group flex h-full flex-col overflow-hidden rounded-2xl bg-white ring-1 ring-line/60 shadow-sm transition hover:-translate-y-0.5 hover:shadow-lift motion-reduce:transform-none"
                  data-testid="shop-wish"
                  data-tour="shop-wish"
                  data-price={p ?? ""}
                >
                  <span className="relative block aspect-[4/3] overflow-hidden bg-[#f7f1e6]">
                    {idea ? (
                      // eslint-disable-next-line @next/next/no-img-element -- small static illustrations
                      <img src={ideaImage(idea.id)} alt="" className="h-full w-full object-cover" loading="lazy" />
                    ) : (
                      <span className="flex h-full items-center justify-center text-gold">
                        <Icon name="star" className="h-8 w-8" />
                      </span>
                    )}
                    {(idea || w.price) && (
                      <span className="absolute bottom-2 left-2 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-bold text-pine shadow-sm">{idea ? priceBand(idea) : w.price}</span>
                    )}
                  </span>
                  <span className="flex flex-1 flex-col p-3">
                    <span className="font-display text-[0.95rem] leading-snug font-semibold text-pine">{idea?.title ?? w.label}</span>
                    {w.note && <span className="mt-0.5 line-clamp-2 text-xs text-muted">{w.note}</span>}
                    <span className="mt-auto inline-flex items-center gap-1 pt-2 text-xs font-semibold text-berry">
                      Shop this
                      <Icon name="external" className="h-3 w-3" />
                    </span>
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
      )}
      <a href={shopAny} target="_blank" rel="sponsored noopener" onClick={(e) => open(e, null, shopAny)} className="flex items-center justify-center gap-1.5 rounded-full py-2 text-xs font-semibold text-pine ring-1 ring-line/70 hover:ring-pine/40" data-testid="shop-anything" data-tour="shop-anything">
        Shop anything
        <Icon name="external" className="h-3 w-3" />
      </a>
        </div>
      </details>
      {ship && shipAllText(ship) ? <ShipDetails name={name} ship={ship} onCopy={onCopy} updatedAt={shipUpdatedAt} /> : null}
      <BoughtToggle bought={bought} pending={pending} onChange={onBought} note={boughtNote} />
      <p className="text-center text-[11px] text-muted">{AMAZON_DISCLOSURE_LINE}</p>
    </div>
  );
}
