"use client";

import Link from "next/link";
import { Icon } from "@/components/icons";
import { Logo } from "@/components/logo";
import { Snowfall, Sparkles } from "@/components/snowfall";
import type { ScreenProps } from "@/components/tour/screens/screen-props";

/** Scene 10: the closing screen with the logo. */
export function FinishScreen({ act }: ScreenProps) {
  return (
    <div className="relative flex min-h-[calc(100dvh-var(--yt-top))] flex-col items-center justify-center overflow-hidden bg-pine-950 px-6 py-14 text-center text-cream">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(45,92,69,0.6),transparent_60%),radial-gradient(ellipse_at_bottom,rgba(122,31,31,0.35),transparent_55%)]" />
      <Snowfall count={30} />
      <Sparkles />
      <div className="relative motion-safe:animate-rise-in">
        <Logo tone="light" size="xl" />
        <h2 className="mt-8 font-display text-3xl leading-tight font-semibold sm:text-4xl">
          That&apos;s the whole party.
        </h2>
        <p className="mt-3 text-lg text-cream/75">
          About an hour saved, and nobody was left out.
        </p>
        <div className="mt-9 flex flex-col items-center gap-4">
          <Link href="/login" className="btn btn-lg btn-gold" data-tour-exit="">
            Make your first card
            <Icon name="arrowRight" className="h-4 w-4" />
          </Link>
          <button
            type="button"
            data-tour="dashboard-link"
            onClick={() => act({ on: "click", target: "dashboard-link" })}
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold text-cream/90 underline-offset-4 hover:text-cream hover:underline"
          >
            Back to your dashboard
            <Icon name="chevronRight" className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
