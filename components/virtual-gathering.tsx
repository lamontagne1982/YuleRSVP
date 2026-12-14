"use client";

import { hostFirstName } from "@/lib/host-name";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { useNow } from "@/components/use-now";
import { formatZonedTime, timeZoneAbbreviation } from "@/lib/party-time";

function relative(ms: number): string {
  const mins = Math.round(ms / 60_000);
  if (mins < 60) return `in ${mins} min`;
  const hours = Math.round(mins / 60);
  if (hours < 36) return `in ${hours} ${hours === 1 ? "hour" : "hours"}`;
  const days = Math.round(hours / 24);
  return `in ${days} days`;
}

/**
 * The virtual guest's seat: a Join button that turns on when the room opens,
 * plus a link to test camera and mic beforehand.
 */
export function VirtualGathering({
  liveHref,
  checkHref,
  startsAt,
  endsAt,
  opensMinutes,
  timeZone,
  hostName,
  dropIn = false,
}: {
  /** v6.21: on a Gathering this is "Drop in by video or phone", not a separate virtual party. */
  dropIn?: boolean;
  liveHref: string;
  checkHref: string;
  startsAt: number;
  endsAt: number;
  opensMinutes: number;
  timeZone: string;
  hostName: string | null;
}) {
  const now = useNow();
  const opensAt = startsAt - opensMinutes * 60_000;
  const open = now !== null && now >= opensAt && now < endsAt;
  const ended = now !== null && now >= endsAt;
  const opensLabel = `${formatZonedTime(opensAt, timeZone, startsAt)} ${timeZoneAbbreviation(timeZone, opensAt)}`;

  return (
    <section
      aria-labelledby="vg-title"
      className="relative overflow-hidden rounded-3xl bg-[radial-gradient(120%_140%_at_0%_0%,#24503b_0%,#12261c_55%,#0c1c14_100%)] p-5 text-cream ring-1 ring-gold/25 sm:p-6"
    >
      <div className="pointer-events-none absolute -top-10 -right-10 h-40 w-40 rounded-full bg-gold/10 blur-2xl" aria-hidden="true" />
      <div className="flex items-start gap-3.5">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/10 text-gold-300 ring-1 ring-white/10">
          <Icon name="video" className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className="text-[11px] font-semibold tracking-[0.24em] text-gold-300 uppercase">Your seat</p>
          <h3 id="vg-title" className="mt-0.5 font-display text-2xl leading-tight font-semibold">
            {dropIn ? "Drop in by video or phone" : "The party room"}
          </h3>
          <p className="mt-1 text-sm text-cream/70">
            {ended
              ? "The gathering has ended. Thank you for being there."
              : open
                ? `The room is open. ${hostFirstName(hostName) ? `${hostFirstName(hostName)} and the family` : "Everyone"} will see you there.`
                : `Opens at ${opensLabel}${now !== null ? ` (${relative(opensAt - now)})` : ""}. Come back to this page then.`}
          </p>
        </div>
      </div>

      {!ended && (
        <div className="mt-5 flex flex-col gap-2 sm:flex-row">
          {open ? (
            <Link href={liveHref} className="btn btn-gold btn-lg flex-1">
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full rounded-full bg-berry opacity-60 motion-safe:animate-ping" />
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-berry" />
              </span>
              Join the gathering
            </Link>
          ) : (
            <span
              aria-disabled="true"
              className="btn btn-lg flex-1 cursor-not-allowed bg-white/10 text-cream/60 ring-1 ring-white/10"
            >
              <Icon name="lock" className="h-4 w-4" />
              Join opens at {opensLabel}
            </span>
          )}
          <Link href={checkHref} className="btn btn-outline-light btn-lg">
            <Icon name="mic" className="h-4 w-4" />
            Test camera &amp; mic
          </Link>
        </div>
      )}
    </section>
  );
}
