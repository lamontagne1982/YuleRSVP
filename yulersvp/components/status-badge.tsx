import { STATUS_LABELS } from "@/lib/rsvp";
import type { RsvpStatus } from "@/lib/types";

const STYLES: Record<RsvpStatus, { pill: string; dot: string }> = {
  accepted: { pill: "bg-pine/10 text-pine ring-pine/20", dot: "bg-pine-600" },
  declined: { pill: "bg-berry/10 text-berry ring-berry/20", dot: "bg-berry" },
  tentative: { pill: "bg-gold/15 text-gold-900 ring-gold/40", dot: "bg-gold" },
  pending: { pill: "bg-line/25 text-muted ring-line/50", dot: "bg-line" },
};

export function StatusBadge({ status }: { status: RsvpStatus }) {
  const style = STYLES[status];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap ring-1 ring-inset ${style.pill}`}
    >
      <span className={`h-1.5 w-1.5 rounded-full ${style.dot}`} />
      {STATUS_LABELS[status]}
    </span>
  );
}
