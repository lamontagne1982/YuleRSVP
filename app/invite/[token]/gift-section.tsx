"use client";

import { hostFirstName } from "@/lib/host-name";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/toaster";
import { formatBudget, linkHost } from "@/lib/gift";
import type { PublicGift, RsvpStatus, SecretSantaMatch, WishlistItem } from "@/lib/types";
import { revealMatch, saveShipping, saveWishlist, setGiftOptIn } from "./actions";

const MAX_ITEMS = 10;
const PLACEHOLDERS = ["Cozy wool socks", "A good mystery novel", "Fancy hot chocolate", "Anything with cats on it"];

type Row = { key: number; label: string; url: string };

function toRows(items: WishlistItem[]): Row[] {
  const rows = items.map((item, i) => ({ key: i + 1, label: item.label, url: item.url ?? "" }));
  return rows.length ? rows : [{ key: 1, label: "", url: "" }];
}
function sameList(rows: Row[], items: WishlistItem[]): boolean {
  const a = rows.filter((r) => r.label.trim()).map((r) => [r.label.trim(), r.url.trim()]);
  const b = items.map((i) => [i.label, i.url ?? ""]);
  return JSON.stringify(a) === JSON.stringify(b);
}

/* -------------------------------------------------------------------------- */

function WishlistEditor({ token, initial }: { token: string; initial: WishlistItem[] }) {
  const [saved, setSaved] = useState(initial);
  const [rows, setRows] = useState<Row[]>(() => toRows(initial));
  const [nextKey, setNextKey] = useState(100);
  const [pending, startTransition] = useTransition();
  const dirty = !sameList(rows, saved);

  function update(key: number, patch: Partial<Row>) {
    setRows((list) => list.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }
  function add() {
    if (rows.length >= MAX_ITEMS) return;
    setRows((list) => [...list, { key: nextKey, label: "", url: "" }]);
    setNextKey((k) => k + 1);
  }
  function remove(key: number) {
    setRows((list) => (list.length === 1 ? [{ key: nextKey, label: "", url: "" }] : list.filter((r) => r.key !== key)));
    setNextKey((k) => k + 1);
  }
  function save(event: React.FormEvent) {
    event.preventDefault();
    startTransition(async () => {
      const result = await saveWishlist(
        token,
        rows.map((r) => ({ label: r.label, url: r.url.trim() || null })),
      );
      if (result.error || !result.data) {
        toast(result.error ?? "Could not save your wishlist.", "error");
        return;
      }
      setSaved(result.data);
      setRows(toRows(result.data));
      toast("Wishlist saved");
    });
  }

  return (
    <form onSubmit={save} className="mt-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
        <p className="text-sm font-semibold text-pine">Your wishlist</p>
        <p className="text-xs text-muted">Only your Secret Santa sees this</p>
      </div>
      <ol className="mt-3 space-y-2">
        {rows.map((row, i) => (
          <li key={row.key} className="group rounded-2xl bg-white p-2 ring-1 ring-line/70 focus-within:ring-2 focus-within:ring-pine/40">
            <div className="flex items-center gap-2">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-parchment font-display text-sm text-berry">
                {i + 1}
              </span>
              <input
                value={row.label}
                onChange={(e) => update(row.key, { label: e.target.value })}
                maxLength={200}
                placeholder={PLACEHOLDERS[i % PLACEHOLDERS.length]}
                aria-label={`Wish ${i + 1}`}
                className="min-w-0 flex-1 bg-transparent px-1 py-1.5 text-[15px] outline-none placeholder:text-muted/50"
              />
              <button
                type="button"
                onClick={() => remove(row.key)}
                className="icon-btn h-8 w-8 text-muted/70 hover:bg-berry/10 hover:text-berry"
                aria-label={`Remove wish ${i + 1}`}
              >
                <Icon name="x" className="h-3.5 w-3.5" />
              </button>
            </div>
            <label className="mt-1 ml-9 flex items-center gap-1.5 rounded-lg bg-cream-50 px-2 text-xs text-muted">
              <Icon name="link" className="h-3 w-3 shrink-0" />
              <input
                value={row.url}
                onChange={(e) => update(row.key, { url: e.target.value })}
                inputMode="url"
                maxLength={500}
                placeholder="Link (optional)"
                aria-label={`Link for wish ${i + 1}`}
                className="min-w-0 flex-1 bg-transparent py-1.5 outline-none placeholder:text-muted/50"
              />
            </label>
          </li>
        ))}
      </ol>
      <div className="mt-3 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={add}
          disabled={rows.length >= MAX_ITEMS}
          className="inline-flex items-center gap-1.5 rounded-full px-2 py-1 text-sm font-semibold text-berry hover:bg-berry/5 disabled:opacity-40"
        >
          <Icon name="plus" className="h-3.5 w-3.5" />
          Add an idea
        </button>
        {dirty || pending ? (
          <button type="submit" disabled={pending} className="btn btn-pine btn-sm">
            {pending ? "Saving…" : "Save wishlist"}
          </button>
        ) : (
          <span className="inline-flex items-center gap-1.5 px-2 text-xs font-semibold text-pine-600">
            <Icon name="check" className="h-3.5 w-3.5" /> Saved
          </span>
        )}
      </div>
    </form>
  );
}

/* -------------------------------------------------------------------------- */

function Reveal({ token }: { token: string }) {
  const [match, setMatch] = useState<SecretSantaMatch | null>(null);
  const [flipped, setFlipped] = useState(false);
  const [pending, startTransition] = useTransition();

  function open() {
    if (match) {
      setFlipped((f) => !f);
      return;
    }
    startTransition(async () => {
      const result = await revealMatch(token);
      if (result.error || !result.data) {
        toast(result.error ?? "Your match isn't ready yet.", "error");
        return;
      }
      setMatch(result.data);
      requestAnimationFrame(() => setFlipped(true));
    });
  }

  const budget = match ? formatBudget(match.budget, match.currency) : null;

  return (
    <div className="mt-5">
      <div className="ss-stage relative mx-auto max-w-sm">
        {flipped && (
          <div className="pointer-events-none absolute inset-0 z-10" aria-hidden="true">
            {Array.from({ length: 14 }, (_, i) => (
              <span key={i} className="ss-spark" style={{ "--i": i } as React.CSSProperties} />
            ))}
          </div>
        )}
        <div className={`ss-card ${flipped ? "is-flipped" : ""}`}>
          {/* Front: a wrapped gift with a tag */}
          <button
            type="button"
            onClick={open}
            disabled={pending}
            aria-hidden={flipped}
            tabIndex={flipped ? -1 : 0}
            aria-label="Reveal who you're shopping for"
            className="ss-face ss-front group relative overflow-hidden rounded-[1.4rem] bg-berry text-pine shadow-lift ring-1 ring-black/10 focus-visible:ring-4 focus-visible:ring-gold/60 focus-visible:outline-none"
          >
            <span aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(ellipse_at_30%_20%,rgba(255,255,255,0.14),transparent_55%)]" />
            <span aria-hidden="true" className="absolute inset-y-0 left-1/2 w-8 -translate-x-1/2 bg-gold shadow-[inset_0_0_0_1px_rgb(0_0_0/0.06)]" />
            <span aria-hidden="true" className="absolute inset-x-0 top-[34%] h-8 -translate-y-1/2 bg-gold shadow-[inset_0_0_0_1px_rgb(0_0_0/0.06)]" />
            <span
              aria-hidden="true"
              className="absolute top-[34%] left-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-cream text-berry shadow-md ring-4 ring-gold transition group-hover:scale-105"
            >
              <Icon name={pending ? "sparkle" : "gift"} className={`h-7 w-7 ${pending ? "motion-safe:animate-spin" : ""}`} />
            </span>
            <span className="absolute inset-x-6 bottom-6 rounded-2xl bg-cream px-4 py-3.5 text-center shadow-lg ring-1 ring-gold/50">
              <span className="block text-[10px] font-semibold tracking-[0.28em] text-berry uppercase">
                {pending ? "Unwrapping…" : "Tap to unwrap"}
              </span>
              <span className="mt-1 block font-display text-xl leading-tight font-semibold">Who are you shopping for?</span>
            </span>
          </button>

          {/* Back: the match */}
          <div aria-live="polite" className="ss-face ss-back overflow-hidden rounded-[1.4rem] bg-cream px-6 py-6 text-center text-pine shadow-lift ring-1 ring-gold/60">
            {match && (
              <>
                <p className="text-[11px] font-semibold tracking-[0.3em] text-berry uppercase">You&apos;re shopping for</p>
                <p className="mt-2 font-display text-[2.6rem] leading-none font-semibold">{match.recipient_name}</p>
                <p className="mt-2 text-sm text-muted">
                  {budget ? `Up to ${budget}` : "Any budget"}
                  {match.note ? ` · ${match.note}` : ""}
                </p>
                <div className="mx-auto my-4 flex items-center justify-center gap-3 text-gold" aria-hidden="true">
                  <span className="h-px w-10 bg-gold/60" />
                  <Icon name="sparkle" className="h-3 w-3" />
                  <span className="h-px w-10 bg-gold/60" />
                </div>
                {match.ship_to && (
                  <div className="mb-3 rounded-xl bg-white px-3 py-2.5 text-left text-sm ring-1 ring-line/50">
                    <p className="text-[10px] font-semibold tracking-[0.2em] text-muted uppercase">Mail the gift to</p>
                    <p className="mt-0.5 whitespace-pre-wrap">{match.ship_to}</p>
                    <p className="mt-1 text-[11px] text-muted">{match.recipient_name} is joining from afar. Only you can see this address.</p>
                  </div>
                )}
                {match.wishlist.length ? (
                  <ul className="space-y-1.5 text-left">
                    {match.wishlist.map((w, i) => (
                      <li key={i} className="flex gap-2.5 rounded-xl bg-white px-3 py-2.5 text-sm ring-1 ring-line/50">
                        <Icon name="star" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold" />
                        <span className="min-w-0 flex-1">
                          <span className="block leading-snug break-words">{w.label}</span>
                          {w.url && (
                            <a
                              href={w.url}
                              target="_blank"
                              rel="noopener noreferrer nofollow"
                              className="mt-1 inline-flex max-w-full items-center gap-1 rounded-full bg-parchment px-2 py-0.5 text-[11px] font-semibold text-berry hover:bg-gold/30"
                            >
                              <span className="truncate">{linkHost(w.url)}</span>
                              <Icon name="external" className="h-3 w-3 shrink-0" />
                            </a>
                          )}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="rounded-xl bg-parchment/70 px-4 py-3 text-sm text-muted">
                    {match.recipient_name} hasn&apos;t added a wishlist yet. Check back closer to the party.
                  </p>
                )}
                <button type="button" onClick={() => setFlipped(false)} className="mt-4 text-xs font-semibold text-muted hover:text-berry">
                  Hide
                </button>
              </>
            )}
          </div>
        </div>
      </div>
      <p className="mt-3 text-center text-xs text-muted">Shh. Only you can see this.</p>
    </div>
  );
}

/* -------------------------------------------------------------------------- */

function ShippingForm({ token, initial }: { token: string; initial: string | null }) {
  const [value, setValue] = useState(initial ?? "");
  const [saved, setSaved] = useState(initial ?? "");
  const [pending, startTransition] = useTransition();
  const dirty = value.trim() !== saved.trim();
  return (
    <form
      className="mt-5 rounded-2xl border border-line/60 bg-white/70 p-4"
      onSubmit={(event) => {
        event.preventDefault();
        startTransition(async () => {
          const result = await saveShipping(token, value);
          if (result.error) {
            toast(result.error, "error");
            return;
          }
          setSaved(result.data ?? "");
          toast(result.data ? "Mailing address saved" : "Mailing address removed");
        });
      }}
    >
      <label className="field-label">
        Mailing address for your gift <span className="font-normal text-muted">(optional)</span>
        <textarea
          value={value}
          onChange={(event) => setValue(event.target.value)}
          rows={3}
          maxLength={500}
          autoComplete="shipping street-address"
          placeholder={"Name\nStreet\nCity, State ZIP"}
          className="input"
        />
      </label>
      <p className="mt-1.5 flex items-start gap-1.5 text-xs text-muted">
        <Icon name="lock" className="mt-0.5 h-3 w-3 shrink-0" />
        Since you&apos;re joining from afar, your Secret Santa can mail your gift. Only the person who draws you sees this, after names are locked. Your host doesn&apos;t.
      </p>
      <button type="submit" disabled={pending || !dirty} className="btn btn-sm btn-outline mt-3">
        {pending ? "Saving…" : saved && !value.trim() ? "Remove address" : "Save address"}
      </button>
    </form>
  );
}

export function GiftSection({
  token,
  gift,
  rsvpStatus,
  hostName,
  remote = false,
}: {
  token: string;
  gift: PublicGift;
  /** Guest is joining from afar (virtual): offer a private shipping address. */
  remote?: boolean;
  rsvpStatus: RsvpStatus;
  hostName: string | null;
}) {
  const router = useRouter();
  const [optIn, setOptIn] = useState(gift.opt_in);
  const [pending, startTransition] = useTransition();
  const eligible = rsvpStatus === "accepted" || rsvpStatus === "tentative";
  const budget = formatBudget(gift.budget, gift.currency);
  const host = hostFirstName(hostName) ?? "Your host";
  // Server truth wins after a refresh (e.g. a decline removes the opt-in).
  const joined = eligible && (pending ? optIn : gift.opt_in);

  function toggle() {
    const next = !joined;
    setOptIn(next);
    startTransition(async () => {
      const result = await setGiftOptIn(token, next);
      if (result.error) {
        setOptIn(!next);
        toast(result.error, "error");
        return;
      }
      toast(next ? "You're in the Secret Santa" : "You've left the Secret Santa");
      router.refresh();
    });
  }

  return (
    <section className="relative overflow-hidden rounded-2xl bg-parchment/70 px-5 py-5 ring-1 ring-gold/40" aria-labelledby="ss-title">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-berry text-cream shadow-sm">
          <Icon name="gift" className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="ss-title" className="font-display text-xl font-semibold text-pine">
            Secret Santa
          </h2>
          <p className="text-sm text-muted">
            {budget ? `Gifts up to ${budget}` : "A gift swap"}
            {gift.note ? ` · ${gift.note}` : ""}
          </p>
        </div>
      </div>

      {gift.locked ? (
        gift.has_match ? (
          <Reveal token={token} />
        ) : (
          <p className="mt-4 rounded-xl bg-white/70 px-4 py-3 text-sm text-muted">
            Names have been drawn. You&apos;re not in this year&apos;s Secret Santa, but there&apos;s plenty of cocoa.
          </p>
        )
      ) : !eligible ? (
        <p className="mt-4 rounded-xl bg-white/70 px-4 py-3 text-sm text-muted">
          {rsvpStatus === "declined"
            ? "Sorry you can't make it. The Secret Santa is for guests who are coming."
            : "Reply that you’re coming (in person or virtually) to join the Secret Santa."}
        </p>
      ) : (
        <>
          <button
            type="button"
            role="switch"
            aria-checked={joined}
            onClick={toggle}
            disabled={pending}
            className="mt-4 flex w-full items-center gap-4 rounded-2xl bg-white px-4 py-3.5 text-left ring-1 ring-line/70 transition hover:ring-gold disabled:opacity-70"
          >
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold text-pine">{joined ? "You're in!" : "Join the Secret Santa"}</span>
              <span className="block text-xs text-muted">
                {gift.participants > 0
                  ? `${gift.participants} ${gift.participants === 1 ? "person has" : "people have"} joined. ${host} draws names soon.`
                  : `${host} draws names once everyone's in.`}
              </span>
            </span>
            <span className={`relative inline-flex h-7 w-12 shrink-0 rounded-full transition ${joined ? "bg-pine" : "bg-line/70"}`}>
              <span className={`absolute top-0.5 left-0.5 h-6 w-6 rounded-full bg-white shadow transition ${joined ? "translate-x-5" : ""}`} />
            </span>
          </button>
          {joined && (
            <p className="mt-3 text-xs text-muted">
              {gift.delivery === "automatic"
                ? `You'll get your match by email or text about ${gift.send_days_before} days before the party, and you can always reveal it here.`
                : "Come back here after names are drawn to see who you're shopping for."}
            </p>
          )}
        </>
      )}

      {joined || (gift.locked && gift.has_match) ? <WishlistEditor token={token} initial={gift.wishlist} /> : null}
      {joined && remote ? <ShippingForm token={token} initial={gift.shipping_address} /> : null}
    </section>
  );
}
