"use client";

import { TourSmsOptIn } from "./tour-sms-opt-in";

import { useEffect, useRef, useState } from "react";
import { EnvelopeReveal } from "@/app/invite/[token]/envelope-reveal";
import { CardArt } from "@/components/card-art";
import { Icon, type IconName } from "@/components/icons";
import { Logo } from "@/components/logo";
import { Snowfall } from "@/components/snowfall";
import { WhenText } from "@/components/when-text";
import { TourGuestGift } from "@/components/tour/screens/guest-gift";
import { TourToast, WalkHint } from "@/components/tour/screens/parts";
import type { ScreenProps } from "@/components/tour/screens/screen-props";
import { JOIN_SENTENCE } from "@/lib/joining";
import { categoryOf } from "@/lib/occasions";
import { timeZoneCity } from "@/lib/party-time";
import { browserZone, featuredGuest } from "@/lib/tour/helpers";
import type { TourData, TourReply } from "@/lib/tour/types";

type Pick = Exclude<TourReply, "pending">;
type Choice = {
  pick: Pick;
  label: string;
  hint: string;
  icon: IconName;
  on: string;
};

/** The guest's choices, word for word from the real reply form (app/invite/[token]/rsvp-form.tsx). */
const IN_PERSON: Choice = {
  pick: "in_person",
  label: "I'll be there in person",
  hint: "Save me a seat",
  icon: "pin",
  on: "border-pine bg-pine text-cream",
};
const VIRTUAL: Choice = {
  pick: "virtual",
  label: "I'll join online",
  hint: "From wherever I am, by video",
  icon: "video",
  on: "border-frost bg-frost text-cream",
};
const DECLINED: Choice = {
  pick: "declined",
  label: "Can't make it",
  hint: "I'll be thinking of you",
  icon: "x",
  on: "border-berry bg-berry text-cream",
};

/** How long the real envelope takes to open (envelope-reveal.tsx: 700 + 1050 + 850 ms). */
const OPEN_MS = 2650;

/**
 * The guest's invitation page: the real animated envelope (app/invite/[token]/envelope-reveal.tsx)
 * around a copy of the invitation card (invite-card.tsx) and its reply form, on the same
 * backdrop as app/invite/[token]/page.tsx. Nothing is sent.
 */
function replyMessage(pick: Pick, partyKind: TourData["partyKind"]): string {
  return pick === "virtual"
    ? (partyKind !== "online" ? "Wonderful! You can drop in by video or phone. Come back to this page when the room opens." : "Wonderful! You're joining online. Come back to this page when the room opens.")
    : "Thank you! Your reply was sent to your host. You can change it any time with this same link.";
}

export function GuestInviteScreen({ data, update, act, props }: ScreenProps) {
  const santa = props.as === "santa";
  const guest = featuredGuest(data);
  const guestName = guest?.name ?? "Alex";
  const cat = categoryOf("christmas");
  const theme = cat.theme;
  const choices = [
    data.inPerson && IN_PERSON,
    data.virtual && (data.partyKind !== "online" && data.inPerson ? { ...VIRTUAL, label: "Drop in by video or phone", hint: "Say hi for a few minutes, from wherever you are" } : VIRTUAL),
    DECLINED,
  ].filter(Boolean) as Choice[];
  // v6.24: Back can bring this screen back on a step after the envelope was opened (or after the
  // reply was sent). It then starts the way it looked on that step instead of a closed envelope.
  const already = !santa && data.reply !== "pending";
  const [opened, setOpened] = useState(santa || already || props.opened === true);
  const [pick, setPick] = useState<Pick | null>(
    (santa || already) && data.reply !== "pending" ? data.reply : null,
  );
  const [toast, setToast] = useState<{ m: string; n: number } | null>(null);
  // The gift box shows once the reply step is done, so its button belongs to the next step.
  const [showGift, setShowGift] = useState(santa || already);
  const say = (m: string) => setToast((t) => ({ m, n: (t?.n ?? 0) + 1 }));
  const [note, setNote] = useState(data.replyNote);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(
    santa
      ? "Thank you! Your reply was sent to your host. You can change it any time with this same link."
      : already
        ? replyMessage(data.reply as Pick, data.partyKind)
        : null,
  );
  const timers = useRef<number[]>([]);
  useEffect(
    () => () => timers.current.forEach((t) => window.clearTimeout(t)),
    [],
  );
  // v6.11: the tour's fork ("Joe joins online" / "Joe comes in person") picks the reply.
  // v6.12: the fork button sends the reply straight away (no extra "Send my reply" step).
  const [seenReply, setSeenReply] = useState(data.reply);
  const [autoSend, setAutoSend] = useState<Pick | null>(null);
  if (data.reply !== seenReply) {
    setSeenReply(data.reply);
    if (data.reply !== "pending" && !message) {
      setPick(data.reply);
      if (!santa) setAutoSend(data.reply);
    }
  }

  function onEnvelope(e: React.MouseEvent) {
    if (
      opened ||
      !(e.target instanceof Element) ||
      !e.target.closest(".env-hit")
    )
      return;
    setOpened(true);
    act({ on: "click", target: "envelope" });
    const reduce = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    timers.current.push(
      window.setTimeout(
        () => act({ on: "event", target: "envelope-opened" }),
        reduce ? 60 : OPEN_MS,
      ),
    );
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    doSend(pick);
  }

  function doSend(pick: Pick | null) {
    if (message) return;
    if (!pick) {
      setError(
        `Please choose ${choices
          .map((c) => c.label)
          .join(", ")
          .replace(/, ([^,]*)$/, " or $1")}.`,
      );
      return;
    }
    setError(null);
    setMessage(replyMessage(pick, data.partyKind));
    update({ reply: pick, replyNote: note });
    act({ on: "submit", target: "rsvp" });
    // A moment to read the thank-you before we go back to the organizer.
    timers.current.push(
      window.setTimeout(() => {
        setShowGift(true);
        act({ on: "event", target: "replied" });
      }, 3200),
    );
  }

  useEffect(() => {
    if (!autoSend) return;
    const id = window.setTimeout(() => doSend(autoSend), 450);
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per fork choice
  }, [autoSend]);

  const zone = data.timezone || browserZone();
  const card = (
    <article className="w-full overflow-hidden rounded-[1.75rem] bg-cream p-1.5 text-pine shadow-[0_40px_80px_-30px_rgb(0_0_0/0.55)] ring-1 ring-gold/50">
      <div className="overflow-hidden rounded-[1.4rem] border border-gold/45">
        <header className="relative bg-parchment px-6 pt-8 pb-7 text-center">
          <div
            className="pointer-events-none absolute inset-x-6 top-3 flex justify-between text-gold/70"
            aria-hidden="true"
          >
            <Icon name="sparkle" className="h-4 w-4" />
            <Icon name="sparkle" className="h-4 w-4" />
          </div>
          <p
            className="text-[11px] font-semibold tracking-[0.34em] uppercase"
            style={{ color: theme.accent }}
          >
            {cat.eyebrow}
          </p>
          {data.title && (
            <p className="mt-1.5 font-display text-lg text-pine/80">
              {data.title}
            </p>
          )}
          <CardArt
            design={data.design}
            className="mx-auto mt-5 h-48 w-48 rounded-2xl shadow-card ring-4 ring-white sm:h-52 sm:w-52"
          />
          <p className="mt-5 text-sm text-muted">
            For <span className="font-semibold text-pine">{guestName}</span> ·
            from{" "}
            <span className="font-semibold text-pine">{data.hostName}</span>
          </p>
        </header>

        <div className="px-4 pt-7 pb-8 sm:px-8">
          <h1 className="text-center font-display text-3xl leading-snug font-semibold text-pine">
            {data.greeting}
          </h1>
          <div
            className="mx-auto my-6 flex items-center justify-center gap-3 text-gold"
            aria-hidden="true"
          >
            <span className="h-px w-12 bg-gold/60" />
            <Icon name="sparkle" className="h-3.5 w-3.5" />
            <span className="h-px w-12 bg-gold/60" />
          </div>

          {/* invite-summary.tsx */}
          <section className="rounded-2xl border border-gold/40 bg-white/70 px-5 py-4">
            <p className="text-[11px] font-semibold tracking-[0.24em] text-muted uppercase">
              Your invitation
            </p>
            <p className="mt-1 font-display text-lg leading-snug text-pine">
              {data.inPerson && data.virtual
                ? (data.partyKind !== "online" ? "You're invited to come in person, and you can drop in by video or phone if plans change." : JOIN_SENTENCE.either)
                : data.inPerson
                  ? JOIN_SENTENCE.in_person
                  : "This is an online gathering."}
            </p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {data.inPerson && (
                <li className="invite-chip bg-pine/10 text-pine ring-1 ring-pine/20">
                  <Icon name="pin" className="h-3.5 w-3.5" />
                  In person
                </li>
              )}
              {data.virtual && (
                <li className="invite-chip bg-pine/10 text-pine ring-1 ring-pine/20">
                  <Icon name="video" className="h-3.5 w-3.5" />
                  {data.inPerson ? (data.partyKind !== "online" ? "Drop in by video or phone" : "Online backup") : "Online"}
                </li>
              )}
            </ul>
          </section>

          <dl className="mt-3 grid gap-3">
            <div
              className="rounded-2xl px-4 py-4 text-center"
              style={{ background: theme.panel, color: theme.panelText }}
            >
              <dt
                className="text-[11px] font-semibold tracking-[0.24em] uppercase"
                style={{ color: theme.panelLabel }}
              >
                When
              </dt>
              <dd className="mt-1 font-display text-xl leading-snug sm:text-2xl">
                <WhenText date={data.date} time={data.time || null} />
              </dd>
              <p className="mt-1 text-xs opacity-60">
                {timeZoneCity(zone)} time
              </p>
            </div>
            {data.inPerson && data.address && (
              <div className="flex gap-3 rounded-2xl bg-parchment/70 px-5 py-4">
                <Icon
                  name="pin"
                  className="mt-0.5 h-5 w-5 shrink-0 text-berry"
                />
                <div className="min-w-0">
                  <dt className="text-[11px] font-semibold tracking-[0.24em] text-muted uppercase">
                    Where
                  </dt>
                  <dd className="mt-0.5 font-medium whitespace-pre-wrap">
                    {data.address}
                  </dd>
                  <dd className="mt-1">
                    <a
                      href="https://maps.google.com/"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-berry hover:underline"
                    >
                      Open in Maps <Icon name="external" className="h-3 w-3" />
                    </a>
                  </dd>
                </div>
              </div>
            )}
            {data.virtual && (
              <div className="flex gap-3 rounded-2xl bg-frost/10 px-5 py-4">
                <Icon
                  name="video"
                  className="mt-0.5 h-5 w-5 shrink-0 text-frost"
                />
                <div>
                  <dt className="text-[11px] font-semibold tracking-[0.24em] text-muted uppercase">
                    {data.inPerson ? "Can't travel?" : "Where"}
                  </dt>
                  <dd className="mt-0.5 font-medium">
                    {data.inPerson
                      ? (data.partyKind !== "online" ? "You can switch to dropping in by video or phone any time, even on the day." : "You can switch to the virtual gathering any time, even on the day.")
                      : "Online. A private video room just for this gathering; no app or account needed."}
                  </dd>
                  <dd className="mt-0.5 text-sm text-muted">
                    The room opens 30 minutes early.
                  </dd>
                </div>
              </div>
            )}
            {data.instructions && (
              <div className="flex gap-3 rounded-2xl bg-parchment/70 px-5 py-4">
                <Icon
                  name="star"
                  className="mt-0.5 h-5 w-5 shrink-0 text-berry"
                />
                <div>
                  <dt className="text-[11px] font-semibold tracking-[0.24em] text-muted uppercase">
                    Good to know
                  </dt>
                  <dd className="mt-0.5 whitespace-pre-wrap">
                    {data.instructions}
                  </dd>
                </div>
              </div>
            )}
          </dl>

          {/* rsvp-form.tsx */}
          <div id="reply" className="mt-8 border-t border-line/60 pt-6">
            <form onSubmit={onSubmit} className="space-y-5">
              <h2 className="font-display text-2xl font-semibold text-pine">
                Will you join us?
              </h2>
              <div
                className={`grid gap-2 ${choices.length === 3 ? "grid-cols-3" : choices.length === 2 ? "grid-cols-2" : "grid-cols-1"}`}
                role="radiogroup"
                aria-label="Your reply"
                data-tour="rsvp-choices"
              >
                {choices.map((choice) => {
                  const selected = pick === choice.pick;
                  return (
                    <button
                      key={choice.pick}
                      type="button"
                      role="radio"
                      aria-checked={selected}
                      onClick={() => setPick(choice.pick)}
                      className={`flex flex-col items-center gap-1.5 rounded-2xl border-2 px-2 py-3.5 text-center transition ${
                        selected
                          ? `${choice.on} shadow-card`
                          : "border-line/70 bg-white text-pine hover:-translate-y-0.5 hover:border-pine/40"
                      }`}
                    >
                      <span
                        className={`flex h-8 w-8 items-center justify-center rounded-full ${selected ? "bg-white/20" : "bg-parchment"}`}
                      >
                        <Icon
                          name={choice.icon}
                          className="h-4 w-4"
                          strokeWidth={2.4}
                        />
                      </span>
                      <span className="text-[13px] leading-tight font-semibold sm:text-sm">
                        {choice.label}
                      </span>
                      <span
                        className={`hidden text-[11px] leading-tight sm:block ${selected ? "opacity-80" : "text-muted"}`}
                      >
                        {choice.hint}
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className="-mt-2 text-center text-xs text-muted">
                You can change this any time, even on the day.
              </p>
              <label className="field-label">
                Note for your host{" "}
                <span className="font-normal text-muted">(optional)</span>
                <textarea
                  value={note}
                  onChange={(event) => setNote(event.target.value)}
                  maxLength={1000}
                  rows={3}
                  className="input"
                  placeholder="Bringing cookies! Can we bring a plus-one?"
                />
              </label>
              <WalkHint button="Send my reply" />
              {error && (
                <p
                  role="alert"
                  className="rounded-xl bg-berry/10 px-4 py-2.5 text-sm text-berry"
                >
                  {error}
                </p>
              )}
              {message && (
                <p
                  role="status"
                  className="flex items-start gap-2 rounded-xl bg-pine/10 px-4 py-2.5 text-sm text-pine"
                >
                  <Icon
                    name="check"
                    className="mt-0.5 h-4 w-4 shrink-0"
                    strokeWidth={2.4}
                  />
                  {message}
                </p>
              )}
              <button
                type="submit"
                className="btn btn-primary btn-lg w-full"
                data-tour="rsvp-send"
              >
                <Icon name="send" className="h-4 w-4" />
                Send my reply
              </button>
            </form>
          </div>

          {message && !santa && (props.optIn === true || data.smsOptIn) && <TourSmsOptIn data={data} update={update} act={act} />}

          {data.secretSanta && message && showGift && (
            <div className="mt-6">
              <TourGuestGift
                data={data}
                update={update}
                act={act}
                mode="join" /* v6.21: the only "santa" use is the gift exchange short demo lead-in, which shows the Secret Santa before joining */
                eligible={pick !== "declined"}
                say={say}
              />
            </div>
          )}
        </div>
      </div>
    </article>
  );

  return (
    <div
      className="relative flex min-h-[calc(100dvh-var(--yt-top))] flex-col overflow-hidden bg-pine-950 text-cream"
      data-category="christmas"
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(45,92,69,0.55),transparent_60%),radial-gradient(ellipse_at_bottom,rgba(122,31,31,0.3),transparent_60%)]" />
      <Snowfall count={30} />
      <main className="relative flex flex-1 flex-col items-center px-4 pt-8 pb-12">
        <div
          className="flex w-full justify-center"
          data-tour="envelope"
          onClickCapture={onEnvelope}
        >
          {santa ? (
            <div className="w-full max-w-[34rem]">{card}</div>
          ) : (
            <EnvelopeReveal
              recipientName={guestName}
              hostName={data.hostName}
              category="christmas"
              effect="none"
              startOpen={opened}
            >
              {card}
            </EnvelopeReveal>
          )}
        </div>
      </main>
      <footer className="relative flex justify-center pb-6">
        <span className="flex items-center gap-2 text-xs text-cream/70">
          Made with <Logo tone="light" size="sm" />
        </span>
      </footer>
      {message && !santa && !toast && (
        <TourToast message="Reply sent to your host" />
      )}
      {toast && <TourToast key={toast.n} message={toast.m} />}
    </div>
  );
}
