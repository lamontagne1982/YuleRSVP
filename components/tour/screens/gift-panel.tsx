"use client";

import { useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/avatar";
import { Icon } from "@/components/icons";
import { TourToast } from "@/components/tour/screens/parts";
import { site } from "@/components/tour/screens/site";
import { addDays, longDay, shortDay } from "@/lib/gift-v2";
import { santaPlayers } from "@/lib/tour/helpers";
import type { TourData } from "@/lib/tour/types";

/** The card's shared invite link in the tour (a made-up code; nothing is shared). */
export const TOUR_SHARE_URL = "yulersvp.com/i/Hx7Kq2Pm";

function Step({
  n,
  title,
  done,
  active,
  children,
}: {
  n: number;
  title: string;
  done: boolean;
  active: boolean;
  children?: React.ReactNode;
}) {
  return (
    <li className="relative flex gap-3 pb-1">
      <span
        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ring-4 ring-white ${
          done
            ? "bg-pine text-gold-300"
            : active
              ? "bg-berry text-cream"
              : "bg-parchment text-muted"
        }`}
      >
        {done ? (
          <Icon name="check" className="h-3.5 w-3.5" strokeWidth={2.6} />
        ) : (
          n
        )}
      </span>
      <div className="min-w-0 pt-0.5">
        <p
          className={`text-sm font-semibold ${done || active ? "text-pine" : "text-muted"}`}
        >
          {title}
        </p>
        {children && (
          <div className="mt-0.5 text-xs leading-relaxed text-muted">
            {children}
          </div>
        )}
      </div>
    </li>
  );
}

/**
 * The Secret Santa panel on the card page, copied from components/gift-host-panel-v2.tsx
 * (v6.10, with matching on the spot). "Draw names now" asks first, like the real
 * button (a browser confirm there), then names go out at once.
 */
export function TourGiftPanel({
  data,
  update,
  act,
  canDraw,
}: {
  data: TourData;
  update: (p: Partial<TourData>) => void;
  act: (a: { on: "click" | "event"; target: string }) => void;
  canDraw: boolean;
}) {
  const players = canDraw ? santaPlayers(data) : [];
  const [asking, setAsking] = useState(false);
  const [drawing, setDrawing] = useState(false);
  const [drawn, setDrawn] = useState(data.drawn);
  const timers = useRef<number[]>([]);
  useEffect(
    () => () => timers.current.forEach((t) => window.clearTimeout(t)),
    [],
  );
  const joinBy = data.joinBy;
  const now = new Date();
  const today = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, "0"),
    String(now.getDate()).padStart(2, "0"),
  ].join("-");
  const budget = data.budget ? "$" + data.budget : null;
  const left = Math.max(
    0,
    Math.round((Date.parse(joinBy) - Date.parse(today)) / 86_400_000),
  );

  function draw() {
    setAsking(false);
    act({ on: "click", target: "draw-ok" });
    setDrawing(true);
    timers.current.push(
      window.setTimeout(() => {
        setDrawing(false);
        setDrawn(true);
        update({ drawn: true });
      }, 900),
    );
    timers.current.push(
      window.setTimeout(() => act({ on: "event", target: "drawn" }), 3400),
    );
  }

  const banner = drawn
    ? {
        good: true,
        text: `Matches went out on ${shortDay(today)}. Everyone can see who they're giving to on their invitation.`,
      }
    : {
        good: false,
        text: `Names are drawn automatically the morning after ${longDay(joinBy)}, and everyone gets their match by email.`,
      };

  return (
    <section
      id="gift"
      className="surface mt-8 scroll-mt-24 p-6"
      data-tour="gift-panel"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Gift exchange</p>
          <h2 className="mt-1 font-display text-2xl font-semibold">
            Secret Santa
          </h2>
          <p className="mt-1 text-sm text-muted">
            {[
              budget ? `Spending limit ${budget}` : "No spending limit",
              data.virtual ? "In person or by mail" : "Gifts at the party",
              `Join by ${shortDay(joinBy)}`,
            ].join(" · ")}
          </p>
        </div>
        <a
          href={site("/cards/edit#gift-settings")}
          className="btn btn-outline btn-sm"
        >
          <Icon name="settings" className="h-3.5 w-3.5" />
          Gift settings
        </a>
      </div>

      <p
        role="status"
        className={`mt-4 rounded-2xl px-4 py-3 text-sm ${banner.good ? "bg-pine/10 text-pine" : "bg-gold/15 text-pine"}`}
      >
        {banner.text}
        {!drawn && (
          <span className="font-semibold">
            {" "}
            {left} {left === 1 ? "day" : "days"} left.
          </span>
        )}
      </p>

      <div className="mt-6 grid gap-8 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <ol className="space-y-4 border-line/50 lg:border-r lg:pr-6">
          <Step n={1} title="People join" done={drawn} active={!drawn}>
            {players.length} in so far. Join by {shortDay(joinBy)}.
          </Step>
          <Step n={2} title="Names are drawn" done={drawn} active={false}>
            Automatically, on {shortDay(addDays(joinBy, 1))}. Nobody draws
            themselves or their household.
          </Step>
          <Step
            n={3}
            title="Everyone gets their match"
            done={drawn}
            active={false}
          >
            Right away: a private email to each person, and it&apos;s on their
            invitation too. Anyone who joins later is matched on the spot.
          </Step>
          <Step n={4} title="Gifts change hands" done={false} active={drawn}>
            {data.virtual
              ? `Mail gifts by ${shortDay(addDays(data.date, -6))}, then open them together on ${shortDay(data.date)}.`
              : `Bring it to the party on ${shortDay(data.date)}.`}
          </Step>
        </ol>

        <div className="min-w-0 space-y-6">
          <div>
            <h3 className="text-sm font-semibold">
              In the Secret Santa{" "}
              <span className="font-normal text-muted">({players.length})</span>
            </h3>
            {players.length === 0 ? (
              <p className="mt-2 rounded-xl bg-cream-50 px-4 py-3 text-sm text-muted">
                Nobody yet. Guests can join from their invitation, or you can
                add people below.
              </p>
            ) : (
              <ul
                className="mt-3 flex flex-wrap gap-2"
                data-tour="santa-players"
              >
                {players.map((g) => (
                  <li
                    key={g.id}
                    className="flex items-center gap-2 rounded-full bg-white py-1 pr-3.5 pl-1 text-sm ring-1 ring-line/70"
                  >
                    <Avatar name={g.name} className="h-7 w-7 text-[11px]" />
                    {g.name}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {!drawn && (
              <button
                type="button"
                disabled={players.length < 3 || drawing}
                onClick={() => {
                  setAsking(true);
                  act({ on: "click", target: "draw-names" });
                }}
                className="btn btn-outline disabled:opacity-60"
                data-tour="draw-names"
              >
                <Icon name="shuffle" className="h-4 w-4" />
                {drawing ? "Drawing…" : "Draw names now"}
              </button>
            )}
            {players.length < 3 && !drawn && (
              <p className="text-xs text-muted">
                At least 3 people are needed to draw names.
              </p>
            )}
            {!drawn && players.length >= 3 && (
              <p className="text-xs text-muted" data-testid="instant-note">
                No waiting: everyone sees their person the moment you draw, and
                anyone who joins later is matched right away.
              </p>
            )}
            {drawn && (
              <p
                className="yt-pop text-xs font-semibold text-pine"
                data-testid="instant-note"
                data-tour="drawn-note"
              >
                Anyone who joins by {shortDay(joinBy)} gets their person right
                away.
              </p>
            )}
          </div>
        </div>
      </div>

      {asking && (
        // The real button asks with the browser's own confirm box; this is the same question.
        <div
          className="fixed inset-0 z-[55] flex items-start justify-center bg-black/30 px-4 pt-24"
          role="dialog"
          aria-modal="true"
          aria-label="Confirm"
        >
          <div className="yt-drop w-full max-w-md rounded-xl bg-white p-5 text-pine shadow-2xl">
            <p className="text-sm font-semibold">yulersvp.com says</p>
            <p className="mt-2 text-sm">
              Draw names now? Everyone sees their person right away. Anyone who
              joins by {shortDay(joinBy)} is matched on the spot.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAsking(false)}
                className="btn btn-outline btn-sm"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={draw}
                className="btn btn-pine btn-sm"
                data-tour="draw-ok"
              >
                OK
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

/** The Invite link panel, copied from components/share-link-panel.tsx. */
export function TourShareLinkPanel({
  act,
}: {
  act: (a: { on: "click"; target: string }) => void;
}) {
  const [copied, setCopied] = useState(0);
  return (
    <section
      id="invite-link"
      className="surface mt-8 scroll-mt-24 p-5 sm:p-6"
      data-testid="share-link-panel"
    >
      <div className="min-w-0">
        <h2 className="flex items-center gap-2 font-display text-2xl font-semibold">
          <Icon name="link" className="h-5 w-5 text-berry" />
          Invite link
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-muted">
          One link for a group chat or post. Guests confirm their phone or email
          and see their own invitation. Anyone not on your list can ask you to
          add them. Requests show up below for you to approve.
        </p>
      </div>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
        <input
          readOnly
          value={"https://" + TOUR_SHARE_URL}
          aria-label="Invite link"
          className="input h-12 min-w-0 flex-1 text-[0.95rem] tracking-tight"
        />
        <button
          type="button"
          onClick={() => {
            setCopied((n) => n + 1);
            window.setTimeout(
              () => act({ on: "click", target: "copy-link" }),
              900,
            );
          }}
          className="btn btn-pine h-12 shrink-0 px-5"
          data-tour="copy-link"
        >
          <Icon name={copied ? "check" : "copy"} className="h-4 w-4" />
          {copied ? "Copied" : "Copy invite link"}
        </button>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
        <span className="btn btn-outline btn-sm">
          <Icon name="refresh" className="h-3.5 w-3.5" />
          New link
        </span>
        <span className="btn btn-outline btn-sm">Turn off link</span>
        <span className="text-xs text-muted">
          Email and text invites keep working either way.
        </span>
      </div>
      {copied > 0 && <TourToast key={copied} message="Invite link copied" />}
    </section>
  );
}
