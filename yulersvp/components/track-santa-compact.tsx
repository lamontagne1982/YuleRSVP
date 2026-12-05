import Link from "next/link";
import { Icon } from "@/components/icons";

/** Compact link to the Santa tracker (/santa), for host pages. Guests get components/santa/track-santa-link.tsx. */
export function TrackSantaCompactLink({
  from,
  tone = "light",
  className = "",
}: {
  /** Same-site path the tracker's Back button returns to, e.g. /cards/<id>. */
  from?: string;
  tone?: "light" | "dark";
  className?: string;
}) {
  return (
    <Link
      href={from ? `/santa?from=${encodeURIComponent(from)}` : "/santa"}
      className={`group inline-flex items-center gap-3 rounded-2xl px-4 py-3 text-left transition ${
        tone === "dark"
          ? "bg-white/[0.06] text-cream ring-1 ring-white/10 hover:bg-white/10"
          : "bg-white text-pine ring-1 ring-line/70 hover:ring-gold"
      } ${className}`}
    >
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-berry text-cream shadow-sm">
        <Icon name="sleigh" className="h-4.5 w-4.5" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">Track Santa</span>
        <span className={`block text-xs ${tone === "dark" ? "text-cream/60" : "text-muted"}`}>
          Follow his sleigh around the world on Christmas Eve
        </span>
      </span>
      <Icon name="chevronRight" className="h-4 w-4 shrink-0 opacity-60 transition group-hover:translate-x-0.5" />
    </Link>
  );
}
