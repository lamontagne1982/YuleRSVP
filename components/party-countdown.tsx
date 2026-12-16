"use client";

import { hostFirstName } from "@/lib/host-name";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { useNow } from "@/components/use-now";
import { LIVE_OPENS_MINUTES } from "@/lib/party-time";

function opensPhrase(minutes: number): string {
  if (minutes === 0) return "at the start time";
  if (minutes < 0) return Math.abs(minutes) % 60 === 0 ? `${Math.abs(minutes) / 60} ${Math.abs(minutes) === 60 ? "hour" : "hours"} after the start` : `${Math.abs(minutes)} minutes after the start`;
  if (minutes % 60 === 0) return `${minutes / 60} ${minutes === 60 ? "hour" : "hours"} before the start`;
  return `${minutes} minutes before the start`;
}

type Tone = "dark" | "light";

function Unit({ value, label, tone }: { value: string; label: string; tone: Tone }) {
  return (
    <div
      className={`flex min-w-0 flex-col items-center rounded-2xl px-1 py-3 sm:py-3.5 ${
        tone === "dark" ? "bg-white/[0.07] ring-1 ring-white/10" : "bg-white ring-1 ring-line/60"
      }`}
    >
      <span
        className={`font-display text-3xl leading-none font-semibold tabular-nums sm:text-4xl ${
          tone === "dark" ? "text-cream" : "text-pine"
        }`}
        suppressHydrationWarning
      >
        {value}
      </span>
      <span
        className={`mt-1.5 text-[10px] font-semibold tracking-[0.2em] uppercase ${
          tone === "dark" ? "text-gold-300/90" : "text-muted"
        }`}
      >
        {label}
      </span>
    </div>
  );
}

/**
 * Live countdown to the party. States: before → "The party is on!" → "Thanks for coming".
 * Times are absolute instants (ms), computed from the card's own time zone.
 */
export function PartyCountdown({
  startsAt,
  endsAt,
  liveHref,
  opensMinutes = LIVE_OPENS_MINUTES,
  tone = "dark",
  hostName,
  bare = false,
  roomWord,
}: {
  startsAt: number;
  endsAt: number;
  liveHref?: string | null;
  /** How long before the start the virtual room opens. */
  opensMinutes?: number;
  tone?: Tone;
  hostName?: string | null;
  /** No panel of its own (for placing inside another dark block). */
  bare?: boolean;
  /** v6.21: wording for the room line (Gatherings say drop-in room). */
  roomWord?: string;
}) {
  const now = useNow();

  const dark = tone === "dark";
  const shell = bare
    ? "!p-0 text-cream"
    : dark
      ? "bg-pine-900 text-cream ring-1 ring-gold/25"
      : "bg-cream-50 text-pine ring-1 ring-line/70";

  const liveOpen = now !== null && now >= startsAt - opensMinutes * 60_000 && now < endsAt;

  const joinButton = liveHref && liveOpen && (
    <Link href={liveHref} className="btn btn-gold mt-4 w-full sm:w-auto">
      <span className="relative flex h-2.5 w-2.5">
        <span className="absolute inline-flex h-full w-full rounded-full bg-berry opacity-60 motion-safe:animate-ping" />
        <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-berry" />
      </span>
      {roomWord && /drop/i.test(roomWord) ? "Drop in now" : "Join the party"}
    </Link>
  );

  if (now !== null && now >= endsAt) {
    return (
      <section aria-live="polite" className={`rounded-3xl px-5 py-6 text-center ${shell}`}>
        <Icon name="star" className={`mx-auto h-6 w-6 ${dark ? "text-gold-300" : "text-gold"}`} />
        <p className="mt-2 font-display text-2xl font-semibold">Thanks for coming</p>
        <p className={`mt-1 text-sm ${dark ? "text-cream/70" : "text-muted"}`}>
          {hostFirstName(hostName) ? `${hostFirstName(hostName)} hopes you had a merry time.` : "We hope you had a merry time."}
        </p>
      </section>
    );
  }

  if (now !== null && now >= startsAt) {
    return (
      <section aria-live="polite" className={`rounded-3xl px-5 py-6 text-center ${shell}`}>
        <p className={`text-[11px] font-semibold tracking-[0.28em] uppercase ${dark ? "text-gold-300" : "text-berry"}`}>
          Happening now
        </p>
        <p className="mt-1.5 font-display text-3xl font-semibold">The party is on!</p>
        {joinButton}
      </section>
    );
  }

  const remaining = now === null ? null : Math.max(0, startsAt - now);
  const pad = (n: number) => String(n).padStart(2, "0");
  const days = remaining === null ? "–" : String(Math.floor(remaining / 86_400_000));
  const hours = remaining === null ? "––" : pad(Math.floor(remaining / 3_600_000) % 24);
  const mins = remaining === null ? "––" : pad(Math.floor(remaining / 60_000) % 60);
  const secs = remaining === null ? "––" : pad(Math.floor(remaining / 1000) % 60);

  return (
    <section className={`rounded-3xl px-4 py-5 sm:px-5 ${shell}`} aria-label="Countdown to the party">
      <p className={`text-center text-[11px] font-semibold tracking-[0.28em] uppercase ${dark ? "text-gold-300" : "text-berry"}`}>
        Counting down
      </p>
      <div className="mt-3 grid grid-cols-4 gap-2" role="timer" aria-live="off">
        <Unit value={days} label={days === "1" ? "Day" : "Days"} tone={tone} />
        <Unit value={hours} label="Hours" tone={tone} />
        <Unit value={mins} label="Minutes" tone={tone} />
        <Unit value={secs} label="Sec" tone={tone} />
      </div>
      {liveHref && (joinButton || !bare) && (
        <div className="text-center">
          {joinButton || (
            <p className={`mt-3 flex items-center justify-center gap-1.5 text-xs ${dark ? "text-cream/60" : "text-muted"}`}>
              <Icon name="video" className="h-3.5 w-3.5" />
              {roomWord ?? "The video room opens"} {opensPhrase(opensMinutes)}
            </p>
          )}
        </div>
      )}
    </section>
  );
}
