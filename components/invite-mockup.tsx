import { CardArt } from "@/components/card-art";
import { Icon } from "@/components/icons";

/** Static hero illustration: an invitation rising out of its envelope, with live-looking reply chips. v6.24: the reply chip sits low on the envelope so it never covers the card's title. */
export function InviteMockup() {
  return (
    <div className="relative mx-auto w-full max-w-[26rem]" aria-hidden="true">
      <div className="relative aspect-[4/5]">
        {/* envelope back */}
        <div className="absolute inset-x-0 bottom-0 aspect-[3/2] rounded-2xl bg-gradient-to-b from-[#c9b88f] to-[#e0d2ae] shadow-lift" />

        {/* the card */}
        <div className="absolute inset-x-[8%] top-[2%] bottom-[8%] z-10 motion-safe:animate-float">
          <div className="h-full -rotate-2 rounded-[1.4rem] bg-cream p-1.5 shadow-lift">
            <div className="flex h-full flex-col items-center rounded-[1.1rem] border border-gold/50 px-5 pt-5 text-center">
              <p className="text-xs font-semibold tracking-[0.3em] text-berry uppercase">
                You&apos;re invited
              </p>
              <CardArt
                design="christmas_tree"
                className="mt-3 h-28 w-28 rounded-xl shadow-md ring-2 ring-gold/40"
              />
              <p className="mt-3 font-display text-xl leading-tight text-pine">
                Cocoa, carols &amp; candlelight
              </p>
              <p className="mt-2 rounded-full bg-parchment px-3 py-1 text-xs font-semibold text-pine">
                Sat, December 19 · 7:00 PM
              </p>
            </div>
          </div>
        </div>

        {/* envelope pocket */}
        <div className="absolute inset-x-0 bottom-0 z-20 aspect-[3/2] rounded-2xl bg-gradient-to-br from-[#f6eed9] via-[#ede2c4] to-[#e2d3ae] [clip-path:polygon(0_0,50%_46%,100%_0,100%_100%,0_100%)]">
          <div className="absolute inset-x-0 bottom-[14%] text-center">
            <p className="text-xs font-semibold tracking-[0.3em] text-muted uppercase">For</p>
            <p className="font-script text-3xl text-pine">The Hendersons</p>
          </div>
        </div>

        {/* RSVP chips */}
        <div className="absolute top-[18%] -right-3 z-30 flex items-center gap-2 rounded-full bg-white py-2 pr-4 pl-2 text-xs font-semibold text-pine shadow-lift ring-1 ring-line/60 motion-safe:animate-float-delayed sm:-right-8">
          <span className="flex h-6 w-6 items-center justify-center rounded-full bg-pine-600 text-cream">
            <Icon name="check" className="h-3.5 w-3.5" strokeWidth={2.6} />
          </span>
          Aunt Mabel accepted
        </div>
        <div className="absolute bottom-[3%] -left-3 z-30 w-44 rounded-2xl bg-white p-3 text-xs shadow-lift ring-1 ring-line/60 motion-safe:animate-float sm:-left-10">
          <p className="font-semibold text-pine">12 of 15 replied</p>
          <div className="mt-2 flex h-1.5 overflow-hidden rounded-full bg-line/30">
            <span className="w-[60%] bg-pine-600" />
            <span className="w-[13%] bg-gold" />
            <span className="w-[7%] bg-berry" />
          </div>
          <p className="mt-1.5 text-muted">7 in person · 2 dropping in</p>
        </div>
      </div>
    </div>
  );
}
