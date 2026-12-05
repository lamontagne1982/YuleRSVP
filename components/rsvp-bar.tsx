import type { Tally } from "@/lib/rsvp";

const SEGMENTS = [
  { key: "in_person", label: "In person", className: "bg-pine-600" },
  { key: "virtual", label: "Virtual", className: "bg-frost" },
  { key: "tentative", label: "Maybe", className: "bg-gold" },
  { key: "declined", label: "Can't make it", className: "bg-berry" },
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
      aria-label={`${counts.in_person} in person, ${counts.virtual} virtual, ${counts.tentative} maybe, ${counts.declined} can't make it, ${counts.pending} awaiting reply`}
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

/** Legend with counts. "Maybe" only appears when an older reply used it; Virtual only when the card has a gathering. */
export function RsvpLegend({ counts, showVirtual = true }: { counts: Tally; showVirtual?: boolean }) {
  const rows = SEGMENTS.filter(
    (s) => (s.key !== "tentative" || counts.tentative > 0) && (s.key !== "virtual" || showVirtual || counts.virtual > 0),
  );
  return (
    <dl className="grid grid-cols-2 gap-x-6 gap-y-2.5">
      {rows.map((segment) => (
        <div key={segment.key} className="flex items-center gap-2.5">
          <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${segment.className}`} />
          <dt className="text-sm whitespace-nowrap text-muted">{segment.label}</dt>
          <dd className="ml-auto font-display text-lg font-semibold">{counts[segment.key]}</dd>
        </div>
      ))}
    </dl>
  );
}
