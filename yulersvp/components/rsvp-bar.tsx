import type { Tally } from "@/lib/rsvp";

const SEGMENTS = [
  { key: "accepted", label: "Accepted", className: "bg-pine-600" },
  { key: "tentative", label: "Tentative", className: "bg-gold" },
  { key: "declined", label: "Declined", className: "bg-berry" },
  { key: "pending", label: "Awaiting", className: "bg-line/60" },
] as const;

/** Stacked bar of replies. */
export function RsvpBar({
  counts,
  className = "h-2",
}: {
  counts: Tally;
  className?: string;
}) {
  return (
    <div
      className={`flex w-full overflow-hidden rounded-full bg-line/30 ${className}`}
      role="img"
      aria-label={`${counts.accepted} accepted, ${counts.tentative} tentative, ${counts.declined} declined, ${counts.pending} awaiting reply`}
    >
      {counts.total > 0 &&
        SEGMENTS.map((segment) => {
          const value = counts[segment.key];
          if (!value) return null;
          return (
            <span
              key={segment.key}
              className={segment.className}
              style={{ width: `${(value / counts.total) * 100}%` }}
            />
          );
        })}
    </div>
  );
}

export function RsvpLegend({ counts }: { counts: Tally }) {
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-2.5">
      {SEGMENTS.map((segment) => (
        <div key={segment.key} className="flex items-center gap-2.5">
          <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${segment.className}`} />
          <dt className="text-sm whitespace-nowrap text-muted">{segment.label}</dt>
          <dd className="ml-auto font-display text-lg font-semibold">{counts[segment.key]}</dd>
        </div>
      ))}
    </dl>
  );
}
