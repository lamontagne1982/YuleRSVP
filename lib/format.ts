/**
 * Format a Postgres `date` (YYYY-MM-DD) in the local calendar.
 * `new Date("YYYY-MM-DD")` is UTC midnight and can show the previous day.
 */
export function formatPartyDate(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
  if (!match) return isoDate;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return new Date(year, month - 1, day).toLocaleDateString("en-US", {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  });
}

/** Format a Postgres `time` value such as 18:30:00 without applying a timezone. */
export function formatPartyTime(time: string): string {
  const match = /^(\d{1,2}):(\d{2})/.exec(time);
  if (!match) return time;

  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  return new Date(1970, 0, 1, hours, minutes).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
  });
}

/** Date, plus time when one is set, e.g. "Friday, December 25, 2026 at 1:00 PM". */
export function formatPartyWhen(
  isoDate: string,
  time: string | null | undefined,
): string {
  const dateLabel = formatPartyDate(isoDate);
  return time ? `${dateLabel} at ${formatPartyTime(time)}` : dateLabel;
}

