"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { addGiftPick, readGiftLink, removeGiftPick } from "@/app/cards/[id]/amazon-actions";
import { AmazonProductCard } from "@/components/amazon-product-card";
import { Icon } from "@/components/icons";
import { toast } from "@/components/toaster";
import { AMAZON_CATEGORIES, MAX_PICKS, PICK_CATEGORY_LABEL, amazonProductHref, amazonSearchHref, looksLikeAmazon, type PickCategory } from "@/lib/amazon";

export type HostPick = { id: string; asin: string; title: string; price: string | null; category: PickCategory | null };

/**
 * v6.8: the host's Amazon gift ideas for this card. Guests see them on their invitation
 * as product cards ("View on Amazon", and "Add to my list" in a Secret Santa).
 */
export function AmazonPicksPanel({
  cardId,
  picks,
  tag,
  images,
  secretSanta,
}: {
  cardId: string;
  picks: HostPick[];
  tag: string | null;
  images: boolean;
  secretSanta: boolean;
}) {
  const [link, setLink] = useState("");
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [category, setCategory] = useState<PickCategory | "">("");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [removing, setRemoving] = useState<string | null>(null);
  const full = picks.length >= MAX_PICKS;

  const fillName = (value: string) => {
    if (title.trim() || !looksLikeAmazon(value)) return;
    readGiftLink(value)
      .then((r) => {
        if (r.error) setError(r.error);
        else if (r.titleHint) setTitle((t) => t || r.titleHint || "");
      })
      .catch(() => {});
  };

  return (
    <section id="amazon-ideas" className="surface scroll-mt-24 p-4 sm:p-6" data-testid="amazon-picks-panel">
      <h2 className="flex items-center gap-2 font-display text-xl font-semibold">
        <Icon name="gift" className="h-5 w-5 text-berry" />
        Gift ideas on Amazon
      </h2>
      <p className="mt-1 text-sm text-muted">
        Suggest a few gifts to help guests who aren&apos;t sure what to bring. They show on every invitation as small cards
        with a <strong className="font-semibold text-pine">View on Amazon</strong> button
        {secretSanta ? (
          <>
            , and guests can tap <strong className="font-semibold text-pine">Add to my list</strong> to put one on their Secret Santa wish list
          </>
        ) : null}
        . Guests can also paste Amazon links into their own wish list. Any Amazon product works.
      </p>

      <p className={"mt-3 rounded-2xl px-4 py-3 text-sm ring-1 " + (tag ? "bg-pine/5 text-pine ring-pine/15" : "bg-cream-50 text-muted ring-line/60")} data-testid="amazon-tag-status">
        {tag ? (
          <>
            Your Amazon tracking ID <strong className="font-semibold">{tag}</strong> is on these links, so qualifying purchases can earn you a small commission. Guests see one short line saying so.{" "}
            <Link href="/account#amazon" className="font-semibold text-berry hover:underline">
              Change it
            </Link>
          </>
        ) : (
          <>
            These links work now. To earn a small commission when guests buy, add your Amazon tracking ID in{" "}
            <Link href="/account#amazon" className="font-semibold text-berry hover:underline">
              Account settings
            </Link>
            .
          </>
        )}
      </p>

      {picks.length > 0 && (
        <ul className="mt-4 grid gap-2 sm:grid-cols-2" data-testid="amazon-picks">
          {picks.map((p) => (
            <li key={p.id}>
              <AmazonProductCard
                asin={p.asin}
                title={p.title}
                price={p.price}
                href={amazonProductHref(p.asin, tag)}
                tagged={Boolean(tag)}
                images={images}
                category={p.category}
                note={p.category ? PICK_CATEGORY_LABEL[p.category] : null}
                compact
              >
                <button
                  type="button"
                  disabled={removing === p.id}
                  className="inline-flex min-h-9 items-center rounded-full px-3 py-1.5 text-xs font-semibold text-berry ring-1 ring-berry/30 hover:bg-berry/5"
                  onClick={async () => {
                    setRemoving(p.id);
                    const r = await removeGiftPick(cardId, p.id).catch(() => ({ ok: false, message: null, error: "Something went wrong. Please try again." }));
                    setRemoving(null);
                    toast(r.ok ? (r.message ?? "Removed.") : (r.error ?? "Something went wrong."), r.ok ? "success" : "error");
                  }}
                >
                  {removing === p.id ? "Removing…" : "Remove"}
                </button>
              </AmazonProductCard>
            </li>
          ))}
        </ul>
      )}

      {full ? (
        <p className="mt-4 text-sm text-muted">That&apos;s {MAX_PICKS} ideas, the most a card can hold. Remove one to add another.</p>
      ) : (
        <form
          className="mt-5 grid gap-3 rounded-2xl bg-cream-50 p-4 ring-1 ring-line/60"
          onSubmit={(event) => {
            event.preventDefault();
            setError(null);
            start(async () => {
              try {
                const r = await addGiftPick(cardId, { link, title, price, category });
                if (!r.ok) {
                  if (r.titleHint && !title.trim()) setTitle(r.titleHint);
                  setError(r.error);
                  return;
                }
                setLink("");
                setTitle("");
                setPrice("");
                setCategory("");
                toast(r.message ?? "Added.", "success");
              } catch {
                setError("Something went wrong. Please try again.");
              }
            });
          }}
        >
          <p className="text-sm font-semibold text-pine">Add a gift idea</p>
          <label className="field-label">
            Link to the product on Amazon
            <input
              value={link}
              onChange={(e) => setLink(e.target.value)}
              onBlur={(e) => fillName(e.target.value)}
              onPaste={(e) => fillName(e.clipboardData.getData("text"))}
              inputMode="url"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              placeholder="https://www.amazon.com/…"
              className="input"
              maxLength={2000}
              required
            />
            <span className="mt-1 block text-xs font-normal text-muted">On Amazon, open the product, tap Share, then Copy link, and paste it here.</span>
          </label>
          <label className="field-label">
            Name guests will see
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Cozy throw blanket" className="input" maxLength={200} />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="field-label">
              Price you saw <span className="font-normal text-muted">(optional)</span>
              <input value={price} onChange={(e) => setPrice(e.target.value)} inputMode="decimal" placeholder="$25" className="input" maxLength={20} />
            </label>
            <label className="field-label">
              Kind of gift <span className="font-normal text-muted">(optional)</span>
              <select value={category} onChange={(e) => setCategory(e.target.value as PickCategory | "")} className="input">
                <option value="">Any</option>
                {AMAZON_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
                <option value="other">Something else</option>
              </select>
            </label>
          </div>
          {error && (
            <p role="alert" className="rounded-xl bg-berry/10 px-3.5 py-2.5 text-sm text-berry" data-testid="amazon-pick-error">
              {error}
            </p>
          )}
          <div>
            <button type="submit" className="btn btn-primary btn-sm" disabled={pending || !link.trim()}>
              {pending ? "Adding…" : "Add gift idea"}
            </button>
          </div>
        </form>
      )}

      <details className="group mt-4 rounded-2xl bg-white/70 ring-1 ring-line/60 [&_summary::-webkit-details-marker]:hidden">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-sm font-semibold text-pine">
          Need ideas? Browse holiday gifts on Amazon
          <Icon name="chevronRight" className="h-4 w-4 shrink-0 transition group-open:rotate-90" />
        </summary>
        <div className="px-4 pb-4">
          <ul className="grid gap-2 sm:grid-cols-2">
            {AMAZON_CATEGORIES.map((c) => (
              <li key={c.id}>
                <a
                  href={amazonSearchHref(c.search, c.dept, tag)}
                  target="_blank"
                  rel={tag ? "sponsored noopener" : "noopener noreferrer"}
                  className="flex items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-line/60 hover:ring-pine/30"
                >
                  <span>
                    <span className="font-semibold text-pine">{c.label}</span>
                    <span className="block text-xs text-muted">{c.examples}</span>
                  </span>
                  <span className="shrink-0 text-xs text-muted">{tag ? "You earn about " + c.hostRate : "Opens Amazon"}</span>
                </a>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-muted">
            {tag ? "Amazon sets these rates and can change them. Only you see them here; guests never do." : "With a tracking ID, these kinds of gifts tend to earn a little more (3% to 4.5%). Only you see this."}
          </p>
        </div>
      </details>
    </section>
  );
}
