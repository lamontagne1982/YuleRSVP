"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { GUEST_FILTER_LABELS, type GuestFilterCounts, type GuestShow } from "@/lib/guest-filter";

/**
 * Chips above the guest list. Each is a plain link to ?show=..., so the view can be shared,
 * bookmarked and reloaded. They wrap on a phone.
 * v6.21: "Coming in person", "Joining online", "Can't make it", "Haven't answered", then the
 * grab bag, Secret Santa, bringing-something and texts chips when the party uses them, and Everyone.
 */
export function GuestFilter({
  counts,
  active,
  shown,
  chips,
  virtualLabel,
  santaLabel,
}: {
  counts: GuestFilterCounts;
  active: GuestShow;
  shown: number;
  /** v6.21: which optional chips this party shows. Missing: the v6.17 set. */
  chips?: { grab?: boolean; santa?: boolean; texts?: boolean; bringing?: boolean; online?: boolean; inPerson?: boolean };
  /** v6.21: "Dropping in" on a Gathering instead of "Joining online". */
  virtualLabel?: string;
  /** v6.21: "In the gift exchange" when the occasion is not Christmas. */
  santaLabel?: string;
}) {
  const pathname = usePathname();
  const order: GuestShow[] = [];
  if (!chips || chips.inPerson !== false) order.push("in_person");
  if (!chips || chips.online !== false) order.push("virtual");
  order.push("declined", "pending");
  if (counts.maybe > 0) order.push("maybe");
  if (chips?.grab) order.push("grab");
  if (chips?.santa) order.push("santa");
  if (chips?.bringing) order.push("bringing");
  if (chips?.texts) order.push("texts", "notexts");
  order.push("all");
  return (
    <nav aria-label="Show guests" data-testid="guest-filter" data-active={active} className="mt-3">
      <ul className="flex flex-wrap gap-2 max-sm:-mx-4 max-sm:flex-nowrap max-sm:gap-1.5 max-sm:overflow-x-auto max-sm:px-4 max-sm:pb-1 max-sm:[&>li]:shrink-0" data-testid="guest-filter-row">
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
                {key === "virtual" && virtualLabel ? virtualLabel : key === "santa" && santaLabel ? santaLabel : GUEST_FILTER_LABELS[key]}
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
          Showing {shown} of {counts.all} {counts.all === 1 ? "guest" : "guests"}: {(active === "virtual" && virtualLabel ? virtualLabel : active === "santa" && santaLabel ? santaLabel : GUEST_FILTER_LABELS[active]).toLowerCase()}.
        </p>
      )}
    </nav>
  );
}
