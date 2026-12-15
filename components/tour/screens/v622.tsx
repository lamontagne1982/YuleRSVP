"use client";

import { CardArt } from "@/components/card-art";
import { HonoreeGifts } from "@/app/invite/[token]/honoree-gifts";
import type { ScreenProps } from "@/components/tour/screens/screen-props";
import { featuredGuest } from "@/lib/tour/helpers";
import { categoryOf, designsFor, honoreeFirstName, honoreeLine } from "@/lib/occasions";

/**
 * v6.22 "Gifts for the guest of honor": the guest's invitation to a graduation party, with the same
 * "Gifts for <first name>" section as the real page (app/invite/[token]/honoree-gifts.tsx). Tapping an idea
 * moves the tour on instead of opening Amazon.
 */
export function HonoreeInviteScreen({ data, act }: ScreenProps) {
  const cat = categoryOf("graduation");
  const who = data.honoree || "Ella";
  const g = featuredGuest(data);
  const design = designsFor("graduation")[0].id;
  return (
    <div className="min-h-[calc(100dvh-var(--yt-top,52px))] px-3 py-6 sm:px-6" style={{ background: cat.theme.pageBg }} data-testid="tour-honoree-invite">
      <div className="mx-auto max-w-2xl overflow-hidden rounded-3xl bg-cream text-pine shadow-lift ring-1 ring-white/10">
        <header className="px-6 pt-7 text-center">
          <p className="text-[11px] font-semibold tracking-[0.3em] text-berry uppercase">{cat.eyebrow}</p>
          <p className="mt-1.5 font-display text-lg text-pine/80">{cat.defaultTitle}</p>
          <p className="mt-2 text-sm text-muted">
            For <span className="font-semibold text-pine">{g?.name ?? "Aunt Linda"}</span> · from <span className="font-semibold text-pine">{data.hostName}</span>
          </p>
          <CardArt design={design} age={null} name={who} className="mx-auto mt-5 h-40 w-40 rounded-2xl shadow-md ring-2 ring-gold/40" />
          <p className="mt-4 font-display text-xl font-semibold text-pine" data-testid="tour-honoree-line">
            {honoreeLine("graduation", who, null)}
          </p>
          <p className="mt-1 text-sm text-muted">{cat.defaultGreeting}</p>
        </header>
        <div className="px-4 pt-2 pb-8 sm:px-8">
          <HonoreeGifts category="graduation" firstName={honoreeFirstName(who)} tag="yulersvp-20" onOpen={() => act({ on: "click", target: "honoree-idea" })} />
        </div>
      </div>
    </div>
  );
}
