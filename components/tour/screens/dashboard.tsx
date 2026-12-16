"use client";

import { useState } from "react";
import { CardArt } from "@/components/card-art";
import { Icon, type IconName } from "@/components/icons";
import { LocalTime } from "@/components/local-time";
import { RsvpBar } from "@/components/rsvp-bar";
import { WhenText } from "@/components/when-text";
import { DESIGN_LABELS } from "@/lib/rsvp";
import { TourHostShell } from "@/components/tour/screens/parts";
import type { ScreenProps } from "@/components/tour/screens/screen-props";
import { site } from "@/components/tour/screens/site";
import { guestReplies, tallyOf } from "@/lib/tour/helpers";
import type { TourReply } from "@/lib/tour/types";

/** lib/activity.ts wording for an RSVP ("Aunt Linda is coming"). */
const RSVP_WORD: Record<Exclude<TourReply, "pending">, string> = {
  in_person: "is coming",
  virtual: "is coming",
  declined: "can't make it",
};

/**
 * The dashboard, copied from app/dashboard/page.tsx.
 * props.variant:
 * - "new":      a host with contacts but no cards yet (Get your party ready shows 1 of 4)
 * - "replies":  after sending: the card, its replies, and Recent activity
 * - "epilogue": the same, after the tour ends
 * - "week":     v6.12, a week before the party: the card shows who still needs a gift
 */
export function DashboardScreen({ data, act, props }: ScreenProps) {
  const variant = (props.variant as string) ?? "new";
  const fresh = variant === "new";
  const week = variant === "week";
  // v6.13: party day: the card says it's today, so the host opens it from here.
  const today = variant === "party";
  const replies = fresh ? [] : guestReplies(data);
  const overall = tallyOf(replies.map((r) => r.reply));
  const repliedCount = overall.total - overall.pending;
  // Fixed once per visit, so "just now" doesn't drift while the visitor reads.
  const [now] = useState(() => Date.now());
  const ago = (min: number) => new Date(now - min * 60_000).toISOString();

  const steps = [
    {
      done: true,
      title: "Add your guests",
      body: "Save names with an email or phone so you can share in a tap.",
      cta: "Add contacts",
    },
    {
      done: !fresh,
      title: "Design your first card",
      body: "Choose an occasion, one of 24 designs and how it opens, then add your party details.",
      cta: "Create a card",
    },
    {
      done: overall.total > 0,
      title: "Put guests on the card",
      body: "Each guest gets their own private reply link.",
      cta: "Add guests",
    },
    {
      done: repliedCount > 0,
      title: "Share links and collect replies",
      body: "Use Email, Text or Copy on the card page. Replies show up here.",
      cta: "Share links",
    },
  ];
  const doneCount = steps.filter((s) => s.done).length;
  const nextStep = steps.findIndex((s) => !s.done);
  const allDone = doneCount === steps.length;

  const stats: {
    label: string;
    value: number;
    icon: IconName;
    tone: string;
  }[] = [
    {
      label: "Guests invited",
      value: overall.total,
      icon: "users",
      tone: "bg-pine text-gold-300",
    },
    {
      label: "Coming in person",
      value: overall.in_person,
      icon: "pin",
      tone: "bg-pine-600 text-cream",
    },
    {
      label: "By video or phone",
      value: overall.virtual,
      icon: "video",
      tone: "bg-frost text-cream",
    },
    {
      label: "Awaiting reply",
      value: overall.pending,
      icon: "clock",
      tone: "bg-parchment text-pine",
    },
  ];

  // Recent activity, newest first: the replies, then the invitation emails.
  const answered = replies.filter((r) => r.reply !== "pending");
  const activity = [
    ...answered.map((r, i) => ({
      id: `r-${r.contact.id}`,
      kind: "rsvp" as const,
      text: `${r.contact.name} ${RSVP_WORD[r.reply as Exclude<TourReply, "pending">]}`,
      at: ago(r.simulated ? 4 + i * 5 : 0),
      fresh: !r.simulated,
    })),
    ...replies.map((r) => ({
      id: `e-${r.contact.id}`,
      kind: "email" as const,
      text: `Invitation emailed to ${r.contact.name}`,
      at: ago(26),
      fresh: false,
    })),
  ].sort((a, b) => (a.at < b.at ? 1 : -1));

  return (
    <TourHostShell
      hostName={data.hostName}
      active="Dashboard"
      onNav={(item) => act({ on: "click", target: "nav-" + item })}
      eyebrow="Dashboard"
      title={`Welcome back, ${data.hostName}`}
      subtitle={today ? "It's party day! Open your card to get everything ready." : week ? "A week to go. Here's how your party is doing." : "Here's how your invitations are doing."}
      actions={
        <a
          href={site("/cards/new")}
          className="btn btn-primary"
          data-tour="new-card"
          onClick={() => act({ on: "click", target: "new-card" })}
        >
          <Icon name="plus" className="h-4 w-4" />
          New card
        </a>
      }
    >
      <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label} className="surface flex items-center gap-4 p-5">
            <span
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${stat.tone}`}
            >
              <Icon name={stat.icon} className="h-5 w-5" strokeWidth={2.2} />
            </span>
            <div>
              <dd className="font-display text-3xl leading-none font-semibold">
                {stat.value}
              </dd>
              <dt className="mt-1 text-sm text-muted">{stat.label}</dt>
            </div>
          </div>
        ))}
      </dl>

      {!allDone && (
        <section className="surface mt-8 overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line/50 bg-cream-50 px-6 py-4">
            <div>
              <h2 className="font-display text-xl font-semibold">
                Get your party ready
              </h2>
              <p className="text-sm text-muted">
                {doneCount} of {steps.length} done
              </p>
            </div>
            <div className="h-2 w-40 overflow-hidden rounded-full bg-line/30">
              <div
                className="h-full rounded-full bg-gold"
                style={{ width: `${(doneCount / steps.length) * 100}%` }}
              />
            </div>
          </div>
          <ol className="divide-y divide-line/40">
            {steps.map((step, index) => (
              <li
                key={step.title}
                className="flex flex-wrap items-center gap-4 px-6 py-4"
              >
                <span
                  className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
                    step.done
                      ? "bg-pine-600 text-cream"
                      : index === nextStep
                        ? "border-2 border-berry text-berry"
                        : "border-2 border-line text-muted"
                  }`}
                >
                  {step.done ? (
                    <Icon name="check" className="h-4 w-4" strokeWidth={2.6} />
                  ) : (
                    index + 1
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <p
                    className={`font-semibold ${step.done ? "text-muted line-through decoration-line" : ""}`}
                  >
                    {step.title}
                  </p>
                  <p className="text-sm text-muted">{step.body}</p>
                </div>
                {index === nextStep && (
                  <a
                    href={site("/cards/new")}
                    className="btn btn-sm btn-primary"
                  >
                    {step.cta}
                    <Icon name="arrowRight" className="h-3.5 w-3.5" />
                  </a>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="mt-10">
        <div className="mb-4 flex items-end justify-between gap-3">
          <h2 className="font-display text-2xl font-semibold">Your cards</h2>
          {!fresh && (
            <a
              href={site("/cards")}
              className="text-sm font-semibold text-berry hover:underline"
            >
              View all
            </a>
          )}
        </div>
        {fresh ? (
          <div className="surface flex flex-col items-center px-6 py-14 text-center">
            <div className="flex -space-x-6">
              <CardArt
                design="snowman"
                className="h-24 w-24 -rotate-6 rounded-2xl shadow-card ring-4 ring-white"
              />
              <CardArt
                design="christmas_tree"
                className="h-24 w-24 rotate-6 rounded-2xl shadow-card ring-4 ring-white"
              />
            </div>
            <h2 className="mt-6 font-display text-2xl font-semibold">
              No invitations yet
            </h2>
            <p className="mt-2 max-w-sm text-muted">
              Create your first card. You can add guests now or later.
            </p>
            <a href={site("/cards/new")} className="btn btn-primary mt-6">
              <Icon name="plus" className="h-4 w-4" />
              Create a card
            </a>
          </div>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            <li>
              <a
                href={site("/cards/christmas-party")}
                className="group surface flex h-full gap-4 p-4 transition hover:-translate-y-0.5 hover:shadow-lift"
                data-tour="card-link"
                onClick={() => act({ on: "click", target: "card-link" })}
              >
                <CardArt
                  design={data.design}
                  className="h-24 w-24 shrink-0 rounded-xl"
                />
                <div className="flex min-w-0 flex-1 flex-col">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="truncate font-display text-xl font-semibold">
                      {data.title}
                    </h3>
                    <Icon
                      name="chevronRight"
                      className="mt-1 h-4 w-4 shrink-0 text-muted transition group-hover:translate-x-0.5 group-hover:text-berry"
                    />
                  </div>
                  <p className="mt-0.5 flex items-start gap-1.5 text-sm text-muted">
                    <Icon
                      name="calendar"
                      className="mt-0.5 h-3.5 w-3.5 shrink-0"
                    />
                    <WhenText date={data.date} time={data.time || null} />
                  </p>
                  {today && (
                    <p className="mt-2 inline-flex w-fit items-center gap-1.5 rounded-full bg-gold/25 px-2.5 py-0.5 text-xs font-semibold text-pine" data-tour="card-today-badge">
                      <Icon name="calendar" className="h-3.5 w-3.5" /> Today · the party starts at {data.time ? (Number(data.time.slice(0, 2)) % 12 || 12) + ":" + data.time.slice(3, 5) + (Number(data.time.slice(0, 2)) < 12 ? " AM" : " PM") : "party time"}
                    </p>
                  )}
                  {week && data.secretSanta && (
                    <p className="mt-2 inline-flex w-fit items-center gap-1.5 rounded-full bg-berry/10 px-2.5 py-0.5 text-xs font-semibold text-berry" data-tour="card-gift-badge">
                      <Icon name="gift" className="h-3.5 w-3.5" /> 4 still need a gift
                    </p>
                  )}
                  <div className="mt-auto pt-3">
                    <RsvpBar counts={overall} />
                    <p className="mt-1.5 flex flex-wrap justify-between gap-x-3 text-xs text-muted">
                      <span>
                        {overall.total === 0
                          ? "No guests yet"
                          : `${repliedCount} of ${overall.total} replied`}
                      </span>
                      <span>
                        {overall.virtual > 0
                          ? `${overall.in_person} in person · ${overall.virtual} by video or phone`
                          : `${overall.accepted} coming`}{" "}
                        · {DESIGN_LABELS[data.design] ?? data.design}
                      </span>
                    </p>
                  </div>
                </div>
              </a>
            </li>
          </ul>
        )}
      </section>

      {activity.length > 0 && (
        <section className="surface mt-10 p-5 sm:p-6" id="activity">
          <h2 className="font-display text-2xl font-semibold">
            Recent activity
          </h2>
          <p className="mt-1 text-sm text-muted">
            Emails, texts, RSVPs and invite-link visits across your cards.
          </p>
          {/* components/activity-feed.tsx */}
          <ul
            className="mt-3 divide-y divide-line/60"
            data-testid="activity-feed"
          >
            {activity.map((it) => (
              <li
                key={it.id}
                className={`flex items-start gap-3 rounded-lg py-2.5 ${it.fresh && variant === "replies" ? "yt-row-glow" : ""}`}
              >
                <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-parchment text-pine">
                  <Icon
                    name={it.kind === "rsvp" ? "check" : "mail"}
                    className="h-3.5 w-3.5"
                  />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm break-words">{it.text}</p>
                  <p className="text-xs text-muted">
                    {it.kind === "rsvp" ? "RSVP" : "Email"} ·{" "}
                    <LocalTime iso={it.at} />
                    {" · "}
                    <a
                      href={site("/cards/christmas-party#activity")}
                      className="font-semibold text-berry hover:underline"
                    >
                      {data.title}
                    </a>
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </TourHostShell>
  );
}
