"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/** "That's 3:00 PM Sat in your time (Los Angeles)" when the guest's zone differs from the party's. */
export function GuestLocalTime({ startsAt, partyZone, className = "" }: { startsAt: number; partyZone: string; className?: string }) {
  const zone = useSyncExternalStore(
    subscribe,
    () => Intl.DateTimeFormat().resolvedOptions().timeZone,
    () => null,
  );
  if (!zone || zone === partyZone) return null;
  const fmt = (tz: string) =>
    new Intl.DateTimeFormat("en-US", { weekday: "short", hour: "numeric", minute: "2-digit", timeZone: tz }).format(startsAt);
  if (fmt(zone) === fmt(partyZone)) return null;
  const city = zone.split("/").pop()?.replace(/_/g, " ") ?? zone;
  return (
    <p className={className}>
      That&apos;s <strong className="font-semibold">{fmt(zone)}</strong> your time ({city})
    </p>
  );
}
