import { SleighSprite } from "./sleigh-sprite";

/** Full-screen "warming up" state shown while the globe chunk loads. Server-safe. */
export function TrackerLoading({ message = "Harnessing the reindeer…" }: { message?: string }) {
  return (
    <div className="santa-loading absolute inset-0 z-20 flex flex-col items-center justify-center gap-6 px-6 text-center">
      <div className="relative">
        <div className="santa-loading-ring absolute -inset-10 rounded-full" aria-hidden="true" />
        <SleighSprite className="relative w-64 drop-shadow-[0_8px_24px_rgba(255,200,90,0.25)] sm:w-80" title="Santa's sleigh" />
      </div>
      <div>
        <p className="font-display text-2xl text-cream sm:text-3xl">{message}</p>
        <p className="mt-2 text-sm text-cream/60">
          Dasher, Dancer, Prancer, Vixen, Comet, Cupid, Donner, Blitzen and Rudolph
        </p>
      </div>
      <div className="h-1 w-48 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
        <div className="santa-loading-bar h-full w-1/3 rounded-full bg-gradient-to-r from-gold/0 via-gold-300 to-gold/0" />
      </div>
    </div>
  );
}
