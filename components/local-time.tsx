"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};

/**
 * Shows a timestamp in the visitor's own time zone. The server renders a
 * placeholder so the HTML never disagrees with the browser's formatting.
 */
export function LocalTime({ iso }: { iso: string | null }) {
  const text = useSyncExternalStore(
    subscribe,
    () =>
      iso
        ? new Date(iso).toLocaleString(undefined, {
            dateStyle: "medium",
            timeStyle: "short",
          })
        : "",
    () => "",
  );

  if (!iso) return <span className="text-[#4a5748]">—</span>;
  return <time dateTime={iso}>{text || "…"}</time>;
}
