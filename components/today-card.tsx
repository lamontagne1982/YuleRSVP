"use client";

import Link from "next/link";
import { ShowMeHow } from "@/components/show-me-how";
import { useMemo, useSyncExternalStore } from "react";
import { Icon } from "@/components/icons";
import { ShareDialogButton } from "@/components/share-in-room";
import { useNow } from "@/components/use-now";
import { formatZonedTime, timeZoneAbbreviation } from "@/lib/party-time";
import { MomentCountdown, PartyLights, PartySnow, WhosIn, nextMoment, useWhosIn } from "@/components/party-day";
import type { Moment } from "@/lib/moments";

function inWords(ms: number): string {
  const mins = Math.max(1, Math.round(ms / 60_000));
  if (mins < 60) return `${mins} ${mins === 1 ? "minute" : "minutes"}`;
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${h} ${h === 1 ? "hour" : "hours"}${m ? ` ${m} ${m === 1 ? "minute" : "minutes"}` : ""}`;
}

const TICKS_EVENT = "yr-today-ticks";
function subscribeTicks(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(TICKS_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(TICKS_EVENT, onChange);
  };
}
function readTicks(key: string): string {
  try {
    return window.localStorage.getItem(key) ?? "";
  } catch {
    return "";
  }
}

type Item = { key: string; label: string; href?: string; linkText?: string; auto?: boolean };

/**
 * Host, party day only (spec 5.1): the time, who's coming how, one big button
 * into the room, and a short checklist. Ticks are kept in this browser only
 * (localStorage, never a cookie).
 */
export function HostTodayCard({
  cardId,
  startsAt,
  endsAt,
  opensMinutes,
  timeZone,
  hasRoom,
  inPerson,
  comingInPerson,
  joiningOnline,
  giftWord,
  giftDrawn,
  remindersSent,
  textableGuests,
  sharedCount = 0,
  morningEmail = null,
  santaMoment = false,
  moments = [],
  startTime = null,
}: {
  /** v6.11: the card's moments ("Gift exchange in 25 minutes"). */
  moments?: Moment[];
  /** v6.11: the party's start time ("19:00"). */
  startTime?: string | null;
  cardId: string;
  startsAt: number;
  endsAt: number;
  opensMinutes: number;
  timeZone: string;
  hasRoom: boolean;
  inPerson: boolean;
  comingInPerson: number;
  joiningOnline: number;
  giftWord: string;
  /** null when the card has no Secret Santa. */
  giftDrawn: boolean | null;
  remindersSent: boolean;
  textableGuests: number;
  /** v6.7: things already prepared to share in the room. */
  sharedCount?: number;
  /** v6.7: the party-morning email (null when there's no room or nobody to email). */
  morningEmail?: { on: boolean; sent: number; people: number } | null;
  /** v6.7: Christmas Eve on a Christmas card: "Santa takes off at 5:00 AM Eastern." */
  santaMoment?: boolean;
}) {
  const now = useNow();
  const storeKey = `yr-today-${cardId}`;
  // Ticks live in this browser only (localStorage, no cookie).
  const raw = useSyncExternalStore(subscribeTicks, () => readTicks(storeKey), () => "");
  const ticked = useMemo<Record<string, boolean>>(() => {
    try {
      return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  }, [raw]);
  const toggle = (key: string) => {
    const next = { ...ticked, [key]: !ticked[key] };
    try {
      window.localStorage.setItem(storeKey, JSON.stringify(next));
    } catch {
      /* private mode: ticks just don't persist */
    }
    window.dispatchEvent(new Event(TICKS_EVENT));
  };

  const opensAt = startsAt - opensMinutes * 60_000;
  const open = now !== null && now >= opensAt && now < endsAt;
  const ended = now !== null && now >= endsAt;
  const startLabel = formatZonedTime(startsAt, timeZone);
  const opensLabel = `${formatZonedTime(opensAt, timeZone, startsAt)} ${timeZoneAbbreviation(timeZone, opensAt)}`;
  const evening = new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone }).format(startsAt);
  const when = Number(evening) >= 17 ? "tonight" : "today";
  const checkHref = `/check?from=${encodeURIComponent(`/cards/${cardId}`)}`;
  const next = now === null || ended ? null : nextMoment(moments, startsAt, startTime, now);
  const people = useWhosIn(hasRoom && !ended ? "card=" + cardId : null, now !== null && opensAt - now < 60 * 60_000);
  const glow = open && Boolean(next && (next.live || next.inMs <= 15 * 60_000));

  const counts = [
    inPerson ? `${comingInPerson} coming in person` : null,
    hasRoom ? `${joiningOnline} joining online` : null,
  ].filter(Boolean).join(" · ");

  const items: Item[] = [];
  if (hasRoom) items.push({ key: "camera", label: "Test your camera and microphone", href: checkHref, linkText: "Test" });
  if (hasRoom && inPerson) items.push({ key: "partycam", label: "Set up a party cam so online guests can see the room", href: "#plan", linkText: "How" });
  if (textableGuests > 0) items.push({ key: "texts", label: `Text the party-day reminder to the ${textableGuests} ${textableGuests === 1 ? "guest who gets" : "guests who get"} texts`, href: "#texts", linkText: "Texts", auto: remindersSent });
  if (giftDrawn !== null) items.push({ key: "gift", label: `${giftWord} names drawn`, href: "#gift", linkText: "Open", auto: giftDrawn });
  if (hasRoom && morningEmail) {
    items.push(
      morningEmail.on
        ? {
            key: "morning",
            label: morningEmail.sent > 0
              ? `Morning email sent to ${morningEmail.sent} online ${morningEmail.sent === 1 ? "guest" : "guests"}`
              : `Morning email to ${morningEmail.people} online ${morningEmail.people === 1 ? "guest" : "guests"} goes out this morning`,
            auto: morningEmail.sent > 0,
            href: `/cards/${cardId}/edit#when`,
            linkText: "Settings",
          }
        : { key: "morning", label: "The morning email to online guests is off", href: `/cards/${cardId}/edit#when`, linkText: "Turn on" },
    );
  }
  if (hasRoom) items.push({ key: "share", label: sharedCount > 0 ? `${sharedCount} ${sharedCount === 1 ? "thing" : "things"} ready to share in the room` : "Choose a recipe, photo or slides to share in the room", href: "#virtual", linkText: sharedCount > 0 ? "See" : "Add", auto: sharedCount > 0 });

  return (
    <section
      aria-labelledby="today-heading"
      data-testid="today-card"
      data-party-day="1"
      className="mb-6 overflow-hidden rounded-3xl border-2 border-gold/60 bg-white shadow-card"
    >
      {!ended && (
        <div className="pd-panel bg-pine px-5 pt-9 pb-5 text-cream sm:px-6" data-testid="host-party-now">
          <PartyLights />
          <PartySnow count={8} />
          <p className="relative text-[11px] font-semibold tracking-[0.3em] text-gold-300 uppercase">It&apos;s party day!</p>
          <div className="relative mt-2 flex flex-wrap items-center gap-3">
            {next ? <MomentCountdown next={next} /> : <span className="text-sm text-cream/80">{open ? "The room is open." : `Starts ${when} at ${startLabel}`}</span>}
          </div>
          {hasRoom && people && <div className="relative mt-3"><WhosIn people={people} /></div>}
          {hasRoom && (
            <Link href={`/cards/${cardId}/live`} className={"btn btn-gold btn-lg relative mt-4 w-full" + (glow ? " join-glow" : "")} data-testid="host-join">
              <Icon name="video" className="h-5 w-5" />
              {open ? "Join the party" : "Open the room now"}
            </Link>
          )}
        </div>
      )}
      <div className="p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <p className="text-[11px] font-semibold tracking-[0.24em] text-berry uppercase">Today</p>
        <span className="chip border-berry/20 bg-berry/10 text-berry">Party day</span>
      </div>
      <h2 id="today-heading" className="mt-2 font-display text-3xl leading-tight font-semibold text-pine">
        {ended ? "That's a wrap. Thank you for hosting!" : open && hasRoom ? "The room is open." : `Your party is ${when} at ${startLabel}`}
      </h2>
      <p className="mt-2 text-sm text-muted">
        {counts}
        {counts ? ". " : ""}
        {hasRoom && !ended && !open && now !== null && `The room opens at ${opensLabel}, in ${inWords(opensAt - now)}.`}
        {hasRoom && open && "Your online guests can come in now."}
      </p>
      {hasRoom && !ended && (
        <>
          {!open && <p className="mt-3 text-xs text-muted">Open the room early so online guests can say hello as they arrive.</p>}
          <div className="mt-3 grid gap-2 sm:grid-cols-2" data-testid="today-share-row">
            <ShareDialogButton cardId={cardId} label="Share a recipe, photo or slides" className="btn btn-outline w-full" />
            <Link href={checkHref} className="btn btn-outline w-full">
              <Icon name="mic" className="h-4 w-4" />
              Test camera and microphone
            </Link>
          </div>
        </>
      )}
      {santaMoment && !ended && (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-2xl bg-pine px-4 py-3 text-cream" data-testid="today-santa">
          <Icon name="sleigh" className="h-6 w-6 shrink-0 text-gold-300" />
          <p className="min-w-0 flex-1 text-sm">
            <span className="font-semibold">Santa takes off at 5:00 AM Eastern.</span> Watch together: share the tracker in the room for the kids.
          </p>
          <Link href={`/santa?from=${encodeURIComponent(`/cards/${cardId}`)}`} className="btn btn-gold btn-sm">
            Track Santa
          </Link>
        </div>
      )}
      {items.length > 0 && !ended && (
        <ul className="mt-5 divide-y divide-line/50 rounded-2xl bg-cream-50 px-4 ring-1 ring-line/50">
          {items.map((item) => {
            const done = item.auto || ticked[item.key];
            return (
              <li key={item.key} className="flex items-center gap-3 py-3">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={Boolean(done)}
                  aria-label={item.label}
                  disabled={item.auto}
                  onClick={() => toggle(item.key)}
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 transition ${done ? "border-pine bg-pine text-cream" : "border-line bg-white"}`}
                >
                  {done && <Icon name="check" className="h-4 w-4" strokeWidth={3} />}
                </button>
                <span className={`min-w-0 flex-1 text-sm ${done ? "text-muted" : "text-pine"}`}>{item.label}</span>
                {item.href && (
                  item.href.startsWith("#") ? (
                    <a href={item.href} className="text-xs font-semibold text-berry hover:underline">{item.linkText}</a>
                  ) : (
                    <Link href={item.href} className="text-xs font-semibold text-berry hover:underline">{item.linkText}</Link>
                  )
                )}
              </li>
            );
          })}
        </ul>
      )}
      </div>
    </section>
  );
}

/**
 * Guest, party day only (spec 5.2): a hero at the top of the invitation.
 * Online guests get the room button; in-person guests get the time and place.
 */
export function GuestTodayHero({
  kind,
  startsAt,
  endsAt,
  opensMinutes,
  timeZone,
  liveHref,
  checkHref,
  address,
  canSwitchOnline,
  moments = [],
  startTime = null,
  whoQuery = null,
}: {
  /** v6.11: the card's moments, for "Gift exchange in 25 minutes". */
  moments?: Moment[];
  /** v6.11: the party's start time ("19:00"), to place timed moments. */
  startTime?: string | null;
  /** v6.11: "token=…" to show who's already in the video party. */
  whoQuery?: string | null;
  kind: "online" | "in_person" | "pending";
  startsAt: number;
  endsAt: number;
  opensMinutes: number;
  timeZone: string;
  liveHref: string | null;
  checkHref: string;
  address: string | null;
  canSwitchOnline: boolean;
}) {
  const now = useNow();
  const opensAt = startsAt - opensMinutes * 60_000;
  const open = now !== null && now >= opensAt && now < endsAt;
  const ended = now !== null && now >= endsAt;
  const people = useWhosIn(kind === "online" && !ended ? whoQuery : null, open || (now !== null && opensAt - now < 30 * 60_000));
  if (ended) return null;
  // Show times in the guest's own zone (their browser), like the rest of the invite.
  const localFmt = (ms: number) => new Intl.DateTimeFormat("en-US", { hour: "numeric", minute: "2-digit" }).format(ms);
  const startLabel = now === null ? formatZonedTime(startsAt, timeZone) : localFmt(startsAt);
  const opensLabel = now === null ? formatZonedTime(opensAt, timeZone, startsAt) : localFmt(opensAt);
  const hour = Number(new Intl.DateTimeFormat("en-US", { hour: "numeric", hourCycle: "h23", timeZone }).format(startsAt));
  const when = hour >= 17 ? "tonight" : "today";
  const next = now === null ? null : nextMoment(moments, startsAt, startTime, now);
  // The Join button glows when the room is open and a moment is near (15 min) or live.
  const glow = open && (next ? next.live || next.inMs <= 15 * 60_000 : (people?.length ?? 0) > 0);

  return (
    <section
      aria-labelledby="guest-today"
      data-testid="guest-today"
      data-party-day="1"
      className="pd-panel mb-6 rounded-3xl bg-pine p-6 pt-9 text-cream ring-1 ring-gold/40 sm:p-7 sm:pt-10"
    >
      <PartyLights />
      <PartySnow />
      <p className="relative flex items-center justify-between gap-2 text-[11px] font-semibold tracking-[0.3em] text-gold-300 uppercase">
        It&apos;s party day!
        {kind === "online" && <ShowMeHow part="video-party" tone="dark" className="tracking-normal normal-case" />}
      </p>
      <h2 id="guest-today" className="relative mt-2 font-display text-3xl leading-tight font-semibold">
        {kind === "pending" ? "Today! Will you join us?" : open && kind === "online" ? "The party is on." : `The party is ${when} at ${startLabel}`}
      </h2>
      {next && kind !== "pending" && (
        <div className="relative mt-3">
          <MomentCountdown next={next} />
        </div>
      )}
      {kind === "online" && people && <div className="relative mt-4"><WhosIn people={people} /></div>}
      {kind === "online" && liveHref && (
        <>
          <p className="mt-2 text-cream/75">
            {open
              ? "Join the room. Everyone will see you there."
              : `The video room opens at ${opensLabel}. You said you're joining online, so this is where you'll join.`}
          </p>
          {open ? (
            <Link href={liveHref} className={"btn btn-gold btn-lg relative mt-5 w-full" + (glow ? " join-glow" : "")} data-testid="join-party" data-glow={glow ? "1" : "0"}>
              Join the party
            </Link>
          ) : (
            <span aria-disabled="true" className="btn btn-gold btn-lg mt-5 w-full cursor-default opacity-80">
              Opens at {opensLabel}
            </span>
          )}
          <p className="mt-3 text-center text-sm text-cream/70">
            {!open && now !== null && <>Opens in {inWords(opensAt - now)} · </>}
            <Link href={checkHref} className="underline hover:text-cream">
              Test your camera first
            </Link>
          </p>
        </>
      )}
      {kind === "in_person" && (
        <>
          {address && <p className="mt-2 whitespace-pre-wrap text-cream/80">{address}</p>}
          {address && (
            <a
              href={`https://maps.google.com/?q=${encodeURIComponent(address)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-gold btn-lg mt-5 w-full"
            >
              Open in Maps
            </a>
          )}
          {canSwitchOnline && (
            <p className="mt-3 text-center text-sm text-cream/70">
              Can&apos;t make it in person?{" "}
              <a href="#reply" className="underline hover:text-cream">Join online instead</a>
            </p>
          )}
        </>
      )}
      {kind === "pending" && (
        <a href="#reply" className="btn btn-gold btn-lg mt-5 w-full">
          Reply now
        </a>
      )}
      {kind !== "pending" && (
        <p className="mt-3 text-center text-sm text-cream/70">
          Plans changed? <a href="#reply" className="underline hover:text-cream">Update your reply</a>
        </p>
      )}
    </section>
  );
}
