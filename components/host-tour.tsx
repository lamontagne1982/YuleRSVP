"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { setTutorialDoneAction } from "@/app/account/actions";
import { CardArt } from "@/components/card-art";
import { Icon, type IconName } from "@/components/icons";

type Step = { title: string; body: string; icon: IconName; art?: string[]; points?: string[] };

/* v6.7 (spec 0.7): the tour starts from what the host is planning, and ends on a matching quick start. */
type Journey = "holiday" | "reunion" | "cooking" | "kids" | "gift" | "around";
const JOURNEYS: { id: Exclude<Journey, "around">; title: string; promise: string; icon: IconName }[] = [
  { id: "holiday", title: "A family holiday", promise: "A beautiful invitation, and replies in one place.", icon: "star" },
  { id: "reunion", title: "A reunion near and far", promise: "Invite by family group. People come in person or join online, and you can split the video call into rooms.", icon: "users" },
  { id: "cooking", title: "Cooking together", promise: "Share a recipe in the video room and cook it step by step, together.", icon: "book" },
  { id: "kids", title: "Kids and Santa", promise: "A countdown and Santa's sleigh for the kids, on the video call.", icon: "sparkle" },
  { id: "gift", title: "A gift exchange", promise: "Guests join by a date you pick. Names are drawn for you.", icon: "gift" },
];
const ENDS: Record<Journey, { label: string; start: string }[]> = {
  holiday: [{ label: "Start with Family Christmas", start: "family_christmas" }],
  reunion: [{ label: "Start with Family reunion", start: "reunion" }],
  cooking: [{ label: "Start with Family near and far", start: "family_far" }],
  kids: [{ label: "Start with Family Christmas", start: "family_christmas" }],
  gift: [
    { label: "Team holiday party", start: "team_online" },
    { label: "Family Christmas", start: "family_christmas" },
  ],
  around: [{ label: "Create a card", start: "scratch" }],
};
const TIP: Partial<Record<Journey, string>> = {
  cooking: "Tip: on the day, tap Share in the video room and pick Recipe. Everyone follows your step.",
  kids: "Tip: add a video room, then in the room tap Share and pick Santa tracker for the countdown.",
};
const VIDEO: Record<Journey, boolean> = { holiday: false, reunion: true, cooking: true, kids: true, gift: false, around: true };

const LOOK: Step = {
  title: "Pick the look and the details",
  body: "Choose a design, a date, and where you'll gather: in person, online, or both. You can change everything later.",
  icon: "star",
  art: ["christmas_tree", "family_tree", "snowman"],
};
const GUESTS: Step = {
  title: "Add your guests",
  body: "Add the people you want to invite. Save them in groups, like Family or Work, so next time it takes one tap.",
  icon: "users",
};
const LINKS: Step = {
  title: "Send private links",
  body: "Each guest gets their own link by email, or you can text it yourself. They reply in one tap, with no account. Nothing goes out until you press Send.",
  icon: "send",
};
const DAY: Step = {
  title: "On the day",
  body: "Open the video room, welcome everyone, and share a recipe, photos, or slides. Use rooms to split a big group, and Santa's tracker for the kids.",
  icon: "video",
};
const READY: Step = { title: "Ready?", body: "We'll open a new card with everything filled in for you. Change anything you like before you save.", icon: "sparkle" };

/** First-run walkthrough for hosts. Skippable; replay it from Account. */
export function HostTour({ initiallyOpen }: { initiallyOpen: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(initiallyOpen);
  const [journey, setJourney] = useState<Journey | null>(null);
  const [index, setIndex] = useState(0);
  const [, start] = useTransition();
  const dialog = useRef<HTMLDivElement>(null);
  // Never more than five steps: the choice, three short steps, then "On the day" (video) or "Ready?".
  const steps: Step[] = [
    { title: "What are you planning?", body: "Choose one and we'll show you around.", icon: "sparkle" },
    LOOK,
    GUESTS,
    LINKS,
    journey && VIDEO[journey] ? DAY : READY,
  ];
  const STEPS = steps;
  const step = steps[index];
  const last = index === steps.length - 1;
  const choosing = index === 0;
  const ends = ENDS[journey ?? "around"];

  useEffect(() => {
    if (!open) return;
    dialog.current?.focus();
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") finish();
      if (event.key === "ArrowRight") setIndex((i) => (i === 0 ? i : Math.min(i + 1, 4)));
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
        className="max-h-[94dvh] w-full max-w-md overflow-y-auto rounded-3xl bg-cream text-pine shadow-lift ring-1 ring-gold/50 outline-none motion-safe:animate-rise-in"
      >
        <div className={`relative flex items-center justify-center gap-3 bg-parchment ${choosing ? "h-24" : "h-40"}`}>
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
            <span className={`flex items-center justify-center rounded-3xl bg-pine text-gold-300 shadow-card ${choosing ? "h-14 w-14" : "h-20 w-20"}`}>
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
          {choosing && (
            <ul className="mt-3 space-y-2" data-testid="tour-journeys">
              {JOURNEYS.map((j) => (
                <li key={j.id}>
                  <button
                    type="button"
                    onClick={() => {
                      setJourney(j.id);
                      setIndex(1);
                    }}
                    className={`flex min-h-14 w-full items-start gap-3 rounded-2xl border-2 p-3 text-left transition ${journey === j.id ? "border-berry bg-white" : "border-line/60 bg-white/70 hover:border-pine/40"}`}
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-parchment text-berry">
                      <Icon name={j.icon} className="h-4.5 w-4.5" />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-pine">{j.title}</span>
                      <span className="block text-xs leading-snug text-muted">{j.promise}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {last && journey && TIP[journey] && <p className="mt-3 rounded-xl bg-gold/10 px-3 py-2 text-sm text-gold-900">{TIP[journey]}</p>}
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
              {choosing ? null : last ? (
                ends.map((e, i) => (
                  <button
                    key={e.start}
                    type="button"
                    onClick={() => finish(`/cards/new?start=${e.start}`)}
                    className={`btn btn-sm ${i === 0 ? "btn-primary" : "btn-outline"}`}
                  >
                    {e.label}
                  </button>
                ))
              ) : (
                <button type="button" onClick={() => setIndex(index + 1)} className="btn btn-sm btn-primary">
                  Next
                  <Icon name="arrowRight" className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>
          {choosing && (
            <button
              type="button"
              onClick={() => {
                setJourney("around");
                setIndex(1);
              }}
              className="mt-3 w-full text-center text-xs font-semibold text-muted hover:text-berry"
            >
              Just show me around
            </button>
          )}
          {last && (
            <button type="button" onClick={() => finish()} className="mt-3 w-full text-center text-xs font-semibold text-muted hover:text-berry">
              Not now
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
