"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";
import { GiftIdeasView } from "@/components/gift-ideas-view";
import { TourHostShell } from "@/components/tour/screens/parts";
import type { ScreenProps } from "@/components/tour/screens/screen-props";
import { chosenGuests, featuredGuest, giftRecipient, shortName } from "@/lib/tour/helpers";

/**
 * v6.21 tour: the Online Party host page, copied from app/cards/[id]/page.tsx.
 * Order: invite link at the top, then the join link and start time, then what to prepare
 * ahead (recipes, gift exchange shopping, breakout rooms, test camera and sound), then who's joining.
 * props.stage: "created" | "prep" | "joining"
 */
export function OnlineHostScreen({ data, act, props }: ScreenProps) {
  const stage = (props.stage as string) ?? "created";
  const guests = chosenGuests(data);
  const [copied, setCopied] = useState(false);
  const names = guests.slice(0, 6);
  return (
    <TourHostShell
      hostName={data.hostName}
      active="Cards"
      eyebrow={<span>All cards</span>}
      title={data.title}
      actions={
        <>
          <span className="btn btn-outline">
            <Icon name="edit" className="h-4 w-4" />
            Edit the invitation
          </span>
          <span className="btn btn-pine">
            <Icon name="video" className="h-4 w-4" />
            Open the party room
          </span>
        </>
      }
    >
      <section className="mb-4 flex flex-col gap-3 rounded-2xl bg-white p-4 shadow-card ring-1 ring-line/60 sm:flex-row sm:items-center">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-pine/10 text-pine">
            <Icon name="link" className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-pine">
              Invite link
              <span className="rounded-full bg-parchment px-2 py-0.5 text-[11px] font-semibold text-berry">Online Party</span>
            </p>
            <p className="truncate text-sm text-muted">yulersvp.com/i/Hx7Kq2Pm</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn btn-pine"
            data-tour="copy-invite"
            onClick={() => {
              setCopied(true);
              act({ on: "click", target: "copy-invite" });
            }}
          >
            <Icon name={copied ? "check" : "copy"} className="h-4 w-4" />
            {copied ? "Copied" : "Copy invite link"}
          </button>
          <span className="btn btn-outline">
            <Icon name="eye" className="h-4 w-4" />
            See what guests see
          </span>
        </div>
      </section>

      <section className="surface p-5 sm:p-6">
        <h2 className="flex items-center gap-2 font-display text-2xl font-semibold">
          <Icon name="video" className="h-5 w-5 text-frost" />
          Getting ready for the Online Party
        </h2>
        <dl className="mt-4 grid gap-3 sm:grid-cols-2">
          <div className="rounded-2xl bg-parchment/50 px-4 py-3 sm:col-span-2">
            <dt className="text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">Join link for guests</dt>
            <dd className="mt-0.5 font-display text-lg text-pine">yulersvp.com/i/Hx7Kq2Pm</dd>
            <dd className="mt-1 text-sm text-muted">Guests open this link and tap Join when it&apos;s time.</dd>
          </div>
          <div>
            <dt className="text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">Start time</dt>
            <dd className="mt-0.5 font-display text-lg text-pine">6:00 PM</dd>
          </div>
          <div>
            <dt className="text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">Who&apos;s joining</dt>
            <dd className="mt-0.5 font-display text-lg text-pine">{stage === "created" ? "No replies yet" : Math.max(1, names.length - 1) + " joining"}</dd>
          </div>
        </dl>
        <div className="mt-4 flex flex-wrap gap-2">
          <span className="btn btn-pine">
            <Icon name="video" className="h-4 w-4" />
            Open the party room
          </span>
          <span className="btn btn-outline">Test your camera and sound</span>
        </div>
        <div className="mt-6 border-t border-line/50 pt-5" data-tour="online-prep">
          <h3 className="font-display text-lg font-semibold text-pine">What to prepare ahead</h3>
          <div className="mt-2 grid gap-2">
            <div className="flex items-center justify-between gap-3 rounded-2xl bg-parchment/50 px-4 py-3 text-sm">
              <span className="font-semibold text-pine">Shared recipes and what to cook ahead</span>
              <span className="btn btn-outline btn-sm">Add something to share</span>
            </div>
            <p className="rounded-2xl bg-parchment/50 px-4 py-3 text-sm text-ink/80">
              Gift exchange shopping: once names are drawn, each guest sees gift ideas for their person, sorted by your price limit and what that person likes.
            </p>
            <div className="flex items-center justify-between gap-3 rounded-2xl bg-parchment/50 px-4 py-3 text-sm">
              <span className="font-semibold text-pine">Breakout room plan</span>
              <span className="btn btn-outline btn-sm">Plan the rooms</span>
            </div>
            <p className="rounded-2xl bg-parchment/50 px-4 py-3 text-sm text-ink/80">
              Guests can test their camera and sound from their invitation before the party starts, so everyone is ready on time.
            </p>
          </div>
        </div>
      </section>

      <section className="mt-8" data-tour="guest-list">
        <h2 className="font-display text-2xl font-semibold">Who&apos;s joining</h2>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {["Joining", "Haven't answered", "Can't make it", "Everyone"].map((c, i) => (
            <span key={c} className={"rounded-full px-3.5 py-2 text-xs font-semibold ring-1 " + (i === 3 ? "bg-pine text-cream ring-pine" : "bg-white text-pine ring-line/70")}>
              {c}
            </span>
          ))}
        </div>
        <ul className="surface mt-3 divide-y divide-line/40">
          {names.map((g, i) => (
            <li key={g.id} className="flex items-center justify-between gap-3 px-5 py-3">
              <span className="font-semibold text-pine">{g.name}</span>
              <span className={"rounded-full px-2.5 py-1 text-xs font-semibold " + (stage !== "created" && i < names.length - 1 ? "bg-pine/10 text-pine" : "bg-parchment text-muted")}>
                {stage !== "created" && i < names.length - 1 ? "Joining" : "Awaiting reply"}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </TourHostShell>
  );
}

/** v6.21 tour: the new gift view, as a guest sees it after learning who they're shopping for. */
export function GiftIdeasScreen({ data }: ScreenProps) {
  const me = featuredGuest(data);
  const r = giftRecipient(data);
  const name = r ? shortName(r.name) : "Maya";
  void me;
  return (
    <div className="min-h-screen bg-cream px-4 py-8 text-pine sm:px-6">
      <div className="mx-auto max-w-2xl rounded-3xl bg-white p-5 shadow-card ring-1 ring-line/60 sm:p-6" data-tour="gift-ideas">
        <GiftIdeasView name={name} budget={Number(data.budget) || 30} budgetLabel={"$" + (data.budget || "30")} wishes={[{ label: "A cozy blanket" }, { label: "Hot cocoa set" }]} tag="yulersvp-20" onOpenStore={() => {}} />
      </div>
    </div>
  );
}
