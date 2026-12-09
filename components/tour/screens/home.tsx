"use client";

import { Icon } from "@/components/icons";
import { InviteMockup } from "@/components/invite-mockup";
import { Logo } from "@/components/logo";
import { Snowfall } from "@/components/snowfall";
import type { ScreenProps } from "@/components/tour/screens/screen-props";

/** Scene 1: the signed-out home page (app/page.tsx), trimmed to the hero. */
export function HomeScreen({ act }: ScreenProps) {
  return (
    <div className="relative min-h-full overflow-hidden bg-pine-950 text-cream">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(45,92,69,0.55),transparent_60%),radial-gradient(ellipse_at_bottom_right,rgba(122,31,31,0.35),transparent_55%)]" />
      <Snowfall count={24} />
      <div className="relative flex items-center justify-between gap-3 px-4 py-4 @2xl:px-8">
        <Logo tone="light" size="sm" />
        <button type="button" data-tour="log-in" onClick={() => act({ on: "click", target: "log-in" })} className="btn btn-sm btn-gold">
          Log in
        </button>
      </div>
      <div className="relative grid items-center gap-10 px-5 pt-8 pb-14 @2xl:px-10 @4xl:grid-cols-[1.1fr_1fr] @4xl:pt-12">
        <div>
          <p className="inline-flex items-center gap-2 rounded-full border border-gold/30 bg-white/5 px-3 py-1 text-xs font-semibold tracking-wide text-gold-300">
            <Icon name="sparkle" className="h-3.5 w-3.5" />
            For holidays, reunions and every gathering
          </p>
          <h2 className="mt-5 font-display text-4xl leading-[1.05] font-semibold tracking-tight @2xl:text-5xl">
            Bring everyone <span className="text-gold-300 italic">to the table.</span>
          </h2>
          <p className="mt-5 max-w-md text-base leading-relaxed text-cream/75">
            Send one invitation. Guests reply with a tap. No accounts and no app for guests.
          </p>
          <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm text-cream/60">
            {["Free to host", "No sign-up for guests"].map((item) => (
              <li key={item} className="flex items-center gap-2">
                <Icon name="check" className="h-4 w-4 text-gold-300" strokeWidth={2.4} />
                {item}
              </li>
            ))}
          </ul>
        </div>
        <div className="mx-auto hidden w-full max-w-[17rem] @2xl:block">
          <InviteMockup />
        </div>
      </div>
    </div>
  );
}
