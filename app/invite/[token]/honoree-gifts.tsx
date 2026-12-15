"use client";

import { AmazonDisclosureLine } from "@/components/amazon-product-card";
import { Icon } from "@/components/icons";
import { AMAZON_DISCLOSURE_LINE } from "@/lib/amazon";
import { honoreeGiftsHeading, honoreeIdeaHref, honoreeIdeas } from "@/lib/honoree-gifts";

function countClick() {
  try {
    navigator.sendBeacon?.("/api/aff/click", new Blob([JSON.stringify({ partner: "amazon", idea: "catalog" })], { type: "text/plain" }));
  } catch {
    /* counting is best effort */
  }
}

/**
 * v6.22 "Gifts for <first name>" on the invitation for a party with a guest of honor (graduation, baby shower,
 * housewarming and so on). Gift idea categories suited to the occasion, each an Amazon search (never a named
 * product, so nothing is invented). Nobody draws names. With Amazon links off (tag null) the ideas still show, as
 * plain cards with no links.
 */
export function HonoreeGifts({
  category,
  firstName,
  tag,
  onOpen,
}: {
  category: string;
  firstName: string;
  tag: string | null;
  /** The demo tour only: handle the tap itself instead of opening Amazon. */
  onOpen?: (what: { id: string; q: string }) => void;
}) {
  const ideas = honoreeIdeas(category);
  if (ideas.length === 0) return null;
  const heading = honoreeGiftsHeading(firstName);
  return (
    <section className="@container mt-6 rounded-2xl bg-parchment/70 px-5 py-5 ring-1 ring-gold/40" aria-labelledby="honoree-gifts-heading" data-testid="honoree-gifts" data-tour="honoree-gifts">
      <h2 id="honoree-gifts-heading" className="flex items-center gap-2 font-display text-xl font-semibold text-pine">
        <Icon name="gift" className="h-5 w-5 text-berry" />
        {heading}
      </h2>
      <p className="mt-1 text-sm text-muted">
        {"Bringing a gift? Here are some ideas" + (firstName ? " " + firstName + " might love" : "") + ". There's no drawing names: pick anything you like, or bring something of your own."}
      </p>
      <ul className="mt-3 grid grid-cols-2 gap-2 @lg:grid-cols-3" data-testid="honoree-ideas">
        {ideas.map((idea) => {
          const href = tag !== null || onOpen ? honoreeIdeaHref(idea.search, tag) : null;
          const body = (
            <>
              <span className="text-xl" aria-hidden="true">
                {idea.emoji}
              </span>
              <span className="mt-1 block text-[15px] leading-snug font-semibold text-pine">{idea.label}</span>
              <span className="block text-xs text-muted">{idea.hint}</span>
            </>
          );
          const cls = "flex h-full min-h-20 flex-col justify-between rounded-2xl bg-white px-3.5 py-3 ring-1 ring-line/70";
          return (
            <li key={idea.id} className="min-w-0">
              {href ? (
                <a
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer sponsored"
                  onClick={(e) => {
                    if (onOpen) {
                      e.preventDefault();
                      onOpen({ id: idea.id, q: idea.search });
                      return;
                    }
                    countClick();
                  }}
                  data-testid={"honoree-idea-" + idea.id}
                  data-tour={"honoree-idea-" + idea.id}
                  className={cls + " transition hover:ring-gold focus-visible:ring-2 focus-visible:ring-gold"}
                >
                  {body}
                </a>
              ) : (
                <div className={cls} data-testid={"honoree-idea-" + idea.id}>
                  {body}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {tag !== null && (
        <div className="mt-3">
          <AmazonDisclosureLine text={AMAZON_DISCLOSURE_LINE} />
        </div>
      )}
    </section>
  );
}
