"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { GUEST_FILTER_LABELS, type GuestFilterCounts, type GuestShow } from "@/lib/guest-filter";

/**
 * Chips above the guest list: In person (8) · By video or phone (3) · Can't make it (2) · Haven't answered (4) · Everyone.
 * Each is a plain link to ?show=..., so the view can be shared, bookmarked and reloaded. They wrap on a phone.
 */
export function GuestFilter({ counts, active, shown }: { counts: GuestFilterCounts; active: GuestShow; shown: number }) {
  const pathname = usePathname();
  const order: GuestShow[] = ["in_person", "virtual", "declined", "pending"];
  if (counts.maybe > 0) order.push("maybe");
  order.push("all");
  return (
    <nav aria-label="Show guests" data-testid="guest-filter" data-active={active} className="mt-4">
      <ul className="flex flex-wrap gap-2 max-sm:gap-1.5">
        {order.map((key) => {
          const on = key === active;
          const n = counts[key];
          return (
            <li key={key}>
              <Link
                href={key === "all" ? pathname + "#guests" : pathname + "?show=" + key + "#guests"}
                replace
                scroll={false}
                prefetch={false}
                aria-current={on ? "true" : undefined}
                data-testid={"guest-chip-" + key}
                data-count={n}
                className={
                  "inline-flex min-h-9 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-sm font-semibold max-sm:gap-1 max-sm:px-3 max-sm:text-[13px] whitespace-nowrap ring-1 ring-inset transition " +
                  (on
                    ? "bg-pine text-cream-50 ring-pine"
                    : n === 0 && key !== "all"
                      ? "bg-transparent text-muted ring-line/50 hover:bg-cream-50"
                      : "bg-cream-50 text-pine ring-line hover:bg-parchment")
                }
              >
                {GUEST_FILTER_LABELS[key]}
                {key !== "all" && (
                  <span className={"text-xs font-bold " + (on ? "text-cream-50/80" : "text-muted")}>{n}</span>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
      {active !== "all" && (
        <p className="mt-2 text-xs text-muted" aria-live="polite" data-testid="guest-filter-note">
          Showing {shown} of {counts.all} {counts.all === 1 ? "guest" : "guests"}.
        </p>
      )}
    </nav>
  );
}
