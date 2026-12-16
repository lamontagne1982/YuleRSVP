"use client";

import { useState } from "react";
import { GiftTrackingSummary } from "@/components/gift-tracking-summary";
import { Icon } from "@/components/icons";
import { TeamsInfoRow } from "@/components/teams-info";
import { timeLabel, useLater } from "@/components/tour/screens/v611";
import { setOrder } from "@/lib/game/kinds";
import { SET_LABELS } from "@/lib/game/sets";

const COHOST_EMAIL = "sam@example.com";
import { GiftIdeasView } from "@/components/gift-ideas-view";
import { TourHostShell } from "@/components/tour/screens/parts";
import type { ScreenProps } from "@/components/tour/screens/screen-props";
import { chosenGuests, featuredGuest, giftRecipient, shortName } from "@/lib/tour/helpers";

/**
 * v6.21 tour: the Online Party host page, copied from app/cards/[id]/page.tsx.
 * Order: invite link at the top, then the join link and start time, then what to prepare ahead (recipes,
 * gift exchange shopping, teams, Plan the game, test camera and sound), the Secret Santa, who's joining, and
 * the settings with Co-hosts at the bottom.
 * props.stage: "created" | "prep" | "game-plan" | "joining" | "cohost" | "gifts"
 * v6.24: no breakout rooms (host-made teams instead), the real Plan the game words, Co-hosts, and the gift
 * tracking counts the host sees (never who sent what to whom).
 */
export function OnlineHostScreen({ data, act, props }: ScreenProps) {
  const stage = (props.stage as string) ?? "created";
  const guests = chosenGuests(data);
  const later = useLater();
  const [copied, setCopied] = useState(false);
  const [planOpen, setPlanOpen] = useState(false);
  const [planned, setPlanned] = useState(false);
  const [level, setLevel] = useState("mix");
  const [details, setDetails] = useState(false);
  const [cohostEmail, setCohostEmail] = useState("");
  const [cohostAdded, setCohostAdded] = useState(false);
  const names = guests.slice(0, 6);
  const joining = stage === "created" ? 0 : Math.max(1, names.length - 1);
  const sets = setOrder("christmas");
  const summary = { givers: 6, bought: 3, tracking: 1, can_see_names: false, items: [] };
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
            <dd className="mt-0.5 font-display text-lg text-pine">{timeLabel(data.time || "18:00")}</dd>
          </div>
          <div>
            <dt className="text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">Who&apos;s joining</dt>
            <dd className="mt-0.5 font-display text-lg text-pine">{joining ? joining + " joining" : "No replies yet"}</dd>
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
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-parchment/50 px-4 py-3 text-sm" data-tour="share-row">
              <span className="font-semibold text-pine">{data.recipeAdded ? "Shared: Grandma's gingerbread" : "Shared recipes and what to cook ahead"}</span>
              <button type="button" className="btn btn-outline btn-sm" onClick={() => act({ on: "click", target: "share-open" })} data-tour="share-open">
                Add something to share
              </button>
            </div>
            <p className="rounded-2xl bg-parchment/50 px-4 py-3 text-sm text-ink/80">
              Secret Santa shopping: once names are drawn, each guest sees gift ideas for their person, sorted by your price limit and what that person likes.
            </p>
            <div className="rounded-2xl bg-parchment/50 px-4 py-1 pb-3 text-sm">
              <TeamsInfoRow />
            </div>
            <div className="rounded-2xl bg-parchment/50 px-4 py-1 pb-3 text-sm" data-tour="plan-game-row">
              <div className="mt-4 border-t border-line/50 pt-4" data-testid="plan-game-row">
                <p className="text-sm font-semibold">Plan the game</p>
                <p className="mt-0.5 text-xs leading-relaxed text-muted">
                  Yule Know It is a quick quiz everyone plays together on video. Christmas questions. Start it from the party room with Start a game.
                </p>
                <button type="button" className="btn btn-outline btn-sm mt-3" onClick={() => { setPlanOpen(true); act({ on: "click", target: "plan-game-open" }); }} data-tour="plan-game-open">
                  <Icon name="bow" className="h-4 w-4" />
                  {planned ? "Change the game plan" : "Plan the game"}
                </button>
              </div>
            </div>
            <p className="rounded-2xl bg-parchment/50 px-4 py-3 text-sm text-ink/80">
              Guests can test their camera and sound from their invitation before the party starts, so everyone is ready on time.
            </p>
          </div>
        </div>
      </section>

      {data.secretSanta && (
        <section className="surface mt-6 p-5 sm:p-6" data-tour="host-gift">
          <h2 className="font-display text-2xl font-semibold">Secret Santa</h2>
          {(stage === "gifts" || data.tracked) && (
            <div data-tour="gift-tracking-summary">
              <GiftTrackingSummary s={summary} />
            </div>
          )}
        </section>
      )}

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

      <div className="mt-8 rounded-2xl bg-white/60 ring-1 ring-line/60" data-testid="more-details">
        <button
          type="button"
          className="flex w-full items-center justify-between px-5 py-4 text-left font-display text-lg font-semibold text-pine sm:px-6"
          aria-expanded={details}
          onClick={() => {
            setDetails((v) => !v);
            act({ on: "click", target: "more-details" });
          }}
          data-tour="more-details"
        >
          Invitation details, countdown and settings
          <Icon name="chevronRight" className={"h-4 w-4 transition " + (details ? "rotate-90" : "")} />
        </button>
        {details && (
          <div className="px-3 pb-5 sm:px-5">
            <div className="surface p-5 sm:p-6" data-tour="cohosts">
              <h3 className="flex items-center gap-2 font-display text-lg font-semibold text-pine">
                <Icon name="users" className="h-4 w-4 text-berry" />
                Co-hosts
              </h3>
              <p className="mt-1 text-sm text-muted">
                We email your co-host a link. If they&apos;re new to YuleRSVP, they only add their name and a password. A co-host can see replies, copy and share the invite link, send invitations and reminders, and add or remove guests.
                Only you can delete the party or remove a co-host.
              </p>
              {cohostAdded && (
                <ul className="mt-3 divide-y divide-line/40 rounded-2xl ring-1 ring-line/60" data-testid="cohost-list">
                  <li className="flex flex-wrap items-center gap-2 px-4 py-2.5 text-sm">
                    <span className="min-w-0 flex-1 break-all font-medium text-pine">{COHOST_EMAIL}</span>
                    <span className="rounded-full bg-gold/20 px-2.5 py-0.5 text-[11px] font-semibold text-gold-900" data-testid="cohost-status">
                      Emailed {new Date().toLocaleDateString("en-US", { month: "short", day: "numeric" })}, not joined yet
                    </span>
                    <span className="min-h-9 text-xs font-semibold text-pine">Send the invitation again</span>
                  </li>
                </ul>
              )}
              <form
                className="mt-3 flex flex-col gap-2 sm:flex-row"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!cohostEmail || cohostAdded) return;
                  setCohostAdded(true);
                  act({ on: "click", target: "cohost-add" });
                  later(() => act({ on: "event", target: "cohost-added" }), 1800);
                }}
              >
                <input
                  readOnly
                  value={cohostEmail}
                  placeholder="Co-host's email address"
                  className="input h-11 min-w-0 flex-1"
                  onClick={() => {
                    setCohostEmail(COHOST_EMAIL);
                    act({ on: "click", target: "cohost-email" });
                  }}
                  data-tour="cohost-email"
                  aria-label="Co-host's email address"
                />
                <button type="submit" className="btn btn-pine h-11 shrink-0" data-tour="cohost-add">
                  Add and email them
                </button>
              </form>
              {cohostAdded && (
                <p role="status" className="mt-2 text-sm text-pine" data-testid="cohost-result">
                  Co-host added. We emailed {COHOST_EMAIL} a link to help host.
                </p>
              )}
            </div>
          </div>
        )}
      </div>

      {planOpen && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-pine-950/50 backdrop-blur-sm sm:items-center sm:p-6" role="dialog" aria-modal="true" aria-label="Plan the game">
          <div className="flex max-h-[calc(100dvh-var(--yt-coach,0px)-5rem)] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-cream text-pine shadow-lift sm:rounded-3xl" data-tour="plan-game-sheet">
            <div className="flex items-center gap-2 border-b border-line/60 px-5 py-3">
              <h2 className="flex-1 font-display text-lg font-semibold">Plan the game</h2>
            </div>
            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-5">
              <section data-tour="plan-sets">
                <h3 className="text-sm font-semibold">1. Pick the questions</h3>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {sets.slice(0, 4).map((x, i) => (
                    <span key={x} className={"rounded-full px-3 py-1.5 text-sm font-semibold ring-1 " + (i === 0 ? "bg-pine text-cream ring-pine" : "bg-white ring-line/70")}>
                      {SET_LABELS[x]}
                    </span>
                  ))}
                </div>
                <p className="mt-3 text-sm font-semibold">How hard</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5" data-tour="plan-level">
                  {[
                    { v: "easy", label: "Easy (great with kids)" },
                    { v: "mix", label: "Family mix" },
                    { v: "tricky", label: "Tricky" },
                  ].map((l) => (
                    <button key={l.v} type="button" aria-pressed={level === l.v} onClick={() => setLevel(l.v)} className={"rounded-full px-3 py-1.5 text-sm font-semibold ring-1 " + (level === l.v ? "bg-pine text-cream ring-pine" : "bg-white ring-line/70")}>
                      {l.label}
                    </button>
                  ))}
                </div>
              </section>
              <section>
                <h3 className="text-sm font-semibold">2. Add your own questions</h3>
                <p className="mt-1 text-sm text-muted">Up to 30. You sit out your own questions automatically, since you already know the answers.</p>
              </section>
            </div>
            <div className="border-t border-line/60 p-4">
              <button
                type="button"
                className="btn btn-pine w-full"
                onClick={() => {
                  setPlanOpen(false);
                  setPlanned(true);
                  act({ on: "click", target: "plan-game-save" });
                  later(() => act({ on: "event", target: "game-planned" }), 900);
                }}
                data-tour="plan-game-save"
              >
                Save the game plan
              </button>
            </div>
          </div>
        </div>
      )}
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
