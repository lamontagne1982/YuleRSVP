"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { Logo, LogoMark } from "@/components/logo";
import { Snowfall } from "@/components/snowfall";
import { DeviceFrame } from "@/components/tour/device-frame";
import { SCREENS } from "@/components/tour/screens";
import { useNarrator } from "@/components/tour/use-narrator";
import { tourBySlug } from "@/lib/tour/tours";
import { captionOf, triggerMatches, type TourAction, type TourData, type TourScreen, type TourStep } from "@/lib/tour/types";
import "./tour.css";

/** Pause between a screen appearing and its line starting, so the slide-in finishes first. */
const SPEAK_DELAY_MS = 450;

type Phase = "intro" | "running" | "done";

function arrivedLabel(step: TourStep, data: TourData): string | null {
  if (!step.arrivedVia) return null;
  return typeof step.arrivedVia === "function" ? step.arrivedVia(data) : step.arrivedVia;
}

/**
 * The guided tour engine. Reads a tour definition (lib/tour/tours/*.ts) and plays it:
 * renders each step's mock screen, rings the control to use, shows the prompt and
 * caption, and speaks the line only after the visitor finishes the previous action.
 */
export function TourPlayer({ slug }: { slug: string }) {
  const found = tourBySlug(slug);
  if (!found) throw new Error(`Unknown tour: ${slug}`);
  const tour = found;
  const steps = tour.steps;

  const [phase, setPhase] = useState<Phase>("intro");
  const [index, setIndex] = useState(0);
  const [beat, setBeat] = useState(0);
  const [data, setData] = useState<TourData | null>(null);
  const [muted, setMuted] = useState(false);
  const [dir, setDir] = useState<"fwd" | "back">("fwd");
  const [captionOn, setCaptionOn] = useState(false);
  const [run, setRun] = useState(0); // bumps on every step entry, so the same step can replay
  const [arrivedDone, setArrivedDone] = useState(false); // the "You clicked ..." label has faded (phones then fold its row away)
  const { speak, stop } = useNarrator(muted);

  const step: TourStep | null = phase === "running" ? steps[index] : null;
  const live = useRef({ index, beat, phase });
  useEffect(() => {
    live.current = { index, beat, phase };
  }, [index, beat, phase]);

  function goTo(next: number, direction: "fwd" | "back") {
    stop();
    setDir(direction);
    setBeat(0);
    setCaptionOn(false);
    setArrivedDone(false);
    if (next >= steps.length) {
      setPhase("done");
      setIndex(steps.length);
    } else {
      setPhase("running");
      setIndex(Math.max(0, next));
    }
    setRun((n) => n + 1);
  }

  function say(s: TourStep) {
    setCaptionOn(true);
    void speak(s.narration, s.audioSrc).then(() => {
      // "auto" steps move on by themselves once the line ends.
      if (s.advanceOn.on !== "auto") return;
      const wait = s.advanceOn.afterMs ?? 600;
      window.setTimeout(() => {
        if (live.current.phase === "running" && steps[live.current.index] === s) goTo(live.current.index + 1, "fwd");
      }, wait);
    });
  }

  // Speak a step's line when it opens (unless it waits for an action first).
  useEffect(() => {
    if (phase !== "running") return;
    const s = steps[index];
    if (s.narrateOn && s.narrateOn.on !== "auto") return;
    const id = window.setTimeout(() => say(s), SPEAK_DELAY_MS + (s.narrateOn?.on === "auto" ? (s.narrateOn.afterMs ?? 0) : 0));
    return () => window.clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run]);

  function act(action: TourAction) {
    const { index: i, beat: b, phase: p } = live.current;
    if (p !== "running") return;
    const s = steps[i];
    if (triggerMatches(s.narrateOn, action)) say(s);
    const beats = s.beats ?? [];
    const nextBeat = beats.findIndex((bt, j) => j + 1 > b && triggerMatches(bt.after, action));
    if (nextBeat >= 0) {
      setBeat(nextBeat + 1);
      live.current = { ...live.current, beat: nextBeat + 1 };
    }
    if (triggerMatches(s.advanceOn, action)) goTo(i + 1, "fwd");
  }

  function update(patch: Partial<TourData>) {
    setData((d) => (d ? { ...d, ...patch } : d));
  }

  function start(withSound: boolean) {
    setMuted(!withSound);
    setData(tour.initialData(new Date()));
    goTo(0, "fwd");
  }

  function restart() {
    setData(tour.initialData(new Date()));
    goTo(0, "back");
  }

  // Muting mid-line stops the voice right away.
  useEffect(() => {
    if (muted) stop();
  }, [muted, stop]);

  // Never talk over the visitor: any tap or key press on the screen stops the voice.
  const hush = () => stop();

  const activeBeat = step && beat > 0 ? step.beats?.[beat - 1] : undefined;
  const highlight = activeBeat?.highlight ?? step?.highlight;
  const prompt = activeBeat ? (activeBeat.prompt ?? step?.prompt) : step?.prompt;
  const focusKey = `${run}-${beat}`;
  const arrived = step && data ? arrivedLabel(step, data) : phase === "done" ? "You went back to your dashboard" : null;

  const renderScreen = (screen: TourScreen) => {
    const Screen = SCREENS[screen.id];
    if (!Screen || !data) return null;
    return <Screen data={data} update={update} act={act} beat={beat} props={screen.props ?? {}} restart={restart} />;
  };

  const screens: TourScreen[] =
    phase === "done" && tour.epilogue ? [tour.epilogue] : step ? [step.screen, ...(step.guestScreen ? [step.guestScreen] : [])] : [];
  const split = screens.length > 1;
  const sideOf = (s: TourScreen) => s.side ?? "host";

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-pine-950 text-cream">
      <div className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top,rgba(45,92,69,0.5),transparent_60%),radial-gradient(ellipse_at_bottom_right,rgba(122,31,31,0.28),transparent_55%)]" />

      {/* Top bar: logo, progress, controls */}
      <header className="relative z-10 flex shrink-0 items-center gap-3 px-3 py-2.5 sm:px-6 sm:py-3">
        <Link href="/" aria-label="YuleRSVP home" className="shrink-0">
          <span className="hidden sm:inline">
            <Logo tone="light" size="sm" />
          </span>
          <LogoMark className="h-8 w-8 sm:hidden" />
        </Link>
        {phase !== "intro" && (
          <ol
            aria-label={phase === "done" ? "Tour finished" : `Step ${index + 1} of ${steps.length}`}
            className="mx-auto flex items-center gap-1.5"
          >
            {steps.map((s, i) => (
              <li
                key={s.id}
                aria-hidden="true"
                className={`h-1.5 rounded-full transition-all duration-300 ${i === index && phase === "running" ? "w-6 bg-gold" : i < index || phase === "done" ? "w-1.5 bg-gold/70" : "w-1.5 bg-white/20"}`}
              />
            ))}
          </ol>
        )}
        {phase === "intro" ? (
          <Link href="/tour" className="btn btn-sm btn-ghost-light ml-auto">
            All tours
          </Link>
        ) : (
          <div className="flex shrink-0 items-center gap-0.5 sm:gap-1">
            <button
              type="button"
              onClick={() => goTo(index - 1, "back")}
              disabled={index === 0 && phase === "running"}
              className="btn btn-sm btn-ghost-light px-2.5 disabled:opacity-30"
              aria-label="Back one step"
            >
              <Icon name="arrowRight" className="h-3.5 w-3.5 rotate-180" />
              <span className="hidden md:inline">Back</span>
            </button>
            <button type="button" onClick={restart} className="btn btn-sm btn-ghost-light px-2.5" aria-label="Start over">
              <Icon name="refresh" className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Start over</span>
            </button>
            <button
              type="button"
              onClick={() => setMuted((m) => !m)}
              className="btn btn-sm btn-ghost-light px-2.5"
              aria-pressed={muted}
              aria-label={muted ? "Turn sound on" : "Turn sound off"}
            >
              <Icon name={muted ? "micOff" : "volume"} className="h-3.5 w-3.5" />
              <span className="hidden md:inline">{muted ? "Sound off" : "Sound on"}</span>
            </button>
          </div>
        )}
      </header>

      {phase === "intro" ? (
        <Intro title={tour.title} summary={tour.summary} length={tour.length} onStart={start} />
      ) : (
        <div className="relative z-0 flex min-h-0 flex-1 flex-col gap-3 px-3 pb-3 sm:px-6 sm:pb-6 lg:grid lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
          {/* Coach: what to do, and what the narrator said */}
          <aside aria-label="Tour guide" className="order-first shrink-0 lg:order-last lg:self-start">
            <div className="rounded-2xl bg-cream px-3.5 py-3 text-pine shadow-lift ring-1 ring-gold/30 sm:p-4 lg:p-5">
              <div className="flex items-baseline justify-between gap-2">
                <p className="min-w-0 text-[11px] font-semibold tracking-[0.2em] text-berry uppercase">
                  {phase === "done" ? "Tour finished" : `Step ${index + 1} of ${steps.length}`}
                </p>
                {step && phase === "running" && index < steps.length - 1 && (
                  <button
                    type="button"
                    onClick={() => goTo(index + 1, "fwd")}
                    className="text-[11px] font-semibold text-muted underline-offset-2 hover:text-berry hover:underline"
                  >
                    Skip ahead
                  </button>
                )}
              </div>
              <h1 className="mt-0.5 font-display text-lg leading-tight font-semibold sm:text-xl lg:mt-1 lg:text-2xl">
                {phase === "done" ? "Your new card is on your dashboard" : step?.title}
              </h1>

              {prompt && (
                <p
                  className="mt-2 flex items-start gap-2 rounded-xl bg-gold/15 px-3 py-1.5 text-[13px] font-semibold text-pine ring-1 ring-gold/40 sm:text-sm lg:mt-2.5 lg:py-2"
                  data-testid="tour-prompt"
                >
                  <Icon name="hand" className="mt-0.5 h-4 w-4 shrink-0 text-gold-900" />
                  {prompt}
                </p>
              )}

              <div aria-live="polite" className={step && captionOn ? "" : "sr-only"}>
                {step && captionOn && (
                  <div className="mt-2 flex items-start gap-2 lg:mt-2.5">
                    <p className="min-w-0 flex-1 text-sm leading-snug text-pine/85 sm:text-[15px] lg:text-base" data-testid="tour-caption">
                      {captionOf(step)}
                    </p>
                    {!muted && (
                      <button
                        type="button"
                        onClick={() => say(step)}
                        className="icon-btn h-7 w-7 border-line/60"
                        aria-label="Hear that again"
                        title="Hear that again"
                      >
                        <Icon name="volume" className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>

              {step?.advanceOn.on === "continue" && (
                <button
                  type="button"
                  onClick={() => goTo(index + 1, "fwd")}
                  className="btn btn-primary mt-2.5 w-full lg:mt-3"
                  data-testid="tour-continue"
                >
                  {step.advanceOn.label ?? "Continue"}
                  <Icon name="arrowRight" className="h-4 w-4" />
                </button>
              )}

              {phase === "done" && (
                <div className="mt-3 grid gap-2">
                  <p className="text-sm text-muted">That&apos;s exactly how it works for real. Nothing here was sent to anyone.</p>
                  <Link href="/login" className="btn btn-primary w-full">
                    Try it for real
                    <Icon name="arrowRight" className="h-4 w-4" />
                  </Link>
                  <div className="flex gap-2">
                    <button type="button" onClick={restart} className="btn btn-outline flex-1">
                      Watch again
                    </button>
                    <Link href="/tour" className="btn btn-outline flex-1">
                      All tours
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </aside>

          {/* Stage */}
          <section className="flex min-h-0 flex-1 flex-col" aria-label="Tour screen" onPointerDownCapture={hush} onKeyDownCapture={hush}>
            <div className={`grid min-h-0 flex-1 gap-3 ${split ? "grid-rows-2 lg:grid-cols-2 lg:grid-rows-1 lg:gap-5" : "grid-rows-1"}`}>
              {screens.map((screen, i) => (
                <div key={`${run}-${i}`} className="yt-enter flex min-h-0 flex-col" data-dir={dir}>
                  <div
                    className={`flex flex-wrap items-center gap-2 overflow-hidden transition-[height,margin] duration-300 sm:mb-2 sm:h-auto sm:min-h-7 sm:overflow-visible ${
                      arrivedDone && sideOf(screen) !== "guest" ? "mb-0 h-0" : "mb-2 h-7"
                    }`}
                  >
                    <span
                      className={`items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold tracking-wide ${
                        sideOf(screen) === "guest"
                          ? "inline-flex bg-frost text-cream"
                          : "hidden bg-white/10 text-cream ring-1 ring-white/15 sm:inline-flex"
                      }`}
                      data-testid="tour-side"
                    >
                      <Icon name={sideOf(screen) === "guest" ? "envelope" : "eye"} className="h-3.5 w-3.5" />
                      <span className={sideOf(screen) === "guest" ? "" : "sr-only sm:not-sr-only"}>
                        {sideOf(screen) === "guest" ? "What your guest sees" : "What you see"}
                      </span>
                    </span>
                    {i === 0 && arrived && (
                      <span
                        key={run}
                        onAnimationEnd={() => setArrivedDone(true)}
                        className="yt-arrived inline-flex items-center gap-1.5 rounded-full bg-gold/20 px-2.5 py-1 text-[11px] font-semibold text-gold-300 ring-1 ring-gold/30"
                        data-testid="tour-arrived"
                      >
                        <Icon name="check" className="h-3 w-3" strokeWidth={2.6} />
                        {arrived}
                      </span>
                    )}
                  </div>
                  <div className="min-h-0 flex-1">
                    <DeviceFrame screen={screen} highlight={highlight} focusKey={focusKey}>
                      {renderScreen(screen)}
                    </DeviceFrame>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}

function Intro({ title, summary, length, onStart }: { title: string; summary: string; length: string; onStart: (sound: boolean) => void }) {
  return (
    <main className="relative flex min-h-0 flex-1 items-center justify-center overflow-y-auto px-4 pb-10">
      <Snowfall count={30} />
      <div className="relative w-full max-w-lg text-center motion-safe:animate-rise-in">
        <p className="inline-flex items-center gap-2 rounded-full border border-gold/30 bg-white/5 px-3 py-1 text-xs font-semibold tracking-wide text-gold-300">
          <Icon name="play" className="h-3 w-3" />
          Guided tour · {length}
        </p>
        <h1 className="mt-5 font-display text-4xl leading-tight font-semibold tracking-tight sm:text-5xl">{title}</h1>
        <p className="mx-auto mt-4 max-w-md text-base leading-relaxed text-cream/75 sm:text-lg">{summary}</p>
        <div className="mt-8 flex flex-col items-center gap-3">
          <button type="button" onClick={() => onStart(true)} className="btn btn-lg btn-gold" data-testid="tour-start" autoFocus>
            <Icon name="volume" className="h-4 w-4" />
            Start the tour (sound on)
          </button>
          <button
            type="button"
            onClick={() => onStart(false)}
            className="text-sm font-semibold text-cream/70 underline-offset-4 hover:text-cream hover:underline"
          >
            Start without sound
          </button>
        </div>
        <p className="mt-8 text-xs text-cream/50">
          Every line is also shown on screen. You can use your own details; nothing is sent or saved.
        </p>
      </div>
    </main>
  );
}
