"use client";

import { Icon } from "@/components/icons";
import { InviteMockup } from "@/components/invite-mockup";
import { Logo } from "@/components/logo";
import { Snowfall, Sparkles } from "@/components/snowfall";
import type { ScreenProps } from "@/components/tour/screens/screen-props";
import { site } from "@/components/tour/screens/site";

/**
 * Step 1: the home page hero, copied from app/page.tsx with the header from
 * components/site-header.tsx (signed-out actions: Sign in, Start free).
 */
export function HomeScreen({ act }: ScreenProps) {
  return (
    <div className="bg-cream">
      <section className="relative overflow-hidden bg-pine-950 text-cream">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(45,92,69,0.55),transparent_60%),radial-gradient(ellipse_at_bottom_right,rgba(122,31,31,0.35),transparent_55%)]" />
        <Snowfall count={44} />
        <Sparkles />
        <header className="absolute inset-x-0 top-0 z-40">
          <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-5 sm:px-6">
            <a href={site("/")} aria-label="YuleRSVP home">
              <Logo tone="light" size="md" />
            </a>
            <nav
              aria-label="Sections"
              className="hidden items-center gap-1 text-sm md:flex"
            >
              <a href="#how" className="btn btn-sm btn-ghost-light">
                How it works
              </a>
              <a href="#features" className="btn btn-sm btn-ghost-light">
                Features
              </a>
              <a href="#faq" className="btn btn-sm btn-ghost-light">
                FAQ
              </a>
            </nav>
            <div className="flex items-center gap-2">
              <a
                href={site("/login")}
                className="btn btn-sm btn-ghost-light"
                data-tour="sign-in"
                onClick={() => act({ on: "click", target: "sign-in" })}
              >
                Sign in
              </a>
              <a
                href={site("/login?mode=signup")}
                className="btn btn-sm btn-gold"
              >
                Start free
              </a>
            </div>
          </div>
        </header>

        <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-4 pt-32 pb-24 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:pt-40 lg:pb-32">
          <div className="motion-safe:animate-rise-in">
            <p className="inline-flex items-center gap-2 rounded-full border border-gold/30 bg-white/5 px-3 py-1 text-xs font-semibold tracking-wide text-gold-300">
              <Icon name="sparkle" className="h-3.5 w-3.5" />
              For holidays, reunions and every gathering
            </p>
            <h1 className="mt-6 font-display text-5xl leading-[1.04] font-semibold tracking-tight sm:text-6xl lg:text-7xl">
              Bring everyone{" "}
              <span className="text-gold-300 italic">to the table.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-cream/75">
              Send one invitation. Guests reply with a tap, add a wish or two
              for the gift exchange, and drop in by video for the moments they
              can make, even from their own party. No accounts and no app for
              guests.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <a
                href={site("/login?mode=signup")}
                className="btn btn-lg btn-gold"
              >
                Create your invitation
                <Icon name="arrowRight" className="h-4 w-4" />
              </a>
              <a href="#how" className="btn btn-lg btn-outline-light">
                See how it works
              </a>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-cream/60">
              {[
                "Free to host",
                "No app. No sign-up for guests.",
                "Drop in for a moment",
              ].map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <Icon
                    name="check"
                    className="h-4 w-4 text-gold-300"
                    strokeWidth={2.4}
                  />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="motion-safe:animate-rise-in [animation-delay:150ms]">
            <InviteMockup />
          </div>
        </div>
        <svg
          aria-hidden="true"
          viewBox="0 0 1440 48"
          preserveAspectRatio="none"
          className="absolute inset-x-0 -bottom-px h-8 w-full text-cream"
        >
          <path
            fill="currentColor"
            d="M0 48V24c120 0 120-24 240-24s120 24 240 24 120-24 240-24 120 24 240 24 120-24 240-24 120 24 240 24v24Z"
          />
        </svg>
      </section>
    </div>
  );
}
