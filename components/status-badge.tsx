import { ATTENDANCE_LABELS, attendanceFrom } from "@/lib/rsvp";
import type { Attendance, AttendMode, RsvpStatus } from "@/lib/types";

const STYLES: Record<Attendance, { pill: string; dot: string }> = {
  in_person: { pill: "bg-pine/10 text-pine ring-pine/20", dot: "bg-pine-600" },
  virtual: { pill: "bg-frost/10 text-frost ring-frost/25", dot: "bg-frost" },
  declined: { pill: "bg-berry/10 text-berry ring-berry/20", dot: "bg-berry" },
  tentative: { pill: "bg-gold/15 text-gold-900 ring-gold/40", dot: "bg-gold" },
  pending: { pill: "bg-line/25 text-muted ring-line/50", dot: "bg-line" },
};

/** A reply as one pill: In person · Virtual · Maybe · Can't make it · Awaiting reply. */
export function StatusBadge({ status, mode, virtualLabel }: { status: RsvpStatus; mode?: AttendMode | null; /** v6.21: "Dropping in" on a Gathering. */ virtualLabel?: string }) {
  const attendance = attendanceFrom(status, mode);
  const style = STYLES[attendance];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ring-1 ring-inset ${style.pill}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {attendance === "virtual" && virtualLabel ? virtualLabel : ATTENDANCE_LABELS[attendance]}
    </span>
  );
}
