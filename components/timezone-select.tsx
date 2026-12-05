"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { listTimeZones, timeZoneCity } from "@/lib/party-time";

const noopSubscribe = () => () => {};
function browserZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

/**
 * IANA time zone picker. With no saved value (a new card) it starts on the host's
 * browser zone. The server renders UTC and the browser zone is picked up right after
 * hydration, so the markup always matches.
 */
export function TimezoneSelect({ name = "timezone", defaultValue }: { name?: string; defaultValue: string }) {
  const detected = useSyncExternalStore(noopSubscribe, browserZone, () => "");
  const [picked, setPicked] = useState<string | null>(null);
  const zone = picked ?? (defaultValue || detected || "UTC");
  const zones = useMemo(() => {
    const all = listTimeZones();
    return all.includes(zone) ? all : [zone, ...all];
  }, [zone]);

  return (
    <>
      <select name={name} value={zone} onChange={(event) => setPicked(event.target.value)} className="input">
        {zones.map((z) => (
          <option key={z} value={z}>
            {z === "UTC" ? "UTC" : `${timeZoneCity(z)} (${z})`}
          </option>
        ))}
      </select>
      <span className="mt-1 block text-xs font-normal text-muted">
        Countdowns and the virtual room use {zone === "UTC" ? "UTC" : `${timeZoneCity(zone)} time`}. With no end time the
        party lasts about 4 hours.
      </span>
    </>
  );
}
