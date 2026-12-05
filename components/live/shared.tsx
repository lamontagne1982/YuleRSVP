"use client";

import { Icon, type IconName } from "@/components/icons";
import { LogoMark } from "@/components/logo";

export const REACTIONS = ["❤️", "👏", "😂", "🎉", "🥳", "❄️", "🎄"] as const;
export type Reaction = (typeof REACTIONS)[number];

export function DockButton({
  icon,
  label,
  onClick,
  active = true,
  danger = false,
  disabled = false,
  pressed,
  badge = 0,
}: {
  icon: IconName;
  label: string;
  onClick: () => void;
  active?: boolean;
  danger?: boolean;
  disabled?: boolean;
  pressed?: boolean;
  badge?: number;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      aria-pressed={pressed}
      title={label}
      className={`relative flex h-10 w-10 shrink-0 items-center min-[420px]:h-12 min-[420px]:w-12 justify-center rounded-full transition focus-visible:ring-4 focus-visible:ring-gold/50 focus-visible:outline-none disabled:opacity-40 sm:h-[3.25rem] sm:w-[3.25rem] ${
        danger
          ? "bg-berry text-cream hover:bg-berry-600"
          : active
            ? "bg-white/10 text-cream hover:bg-white/20"
            : "bg-cream text-pine-950 hover:bg-white"
      }`}
    >
      <Icon name={icon} className="h-5 w-5" />
      <CountBadge n={badge} />
    </button>
  );
}

/** Thin gold frame shared by the lobby preview and room tiles. */
export function FrameDecor({ glow = false }: { glow?: boolean }) {
  return (
    <>
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-1.5 rounded-[1.15rem] border transition ${
          glow ? "border-gold/70" : "border-gold/20"
        }`}
      />
      <span aria-hidden="true" className="pointer-events-none absolute top-3 right-3 text-gold/60">
        <Icon name="sparkle" className="h-3.5 w-3.5" />
      </span>
    </>
  );
}

export function LiveTopBar({ title, right, subtitle }: { title: string; right?: React.ReactNode; subtitle?: string }) {
  return (
    <header className="relative z-20 flex items-center gap-3 px-4 pt-[max(env(safe-area-inset-top),0.75rem)] pb-3 sm:px-6">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/[0.06] ring-1 ring-white/10">
        <LogoMark className="h-6 w-6" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate font-display text-[17px] leading-tight font-semibold text-cream">{title}</p>
        <p className="text-[11px] tracking-[0.2em] text-gold-300/80 uppercase">{subtitle ?? "Virtual gathering"}</p>
      </div>
      {right}
    </header>
  );
}

/** Participant attributes set in the room token (server-side, so guests can't change them). */
export const ATTR = { role: "role", from: "from", cam: "cam", spotlight: "spotlight" } as const;

/** A small badge count, e.g. unread chat. */
export function CountBadge({ n }: { n: number }) {
  if (n <= 0) return null;
  return (
    <span className="absolute -top-0.5 -right-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-gold px-1 text-[11px] font-bold text-pine-950 ring-2 ring-pine-950">
      {n > 99 ? "99+" : n}
    </span>
  );
}
