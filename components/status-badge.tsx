import { STATUS_LABELS } from "@/lib/rsvp";
import type { RsvpStatus } from "@/lib/types";

const STYLES: Record<RsvpStatus, string> = {
  accepted: "bg-[#1a3a2a] text-[#f7f1e3]",
  declined: "bg-[#7a1f1f] text-[#f7f1e3]",
  tentative: "bg-[#c9a227]/30 text-[#5c4a08] ring-1 ring-[#c9a227]",
  pending: "bg-[#c5b89a]/40 text-[#4a5748]",
};

export function StatusBadge({ status }: { status: RsvpStatus }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${STYLES[status]}`}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}
