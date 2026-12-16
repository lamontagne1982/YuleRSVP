"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/icons";
import { TourHostShell } from "@/components/tour/screens/parts";
import type { ScreenProps } from "@/components/tour/screens/screen-props";
import { timeLabel, useLater, useToast } from "@/components/tour/screens/v611";
import { cohostEmailHtml, cohostSubject, cohostWhen } from "@/lib/email/cohost-email";
import { reminderEmailHtml } from "@/lib/messaging/reminder-email";
import { partyMorningEmail } from "@/lib/messaging/gift-v2-messages";
import type { DueSend } from "@/lib/messaging/gift-messages";
import { catalogIdea, ideaImage } from "@/lib/gift-catalog";
import { DIALIN_SENTENCE } from "@/lib/tour/dialin";
import { EXAMPLE_TRACKING_LINK } from "@/lib/tour/examples";
import { featuredGuest, giftRecipient, shortName } from "@/lib/tour/helpers";
import type { TourData } from "@/lib/tour/types";

/**
 * v6.24 tour screens. Each one is drawn from the real thing: the party-day reminder and the co-host
 * email are the real email builders (lib/messaging/reminder-email.ts, lib/email/cohost-email.ts), and the
 * co-host page copies app/cohost/[token]/cohost-form.tsx. Amazon pages are labelled as example pages and
 * show no real listings. Nothing here is sent or saved.
 */

const JOIN_LINK = "https://yulersvp.com/invite/tour-join";
const ACCEPT_LINK = "https://yulersvp.com/cohost/tour-invite";
export const COHOST = { first: "Sam", email: "sam@example.com" };

const zoneOf = (d: TourData) => d.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || "America/New_York";
const minutesOf = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return Number.isNaN(h) ? null : h * 60 + (m || 0);
};

/** The email as a mail app shows it. Links inside are inert, except the one button the step uses. */
function MailFrame({ owner, from, subject, html, openTarget, buttonTarget, act }: { owner: string; from: string; subject: string; html: string; openTarget: string; buttonTarget: string; act: ScreenProps["act"] }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="min-h-[calc(100dvh-var(--yt-top,52px))] bg-[#f4f1ea] p-2 sm:p-6" data-testid="tour-mail-html">
      <div className="mx-auto max-w-3xl overflow-hidden rounded-2xl bg-white shadow-lg ring-1 ring-black/10">
        <div className="flex items-center gap-2 border-b border-black/10 px-4 py-2.5 text-sm font-semibold text-black/70">
          <Icon name="mail" className="h-4 w-4" /> Inbox · {owner}
        </div>
        {!open ? (
          <button
            type="button"
            className="flex w-full items-start gap-3 bg-[#eef4ff] px-4 py-3 text-left hover:bg-[#e4edfd]"
            onClick={() => {
              setOpen(true);
              act({ on: "click", target: openTarget });
            }}
            data-tour={openTarget}
          >
            <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#2f6fb3]" />
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-black">{from}</span>
              <span className="block truncate text-sm text-black/80">{subject}</span>
            </span>
          </button>
        ) : (
          <div
            className="bg-[#f4efe6] [&_img]:max-w-full"
            onClick={(e) => {
              const a = (e.target as Element).closest("a");
              if (!a) return;
              e.preventDefault();
              if (a.getAttribute("data-tour") === buttonTarget) act({ on: "click", target: buttonTarget });
            }}
            // The real email's HTML, built by the same function the site sends with.
            dangerouslySetInnerHTML={{ __html: html }}
          />
        )}
      </div>
    </div>
  );
}

/** Mark the email's main button so the tour can ring it and hear the tap. */
const markButton = (html: string, href: string, target: string) => html.split('href="' + href + '"').join('href="' + href + '" data-tour="' + target + '"');

/**
 * The party-day reminder email (v6.24 look): the real partyMorningEmail words in the real reminderEmailHtml.
 * Used by the Gathering's email path and the Online Party tour.
 */
export function PartyMailScreen({ data, act }: ScreenProps) {
  const g = featuredGuest(data);
  const online = data.partyKind === "online";
  const start = minutesOf(data.time || "18:00");
  const opens = data.opensAt ? minutesOf(data.opensAt) : null;
  const s = {
    send_id: "tour",
    kind: "party_morning",
    channel: "email",
    to_email: null,
    to_phone: null,
    guest_name: g?.name ?? "Uncle Joe",
    token: "tour",
    host_name: data.hostName,
    greeting: data.greeting,
    party_date: data.date,
    party_time: data.time || "18:00",
    party_end_time: data.endTime || null,
    party_address: online ? "" : data.address,
    timezone: zoneOf(data),
    gift_budget: null,
    gift_currency: "USD",
    gift_note: null,
    match_name: "",
    match_wishlist: [],
    title: data.title,
    virtual_opens_minutes: start !== null && opens !== null ? start - opens : 30,
  } as unknown as DueSend;
  const e = partyMorningEmail(s);
  e.paragraphs = [...e.paragraphs, DIALIN_SENTENCE];
  const html = markButton(reminderEmailHtml(e, s, { design: data.design || "snowman", online, bring: [] }, JOIN_LINK, "", data.title), JOIN_LINK, "email-join");
  return <MailFrame owner={g?.name ?? "Uncle Joe"} from={data.hostName + " via YuleRSVP"} subject={e.subject} html={html} openTarget="party-mail-open" buttonTarget="email-join" act={act} />;
}

/** v6.24: the email a co-host gets (the real cohostEmailHtml). */
export function CohostMailScreen({ data, act }: ScreenProps) {
  const input = { hostName: data.hostName, title: data.title, partyDate: data.date, design: data.design || "snowman", siteUrl: "", acceptUrl: ACCEPT_LINK };
  const html = markButton(cohostEmailHtml(input), ACCEPT_LINK, "cohost-accept");
  return <MailFrame owner={COHOST.first} from={data.hostName + " via YuleRSVP"} subject={cohostSubject(input)} html={html} openTarget="cohost-mail-open" buttonTarget="cohost-accept" act={act} />;
}

/**
 * v6.24: the co-host page (app/cohost/[token]), new to YuleRSVP. The email is filled in and locked. She adds
 * her name and a password, confirms her email with the one tap the site asks for, and lands on the party.
 * props.stage: "form" (default)
 */
export function CohostJoinScreen({ data, act }: ScreenProps) {
  const later = useLater();
  const [stage, setStage] = useState<"form" | "check" | "landed">("form");
  const [first, setFirst] = useState("");
  const [password, setPassword] = useState("");
  const when = cohostWhen(data.date);
  useEffect(() => {
    // The name and password type themselves, like the sign-in step.
    const a = window.setTimeout(() => setFirst(COHOST.first), 500);
    const b = window.setTimeout(() => setPassword("••••••••••"), 900);
    return () => {
      window.clearTimeout(a);
      window.clearTimeout(b);
    };
  }, []);
  if (stage === "landed") {
    return (
      <TourHostShell hostName={COHOST.first} active="Cards" eyebrow={<span>All cards</span>} title={data.title}>
        <p className="mb-4 rounded-2xl bg-pine px-4 py-3 text-sm font-semibold text-cream" role="status" data-tour="cohost-welcome" data-testid="cohost-welcome">
          Welcome! You&apos;re now helping host this party.
        </p>
        <section className="surface p-5 sm:p-6">
          <h2 className="font-display text-2xl font-semibold">Getting ready for the Online Party</h2>
          <p className="mt-2 text-sm text-muted">As a co-host, {COHOST.first} sees who&apos;s joining, copies and shares the invite link, sends invitations and reminders, and adds or removes guests.</p>
        </section>
      </TourHostShell>
    );
  }
  return (
    <div className="flex min-h-[calc(100dvh-var(--yt-top,52px))] items-start justify-center bg-cream px-4 py-8 sm:py-12">
      {stage === "check" ? (
        <div className="grid w-full max-w-md gap-3">
          <div className="surface p-6 sm:p-8" data-testid="cohost-check-email">
            <h1 className="font-display text-2xl font-semibold text-pine">Check your email</h1>
            <p className="mt-2 text-[15px] leading-relaxed text-ink/80">
              We sent a link to <strong className="text-pine">{COHOST.email}</strong>. Tap it to confirm your email, and {data.title} opens for you.
            </p>
          </div>
          <div className="yt-pop rounded-2xl bg-white p-4 shadow-lg ring-1 ring-black/10">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-black/55 uppercase">
              <Icon name="mail" className="h-3.5 w-3.5" /> Mail · now
            </p>
            <p className="mt-0.5 text-sm font-semibold text-black">YuleRSVP</p>
            <p className="text-sm text-black/80">Confirm your email to open {data.title}.</p>
            <button
              type="button"
              className="btn btn-pine btn-sm mt-3"
              onClick={() => {
                act({ on: "click", target: "cohost-confirm" });
                setStage("landed");
                later(() => act({ on: "event", target: "cohost-landed" }), 1600);
              }}
              data-tour="cohost-confirm"
            >
              Confirm my email
            </button>
          </div>
        </div>
      ) : (
        <form
          className="surface w-full max-w-md p-6 sm:p-8"
          data-testid="cohost-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!first || !password) return;
            act({ on: "submit", target: "cohost-create" });
            setStage("check");
          }}
        >
          <p className="text-xs font-bold tracking-[0.16em] text-berry uppercase">You&rsquo;re asked to co-host</p>
          <h1 className="mt-2 font-display text-2xl leading-tight font-semibold text-pine">
            {data.hostName} asked you to help host {data.title}
          </h1>
          {when && <p className="mt-1 text-sm text-muted">{when}</p>}
          <p className="mt-3 text-[15px] leading-relaxed text-ink/80">Add your name and a password, and the party opens for you.</p>
          <div className="mt-4 grid gap-3">
            <div data-tour="cohost-email-locked">
              <span className="text-sm font-semibold text-pine">Your email</span>
              <p className="mt-1 flex min-h-11 items-center rounded-xl bg-parchment/60 px-3 text-[15px] break-all text-ink" data-testid="cohost-email-locked">
                {COHOST.email}
              </p>
              <p className="mt-1 text-xs text-muted">This is the address {data.hostName} invited, so it can&apos;t be changed here.</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="grid gap-1 text-sm font-semibold text-pine">
                First name
                <input className="input h-11" value={first} readOnly data-testid="cohost-first" />
              </label>
              <label className="grid gap-1 text-sm font-semibold text-pine">
                Last name
                <input className="input h-11" value="" readOnly placeholder="Optional" data-testid="cohost-last" />
              </label>
            </div>
            <label className="grid gap-1 text-sm font-semibold text-pine">
              Choose a password
              <input className="input h-11" value={password} readOnly type="text" data-testid="cohost-password" />
            </label>
          </div>
          <button type="submit" className="btn btn-pine btn-lg mt-4 w-full" data-tour="cohost-create" data-testid="cohost-submit">
            Create my account and open the party
          </button>
        </form>
      )}
    </div>
  );
}

/**
 * v6.24: example Amazon pages. Clearly labelled as an example page, with no real listings, prices or product ids.
 * props.stage: "results" (the search the idea opened, Add to cart) | "orders" (Track package, Share tracking, Copy)
 */

export function AmazonExampleScreen({ data, act, props }: ScreenProps) {
  const stage = (props.stage as string) ?? "results";
  const later = useLater();
  const { say, node } = useToast();
  const idea = catalogIdea(data.pickedIdea ?? "book-light");
  const r = giftRecipient(data);
  const name = r ? shortName(r.name) : "Maya";
  const limit = Number(data.budget) || 30;
  const [added, setAdded] = useState(false);
  const [track, setTrack] = useState<"none" | "open" | "share" | "copied">("none");
  const label = (
    <div className="bg-[#fff4d6] px-4 py-2 text-center text-xs font-semibold text-[#6b4e00]" data-tour="amazon-label" data-testid="amazon-label">
      An example page, to show how it works. The real Amazon page looks different and shows real results.
    </div>
  );
  const header = (
    <header className="flex items-center gap-3 bg-[#131921] px-4 py-2.5 text-white">
      <span className="text-lg font-bold tracking-tight">Amazon</span>
      <span className="rounded bg-white/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase">Example</span>
      {stage === "results" ? (
        <span className="min-w-0 flex-1 truncate rounded-md bg-white px-3 py-1.5 text-sm text-black" data-testid="amazon-search">
          {(idea?.search ?? "book light") + " · under $" + limit}
        </span>
      ) : (
        <span className="flex-1 text-sm text-white/80">Your orders</span>
      )}
    </header>
  );
  if (stage === "orders") {
    return (
      <div className="min-h-[calc(100dvh-var(--yt-top,52px))] bg-[#eaeded] text-[#0f1111]" data-testid="amazon-example-orders">
        {node}
        {label}
        {header}
        <div className="mx-auto max-w-3xl p-4">
          <section className="rounded-xl bg-white p-4 ring-1 ring-black/10">
            <p className="text-sm font-bold text-[#007600]">Shipped. Arriving in 3 days</p>
            <div className="mt-3 flex gap-3">
              {/* eslint-disable-next-line @next/next/no-img-element -- small static illustration */}
              <img src={ideaImage(data.pickedIdea ?? "book-light")} alt="" className="h-16 w-16 rounded-lg bg-[#f7f1e6] object-cover" />
              <div className="min-w-0 text-sm">
                <p className="font-semibold">{idea?.title ?? "Book light"} (example)</p>
                <p className="text-black/60">Ships to {name}</p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                className="rounded-full bg-[#ffd814] px-4 py-2 text-sm font-semibold"
                onClick={() => {
                  setTrack("open");
                  act({ on: "click", target: "amazon-track" });
                }}
                data-tour="amazon-track"
              >
                Track package
              </button>
            </div>
            {track !== "none" && (
              <div className="yt-pop mt-4 rounded-xl bg-[#f7fafa] p-3 ring-1 ring-black/10" data-tour="amazon-track-panel">
                <p className="text-sm font-semibold">On the way</p>
                <p className="text-xs text-black/60">The package left the carrier facility.</p>
                {track === "open" ? (
                  <button
                    type="button"
                    className="mt-3 rounded-full px-4 py-2 text-sm font-semibold ring-1 ring-black/20"
                    onClick={() => {
                      setTrack("share");
                      act({ on: "click", target: "amazon-share" });
                    }}
                    data-tour="amazon-share"
                  >
                    Share tracking
                  </button>
                ) : (
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <span className="min-w-0 flex-1 truncate rounded-md bg-white px-3 py-2 text-xs ring-1 ring-black/15">{EXAMPLE_TRACKING_LINK}</span>
                    <button
                      type="button"
                      className="rounded-full bg-[#ffd814] px-4 py-2 text-sm font-semibold"
                      onClick={() => {
                        setTrack("copied");
                        say("Link copied");
                        act({ on: "click", target: "amazon-copy" });
                        later(() => act({ on: "event", target: "tracking-copied" }), 900);
                      }}
                      data-tour="amazon-copy"
                    >
                      {track === "copied" ? "Copied" : "Copy link"}
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </div>
    );
  }
  return (
    <div className="min-h-[calc(100dvh-var(--yt-top,52px))] bg-white text-[#0f1111]" data-testid="amazon-example-results">
      {node}
      {label}
      {header}
      <div className="mx-auto grid max-w-5xl gap-3 p-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <article key={i} className="flex flex-col rounded-xl p-3 ring-1 ring-black/10" data-tour={i === 0 ? "amazon-result" : undefined}>
            {/* eslint-disable-next-line @next/next/no-img-element -- small static illustration */}
            <img src={ideaImage(data.pickedIdea ?? "book-light")} alt="" className={"aspect-square w-full rounded-lg bg-[#f7f1e6] object-cover " + (i ? "opacity-70" : "")} />
            <p className="mt-2 text-sm font-semibold">Example result {i + 1}</p>
            <p className="text-xs text-black/60">{idea?.title ?? "Book light"}, within your price limit</p>
            {i === 0 && (
              <button
                type="button"
                className="mt-3 rounded-full bg-[#ffd814] px-4 py-2 text-sm font-semibold"
                onClick={() => {
                  if (added) return;
                  setAdded(true);
                  say("Added to cart");
                  act({ on: "click", target: "amazon-add" });
                  later(() => act({ on: "event", target: "amazon-added" }), 1200);
                }}
                data-tour="amazon-add"
              >
                {added ? "Added to cart" : "Add to cart"}
              </button>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}

/** The time a reminder says, for tests: "6:00 PM". */
export const tourStart = (d: TourData) => timeLabel(d.time || "18:00");
