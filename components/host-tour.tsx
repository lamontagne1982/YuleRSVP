"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { setTutorialDoneAction } from "@/app/account/actions";
import { CardArt } from "@/components/card-art";
import { Icon, type IconName } from "@/components/icons";

type Step = { title: string; body: string; icon: IconName; art?: string[]; points?: string[] };

const STEPS: Step[] = [
  {
    title: "Welcome to YuleRSVP",
    body: "Beautiful invitations with a private RSVP link for every guest. Here's the whole thing in a minute.",
    icon: "sparkle",
    art: ["snowman", "bday_balloons", "ny_fireworks"],
  },
  {
    title: "Pick an occasion and a design",
    body: "Christmas, birthdays, New Year's, Hanukkah, Friendsgiving and more. Choose how the card opens: snow, sparkles, confetti and others.",
    icon: "star",
    art: ["xmas_village", "bday_cake", "hanukkah_menorah"],
  },
  {
    title: "Decide who gets what",
    body: "Invite types let you send different invitations from one card.",
    icon: "users",
    points: [
      "In person: sees the address, with a video backup",
      "Virtual: joins by video and never receives the address",
      "Turn the grab bag or Secret Santa on for each type",
    ],
  },
  {
    title: "Share private links",
    body: "Send by email from YuleRSVP, or text from your own phone in one tap. Guests reply without an account and can change their answer any time.",
    icon: "send",
  },
  {
    title: "Party day",
    body: "Family far away joins the cozy video room from the invitation. Prop up a phone as the party cam so everyone sees the room. Replies and headcounts stay on your card page.",
    icon: "video",
  },
];

/** First-run walkthrough for hosts. Skippable; replay it from Account. */
export function HostTour({ initiallyOpen }: { initiallyOpen: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(initiallyOpen);
  const [index, setIndex] = useState(0);
  const [, start] = useTransition();
  const dialog = useRef<HTMLDivElement>(null);
  const step = STEPS[index];
  const last = index === STEPS.length - 1;

  useEffect(() => {
    if (!open) return;
    dialog.current?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") finish();
      if (event.key === "ArrowRight") setIndex((i) => Math.min(i + 1, STEPS.length - 1));
      if (event.key === "ArrowLeft") setIndex((i) => Math.max(i - 1, 0));
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  function finish(next = "/dashboard") {
    setOpen(false);
    start(async () => {
      await setTutorialDoneAction(true);
      router.replace(next);
    });
  }

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-pine-950/60 p-3 backdrop-blur-[2px] sm:items-center">
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        tabIndex={-1}
        className="w-full max-w-md overflow-hidden rounded-3xl bg-cream text-pine shadow-lift ring-1 ring-gold/50 outline-none motion-safe:animate-rise-in"
      >
        <div className="relative flex h-40 items-center justify-center gap-3 bg-parchment">
          {step.art ? (
            step.art.map((design, i) => (
              <CardArt
                key={design}
                design={design}
                age={7}
                name="Maya"
                className={`h-28 w-28 rounded-2xl shadow-card ring-4 ring-white ${i === 1 ? "-translate-y-2 scale-110" : "opacity-90"}`}
              />
            ))
          ) : (
            <span className="flex h-20 w-20 items-center justify-center rounded-3xl bg-pine text-gold-300 shadow-card">
              <Icon name={step.icon} className="h-9 w-9" />
            </span>
          )}
          <button
            type="button"
            onClick={() => finish()}
            className="absolute top-3 right-3 rounded-full bg-white/80 px-3 py-1 text-xs font-semibold text-muted hover:text-berry"
          >
            Skip tour
          </button>
        </div>
        <div className="px-6 pt-5 pb-6">
          <p className="text-[11px] font-semibold tracking-[0.24em] text-berry uppercase" aria-live="polite">
            Step {index + 1} of {STEPS.length}
          </p>
          <h2 id="tour-title" className="mt-1 font-display text-2xl font-semibold">
            {step.title}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-muted">{step.body}</p>
          {step.points && (
            <ul className="mt-3 space-y-1.5 text-sm">
              {step.points.map((p) => (
                <li key={p} className="flex gap-2">
                  <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-pine" />
                  {p}
                </li>
              ))}
            </ul>
          )}
          <div className="mt-6 flex items-center justify-between gap-3">
            <div className="flex gap-1.5" aria-hidden="true">
              {STEPS.map((_, i) => (
                <span key={i} className={`h-1.5 rounded-full transition-all ${i === index ? "w-6 bg-berry" : "w-1.5 bg-line"}`} />
              ))}
            </div>
            <div className="flex gap-2">
              {index > 0 && (
                <button type="button" onClick={() => setIndex(index - 1)} className="btn btn-sm btn-ghost">
                  Back
                </button>
              )}
              {last ? (
                <button
                  type="button"
                  onClick={() => finish("/cards/new")}
                  className="btn btn-sm btn-primary"
                >
                  Create a card
                </button>
              ) : (
                <button type="button" onClick={() => setIndex(index + 1)} className="btn btn-sm btn-primary">
                  Next
                  <Icon name="arrowRight" className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
          {last && (
            <button type="button" onClick={() => finish()} className="mt-3 w-full text-center text-xs font-semibold text-muted hover:text-berry">
              I&apos;ll look around first
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
