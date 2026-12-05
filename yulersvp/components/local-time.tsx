"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/** A timestamp in the visitor's own time zone (placeholder on the server). */
export function LocalTime({
  iso,
  prefix = "",
  fallback = "—",
}: {
  iso: string | null;
  prefix?: string;
  fallback?: string;
}) {
  const text = useSyncExternalStore(
    subscribe,
    () =>
      iso
        ? new Date(iso).toLocaleString(undefined, {
            month: "short",
            day: "numeric",
            hour: "numeric",
            minute: "2-digit",
          })
        : "",
    () => "",
  );

  if (!iso) return <span className="whitespace-nowrap text-muted/70">{fallback}</span>;
  return (
    <time dateTime={iso} className="whitespace-nowrap">
      {prefix}
      {text || "…"}
    </time>
  );
}
