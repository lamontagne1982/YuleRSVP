"use client";

import { hostFirstName } from "@/lib/host-name";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/toaster";
import { formatBudget, linkHost } from "@/lib/gift";
import { addDays, giftName, longDay, monthDay, mailByDate } from "@/lib/gift-v2";
import type { InviteGiftV2, PublicGift, RsvpStatus, SecretSantaMatch } from "@/lib/types";
import { askToJoinGift, giftMarkBought, giftTrackingLoad, giftTrackingSave, loadGiftAddress, revealMatch, saveGiftAddress, saveShipping, setGiftOptIn } from "./actions";
import { GiftTracking } from "@/components/gift-tracking";
import { GiftShopView } from "@/components/gift-shop-view";
import { GiftAddressConfirm } from "@/components/gift-address-confirm";
import { ShowMeHow } from "@/components/show-me-how";
import type { GiftAddress } from "@/lib/types";
import { useEffect } from "react";
import { GiftMarks, GiftQuestions } from "./gift-v2-extras";
import { WishChips } from "./wish-chips";
import { AmazonNote, ShopDisclosure, ShopLinkButton } from "@/components/shop-links";
import { AmazonDisclosureLine, AmazonProductCard } from "@/components/amazon-product-card";
import { AMAZON_DISCLOSURE_LINE, asinFromStoredUrl, type InviteShop } from "@/lib/amazon";
import { AmazonIdeas } from "./amazon-ideas";
import { CopyButton } from "@/components/copy-button";
import { GiftIdeaCard, catalogFromWishId } from "@/components/gift-catalog";

/* -------------------------------------------------------------------------- */

/** v6.7: "Ask to join" after the join-by date (the host approves or says no). */
function AskToJoin({ token, status, host, word }: { token: string; status: string | null; host: string; word: string }) {
  const router = useRouter();
  const [state, setState] = useState(status);
  const [pending, startTransition] = useTransition();
  const who = host === "Your host" ? "your host" : host;
  if (state === "pending") {
    return (
      <p className="mt-3 flex items-start gap-2 rounded-xl bg-gold/10 px-4 py-3 text-sm text-gold-900" data-testid="ask-to-join-sent">
        <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0" />
        <span>You asked to join. We&apos;ve let {who} know, and we&apos;ll email you if you&apos;re added.</span>
      </p>
    );
  }
  if (state === "dismissed") {
    return <p className="mt-3 rounded-xl bg-white/70 px-4 py-3 text-sm text-muted">{host === "Your host" ? "Your host" : host} kept the {word} as it is this time.</p>;
  }
  return (
    <div className="mt-3">
      <button
        type="button"
        className="btn btn-pine"
        disabled={pending}
        data-testid="ask-to-join"
        onClick={() =>
          startTransition(async () => {
            const r = await askToJoinGift(token);
            if (r.error) {
              toast(r.error, "error");
              return;
            }
            setState(r.data === "approved" ? "approved" : "pending");
            router.refresh();
          })
        }
      >
        <Icon name="gift" className="h-4 w-4" />
        Ask to join
      </button>
      <p className="mt-1.5 text-xs text-muted">We&apos;ll ask {who}. If they say yes, you&apos;ll get a match by email.</p>
    </div>
  );
}

/** v6.11: the giver's shopping view under the revealed name. */
function ShopBelow({ token, match, giftWord }: { token: string; match: SecretSantaMatch; giftWord: string }) {
  const [bought, setBought] = useState(Boolean(match.bought));
  const [note, setNote] = useState(match.bought_note ?? null);
  const [pending, start] = useTransition();
  const limit = Number(match.budget) || null;
  return (
    <div className="mt-6" data-testid="shop-below">
      <GiftShopView
        name={match.recipient_name}
        budget={limit}
        budgetLabel={formatBudget(match.budget, match.currency)}
        giftWord={giftWord === "Secret Santa" ? "Secret Santa" : "Gift"}
        wishes={match.wishlist}
        lastYear={match.last_year ?? null}
        tag={match.tag ?? null}
        ship={match.ship ?? null}
        shipUpdatedAt={match.ship?.updated_at ?? null}
        bought={bought}
        boughtNote={note}
        pending={pending}
        onBought={(on) =>
          start(async () => {
            const r = await giftMarkBought(token, on);
            if (r.error || !r.data) {
              toast(r.error ?? "Couldn't save that.", "error");
              return;
            }
            setBought(r.data.bought);
            setNote(r.data.bought_note);
            toast(r.data.bought ? "Shopping done. We'll stop reminding you." : "Marked as not bought yet");
          })
        }
      />
      {bought && <GiftTracking recipient={match.recipient_name} load={() => giftTrackingLoad(token)} save={(raw) => giftTrackingSave(token, raw)} />}
    </div>
  );
}

/** v6.11: confirm your own mailing address (loads what we have first). */
function AddressBlock({ token, santa }: { token: string; santa: string }) {
  const [addr, setAddr] = useState<GiftAddress | null>(null);
  useEffect(() => {
    let live = true;
    void loadGiftAddress(token).then((r) => {
      if (live) setAddr(r.data ?? { source: null, asked: false });
    });
    return () => {
      live = false;
    };
  }, [token]);
  if (!addr || !addr.asked) return null;
  return (
    <GiftAddressConfirm
      initial={addr}
      santaWord={santa}
      onSave={async (parts) => {
        const r = await saveGiftAddress(token, parts);
        if (r.error || !r.data) {
          toast(r.error ?? "Couldn't save the address.", "error");
          return null;
        }
        toast("Address confirmed");
        return r.data;
      }}
    />
  );
}

function Reveal({ token, v611 = false, giftWord = "Secret Santa" }: { token: string; v611?: boolean; giftWord?: string }) {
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
                {v611 ? (
                  <p className="text-sm text-muted" data-testid="shop-hint">
                    Their list, in your budget, is just below.
                  </p>
                ) : (<>
                {match.ship_to && (
                  <div className="mb-4 rounded-2xl bg-white p-4 text-left text-sm shadow-sm ring-1 ring-gold/50" data-testid="ship-to">
                    <p className="flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.2em] text-berry uppercase">
                      <Icon name="pin" className="h-3.5 w-3.5" />
                      Ship the gift to
                    </p>
                    <p className="mt-1.5 font-display text-lg leading-tight font-semibold">{match.recipient_name}</p>
                    <p className="mt-1 leading-snug whitespace-pre-wrap">{match.ship_to}</p>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <CopyButton text={match.ship_to} label="Copy address" toastMessage="Address copied" className="btn btn-sm btn-pine" iconClassName="h-3.5 w-3.5" />
                      <span className="flex items-center gap-1 text-[11px] text-muted">
                        <Icon name="lock" className="h-3 w-3" />
                        Only you can see this.
                      </span>
                    </div>
                  </div>
                )}
                {match.shop?.some(Boolean) && <div className="mb-2"><ShopDisclosure /></div>}
                {match.amazon?.tagged && (
                  <div className="mb-2">
                    <AmazonDisclosureLine text={AMAZON_DISCLOSURE_LINE} />
                  </div>
                )}
                {match.wishlist.length ? (
                  <>
                  <p className="mb-2 text-left text-[10px] font-semibold tracking-[0.2em] text-muted uppercase">{match.recipient_name}&apos;s wish list</p>
                  {match.wishlist.some((w) => catalogFromWishId(w.idea_id)) && (
                    <ul className="mb-2 grid grid-cols-2 gap-2 text-left" data-testid="match-wish-cards">
                      {match.wishlist.map((w, i) => {
                        const idea = catalogFromWishId(w.idea_id);
                        if (!idea) return null;
                        return (
                          <li key={"c" + i}>
                            <GiftIdeaCard idea={idea} tag={match.amazon?.tag ?? null} limit={Number(match.budget) || null} note={w.note ?? null} size="sm" />
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  <ul className="space-y-1.5 text-left">
                    {match.wishlist.map((w, i) => {
                      if (catalogFromWishId(w.idea_id)) return null;
                      const asin = w.url && match.amazon?.links[w.url] ? asinFromStoredUrl(w.url) : null;
                      if (asin && w.url && match.amazon) {
                        return (
                          <li key={i}>
                            <AmazonProductCard
                              asin={asin}
                              title={w.label}
                              price={match.amazon.prices[w.url] ?? null}
                              note={w.note ?? null}
                              href={match.amazon.links[w.url]}
                              tagged={match.amazon.tagged}
                              images={match.amazon.images}
                              compact
                            />
                          </li>
                        );
                      }
                      return (
                      <li key={i} className="flex gap-2.5 rounded-xl bg-white px-3 py-2.5 text-sm ring-1 ring-line/50">
                        <Icon name="star" className="mt-0.5 h-3.5 w-3.5 shrink-0 text-gold" />
                        <span className="min-w-0 flex-1">
                          <span className="block leading-snug break-words">{w.label}</span>
                          {w.note && <span className="block text-xs text-muted">{w.note}</span>}
                          {w.url && (
                            <a
                              href={match.amazon?.links[w.url] ?? w.url}
                              target="_blank"
                              rel={match.amazon?.links[w.url] ? "sponsored noopener" : "noopener noreferrer nofollow"}
                              className="mt-1 inline-flex max-w-full items-center gap-1 rounded-full bg-parchment px-2 py-0.5 text-[11px] font-semibold text-berry hover:bg-gold/30"
                            >
                              <span className="truncate">{match.amazon?.links[w.url] ? "See it on Amazon" : linkHost(w.url)}</span>
                              <Icon name="external" className="h-3 w-3 shrink-0" />
                            </a>
                          )}
                          {!w.url && match.shop?.[i] && <ShopLinkButton link={match.shop[i]!} />}
                        </span>
                      </li>
                      );
                    })}
                  </ul>
                  </>
                ) : (
                  <>
                    <p className="rounded-xl bg-parchment/70 px-4 py-3 text-sm text-muted">
                      {match.recipient_name} hasn&apos;t added a wish list yet. A good guess is fine, or ask them a question below.
                    </p>
                    {match.suggestions && match.suggestions.length > 0 && (
                      <div className="mt-3 space-y-2 text-left" data-testid="shop-suggestions">
                        <ShopDisclosure />
                        <ul className="space-y-1.5">
                          {match.suggestions.map((sug) => (
                            <li key={sug.link.ideaId} className="rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-line/50">
                              <span className="block">{sug.label}</span>
                              <ShopLinkButton link={sug.link} />
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </>
                )}
                <AmazonNote links={[...(match.shop ?? []), ...(match.suggestions ?? []).map((x) => x.link)]} />
                </>)}
                <button type="button" onClick={() => setFlipped(false)} className="mt-4 text-xs font-semibold text-muted hover:text-berry">
                  Hide
                </button>
              </>
            )}
          </div>
        </div>
      </div>
      <p className="mt-3 text-center text-xs text-muted">Shh. Only you can see this.</p>
      {v611 && match && <ShopBelow token={token} match={match} giftWord={giftWord} />}
    </div>
  );
}

/* -------------------------------------------------------------------------- */

function ShippingForm({ token, initial, hint }: { token: string; initial: string | null; hint?: string }) {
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
        {hint ?? "Only your Secret Santa will see this, so they can mail your gift. Your host won't."}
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
  v2 = null,
  category = "christmas",
  partyDate = null,
  shop = null,
  santaReady = false,
}: {
  /** v6.9: "I've got the gift" for cards without the v6.6 extras (from get_invite_extras). */
  santaReady?: boolean;
  partyDate?: string | null;
  /** v6.8 Amazon gift ideas (null when off or before migration 011). */
  shop?: InviteShop | null;
  token: string;
  gift: PublicGift;
  /** v6.6 gift exchange extras (GIFT_V2 on and a join-by date set). */
  v2?: InviteGiftV2 | null;
  category?: string;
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
  const word = giftName(category, true);
  const title = giftName(category);
  const santa = word === "Secret Santa" ? "Secret Santa" : "gift giver";
  const mailing = v2?.handoff === "mail";
  // v6.6: who is asked for a mailing address depends on how gifts are handed over.
  // v6.10: in a mixed party only guests joining online are asked (in-person guests swap at the party).
  const askAddress = v2 ? v2.handoff === "mail" || (v2.handoff === "mixed" && remote) : remote;
  const addressHint = v2
    ? `Only your ${santa} will see this, so they can mail your gift. Your host won't. It's deleted 30 days after the party.`
    : `Only your ${santa} will see this, so they can mail your gift. Your host won't.`;
  const drawDay = v2?.join_by ? longDay(addDays(v2.join_by, 1)) : null;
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
      toast(next ? `You're in the ${word}` : `You've left the ${word}`);
      router.refresh();
    });
  }

  return (
    <section id="gift" className="relative scroll-mt-6 overflow-hidden rounded-2xl bg-parchment/70 px-5 py-5 ring-1 ring-gold/40" aria-labelledby="ss-title">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-berry text-cream shadow-sm">
          <Icon name="gift" className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 id="ss-title" className="font-display text-xl font-semibold text-pine">
            {title}
          </h2>
          {v2?.v611 && <ShowMeHow part={v2.matched ? "shop" : "gift-exchange"} />}
          <p className="text-sm text-muted">
            {budget ? `Gifts up to ${budget}` : "A gift swap"}
            {v2?.handoff === "mail" && partyDate ? ` · mail by ${monthDay(mailByDate(partyDate))}` : ""}
            {gift.note ? ` · ${gift.note}` : ""}
          </p>
        </div>
      </div>

      {gift.locked ? (
        gift.has_match ? (
          <>
            <Reveal token={token} v611={Boolean(v2?.v611)} giftWord={santa} />
            {!v2 && <GiftMarks token={token} mailing={false} iHaveGift={santaReady} hasSanta={false} arrived={false} giftWord={santa} />}
            {shop && (
              <AmazonIdeas
                shop={{ ...shop, picks: [] }}
                hostFirst={hostFirstName(hostName)}
                budget={gift.budget}
                currency={gift.currency}
                word={giftName(category)}
                catalogTitle="Need ideas for your match?"
                catalogSubtitle={budget ? "Popular gifts within the " + budget + " limit." : "Popular gifts people love."}
              />
            )}
            {v2 && (
              <>
                <GiftMarks
                  token={token}
                  hideSent={Boolean(v2.v611)}
                  mailing={mailing}
                  iHaveGift={v2.i_have_gift}
                  hasSanta={v2.has_santa}
                  arrived={v2.my_gift_arrived}
                  giftWord={santa}
                />
                <GiftQuestions
                  token={token}
                  askGiftee
                  withGiftee={v2.with_giftee}
                  withSanta={v2.with_santa}
                  hasSanta={v2.has_santa}
                  giftWord={santa}
                />
              </>
            )}
          </>
        ) : v2?.v611 && joined ? (
          <p className="mt-4 rounded-xl bg-white px-4 py-3 text-sm text-pine ring-1 ring-line/60" data-testid="gift-waiting" role="status">
            <span className="font-semibold">You&apos;re in!</span> We&apos;ll show you your person as soon as 1 more person joins. We&apos;ll let you know by email or text.
          </p>
        ) : (
          v2?.instant && !v2.closed && eligible && !v2.excluded ? (
            <button
              type="button"
              onClick={toggle}
              disabled={pending}
              className="mt-4 flex w-full items-center gap-4 rounded-2xl bg-white px-4 py-3.5 text-left ring-1 ring-line/70 transition hover:ring-gold disabled:opacity-70"
              data-testid="join-instant"
            >
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold text-pine">{pending ? "Finding your person…" : `Join the ${word}`}</span>
                <span className="block text-xs text-muted">Names are already drawn. Join now and you&apos;ll see who you&apos;re shopping for right away.</span>
              </span>
              <Icon name="gift" className="h-5 w-5 shrink-0 text-berry" />
            </button>
          ) : (
          <>
            <p className="mt-4 rounded-xl bg-white/70 px-4 py-3 text-sm text-muted">
              Names have been drawn. You&apos;re not in this year&apos;s {word}, but there&apos;s plenty of cocoa.
            </p>
            {v2 && v2.join_request !== undefined && eligible && !v2.excluded && <AskToJoin token={token} status={v2.join_request ?? null} host={host} word={word} />}
          </>
          )
        )
      ) : v2?.excluded ? (
        <p className="mt-4 rounded-xl bg-white/70 px-4 py-3 text-sm text-muted">
          {host === "Your host" ? "Your host is" : `${host} is`} running this {word} without you. If that&apos;s a mistake, just ask.
        </p>
      ) : v2 && v2.closed && !joined ? (
        v2.join_request !== undefined && rsvpStatus !== "declined" ? (
          <>
            <p className="mt-4 rounded-xl bg-white/70 px-4 py-3 text-sm text-muted">Joining the {word} closed on {monthDay(v2.join_by)}.</p>
            <AskToJoin token={token} status={v2.join_request ?? null} host={host} word={word} />
          </>
        ) : (
          <p className="mt-4 rounded-xl bg-white/70 px-4 py-3 text-sm text-muted">
            Joining the {word} closed on {monthDay(v2.join_by)}. Want in? Ask {host === "Your host" ? "your host" : host}.
          </p>
        )
      ) : !eligible ? (
        <p className="mt-4 rounded-xl bg-white/70 px-4 py-3 text-sm text-muted">
          {rsvpStatus === "declined"
            ? `Sorry you can't make it. The ${word} is for guests who are coming.`
            : `Reply that you're coming (in person or online) to join the ${word}${v2?.join_by ? ` by ${longDay(v2.join_by)}` : ""}.`}
        </p>
      ) : (
        <>
          <button
            type="button"
            role="switch"
            aria-checked={joined}
            onClick={toggle}
            disabled={pending || (v2?.closed ?? false)}
            className="mt-4 flex w-full items-center gap-4 rounded-2xl bg-white px-4 py-3.5 text-left ring-1 ring-line/70 transition hover:ring-gold disabled:opacity-70"
          >
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold text-pine">{joined ? `You're in the ${word}` : `Join the ${word}`}</span>
              <span className="block text-xs text-muted" data-testid="gift-join-status">
                {v2?.v611
                  ? joined
                    ? `${v2.people} ${v2.people === 1 ? "person is" : "people are"} in so far.${v2.added_by_host ? ` ${host === "Your host" ? "Your host" : host} added you. Untick if you'd rather not.` : ""}`
                    : `You're not in the ${word}. You can join any time before ${v2.join_by ? monthDay(addDays(v2.join_by, 1)) : "the party"}.`
                  : v2
                  ? `${v2.people} ${v2.people === 1 ? "person is" : "people are"} in so far.${v2.join_by ? ` Join by ${monthDay(v2.join_by)}.` : ""}${joined && v2.added_by_host ? ` ${host === "Your host" ? "Your host" : host} added you. Untick if you'd rather not.` : ""}`
                  : gift.participants > 0
                    ? `${gift.participants} ${gift.participants === 1 ? "person has" : "people have"} joined. ${host} draws names soon.`
                    : `${host} draws names once everyone's in.`}
              </span>
            </span>
            <span className={`relative inline-flex h-7 w-12 shrink-0 rounded-full transition ${joined ? "bg-pine" : "bg-line/70"}`}>
              <span className={`absolute top-0.5 left-0.5 h-6 w-6 rounded-full bg-white shadow transition ${joined ? "translate-x-5" : ""}`} />
            </span>
          </button>
          {joined && v2?.v611 ? (
            <p className="mt-3 rounded-xl bg-white px-4 py-3 text-sm text-pine ring-1 ring-line/60" data-testid="gift-waiting" role="status">
              <span className="font-semibold">You&apos;re in!</span>{" "}
              {(v2.need ?? 0) > 0
                ? `We'll show you your person as soon as ${v2.need} more ${v2.need === 1 ? "person joins" : "people join"}. We'll let you know by email or text.`
                : "Finding your person…"}
            </p>
          ) : joined && (
            <p className="mt-3 text-xs text-muted">
              {v2
                ? v2.closed || gift.drawn
                  ? "Joining has closed. Names are drawn soon. We'll email you."
                  : v2.instant
                    ? `You'll see who you're shopping for right here the moment ${host} draws names${drawDay && v2.auto_draw ? `, by ${drawDay} at the latest` : ""}. We'll email you too.`
                    : drawDay && v2.auto_draw
                      ? `Names are drawn on ${drawDay}. We'll email you.`
                      : `${host} draws names after ${v2.join_by ? monthDay(v2.join_by) : "everyone joins"}. We'll email you.`
                : gift.delivery === "automatic"
                  ? `You'll get your match by email or text about ${gift.send_days_before} days before the party, and you can always reveal it here.`
                  : "Come back here after names are drawn to see who you're shopping for."}
            </p>
          )}
        </>
      )}

      {(joined || (gift.locked && gift.has_match)) && (v2 ? v2.wishlists : true) ? (
        <WishChips token={token} initial={gift.wishlist} budget={gift.budget} currency={gift.currency} category={category} giftWord={santa} shop={shop} hostFirst={hostFirstName(hostName)} catalog={!gift.locked} />
      ) : shop && rsvpStatus !== "declined" && !gift.locked ? (
        <AmazonIdeas shop={shop} hostFirst={hostFirstName(hostName)} budget={gift.budget} currency={gift.currency} word={giftName(category)} />
      ) : null}
      {joined && askAddress ? (
        v2?.v611 ? <AddressBlock token={token} santa={santa} /> : <ShippingForm token={token} initial={gift.shipping_address} hint={addressHint} />
      ) : null}
    </section>
  );
}
