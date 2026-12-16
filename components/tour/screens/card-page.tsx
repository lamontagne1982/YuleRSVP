"use client";

import { useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/avatar";
import { CardArt } from "@/components/card-art";
import { Icon } from "@/components/icons";
import { LocalTime } from "@/components/local-time";
import { StatusBadge } from "@/components/status-badge";
import { WhenText } from "@/components/when-text";
import { TourHostShell, TourToast } from "@/components/tour/screens/parts";
import type { ScreenProps } from "@/components/tour/screens/screen-props";
import { site } from "@/components/tour/screens/site";
import {
  chosenGuests,
  featuredGuest,
  guestReplies,
  tallyOf,
} from "@/lib/tour/helpers";
import type { TourReply } from "@/lib/tour/types";
import {
  TourGiftPanel,
  TourShareLinkPanel,
} from "@/components/tour/screens/gift-panel";
import type { AttendMode, RsvpStatus } from "@/lib/types";

/** components/guest-share-links.tsx */
const segment =
  "inline-flex flex-auto items-center justify-center gap-1.5 lg:flex-none whitespace-nowrap px-3 py-1.5 text-xs font-semibold text-pine transition hover:bg-cream-50 hover:text-berry";

function badgeOf(reply: TourReply): {
  status: RsvpStatus;
  mode: AttendMode | null;
} {
  if (reply === "in_person") return { status: "accepted", mode: "in_person" };
  if (reply === "virtual") return { status: "accepted", mode: "virtual" };
  return { status: reply, mode: null };
}

/** app/cards/[id]/page.tsx DetailRow */
function DetailRow({
  icon,
  label,
  children,
}: {
  icon: "calendar" | "pin" | "gift" | "video";
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex gap-3">
      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-parchment text-berry">
        <Icon name={icon} className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <dt className="text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">
          {label}
        </dt>
        <dd className="mt-0.5">{children}</dd>
      </div>
    </div>
  );
}

/**
 * The card page, copied from app/cards/[id]/page.tsx (the parts this flow uses:
 * header, Next step, card summary, Replies, Guests with Send invites).
 * props.variant:
 * - "created": right after Create card. Send invites, then confirm (components/invite-email.tsx).
 * - "replies": later, with replies on the guest rows.
 */
export function CardPageScreen({ data, update, act, props }: ScreenProps) {
  const variant = (props.variant as string) ?? "created";
  const later = variant === "replies";
  const guests = chosenGuests(data);
  const replies = later
    ? guestReplies(data)
    : guests.map((contact) => ({
        contact,
        reply: "pending" as TourReply,
        note: "",
        simulated: true,
      }));
  const [markOpen, setMarkOpen] = useState<string | null>(null);
  const [marked, setMarked] = useState<Record<string, TourReply>>({});
  const shownReplies = replies.map((r) => (marked[r.contact.id] ? { ...r, reply: marked[r.contact.id] } : r));
  const counts = tallyOf(shownReplies.map((r) => r.reply));
  const replied = counts.total - counts.pending;
  const featured = featuredGuest(data);
  const [sent, setSent] = useState(
    data.sent || (later && data.path !== "link"),
  );
  const [sending, setSending] = useState(false);
  const [confirming, setConfirming] = useState(false);
  // v6.12: the fork's "Send by email" button opens the check-who-gets-it dialog straight away.
  const [seenOpen, setSeenOpen] = useState(false);
  if (props.confirmOpen === true && !seenOpen && !sent) {
    setSeenOpen(true);
    setConfirming(true);
  }
  // v6.21: guest list search and filter chips, like the real card page.
  const [filter, setFilter] = useState<string>("all");
  const [query, setQuery] = useState("");
  const matches = (name: string, email: string | null | undefined, reply: TourReply) => {
    const q = query.trim().toLowerCase();
    if (q && !(name + " " + (email ?? "")).toLowerCase().includes(q)) return false;
    if (filter === "all") return true;
    if (filter === "in_person") return reply === "in_person";
    if (filter === "virtual") return reply === "virtual";
    if (filter === "declined") return reply === "declined";
    if (filter === "pending") return reply === "pending";
    if (filter === "santa") return data.secretSanta && reply !== "declined";
    return true;
  };
  const chips: { key: string; label: string; count: number }[] = [
    ...(data.inPerson ? [{ key: "in_person", label: "Coming in person", count: counts.in_person }] : []),
    ...(data.virtual ? [{ key: "virtual", label: data.inPerson ? "Dropping in" : "Joining online", count: counts.virtual }] : []),
    { key: "declined", label: "Can't make it", count: counts.declined },
    { key: "pending", label: "Haven't answered", count: counts.pending },
    ...(data.secretSanta ? [{ key: "santa", label: "In the Secret Santa", count: counts.total - counts.declined }] : []),
    { key: "all", label: "Everyone", count: counts.total },
  ];
  const [toast, setToast] = useState<{ text: string; n: number } | null>(
    later ? null : { text: "Card created. Now share each guest's link.", n: 1 },
  );
  const [now] = useState(() => Date.now());
  const sentAt = new Date(now - (later ? 26 : 0) * 60_000).toISOString();
  const timers = useRef<number[]>([]);
  useEffect(
    () => () => timers.current.forEach((t) => window.clearTimeout(t)),
    [],
  );

  const unsent = sent ? 0 : guests.length;
  const via = `${data.hostName} via YuleRSVP`;
  const next =
    unsent > 0 && replied === 0
      ? {
          text: "Send your invitations. Nothing goes out until you press the button.",
          button: "Send invites",
        }
      : replied < counts.total
        ? {
            text: `${replied} of ${counts.total} have replied. Remind the others?`,
            button: "Send a reminder",
          }
        : {
            text: "Everyone has replied. You're all set.",
            button: "See replies",
          };

  function confirmSend() {
    setConfirming(false);
    act({ on: "click", target: "confirm-send" });
    setSending(true);
    timers.current.push(
      window.setTimeout(() => {
        setSending(false);
        setSent(true);
        update({ sent: true });
        setToast({
          text: `Sent ${guests.length} ${guests.length === 1 ? "invitation" : "invitations"}`,
          n: 2,
        });
      }, 900),
    );
    // Give them a moment to see the rows change before we cut to the guest.
    timers.current.push(
      window.setTimeout(() => act({ on: "event", target: "sent" }), 3000),
    );
  }

  return (
    <TourHostShell
      hostName={data.hostName}
      active="Cards"
      eyebrow={
        <a
          href={site("/cards")}
          className="inline-flex items-center gap-1 hover:text-berry"
        >
          <Icon name="chevronRight" className="h-3 w-3 rotate-180" />
          All cards
        </a>
      }
      title={data.title}
      subtitle={<WhenText date={data.date} time={data.time || null} />}
      actions={
        <>
          <a href={site("/cards/edit")} className="btn btn-outline">
            <Icon name="edit" className="h-4 w-4" />
            Edit the invitation
          </a>
          {data.virtual && (
            <a href={site("/live")} className="btn btn-pine">
              <Icon name="video" className="h-4 w-4" />
              Open the drop-in room
            </a>
          )}
        </>
      }
    >
      {toast && <TourToast key={toast.n} message={toast.text} />}

      {/* v6.21: the invite link is always one tap away at the top. */}
      <section className="mb-4 flex flex-col gap-3 rounded-2xl bg-white p-4 shadow-card ring-1 ring-line/60 sm:flex-row sm:items-center" data-tour="top-actions">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-pine/10 text-pine">
            <Icon name="link" className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-pine">
              Invite link
              <span className="rounded-full bg-parchment px-2 py-0.5 text-[11px] font-semibold text-berry">Gathering</span>
            </p>
            <p className="truncate text-sm text-muted">yulersvp.com/i/Hx7Kq2Pm</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn btn-pine" data-tour="copy-link" onClick={() => act({ on: "click", target: "copy-link" })}>
            <Icon name="copy" className="h-4 w-4" />
            Copy invite link
          </button>
          <a href={site("/invite/preview")} className="btn btn-outline">
            <Icon name="eye" className="h-4 w-4" />
            See what guests see
          </a>
        </div>
      </section>

      {/* components/next-step-bar.tsx */}
      <section
        aria-label="Next step"
        className="mb-6 flex flex-col gap-3 rounded-2xl border border-gold/50 bg-parchment/80 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
      >
        <div className="min-w-0">
          <p className="text-[11px] font-semibold tracking-[0.2em] text-berry uppercase">
            Next step
          </p>
          <p className="mt-1 font-semibold text-pine">{next.text}</p>
        </div>
        <a
          href="#guests"
          className="btn btn-primary btn-sm shrink-0"
          data-tour="next-step-send"
          onClick={() => {
            if (!sent) act({ on: "click", target: "next-step-send" });
          }}
        >
          {next.button}
        </a>
      </section>

      {/* v6.21: one sentence instead of the big Replies dashboard. Each part shows just those guests. */}
      <section className="surface mt-2 p-5 sm:p-6" aria-label="Replies" data-tour="replies-summary">
        <TourReplySentence
          total={counts.total}
          replied={replied}
          parts={[
            ...(data.inPerson ? [{ key: "in_person", count: counts.in_person, words: "coming in person" }] : []),
            ...(data.virtual ? [{ key: "virtual", count: counts.virtual, words: data.inPerson ? "dropping in" : "joining" }] : []),
            { key: "declined", count: counts.declined, words: "can't make it" },
            { key: "pending", count: counts.pending, words: "haven't answered" },
          ]}
          active={filter}
          onPick={(k) => {
            setFilter(filter === k ? "all" : k);
            // v6.24: bring the list into view, so the visitor sees what the tap did.
            window.setTimeout(() => document.getElementById("guests")?.scrollIntoView({ behavior: "smooth", block: "start" }), 60);
          }}
        />
      </section>

      {data.inPerson && props.tools === true && (
        <div className="mt-6 grid gap-6" data-testid="gathering-tools">
          <section className="surface p-5 sm:p-6" data-tour="bring-list">
            <h2 className="font-display text-xl font-semibold text-pine">Who&apos;s bringing what</h2>
            <p className="mt-1 text-sm text-muted">Guests can say what they&apos;re bringing when they reply, so you don&apos;t end up with four bowls of the same salad.</p>
            <ul className="mt-4 divide-y divide-line/40 rounded-2xl ring-1 ring-line/60">
              <li className="flex flex-wrap justify-between gap-2 px-4 py-3 text-sm"><span className="font-semibold text-pine">Green bean casserole</span><span className="text-muted">Aunt Linda</span></li>
              <li className="flex flex-wrap justify-between gap-2 px-4 py-3 text-sm"><span className="font-semibold text-pine">Pumpkin pie</span><span className="text-muted">Grandma Rose</span></li>
              <li className="flex flex-wrap justify-between gap-2 px-4 py-3 text-sm"><span className="font-semibold text-pine">Dinner rolls</span><span className="text-muted">Still needed</span></li>
            </ul>
          </section>
          <section className="surface p-5 sm:p-6" data-tour="grab-bag-panel">
            <h2 className="font-display text-xl font-semibold text-pine">Grab bag (also called Yankee Swap)</h2>
            <p className="mt-1 text-sm text-muted">Everyone brings one wrapped gift, and guests take turns opening or swapping. The guest list shows who is bringing one.</p>
          </section>
        </div>
      )}

      {data.secretSanta && (
        <TourGiftPanel data={data} update={update} act={act} canDraw={later} />
      )}

      <section className="mt-10 scroll-mt-28" id="guests">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-semibold">Guests</h2>
            <p className="mt-1 max-w-2xl text-sm text-muted">
              Each guest has a private link.{" "}
              <strong className="font-semibold text-pine">Send invite</strong>{" "}
              emails a polished invitation from {via} with replies coming to
              you. <strong className="font-semibold text-pine">Copy</strong> and{" "}
              <strong className="font-semibold text-pine">Text</strong> let you
              share a link yourself. Nothing goes out until you click.
            </p>
          </div>
        </div>

        <div className="surface mt-4 flex flex-wrap items-center justify-between gap-4 p-5">
          <div className="min-w-0">
            <p className="font-display text-lg font-semibold">Ready to send?</p>
            <p className="text-sm text-muted">
              Emails come from{" "}
              <span className="font-medium text-pine">{via}</span> and replies
              go to you.
            </p>
          </div>
          <button
            type="button"
            disabled={unsent === 0 || sending}
            aria-busy={sending}
            onClick={() => {
              setConfirming(true);
              act({ on: "click", target: "send-all" });
            }}
            className="btn btn-lg btn-primary disabled:opacity-60"
            data-tour="send-all"
          >
            <Icon name="send" className="h-4 w-4" />
            {sending
              ? "Sending…"
              : unsent > 0
                ? `Send invites to all (${unsent})`
                : "All invites sent"}
          </button>
        </div>

        {shownReplies.length > 1 && (
          <div className="relative mt-3" data-testid="guest-search">
            <label htmlFor="tour-guest-search" className="sr-only">
              Search guests by name, email or phone
            </label>
            <input
              id="tour-guest-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search guests by name, email or phone"
              autoComplete="off"
              className="input h-11 w-full"
            />
          </div>
        )}
        {shownReplies.length > 1 && (
          <nav aria-label="Show guests" data-testid="guest-filter" className="mt-3">
            <ul className="flex flex-wrap gap-2 max-sm:gap-1.5">
              {chips.map((c) => {
                const on = filter === c.key;
                return (
                  <li key={c.key}>
                    <button
                      type="button"
                      aria-current={on ? "true" : undefined}
                      data-tour={"guest-chip-" + c.key}
                      onClick={() => { setFilter(c.key); act({ on: "click", target: "guest-chip-" + c.key }); }}
                      className={
                        "inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold whitespace-nowrap ring-1 ring-inset transition max-sm:gap-1 max-sm:px-3 max-sm:text-[13px] " +
                        (on
                          ? "bg-pine text-cream-50 ring-pine"
                          : c.count === 0 && c.key !== "all"
                            ? "bg-transparent text-muted ring-line/50 hover:bg-cream-50"
                            : "bg-cream-50 text-pine ring-line hover:bg-parchment")
                      }
                    >
                      {c.label}
                      {c.key !== "all" && (
                        <span className={"text-xs font-bold " + (on ? "text-cream-50/80" : "text-muted")}>{c.count}</span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>
        )}
        {filter !== "all" && (
          <p className="mt-2 text-xs text-muted" aria-live="polite" data-testid="guest-filter-note">
            Showing {shownReplies.filter(({ contact, reply }) => matches(contact.name, contact.email, reply)).length} of {shownReplies.length} guests.{" "}
            <button type="button" className="font-semibold text-berry hover:underline" onClick={() => setFilter("all")}>Show everyone</button>
          </p>
        )}
        <div className="surface mt-3 max-h-[42rem] overflow-y-auto overscroll-contain" id="guest-list-box" data-tour="guest-list">
          <ul className="divide-y divide-line/40" data-testid="guest-rows">
            {shownReplies.filter(({ contact, reply }) => matches(contact.name, contact.email, reply)).map(({ contact, reply, note }) => {
              const b = badgeOf(reply);
              const answered = reply !== "pending";
              const isFeatured = later && contact.id === featured?.id;
              return (
                <li
                  key={contact.id}
                  className={`relative px-4 py-4 sm:px-5 ${isFeatured ? "yt-row-glow" : ""}`}
                  data-testid="guest-row"
                >
                  <div className="grid gap-3 pr-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-6">
                    <div className="flex min-w-0 items-start gap-3">
                      <Avatar name={contact.name} />
                      <div className="min-w-0 flex-1">
                        <p className="leading-snug font-semibold break-words text-pine">
                          {contact.name}
                        </p>
                        <p className="truncate text-xs text-muted">
                          {contact.email}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
                          <span className={later && answered ? "yt-pop" : ""}>
                            <StatusBadge status={b.status} mode={b.mode} virtualLabel={data.inPerson ? "Dropping in" : undefined} />
                          </span>
                          <span className="text-[11px] text-muted">
                            {answered ? (
                              <LocalTime
                                iso={new Date(
                                  now - (isFeatured ? 0 : 9) * 60_000,
                                ).toISOString()}
                              />
                            ) : (
                              "No reply yet"
                            )}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="min-w-0 pl-[3.25rem] lg:pl-0">
                      {note ? (
                        <p className="line-clamp-3 text-sm text-pine/80 italic">
                          &ldquo;{note}&rdquo;
                        </p>
                      ) : null}
                      {sent && (
                        <span className="mt-1 flex items-center gap-1 overflow-hidden text-[11px] font-medium whitespace-nowrap text-pine/80">
                          <Icon
                            name="check"
                            className="h-3 w-3 shrink-0 text-pine"
                          />
                          <LocalTime iso={sentAt} prefix="Emailed " />
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-2 sm:pl-[3.25rem]">
                    <button
                      type="button"
                      className={`btn btn-sm min-w-[6.75rem] shrink-0 max-sm:w-full max-sm:py-2 ${sent ? "btn-outline" : "btn-primary"}`}
                    >
                      <Icon
                        name={sent ? "mail" : "send"}
                        className="h-3.5 w-3.5"
                      />
                      {sent ? "Resend" : "Send invite"}
                    </button>
                    <div className="flex min-w-0 basis-full sm:basis-auto sm:flex-none">
                      <div className="flex min-w-0 flex-1 divide-x divide-line/60 overflow-hidden rounded-full border border-line/80 bg-white shadow-sm lg:inline-flex lg:flex-none">
                        <button type="button" className={segment}>
                          <Icon
                            name="copy"
                            className="h-3.5 w-3.5 max-[400px]:hidden"
                          />
                          Copy
                        </button>
                        <a href={site("/invite/link")} className={segment}>
                          <Icon
                            name="external"
                            className="h-3.5 w-3.5 max-[400px]:hidden"
                          />
                          Open
                        </a>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn btn-sm btn-outline"
                      aria-expanded={markOpen === contact.id}
                      data-tour={(reply === "pending" || !shownReplies.some((x) => x.reply === "pending")) && !marked[contact.id] ? "mark-pending" : "mark-" + contact.id}
                      title={"Did " + contact.name + " tell you in person, by phone or by text? Mark it here."}
                      onClick={() => setMarkOpen(markOpen === contact.id ? null : contact.id)}
                    >
                      <Icon name="check" className="h-3.5 w-3.5" />
                      Mark as coming
                    </button>
                    {markOpen === contact.id && (
                      <div className="basis-full rounded-2xl bg-cream-50 px-3 py-3 ring-1 ring-line/60" role="group" aria-label={"Mark " + contact.name + "'s reply"} data-testid="mark-panel">
                        <p className="text-xs text-muted">Did {contact.name.split(" ")[0]} tell you in person, by phone or by text? Pick their answer. They can still change it on their invitation.</p>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {[
                            { id: "in_person", label: "In person" },
                            ...(data.virtual ? [{ id: "virtual", label: data.inPerson ? "Dropping in by video or phone" : "Joining online" }] : []),
                            { id: "declined", label: "Can't make it" },
                          ].map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              data-tour={"mark-choice-" + c.id}
                              onClick={() => {
                                setMarked((m) => ({ ...m, [contact.id]: c.id as TourReply }));
                                act({ on: "click", target: "mark-choice-" + c.id });
                              }}
                              className={"min-h-9 rounded-full px-3 py-1.5 text-xs font-semibold ring-1 " + (marked[contact.id] === c.id ? "bg-pine text-cream ring-pine" : "bg-white text-pine ring-line/70 hover:ring-pine/40")}
                            >
                              {c.label}
                            </button>
                          ))}
                        </div>
                        {data.inPerson && (
                          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 border-t border-line/50 pt-3 text-sm text-pine">
                            <label className="inline-flex items-center gap-2">
                              <input type="checkbox" className="h-4 w-4 accent-berry" readOnly checked={false} />
                              Bringing a grab bag gift
                            </label>
                            {data.secretSanta && (
                              <label className="inline-flex items-center gap-2">
                                <input type="checkbox" className="h-4 w-4 accent-berry" readOnly checked={false} />
                                In the Secret Santa
                              </label>
                            )}
                            <button type="button" className="ml-auto text-xs font-semibold text-berry hover:underline" onClick={() => setMarkOpen(null)}>
                              Done
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                    <span className="absolute top-3 right-3 sm:right-4">
                      <button
                        type="button"
                        className="icon-btn text-muted hover:bg-berry/10 hover:text-berry"
                      >
                        <Icon name="trash" className="h-4 w-4" />
                        <span className="sr-only">Remove {contact.name}</span>
                      </button>
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* components/invite-email.tsx ConfirmDialog, the same look (shown in the page, not as a browser modal) */}
      {confirming && (
        <div
          className="fixed inset-0 z-[55] flex items-center justify-center bg-pine-950/55 p-4 backdrop-blur-sm"
          onClick={(e) => e.target === e.currentTarget && setConfirming(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="tour-confirm-title"
            className="w-[min(28rem,calc(100vw-2rem))] rounded-3xl border border-line/60 bg-cream-50 text-pine shadow-lift motion-safe:animate-[dialog-in_180ms_ease-out]"
            data-testid="tour-confirm"
          >
            <div className="p-6 sm:p-7">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-berry/10 text-berry">
                <Icon name="envelope" className="h-6 w-6" />
              </span>
              <h2
                id="tour-confirm-title"
                className="mt-4 font-display text-2xl font-semibold"
              >
                Email {guests.length}{" "}
                {guests.length === 1 ? "invitation" : "invitations"}?
              </h2>
              <div className="mt-2 text-sm leading-relaxed text-muted">
                <p>Each guest gets their own private link.</p>
                <ul className="mt-3 max-h-48 divide-y divide-line/50 overflow-y-auto rounded-2xl border border-line/60 bg-white">
                  {guests.map((g) => (
                    <li
                      key={g.id}
                      className="flex items-baseline justify-between gap-3 px-3.5 py-2"
                    >
                      <span className="truncate font-semibold text-pine">
                        {g.name}
                      </span>
                      <span className="truncate text-xs">{g.email}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-xs">
                  From <span className="font-medium text-pine">{via}</span> ·
                  replies go to{" "}
                  <span className="font-medium text-pine">{data.email}</span>
                </p>
              </div>
              <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setConfirming(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={confirmSend}
                  data-tour="confirm-send"
                >
                  <Icon name="send" className="h-4 w-4" />
                  Send{" "}
                  {guests.length === 1 ? "invite" : `${guests.length} invites`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* v6.21: less-used items sit lower, collapsed. */}
      <details className="group mt-8 rounded-2xl bg-white/60 ring-1 ring-line/60 [&_summary::-webkit-details-marker]:hidden" data-testid="more-details">
        <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4 font-display text-lg font-semibold text-pine sm:px-6">
          Invitation details, countdown and settings
          <Icon name="chevronRight" className="h-4 w-4 transition group-open:rotate-90" />
        </summary>
        <div className="px-3 pb-5 sm:px-5">
        <section className="surface overflow-hidden">
            <div className="grid gap-0 sm:grid-cols-[13rem_minmax(0,1fr)]">
              <div className="flex items-center justify-center bg-parchment/70 p-6">
                <CardArt
                  design={data.design}
                  className="h-40 w-40 rounded-2xl shadow-card ring-4 ring-white sm:h-44 sm:w-44"
                />
              </div>
              <div className="p-6">
                <blockquote className="font-display text-2xl leading-snug text-pine">
                  &ldquo;{data.greeting}&rdquo;
                </blockquote>
                <dl className="mt-6 grid gap-5 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <DetailRow icon="calendar" label="When">
                      <span className="font-display text-xl leading-snug">
                        <WhenText date={data.date} time={data.time || null} />
                      </span>
                    </DetailRow>
                  </div>
                  {data.inPerson && (
                    <DetailRow icon="pin" label="Where">
                      <span className="whitespace-pre-wrap">{data.address}</span>
                    </DetailRow>
                  )}
                  {data.virtual && (
                    <DetailRow
                      icon="video"
                      label={data.inPerson ? "Drop in" : "Where"}
                    >
                      <span>
                        {data.inPerson
                          ? "Family who can't be there can drop in by video or phone to say hi"
                          : "Online, everyone together on screen"}
                      </span>
                    </DetailRow>
                  )}
                  {data.instructions && (
                    <DetailRow icon="gift" label="Good to know">
                      <span className="whitespace-pre-wrap text-muted">
                        {data.instructions}
                      </span>
                    </DetailRow>
                  )}
                </dl>
              </div>
            </div>
          </section>
          {/* components/share-link-panel.tsx */}
          <TourShareLinkPanel act={act} />
        </div>
      </details>

    </TourHostShell>
  );
}

/** v6.21: the clickable reply sentence, copied from components/reply-sentence.tsx. */
function TourReplySentence({
  parts,
  total,
  replied,
  active,
  onPick,
}: {
  parts: { key: string; count: number; words: string }[];
  total: number;
  replied: number;
  active: string;
  onPick: (k: string) => void;
}) {
  if (total === 0) {
    return <p className="text-sm text-muted">No guests yet. Add guests below, then share the invite link.</p>;
  }
  return (
    <div data-testid="reply-sentence">
      <p className="font-display text-xl leading-snug text-pine sm:text-2xl">
        {parts.map((p, i) => (
          <span key={p.key}>
            {i > 0 && <span className="text-muted">{i === parts.length - 1 ? (parts.length > 2 ? ", and " : " and ") : ", "}</span>}
            <button
              type="button"
              onClick={() => onPick(p.key)}
              data-tour={"reply-part-" + p.key}
              className={
                "rounded-md underline decoration-gold decoration-2 underline-offset-4 hover:text-berry " +
                (active === p.key ? "text-berry" : "")
              }
            >
              <strong className="font-semibold">{p.count}</strong> {p.words}
            </button>
          </span>
        ))}
        <span className="text-muted">.</span>
      </p>
      <p className="mt-1 text-xs text-muted">
        {replied} of {total} {total === 1 ? "guest has" : "guests have"} replied. Tap a number to see those guests.
      </p>
    </div>
  );
}
