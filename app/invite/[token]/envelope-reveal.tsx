"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

type Phase = "closed" | "opening" | "open";

/**
 * A sealed envelope addressed to the guest. Tapping it opens the flap, lifts the
 * letter, then swaps in the real card (children). Honors prefers-reduced-motion by
 * skipping straight to the card.
 */
export function EnvelopeReveal({
  recipientName,
  hostName,
  children,
}: {
  recipientName: string;
  hostName: string | null;
  children: ReactNode;
}) {
  const [phase, setPhase] = useState<Phase>("closed");
  const [shown, setShown] = useState(false);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach((id) => window.clearTimeout(id));
  }, []);

  function openEnvelope() {
    if (phase !== "closed") return;

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setPhase("open");
      setShown(true);
      return;
    }

    setPhase("opening");
    timers.current.push(
      window.setTimeout(() => {
        setPhase("open");
        timers.current.push(window.setTimeout(() => setShown(true), 30));
      }, 1100),
    );
  }

  if (phase === "open") {
    return (
      <div
        className={`w-full max-w-lg transition duration-700 ease-out motion-reduce:transition-none ${
          shown ? "translate-y-0 opacity-100" : "translate-y-6 opacity-0"
        }`}
      >
        {children}
      </div>
    );
  }

  const opening = phase === "opening";

  return (
    <div className="w-full max-w-md pt-24 text-center">
      <p className="mb-6 text-sm text-[#f7f1e3]/80">
        {hostName
          ? `${hostName} has sent you an invitation`
          : "You have received an invitation"}
      </p>

      <button
        type="button"
        onClick={openEnvelope}
        disabled={opening}
        aria-label={`Open the invitation addressed to ${recipientName}`}
        className="relative block aspect-[3/2] w-full cursor-pointer rounded-md transition-transform [perspective:1200px] hover:-translate-y-1 focus:outline-none focus-visible:ring-4 focus-visible:ring-[#c9a227]/70 disabled:cursor-default disabled:hover:translate-y-0"
      >
        {/* back of the envelope */}
        <span className="absolute inset-0 z-0 rounded-md bg-[#d9ccaa] shadow-2xl" />

        {/* the letter, which slides up out of the envelope */}
        <span
          className={`absolute inset-x-4 bottom-3 top-3 z-10 rounded bg-white shadow transition-transform delay-300 duration-700 ease-in-out motion-reduce:transition-none ${
            opening ? "-translate-y-[45%]" : "translate-y-0"
          }`}
        >
          <span className="mx-auto mt-4 block h-1.5 w-1/2 rounded bg-[#c5b89a]/60" />
          <span className="mx-auto mt-2 block h-1.5 w-2/3 rounded bg-[#c5b89a]/40" />
        </span>

        {/* front pocket: left, right and bottom folds */}
        <span className="absolute inset-0 z-20 rounded-md bg-[#efe4c8] [clip-path:polygon(0_0,50%_58%,100%_0,100%_100%,0_100%)]" />

        {/* address */}
        <span className="absolute inset-x-6 bottom-[12%] z-20 text-[#1a3a2a]">
          <span className="block text-[11px] uppercase tracking-[0.25em] text-[#4a5748]">
            For
          </span>
          <span className="block truncate font-serif text-2xl italic">
            {recipientName}
          </span>
        </span>

        {/* top flap, hinged at the top edge */}
        <span
          className={`absolute inset-x-0 top-0 h-[58%] origin-top bg-[#e3d6b4] transition-transform duration-700 ease-in-out [clip-path:polygon(0_0,100%_0,50%_100%)] motion-reduce:transition-none ${
            opening ? "z-[5] [transform:rotateX(180deg)]" : "z-30"
          }`}
        />

        {/* wax seal */}
        <span
          aria-hidden="true"
          className={`absolute left-1/2 top-[58%] z-40 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[#7a1f1f] font-serif text-xl text-[#f7f1e3] shadow-lg ring-2 ring-[#c9a227]/70 transition-opacity duration-300 ${
            opening ? "opacity-0" : "opacity-100"
          }`}
        >
          Y
        </span>
      </button>

      <p
        className={`mt-8 text-sm text-[#f7f1e3] transition-opacity ${
          opening ? "opacity-0" : "animate-pulse"
        }`}
      >
        Tap the envelope to open it
      </p>
    </div>
  );
}
