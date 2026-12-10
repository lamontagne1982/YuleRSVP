"use client";

import { useEffect, useRef, useState } from "react";
import {
  BudgetPill,
  GiftCatalog,
  GiftIdeaCard,
} from "@/components/gift-catalog";
import { Icon } from "@/components/icons";
import { catalogIdea, ideaImage, type CatalogIdea } from "@/lib/gift-catalog";
import { addDays, longDay, monthDay } from "@/lib/gift-v2";
import { giftRecipient, santaPlayers, shortName } from "@/lib/tour/helpers";
import type { TourData } from "@/lib/tour/types";

/** The site-wide Amazon Associates tag (lib/amazon.ts); the tour never follows the links. */
const TAG = "yulersvp-20";

/** What the example recipient (Maya) put on her own wish list. */
const RECIPIENT_WISHES = ["book-light", "bath-set"];

/**
 * The Secret Santa box on the guest's invitation, copied from
 * app/invite/[token]/gift-section.tsx and wish-chips.tsx with the real gift cards and
 * gift browser (components/gift-catalog.tsx).
 * mode "join": after replying, join (switch) and add to a wish list (optional).
 * mode "santa": names are drawn; unwrap who you're shopping for, their mailing address and wish list.
 */
export function TourGuestGift({
  data,
  update,
  act,
  mode,
  eligible,
  say,
}: {
  /** Shows a toast on the screen (outside the card, which moves with the envelope). */
  say: (message: string) => void;
  data: TourData;
  update: (patch: Partial<TourData>) => void;
  act: (a: { on: "click" | "event" | "submit"; target: string }) => void;
  mode: "join" | "santa";
  eligible: boolean;
}) {
  const limit = Number(data.budget) || null;
  const label = limit ? "$" + limit : null;
  const host = data.hostName;
  const [joined, setJoined] = useState(data.giftJoined || mode === "santa");
  const [picks, setPicks] = useState<string[]>(data.wishIds);
  const timers = useRef<number[]>([]);
  useEffect(
    () => () => timers.current.forEach((t) => window.clearTimeout(t)),
    [],
  );
  const people = santaPlayers({ ...data, giftJoined: false }).length;
  const drawDay = data.joinBy ? longDay(addDays(data.joinBy, 1)) : null;

  function join() {
    if (joined) return;
    setJoined(true);
    update({ giftJoined: true });
    say("You're in the Secret Santa");
    act({ on: "click", target: "gift-join" });
    timers.current.push(
      window.setTimeout(
        () => act({ on: "event", target: "gift-joined" }),
        2600,
      ),
    );
  }
  function toggleIdea(idea: CatalogIdea) {
    const next = picks.includes(idea.id)
      ? picks.filter((x) => x !== idea.id)
      : [...picks, idea.id];
    setPicks(next);
    update({ wishIds: next });
    if (!picks.includes(idea.id)) say("Added to your wish list");
    act({ on: "click", target: "wish-add" });
  }

  return (
    <section
      id="gift"
      className="relative scroll-mt-6 overflow-hidden rounded-2xl bg-parchment/70 px-5 py-5 ring-1 ring-gold/40"
      aria-labelledby="tour-ss-title"
      data-tour="gift-section"
    >
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-berry text-cream shadow-sm">
          <Icon name="gift" className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2
            id="tour-ss-title"
            className="font-display text-xl font-semibold text-pine"
          >
            Secret Santa
          </h2>
          <p className="text-sm text-muted">
            {label ? "Gifts up to " + label : "A gift swap"}
          </p>
        </div>
      </div>

      {mode === "santa" ? (
        <TourReveal
          data={data}
          act={act}
          limit={limit}
          label={label}
          onCopy={() => say("Address copied")}
        />
      ) : !eligible ? (
        <p className="mt-4 rounded-xl bg-white/70 px-4 py-3 text-sm text-muted">
          Sorry you can&apos;t make it. The Secret Santa is for guests who are
          coming.
        </p>
      ) : (
        <>
          <button
            type="button"
            role="switch"
            aria-checked={joined}
            onClick={join}
            className="mt-4 flex w-full items-center gap-4 rounded-2xl bg-white px-4 py-3.5 text-left ring-1 ring-line/70 transition hover:ring-gold"
            data-tour="gift-join"
          >
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold text-pine">
                {joined
                  ? "You're in the Secret Santa"
                  : "Join the Secret Santa"}
              </span>
              <span className="block text-xs text-muted">
                {people + (joined ? 1 : 0)}{" "}
                {people + (joined ? 1 : 0) === 1 ? "person is" : "people are"}{" "}
                in so far.
                {data.joinBy ? " Join by " + monthDay(data.joinBy) + "." : ""}
              </span>
            </span>
            <span
              className={
                "relative inline-flex h-7 w-12 shrink-0 rounded-full transition " +
                (joined ? "bg-pine" : "bg-line/70")
              }
            >
              <span
                className={
                  "absolute top-0.5 left-0.5 h-6 w-6 rounded-full bg-white shadow transition " +
                  (joined ? "translate-x-5" : "")
                }
              />
            </span>
          </button>
          {joined && (
            <p className="mt-3 text-xs text-muted" data-tour="gift-joined-note">
              You&apos;ll see who you&apos;re shopping for right here the moment{" "}
              {host} draws names
              {drawDay ? ", by " + drawDay + " at the latest" : ""}. We&apos;ll
              email you too.
            </p>
          )}
        </>
      )}

      {joined && (
        <div className="mt-5" data-testid="wish-chips" data-tour="wish-list">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-display text-lg font-semibold text-pine">
              Your wish list{" "}
              <span className="font-sans text-sm font-normal text-muted">
                (optional)
              </span>
            </p>
            <BudgetPill label={label} />
          </div>
          <p className="text-sm text-muted">
            Add two or three things you&apos;d love, or skip it. A good guess
            works too. Only your Secret Santa will see this.
          </p>
          {mode === "join" && (
            <GiftCatalog
              tag={TAG}
              limit={limit}
              limitLabel={label}
              onAdd={(idea) => toggleIdea(idea)}
              added={new Set(picks)}
              title="Ideas to add to your list"
              subtitle="Tap Add to my list and your Secret Santa gets a link to it."
              pill={false}
            />
          )}
          <div className="mt-5">
            <p className="text-sm font-semibold text-pine">
              Your picks ({picks.length})
            </p>
            {picks.length === 0 ? (
              <p className="mt-1 text-sm text-muted">
                Nothing yet. Tap an idea above.
              </p>
            ) : (
              <ul
                className="mt-2 divide-y divide-line/50 rounded-2xl bg-white ring-1 ring-line/60"
                data-tour="wish-picks"
              >
                {picks.map((id) => {
                  const idea = catalogIdea(id);
                  if (!idea) return null;
                  return (
                    <li
                      key={id}
                      className="yt-pop flex items-center gap-3 px-4 py-2.5"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element -- small static illustration */}
                      <img
                        src={ideaImage(idea.id)}
                        alt=""
                        className="h-11 w-14 shrink-0 rounded-lg bg-[#f7f1e6] object-cover"
                      />
                      <span className="min-w-0 flex-1 text-sm">
                        <span className="text-pine">{idea.title}</span>
                        <span className="block truncate text-xs text-muted">
                          Amazon search
                        </span>
                      </span>
                      {mode === "join" && (
                        <button
                          type="button"
                          onClick={() => toggleIdea(idea)}
                          className="inline-flex min-h-9 items-center gap-1 rounded-full px-3 py-1.5 text-xs font-semibold text-muted ring-1 ring-line/70 hover:bg-berry/10 hover:text-berry"
                          aria-label={"Remove " + idea.title}
                        >
                          <Icon name="x" className="h-3 w-3" />
                          Remove
                        </button>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

/** The wrapped-gift reveal (gift-section.tsx Reveal), with the mailing address and wish list on the back. */
function TourReveal({
  data,
  act,
  limit,
  label,
  onCopy,
}: {
  data: TourData;
  act: (a: { on: "click" | "event"; target: string }) => void;
  limit: number | null;
  label: string | null;
  onCopy: () => void;
}) {
  const who = giftRecipient(data);
  const name = who ? shortName(who.name) : "Maya";
  const [pending, setPending] = useState(false);
  const [flipped, setFlipped] = useState(false);
  const timers = useRef<number[]>([]);
  useEffect(
    () => () => timers.current.forEach((t) => window.clearTimeout(t)),
    [],
  );
  const wishes = RECIPIENT_WISHES.map((id) => catalogIdea(id)).filter(
    (x): x is CatalogIdea => !!x && (!limit || x.low <= limit),
  );

  function open() {
    if (flipped) {
      setFlipped(false);
      return;
    }
    if (pending) return;
    setPending(true);
    act({ on: "click", target: "unwrap" });
    timers.current.push(
      window.setTimeout(() => {
        setPending(false);
        setFlipped(true);
      }, 900),
      window.setTimeout(() => act({ on: "event", target: "revealed" }), 2300),
    );
  }

  return (
    <div className="mt-5">
      <div className="ss-stage relative mx-auto max-w-sm">
        {flipped && (
          <div
            className="pointer-events-none absolute inset-0 z-10"
            aria-hidden="true"
          >
            {Array.from({ length: 14 }, (_, i) => (
              <span
                key={i}
                className="ss-spark"
                style={{ "--i": i } as React.CSSProperties}
              />
            ))}
          </div>
        )}
        <div className={"ss-card " + (flipped ? "is-flipped" : "")}>
          <button
            type="button"
            onClick={open}
            aria-hidden={flipped}
            tabIndex={flipped ? -1 : 0}
            aria-label="Reveal who you're shopping for"
            className="ss-face ss-front group relative overflow-hidden rounded-[1.4rem] bg-berry text-pine shadow-lift ring-1 ring-black/10"
            data-tour="unwrap"
          >
            <span
              aria-hidden="true"
              className="absolute inset-0 bg-[radial-gradient(ellipse_at_30%_20%,rgba(255,255,255,0.14),transparent_55%)]"
            />
            <span
              aria-hidden="true"
              className="absolute inset-y-0 left-1/2 w-8 -translate-x-1/2 bg-gold"
            />
            <span
              aria-hidden="true"
              className="absolute inset-x-0 top-[34%] h-8 -translate-y-1/2 bg-gold"
            />
            <span
              aria-hidden="true"
              className="absolute top-[34%] left-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-cream text-berry shadow-md ring-4 ring-gold transition group-hover:scale-105"
            >
              <Icon
                name={pending ? "sparkle" : "gift"}
                className={
                  "h-7 w-7 " + (pending ? "motion-safe:animate-spin" : "")
                }
              />
            </span>
            <span className="absolute inset-x-6 bottom-6 rounded-2xl bg-cream px-4 py-3.5 text-center shadow-lg ring-1 ring-gold/50">
              <span className="block text-[10px] font-semibold tracking-[0.28em] text-berry uppercase">
                {pending ? "Unwrapping…" : "Tap to unwrap"}
              </span>
              <span className="mt-1 block font-display text-xl leading-tight font-semibold">
                Who are you shopping for?
              </span>
            </span>
          </button>

          <div
            aria-live="polite"
            className="ss-face ss-back overflow-hidden rounded-[1.4rem] bg-cream px-6 py-6 text-center text-pine shadow-lift ring-1 ring-gold/60"
            data-testid="santa-back"
          >
            {flipped && (
              <>
                <p className="text-[11px] font-semibold tracking-[0.3em] text-berry uppercase">
                  You&apos;re shopping for
                </p>
                <p
                  className="mt-2 font-display text-[2.6rem] leading-none font-semibold"
                  data-tour="santa-name"
                >
                  {name}
                </p>
                <p className="mt-2 text-sm text-muted">
                  {label ? "Up to " + label : "Any budget"}
                </p>
                <div
                  className="mx-auto my-4 flex items-center justify-center gap-3 text-gold"
                  aria-hidden="true"
                >
                  <span className="h-px w-10 bg-gold/60" />
                  <Icon name="sparkle" className="h-3 w-3" />
                  <span className="h-px w-10 bg-gold/60" />
                </div>
                {data.recipientAddress && (
                  <div
                    className="mb-4 rounded-2xl bg-white p-4 text-left text-sm shadow-sm ring-1 ring-gold/50"
                    data-testid="ship-to"
                    data-tour="ship-to"
                  >
                    <p className="flex items-center gap-1.5 text-[10px] font-semibold tracking-[0.2em] text-berry uppercase">
                      <Icon name="pin" className="h-3.5 w-3.5" />
                      Ship the gift to
                    </p>
                    <p className="mt-1.5 font-display text-lg leading-tight font-semibold">
                      {name}
                    </p>
                    <p className="mt-1 leading-snug whitespace-pre-wrap">
                      {data.recipientAddress}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        className="btn btn-sm btn-pine"
                        onClick={() => {
                          void navigator.clipboard
                            ?.writeText(data.recipientAddress)
                            .catch(() => undefined);
                          onCopy();
                          act({ on: "click", target: "copy-address" });
                        }}
                        data-tour="copy-address"
                      >
                        <Icon name="copy" className="h-3.5 w-3.5" />
                        Copy address
                      </button>
                      <span className="flex items-center gap-1 text-[11px] text-muted">
                        <Icon name="lock" className="h-3 w-3" />
                        Only you can see this.
                      </span>
                    </div>
                  </div>
                )}
                {wishes.length > 0 && (
                  <div data-tour="santa-wishes">
                    <p className="mb-2 text-left text-[10px] font-semibold tracking-[0.2em] text-muted uppercase">
                      {name}&apos;s wish list
                    </p>
                    <ul
                      className="mb-2 grid grid-cols-2 gap-2 text-left"
                      data-testid="match-wish-cards"
                    >
                      {wishes.map((idea) => (
                        <li key={idea.id}>
                          <GiftIdeaCard
                            idea={idea}
                            tag={TAG}
                            limit={limit}
                            size="sm"
                          />
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => setFlipped(false)}
                  className="mt-4 text-xs font-semibold text-muted hover:text-berry"
                >
                  Hide
                </button>
              </>
            )}
          </div>
        </div>
      </div>
      <p className="mt-3 text-center text-xs text-muted">
        Shh. Only you can see this.
      </p>
    </div>
  );
}
