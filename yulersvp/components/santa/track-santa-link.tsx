import Link from "next/link";
import { SleighSprite } from "./sleigh-sprite";

/**
 * A "Track Santa" card for the guest invite (or anywhere else).
 * Pass the invite token so the tracker's Back button returns to the invite.
 */
export function TrackSantaLink({
  token,
  className = "",
}: {
  token?: string;
  className?: string;
}) {
  const href = token ? `/santa?from=${encodeURIComponent(`/invite/${token}`)}` : "/santa";
  return (
    <Link
      href={href}
      className={`group relative flex items-center gap-3 sm:gap-4 overflow-hidden rounded-2xl bg-[radial-gradient(120%_120%_at_20%_0%,#18375e_0%,#0b1a30_60%,#060d1a_100%)] p-4 text-cream shadow-lift transition hover:-translate-y-0.5 ${className}`}
    >
      <SleighSprite className="w-20 shrink-0 min-[400px]:w-28 transition group-hover:translate-x-1 sm:w-40" />
      <span className="min-w-0">
        <span className="block text-[11px] font-semibold tracking-[0.2em] text-gold-300 uppercase">
          Christmas Eve
        </span>
        <span className="mt-0.5 block font-display text-lg leading-tight font-semibold sm:text-xl">Track Santa’s sleigh</span>
        <span className="block text-sm text-cream/65">Follow all nine reindeer around the globe.</span>
      </span>
      <svg viewBox="0 0 24 24" className="ml-auto h-5 w-5 shrink-0 text-gold-300 transition group-hover:translate-x-1" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
        <path d="M9 6l6 6-6 6" />
      </svg>
    </Link>
  );
}
