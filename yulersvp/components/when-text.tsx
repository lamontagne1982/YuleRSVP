import { formatPartyDate, formatPartyTime } from "@/lib/format";

/**
 * "Friday, December 25, 2026 at 1:00 PM" that only breaks after the weekday or
 * before "at", never inside "December 25, 2026" or "1:00 PM".
 */
export function WhenText({
  date,
  time,
  className = "",
  separator = "at",
}: {
  date: string;
  time: string | null | undefined;
  className?: string;
  separator?: string;
}) {
  const dateLabel = formatPartyDate(date);
  const timeLabel = time ? formatPartyTime(time) : null;
  const comma = dateLabel.indexOf(", ");
  const weekday = comma > 0 ? dateLabel.slice(0, comma + 1) : null;
  const rest = comma > 0 ? dateLabel.slice(comma + 2) : dateLabel;
  return (
    <span className={className}>
      {weekday && (
        <>
          <span className="whitespace-nowrap">{weekday}</span>{" "}
        </>
      )}
      <span className="whitespace-nowrap">{rest}</span>
      {timeLabel && (
        <>
          {" "}
          <span className="whitespace-nowrap">
            {separator} {timeLabel}
          </span>
        </>
      )}
    </span>
  );
}
