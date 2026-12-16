"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Avatar } from "@/components/avatar";
import { Icon, type IconName } from "@/components/icons";
import { LogoMark } from "@/components/logo";
import { Snowfall } from "@/components/snowfall";
import { HighlightLayer } from "@/components/tour/highlight-layer";
import { SCREEN_BG, SCREENS } from "@/components/tour/screens";
import { useNarrator } from "@/components/tour/use-narrator";
import { BrandCard } from "@/components/tour/brand";
import { TourBackLink } from "@/components/tour/back-link";
import { ShareDemoButton, WALKTHROUGH } from "@/components/tour/share-demo";
import { useSignedIn } from "@/components/tour/use-signed-in";
import { savedTrack, TourMusic, TRACKS, type TrackId } from "@/components/tour/music";
import { featuredGuest } from "@/lib/tour/helpers";
import { captionHoldMs } from "@/lib/tour/caption";
import { tourBySlug } from "@/lib/tour/tours";
import {
  captionOf,
  narrationOf,
  resolve,
  triggerMatches,
  type TourAction,
  type TourData,
  type TourPart,
  type TourScreen,
  type TourStep,
} from "@/lib/tour/types";
import "./tour.css";

/** Height of the tour's own top bar (whose screen, where, controls). */
/** The bar is two rows: the controls (52) and, under them, the quiet "Just a walkthrough" badge (v6.17). */
const BAR_ROW = 52;
const BAR_PX = 74;
/** Pause between a screen settling and its line starting. */
const SPEAK_DELAY_MS = 400;

type Phase = "intro" | "running" | "done";

/** A transition on screen right now (see TourTransition in lib/tour/types.ts). */
type Trans =
  | {
      kind: "person";
      stage: "cover" | "caption" | "reveal";
      caption: string;
      who: { name: string; label: string };
      kicker?: string;
    }
  | {
      kind: "window";
      stage: "slide" | "settle";
      title: string;
      to: number;
      origin: string;
    };

function reduceMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/**
 * The guided tour engine. Reads a tour definition (lib/tour/tours/*.ts) and plays it.
 *
 * Screens render full width in the normal page, at the same breakpoints as the real
 * site. A slim bar on top says whose screen this is and where; a subtitle bar at the
 * bottom carries the line, the instruction and the controls.
 *
 * Narration: a line plays when its step opens and keeps playing while the visitor
 * scrolls, taps or explores. Only Back, Skip ahead, Start over, the sound switch and
 * the next step's line stop it.
 */
/** v6.24: a steady clock for the paused timers (read in event handlers, never while drawing). */
const monoNow = () => performance.now();

export function TourPlayer({ slug, part: partId = null, demoSlug, demoTitle, preset }: { slug: string; part?: string | null; demoSlug?: string; demoTitle?: string; /** v6.21: a full tour for one kind of party skips the opening question. */ preset?: Partial<TourData> }) {
  const found = tourBySlug(slug);
  if (!found) throw new Error(`Unknown tour: ${slug}`);
  const tour = found;
  // v6.11: a refresher (?part=) plays a slice of the main story, or its own steps.
  const part: TourPart | null = (partId && tour.parts?.find((p) => p.id === partId)) || null;
  const steps = partSteps(tour.steps, part);
  // v6.17: the public address of this demo (/tour/full or /tour/<refresher>), the signed-in hint for the ending.
  const publicSlug = demoSlug ?? partId ?? "full";
  const signedIn = useSignedIn();
  const share = { slug: publicSlug, title: demoTitle ?? (part ? part.title : tour.title) };

  const [phase, setPhase] = useState<Phase>("intro");
  const [index, setIndex] = useState(0);
  const [beat, setBeat] = useState(0);
  const [data, setData] = useState<TourData | null>(null);
  const [muted, setMuted] = useState(false);
  const [captionOn, setCaptionOn] = useState(false);
  const [screenKey, setScreenKey] = useState("0");
  const [run, setRun] = useState(0);
  const [arrivedOn, setArrivedOn] = useState(false);
  const [trans, setTrans] = useState<Trans | null>(null);
  const [coachH, setCoachH] = useState(140);
  // v6.13: the branded title card before the scene-setter, and the sparkle close at the end.
  const [brand, setBrand] = useState<null | "intro" | "outro">(null);
  const { speak, stop, pause: pauseVoice, resume: resumeVoice } = useNarrator(muted);
  // v6.11 background music (Web Audio), independent of the voice.
  const music = useRef<TourMusic | null>(null);
  const [track, setTrack] = useState<TrackId>("fireside");
  useEffect(() => () => music.current?.stop(), []);
  const introPending = useRef(true);
  function chooseTrack(t: TrackId) {
    setTrack(t);
    if (!music.current) music.current = new TourMusic();
    music.current.setTrack(t);
  }

  const live = useRef({ index, beat, phase });
  const dataRef = useRef<TourData | null>(null);
  /** v6.24: timers remember when they're due, so Pause can stop them and Play can carry on. */
  const timers = useRef<{ id: number; fn: () => void; due: number; left?: number }[]>([]);
  const pausedRef = useRef(false);
  const [userPaused, setUserPaused] = useState(false);
  const nonce = useRef(0);
  const coachRef = useRef<HTMLDivElement>(null);
  // The gift browser opens in a portal on <body>; it reads these to fit between the bars.
  useEffect(() => {
    const root = document.documentElement.style;
    root.setProperty("--yt-top", BAR_PX + "px");
    root.setProperty("--yt-coach", coachH + "px");
    return () => {
      root.removeProperty("--yt-top");
      root.removeProperty("--yt-coach");
    };
  }, [coachH]);

  useEffect(() => {
    live.current = { index, beat, phase };
  }, [index, beat, phase]);

  useEffect(
    () => () => timers.current.forEach((t) => window.clearTimeout(t.id)),
    [],
  );

  // Keep the page clear of the subtitle bar: its height pads the page and the scroll band.
  useEffect(() => {
    const el = coachRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() =>
      setCoachH(Math.ceil(el.getBoundingClientRect().height)),
    );
    ro.observe(el);
    return () => ro.disconnect();
  }, [phase]);

  function arm(t: { id: number; fn: () => void; due: number; left?: number }, ms: number) {
    t.due = monoNow() + ms;
    t.id = window.setTimeout(() => {
      timers.current = timers.current.filter((x) => x !== t);
      t.fn();
    }, ms);
  }

  function later(fn: () => void, ms: number) {
    const t: { id: number; fn: () => void; due: number; left?: number } = { id: 0, fn, due: 0 };
    timers.current.push(t);
    if (pausedRef.current) t.left = ms;
    else arm(t, ms);
  }

  function clearTimers() {
    timers.current.forEach((t) => window.clearTimeout(t.id));
    timers.current = [];
  }

  /** v6.24: Pause stops the voice, the caption cards and every timed step; Play carries on from there. */
  function pauseTour() {
    if (pausedRef.current) return;
    pausedRef.current = true;
    const now = monoNow();
    timers.current = timers.current.map((t) => {
      if (t.left !== undefined) return t;
      window.clearTimeout(t.id);
      return { ...t, left: Math.max(0, t.due - now) };
    });
    pauseVoice();
    setUserPaused(true);
  }
  function resumeTour() {
    if (!pausedRef.current) return;
    pausedRef.current = false;
    const list = timers.current;
    timers.current = [];
    for (const t of list) {
      if (t.left === undefined) {
        timers.current.push(t);
        continue;
      }
      const fresh: { id: number; fn: () => void; due: number; left?: number } = { id: 0, fn: t.fn, due: 0 };
      timers.current.push(fresh);
      arm(fresh, t.left);
    }
    resumeVoice();
    setUserPaused(false);
  }

  /** v6.12: the voice is speaking this step's line; a screen-driven advance waits for it. */
  const voice = useRef<{ step: TourStep | null; speaking: boolean }>({ step: null, speaking: false });
  const pendingAdvance = useRef<{ step: TourStep; next: number } | null>(null);
  // v6.24: the step the visitor reached with Back. It replays, but never moves on by itself (no auto or
  // screen-timer advance) until the visitor taps something on it, Continue, or Skip ahead.
  const backHold = useRef<number | null>(null);
  // v6.24: what the tour's data was when each step was first shown, so Back shows that step as it was
  // (for example the invitation before the reply, not after it).
  const shownWith = useRef<Map<number, TourData>>(new Map());
  const [heldBack, setHeldBack] = useState<number | null>(null);
  const holding = () => backHold.current !== null && backHold.current === live.current.index;

  function waitsForVoice(s: TourStep): boolean {
    if (s.waitForVoice !== undefined) return s.waitForVoice;
    return s.advanceOn.on === "event" && !s.prompt;
  }

  function say(s: TourStep, afterAction = false) {
    const d = dataRef.current;
    if (!d) return;
    // v6.23: this line waits for its action (see TourStep.narrateOn).
    if (s.narrateOn && !afterAction) return;
    setCaptionOn(true);
    if (s.music === "lift") music.current?.lift();
    if (!muted) music.current?.duck(true);
    voice.current = { step: s, speaking: true };
    void speak(narrationOf(s, d), s.audioSrc).then(() => {
      music.current?.duck(false);
      if (voice.current.step === s) voice.current = { step: s, speaking: false };
      const pending = pendingAdvance.current;
      if (pending && pending.step === s && live.current.phase === "running" && steps[live.current.index] === s && !holding()) {
        pendingAdvance.current = null;
        later(() => goTo(pending.next, "fwd"), 500);
        return;
      }
      // "auto" steps move on by themselves once the line ends.
      if (s.advanceOn.on !== "auto") return;
      const wait = s.advanceOn.afterMs ?? 600;
      later(() => {
        if (live.current.phase === "running" && steps[live.current.index] === s && !holding())
          goTo(live.current.index + 1, "fwd");
      }, wait);
    });
  }

  /** Show step `next` (or the epilogue past the end). */
  function commit(next: number, keepScreen: boolean) {
    voice.current = { step: null, speaking: false };
    setBeat(0);
    setCaptionOn(false);
    live.current = {
      index: next,
      beat: 0,
      phase: next >= steps.length ? "done" : "running",
    };
    if (next >= steps.length) {
      setPhase("done");
      setIndex(steps.length);
    } else {
      setPhase("running");
      setIndex(next);
    }
    if (!keepScreen) {
      nonce.current += 1;
      setScreenKey(`${next}-${nonce.current}`);
      window.scrollTo({ top: 0, behavior: "auto" });
    }
    setRun((n) => n + 1);
    setArrivedOn(true);
    later(() => setArrivedOn(false), 3200);
  }

  /** Steps for another path (`when`) are skipped, both ways. */
  function active(k: number): boolean {
    const st = steps[k];
    const d = dataRef.current;
    return !st || !st.when || !d || st.when(d);
  }

  function goTo(next: number, direction: "fwd" | "back") {
    // Moving on by hand also ends a pause.
    if (pausedRef.current) {
      pausedRef.current = false;
      setUserPaused(false);
    }
    stop();
    pendingAdvance.current = null;
    voice.current = { step: null, speaking: false };
    clearTimers();
    setTrans(null);
    setCaptionOn(false);
    let target = Math.max(0, next);
    backHold.current = null;
    if (direction === "fwd") {
      while (target < steps.length && !active(target)) target++;
      if (dataRef.current) shownWith.current.set(target, dataRef.current);
    } else {
      while (target > 0 && !active(target)) target--;
      // v6.24: never go back to a step this run skipped (like the party-kind question on /tour/online-party).
      if (!active(target)) target = firstActive();
      backHold.current = target;
      const was = shownWith.current.get(target);
      if (was) {
        dataRef.current = was;
        setData(was);
      }
    }
    setHeldBack(backHold.current);
    const s: TourStep | undefined = steps[target];
    const d = dataRef.current;
    // v6.11: every run opens with a scene-setter (the tour's or the refresher's intro).
    const opening = introPending.current && direction === "fwd" && target === firstActive();
    if (opening) introPending.current = false;
    const introCaption = opening && d ? (preset?.partyKind === "online" && !part ? d.hostName + " is planning an Online Party, a cookie night where everyone is together on screen." : resolve(part ? part.intro : (tour.intro ?? ""), d)) : "";
    const kind =
      introCaption ? "person" : direction === "fwd" && s && d ? (s.transition?.kind ?? "page") : "page";
    const quick = reduceMotion();

    if (kind === "person" && s && d && (introCaption || s.transition?.kind === "person")) {
      const guestSide = resolve(s.screen.side ?? "host", d) === "guest";
      const g = featuredGuest(d);
      const who = s.screen.person
        ? { name: s.screen.person, label: guestSide ? "A guest" : "The organizer" }
        : guestSide
          ? { name: g?.name ?? "Your guest", label: "Your guest" }
          : { name: d.hostName, label: "You, the organizer" };
      setTrans({
        kind: "person",
        stage: "cover",
        caption: introCaption || (s.transition?.kind === "person" ? resolve(s.transition.caption, d) : ""),
        who,
        kicker: introCaption ? (part ? part.kind : preset?.partyKind === "online" ? "An Online Party, everyone together on screen" : preset?.partyKind === "gathering" ? "A Gathering, in person, with drop-in by video or phone" : tour.kind) : undefined,
      });
      const cover = quick ? 150 : 550;
      // v6.24: long enough to read (300 ms a word plus 1.5 s, at least 3.5 s), with or without motion.
      const holdCaption = introCaption || (s.transition?.kind === "person" ? resolve(s.transition.caption, d) : "");
      const holdKicker = introCaption ? (part ? part.kind : preset?.partyKind === "online" ? "An Online Party, everyone together on screen" : preset?.partyKind === "gathering" ? "A Gathering, in person, with drop-in by video or phone" : tour.kind) : null;
      const hold = captionHoldMs(holdCaption, holdKicker);
      if (typeof window !== "undefined") (window as unknown as { __tourCaptionHold?: { caption: string; kicker: string | null; hold: number }[] }).__tourCaptionHold?.push({ caption: holdCaption, kicker: holdKicker ?? null, hold });
      const reveal = quick ? 150 : 650;
      later(() => {
        commit(target, false);
        setTrans((t) =>
          t && t.kind === "person" ? { ...t, stage: "caption" } : t,
        );
      }, cover);
      later(
        () =>
          setTrans((t) =>
            t && t.kind === "person" ? { ...t, stage: "reveal" } : t,
          ),
        cover + hold,
      );
      later(
        () => {
          setTrans(null);
          say(s);
        },
        cover + hold + reveal,
      );
      return;
    }

    if (kind === "window" && s && d && s.transition?.kind === "window") {
      const origin = `50% ${Math.round(window.scrollY + window.innerHeight / 2)}px`;
      setTrans({
        kind: "window",
        stage: "slide",
        title: resolve(s.transition.title, d),
        to: target,
        origin,
      });
      const slide = quick ? 120 : 950;
      later(() => {
        commit(target, false);
        setTrans((t) =>
          t && t.kind === "window" ? { ...t, stage: "settle" } : t,
        );
      }, slide);
      later(() => {
        setTrans(null);
        say(s);
      }, slide + 260);
      return;
    }

    const keep = direction === "fwd" && kind === "stay";
    commit(target, keep);
    if (s) later(() => say(s), SPEAK_DELAY_MS);
  }

  function act(action: TourAction) {
    const { index: i, beat: b, phase: p } = live.current;
    if (p !== "running") return;
    // v6.24: after Back, the visitor's own tap ends the hold; the screen's own events never move the tour on.
    if (holding() && action.on === "click") {
      backHold.current = null;
      setHeldBack(null);
    }
    const held = holding() && action.on === "event";
    const s = steps[i];
    const beats = s.beats ?? [];
    const nextBeat = beats.findIndex(
      (bt, j) => j + 1 > b && triggerMatches(bt.after, action),
    );
    if (nextBeat >= 0) {
      setBeat(nextBeat + 1);
      live.current = { ...live.current, beat: nextBeat + 1 };
    }
    // v6.23: the action this step's line was waiting for.
    if (s.narrateOn && voice.current.step !== s && triggerMatches(s.narrateOn, action)) {
      say(s, true);
      return;
    }
    if (!held && triggerMatches(s.advanceOn, action)) {
      // v6.12: a screen timer finishing the step waits for the line to end (never cuts the voice).
      // Before the line has started (transition still playing), it waits too.
      if (action.on === "event" && waitsForVoice(s) && !muted && (voice.current.step !== s || voice.current.speaking)) {
        pendingAdvance.current = { step: s, next: i + 1 };
        return;
      }
      goTo(i + 1, "fwd");
      return;
    }
    // Same page, later step (e.g. they clicked Create card before Next): skip ahead to it.
    for (
      let j = i + 1;
      !held && j < steps.length && steps[j].transition?.kind === "stay";
      j++
    ) {
      if (triggerMatches(steps[j].advanceOn, action)) {
        goTo(j + 1, "fwd");
        return;
      }
    }
  }

  function update(patch: Partial<TourData>) {
    const d = dataRef.current;
    if (!d) return;
    dataRef.current = { ...d, ...patch };
    setData(dataRef.current);
  }

  function freshData(): TourData {
    const base = tour.initialData(new Date());
    const d = part ? { ...base, ...part.data(base) } : base;
    return preset ? { ...d, ...preset } : d;
  }

  function firstActive(): number {
    let k = 0;
    while (k < steps.length && !active(k)) k++;
    return k;
  }

  function start(withSound: boolean) {
    setMuted(!withSound);
    // The first tap starts the music too (browsers allow sound only after one).
    chooseTrack(savedTrack());
    shownWith.current.clear();
    dataRef.current = freshData();
    setData(dataRef.current);
    introPending.current = true;
    setBrand("intro");
  }

  function restart() {
    if (pausedRef.current) {
      pausedRef.current = false;
      setUserPaused(false);
    }
    stop();
    clearTimers();
    shownWith.current.clear();
    dataRef.current = freshData();
    setData(dataRef.current);
    introPending.current = true;
    setBrand("intro");
  }

  /** The title card is over (or skipped): the scene-setter and the first step. */
  function afterBrand() {
    const was = brand;
    setBrand(null);
    if (was === "intro") goTo(0, "fwd");
  }

  // v6.15: the sparkle close starts once the last line has finished (it never cuts the voice), and always plays.
  useEffect(() => {
    if (phase !== "done") return;
    let tries = 0;
    const id = window.setInterval(() => {
      if (voice.current.speaking && tries++ < 40) return;
      window.clearInterval(id);
      setBrand("outro");
    }, 150);
    return () => window.clearInterval(id);
  }, [phase]);

  /** v6.11 chapters: jump to a chapter's first step, from the ready-made state a refresher there would use. */
  function jumpTo(stepId: string) {
    const k = steps.findIndex((st) => st.id === stepId);
    if (k < 0) return;
    const at = tour.parts?.find((p) => p.from === stepId && !p.steps);
    if (at && dataRef.current) {
      const base = tour.initialData(new Date());
      dataRef.current = { ...base, ...at.data(base) };
      setData(dataRef.current);
    }
    goTo(k, "back");
  }
  const chapters = steps
    .filter((st) => st.chapter)
    .map((st) => ({ id: st.id, title: st.chapter as string }))
    .filter((c, i, all) => all.findIndex((x) => x.title === c.title) === i);
  const chapterOf = (k: number) => {
    for (let j = Math.min(k, steps.length - 1); j >= 0; j--) if (steps[j].chapter) return steps[j].chapter as string;
    return null;
  };

  // Muting mid-line stops the voice right away.
  useEffect(() => {
    if (muted) {
      stop();
      music.current?.stopChime();
    }
  }, [muted, stop]);

  // Links inside screens never leave the tour (real components use real links).
  function onStageClick(e: React.MouseEvent) {
    const a = e.target instanceof Element ? e.target.closest("a[href]") : null;
    // A real way out of the tour (e.g. "Make your first card") is allowed to navigate.
    if (!a || a.hasAttribute("data-tour-exit")) return;
    e.preventDefault();
    if (!a.hasAttribute("data-tour")) e.stopPropagation();
  }

  const step: TourStep | null = phase === "running" ? steps[index] : null;
  const activeBeat = step && beat > 0 ? step.beats?.[beat - 1] : undefined;
  // "Step 9 of 17": counts only the steps on the path being played.
  // Before the fork is chosen, count the first path.
  const countData =
    data && !data.path ? { ...data, path: "link" as const } : data;
  const activeIdx = steps
    .map((_, k) => k)
    .filter((k) => !steps[k].when || !countData || steps[k].when!(countData));
  const stepNo = Math.max(1, activeIdx.filter((k) => k <= index).length);
  const stepCount = activeIdx.length;
  const highlight = activeBeat ? activeBeat.highlight : step?.highlight;
  // v6.23: once a narrateOn line is playing, the action is done, so its instruction goes away.
  const prompt = step?.narrateOn && captionOn
    ? undefined
    : activeBeat
      ? (activeBeat.prompt ?? step?.prompt)
      : step?.prompt;
  // v6.24: a step reached with Back waits for the visitor, so it offers a way on.
  const showBackContinue =
    phase === "running" && heldBack !== null && heldBack === index && !!step && step.advanceOn.on !== "continue" && step.advanceOn.on !== "choice";
  const screen: TourScreen | null =
    phase === "done"
      ? part
        ? (steps[steps.length - 1]?.screen ?? null)
        : (tour.epilogue ?? null)
      : (step?.screen ?? null);
  const arrived =
    step && data && step.arrivedVia
      ? resolve(step.arrivedVia, data)
      : phase === "done" && !part
        ? "You went back to your dashboard"
        : null;
  const busy = trans !== null;

  const renderScreen = (sc: TourScreen, inert = false) => {
    const Screen = SCREENS[sc.id];
    if (!Screen || !data) return null;
    return (
      <Screen
        data={data}
        update={inert ? () => {} : update}
        act={inert ? () => {} : act}
        beat={inert ? 0 : beat}
        props={sc.props ?? {}}
        restart={restart}
        settled={!inert && !busy}
      />
    );
  };

  if (phase === "intro") {
    return (
      <div className="relative flex min-h-[100dvh] flex-col overflow-hidden bg-pine-950 text-cream">
        <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(45,92,69,0.5),transparent_60%),radial-gradient(ellipse_at_bottom_right,rgba(122,31,31,0.28),transparent_55%)]" />
        {brand && <BrandCard key={brand} mode={brand} onDone={afterBrand} onReplay={restart} onChime={() => music.current?.sparkle(muted)} onChimeStop={() => music.current?.stopChime()} signedIn={signedIn} share={share} />}
        <header className="relative z-10 flex items-center justify-between gap-3 px-4 py-4 sm:px-6">
          <Link href="/" aria-label="YuleRSVP home">
            <LogoMark className="h-9 w-9" />
          </Link>
          <div className="flex items-center gap-2">
            <TourBackLink />
            <Link href="/tour" className="btn btn-sm btn-ghost-light">
              All tours
            </Link>
          </div>
        </header>
        <Intro
          title={part ? "Just show me how to " + part.title.charAt(0).toLowerCase() + part.title.slice(1) : preset && demoTitle ? demoTitle : tour.title}
          summary={part ? "This refresher shows " + part.kind.charAt(0).toLowerCase() + part.kind.slice(1) + ". " + (part.steps ? part.steps.length : steps.length) + " short steps." : preset?.partyKind === "online" ? "Everyone together on screen. Make the card, copy the join link, get ready with recipes, gift shopping and breakout rooms, and see who is joining. Nothing is sent." : preset?.partyKind === "gathering" ? "An in-person party, start to finish. Make the card, invite everyone, follow the replies, mark someone as coming, use the guest list filters, and see family drop in by video or phone. Nothing is sent." : tour.summary}
          length={part ? "About a minute" : tour.length}
          onStart={start}
          share={share}
        />
      </div>
    );
  }

  const side = data && screen?.side ? resolve(screen.side, data) : "host";
  const guest = data ? featuredGuest(data) : null;
  const windowTo = trans?.kind === "window" ? steps[trans.to] : null;

  return (
    <div
      className={`yt-root min-h-[100dvh] ${screen ? (SCREEN_BG[screen.id] ?? "bg-cream") : "bg-cream"}`}
      style={
        {
          "--yt-top": `${BAR_PX}px`,
          "--yt-coach": `${coachH}px`,
        } as CSSProperties
      }
    >
      {brand && <BrandCard key={brand} mode={brand} onDone={afterBrand} onReplay={restart} onChime={() => music.current?.sparkle(muted)} onChimeStop={() => music.current?.stopChime()} signedIn={signedIn} share={share} />}
      <TourBar
        side={side}
        name={
          screen?.person
            ? screen.person
            : side === "guest"
              ? (guest?.name ?? "Your guest")
              : (data?.hostName ?? "You")
        }
        place={screen?.place ?? null}
        canBack={!(phase === "running" && index <= Math.max(0, steps.findIndex((st) => !st.when || !data || st.when(data))))}
        muted={muted}
        onBack={() =>
          goTo(phase === "done" ? steps.length - 1 : index - 1, "back")
        }
        onRestart={restart}
        onMute={() => setMuted((m) => !m)}
        paused={userPaused}
        onPause={() => (pausedRef.current ? resumeTour() : pauseTour())}
        track={track}
        onTrack={chooseTrack}
        chapters={part ? [] : chapters}
        chapter={phase === "running" ? chapterOf(index) : null}
        onChapter={jumpTo}
      />

      {/* The page itself */}
      <div
        className={`yt-stage ${trans?.kind === "window" ? "yt-recede" : ""}`}
        style={{
          paddingTop: BAR_PX,
          paddingBottom: coachH + 24,
          transformOrigin: trans?.kind === "window" ? trans.origin : undefined,
        }}
        data-tour-stage=""
        onClickCapture={onStageClick}
      >
        {screen && (
          <div
            key={screenKey}
            className={
              trans?.kind === "window" && trans.stage === "slide"
                ? ""
                : "yt-page-in"
            }
          >
            {renderScreen(screen)}
          </div>
        )}
      </div>

      <HighlightLayer
        key={`${run}-${beat}`}
        highlight={highlight}
        focusKey={`${run}-${beat}`}
        band={{ top: BAR_PX, bottom: coachH }}
        paused={busy || userPaused}
      />

      {/* Same person, another window: it slides in over the old one */}
      {trans?.kind === "window" && windowTo && (
        <div
          className={`yt-window-wrap ${trans.stage === "settle" ? "yt-window-settle" : ""}`}
          style={{ top: BAR_PX }}
          data-tour-overlay=""
        >
          <div className="yt-window" data-testid="tour-window">
            <div className="flex h-9 shrink-0 items-center gap-2 border-b border-line/60 bg-[#ece6d8] px-3">
              <span className="flex gap-1.5" aria-hidden="true">
                <span className="h-3 w-3 rounded-full bg-[#e0605a]" />
                <span className="h-3 w-3 rounded-full bg-[#e5b94a]" />
                <span className="h-3 w-3 rounded-full bg-[#5fae5a]" />
              </span>
              <span className="mx-auto flex min-w-0 items-center gap-1.5 truncate rounded-md bg-white/70 px-3 py-0.5 text-xs font-medium text-pine/80">
                <Icon name="lock" className="h-3 w-3 shrink-0" />
                {trans.title}
              </span>
              <span className="w-12" aria-hidden="true" />
            </div>
            <div className="min-h-0 flex-1 overflow-hidden">
              {renderScreen(windowTo.screen, true)}
            </div>
          </div>
        </div>
      )}

      {/* Another person: fade to dark, a caption card, fade in */}
      {trans?.kind === "person" && (
        <div
          className={`yt-person yt-person-${trans.stage}`}
          data-testid="tour-person"
          role="status"
          aria-live="polite"
        >
          <div className="yt-person-card">
            <Avatar
              name={trans.who.name}
              className="mx-auto h-14 w-14 text-lg ring-2 ring-gold/50"
            />
            <p className="mt-3 text-[11px] font-semibold tracking-[0.24em] text-gold-300 uppercase">
              {trans.who.label}
            </p>
            {trans.kicker && (
              <p className="mt-1 text-xs text-cream/70" data-testid="tour-kicker">
                {trans.kicker}
              </p>
            )}
            <p className="mt-4 max-w-xl font-display text-3xl leading-snug text-cream italic sm:text-4xl">
              {trans.caption}
            </p>
            <span
              className="mx-auto mt-6 block h-px w-24 bg-gold/50"
              aria-hidden="true"
            />
          </div>
        </div>
      )}

      {/* Subtitle bar: the line, what to do, and Continue */}
      <div className="yt-coach-wrap" style={{ opacity: trans ? 0 : 1 }}>
        <div
          ref={coachRef}
          className="yt-coach"
          data-step={phase === "done" ? "done" : (step?.id ?? "")}
          data-busy={busy ? "1" : "0"}
          aria-label="Tour guide"
          role="region"
        >
          <div className="flex items-center justify-between gap-3">
            <p className="min-w-0 truncate text-[11px] font-semibold tracking-[0.18em] uppercase">
              {arrived && arrivedOn ? (
                <span
                  key={run}
                  className="yt-arrived inline-flex items-center gap-1.5 text-gold-300 normal-case tracking-normal text-xs"
                  data-testid="tour-arrived"
                >
                  <Icon
                    name="check"
                    className="h-3.5 w-3.5"
                    strokeWidth={2.6}
                  />
                  {arrived}
                </span>
              ) : (
                <span className="text-cream/60">
                  {phase === "done"
                    ? "Tour finished"
                    : `Step ${stepNo} of ${stepCount}`}
                  {step && chapterOf(index) && !part && (
                    <span className="text-gold-300/90"> · {chapterOf(index)}</span>
                  )}
                  {step && (
                    <span className="text-cream/90"> · {step.title}</span>
                  )}
                </span>
              )}
            </p>
            {/* v6.12: which fork you're on, kept visible even while "how you got here" shows. */}
            {step?.pathLabel && data && resolve(step.pathLabel, data) && (
              <span className="max-w-[45%] shrink-0 truncate rounded-full bg-gold-300/15 px-2 py-0.5 text-[10px] font-semibold tracking-[0.08em] text-gold-300 uppercase ring-1 ring-gold-300/30" data-testid="tour-path">
                <span className="hidden sm:inline">Your path: </span>
                {resolve(step.pathLabel, data)}
              </span>
            )}
            {step && index < steps.length - 1 && (
              <button
                type="button"
                onClick={() => {
                  // Skipping a fork takes its first path.
                  if (step.advanceOn.on === "choice")
                    update(step.advanceOn.options[0].set);
                  goTo(index + 1, "fwd");
                }}
                className="shrink-0 text-xs font-semibold text-cream/60 underline-offset-2 hover:text-cream hover:underline"
              >
                Skip ahead
              </button>
            )}
          </div>

          {phase === "done" && part ? (
            <div className="mt-2" data-testid="part-done">
              <p className="font-display text-xl leading-snug text-cream sm:text-2xl">
                That&apos;s how to {part.title.charAt(0).toLowerCase() + part.title.slice(1)}.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {!signedIn && (
                  <Link href="/login?mode=signup" className="btn btn-gold btn-sm" data-testid="done-free-card" data-tour-exit="">
                    Make your free card
                    <Icon name="arrowRight" className="h-3.5 w-3.5" />
                  </Link>
                )}
                <Link href="/tour/full" className={"btn btn-sm " + (signedIn ? "btn-gold" : "btn-outline-light")} data-testid="watch-whole" data-tour-exit="">
                  Watch the whole walkthrough
                  {signedIn && <Icon name="arrowRight" className="h-3.5 w-3.5" />}
                </Link>
                <Link href="/tour#refreshers" className="btn btn-sm btn-outline-light" data-testid="back-to-list" data-tour-exit="">
                  Back to the list
                </Link>
                <button type="button" onClick={restart} className="btn btn-sm btn-ghost-light">
                  Watch again
                </button>
                <ShareDemoButton slug={share.slug} title={share.title} testId="done-share" />
              </div>
            </div>
          ) : phase === "done" ? (
            <div className="mt-2">
              <p className="font-display text-xl leading-snug text-cream sm:text-2xl">
                That&apos;s the whole party, start to finish.
              </p>
              <p className="mt-1 text-sm text-cream/70">
                That&apos;s exactly how it works for real. Nothing here was sent
                to anyone.
              </p>
              {tour.parts && tour.parts.length > 0 && (
                <div className="mt-3" data-testid="want-to-see">
                  <p className="text-xs font-semibold tracking-[0.18em] text-gold-300 uppercase">Want to see…</p>
                  <ul className="mt-1.5 flex flex-wrap gap-1.5">
                    {tour.parts.map((p) => (
                      <li key={p.id}>
                        <a href={`/tour/${p.id}`} data-tour-exit="" className="inline-flex rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-cream ring-1 ring-white/15 hover:bg-white/20">
                          {p.title}
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                {signedIn ? (
                  <Link href="/login" className="btn btn-gold btn-sm">
                    Try it for real
                    <Icon name="arrowRight" className="h-3.5 w-3.5" />
                  </Link>
                ) : (
                  <Link href="/login?mode=signup" className="btn btn-gold btn-sm" data-testid="done-free-card" data-tour-exit="">
                    Make your free card
                    <Icon name="arrowRight" className="h-3.5 w-3.5" />
                  </Link>
                )}
                <button
                  type="button"
                  onClick={restart}
                  className="btn btn-sm btn-outline-light"
                >
                  Watch again
                </button>
                <Link href="/tour" className="btn btn-sm btn-ghost-light">
                  All tours
                </Link>
                <ShareDemoButton slug={share.slug} title={share.title} testId="done-share" />
              </div>
            </div>
          ) : (
            <>
              <div
                aria-live="polite"
                className="mt-1.5 flex min-h-[1.6rem] items-start gap-2"
              >
                {step && data && captionOn && (
                  <>
                    <p
                      className="min-w-0 flex-1 text-[15px] leading-snug text-cream sm:text-lg"
                      data-testid="tour-caption"
                    >
                      {captionOf(step, data)}
                    </p>
                    {!muted && (
                      <button
                        type="button"
                        onClick={() => say(step)}
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-cream/70 ring-1 ring-white/15 hover:bg-white/10 hover:text-cream"
                        aria-label="Hear that again"
                        title="Hear that again"
                      >
                        <Icon name="volume" className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </>
                )}
              </div>
              {step?.advanceOn.on === "choice" && (
                <div
                  className="mt-2.5 flex flex-wrap gap-2"
                  role="group"
                  aria-label="Choose a path"
                  data-testid="tour-choices"
                >
                  {step.advanceOn.options.map((o, oi) => (
                    <button
                      key={oi}
                      type="button"
                      onClick={() => {
                        update(o.set);
                        goTo(index + 1, "fwd");
                      }}
                      className="btn btn-gold btn-sm h-auto flex-col items-start gap-0.5 py-2 text-left"
                      data-testid="tour-choice"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        {o.icon && (
                          <Icon
                            name={o.icon as IconName}
                            className="h-3.5 w-3.5"
                          />
                        )}
                        {data ? resolve(o.label, data) : ""}
                      </span>
                      {o.detail && data && <span className="hidden text-[11px] font-normal leading-snug opacity-80 sm:block">{resolve(o.detail, data)}</span>}
                    </button>
                  ))}
                </div>
              )}
              {(prompt || step?.advanceOn.on === "continue" || showBackContinue) && (
                <div className="mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
                  {prompt ? (
                    <p
                      className="flex min-w-0 items-center gap-2 text-sm font-semibold text-gold-300"
                      data-testid="tour-prompt"
                    >
                      <Icon name="hand" className="h-4 w-4 shrink-0" />
                      {prompt}
                    </p>
                  ) : (
                    <span />
                  )}
                  {showBackContinue && (
                    <button
                      type="button"
                      onClick={() => goTo(index + 1, "fwd")}
                      className="btn btn-gold btn-sm"
                      data-testid="tour-back-continue"
                    >
                      Continue the walkthrough
                      <Icon name="arrowRight" className="h-3.5 w-3.5" />
                    </button>
                  )}
                  {step?.advanceOn.on === "continue" && (
                    <button
                      type="button"
                      onClick={() => goTo(index + 1, "fwd")}
                      className="btn btn-gold btn-sm"
                      data-testid="tour-continue"
                    >
                      {step.advanceOn.label ?? "Continue"}
                      <Icon name="arrowRight" className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/** The slim bar on top: whose screen this is, where we are, and the controls. */
function TourBar({
  side,
  name,
  place,
  canBack,
  muted,
  onBack,
  onRestart,
  onMute,
  paused,
  onPause,
  track,
  onTrack,
  chapters,
  chapter,
  onChapter,
}: {
  track: TrackId;
  onTrack: (t: TrackId) => void;
  chapters: { id: string; title: string }[];
  chapter: string | null;
  onChapter: (stepId: string) => void;
  side: "host" | "guest";
  name: string;
  place: string | null;
  canBack: boolean;
  muted: boolean;
  onBack: () => void;
  onRestart: () => void;
  onMute: () => void;
  paused: boolean;
  onPause: () => void;
}) {
  const guest = side === "guest";
  return (
    <header className="yt-bar" style={{ height: BAR_PX }}>
      <div className="yt-bar-row" style={{ height: BAR_ROW }}>
      <Link href="/tour" aria-label="All tours" className="shrink-0">
        <LogoMark className="h-8 w-8" />
      </Link>
      <span
        className={`flex min-w-0 items-center gap-2 rounded-full py-1 pr-3 pl-1 text-xs font-semibold ${guest ? "bg-frost/90 text-cream" : "bg-white/10 text-cream ring-1 ring-white/15"}`}
        data-testid="tour-side"
      >
        <Avatar name={name} className="h-6 w-6 text-[10px]" />
        <span className="truncate">
          {guest ? name : "You"}
          <span className="hidden font-normal opacity-80 sm:inline">
            {guest ? " · your guest" : " · the organizer"}
          </span>
        </span>
      </span>
      {place && (
        <span
          className="hidden min-w-0 items-center gap-1.5 truncate rounded-full bg-black/25 px-3 py-1 text-xs text-cream/75 md:inline-flex"
          data-testid="tour-place"
        >
          <Icon
            name={place === "mail" ? "mail" : "lock"}
            className="h-3 w-3 shrink-0"
          />
          {place === "mail" ? "Mail · Inbox" : place}
        </span>
      )}
      <div className="ml-auto flex shrink-0 items-center gap-0.5">
        {chapters.length > 0 && (
          <label className="hidden items-center sm:flex">
            <span className="sr-only">Chapter</span>
            <select
              value={chapters.find((c) => c.title === chapter)?.id ?? ""}
              onChange={(e) => e.target.value && onChapter(e.target.value)}
              className="max-w-[10rem] truncate rounded-full bg-white/10 px-2.5 py-1 text-xs text-cream ring-1 ring-white/15 [&>option]:text-pine"
              data-testid="tour-chapters"
            >
              <option value="">Chapters</option>
              {chapters.map((c, i) => (
                <option key={c.id} value={c.id}>
                  {i + 1}. {c.title}
                </option>
              ))}
            </select>
          </label>
        )}
        <label className="flex items-center">
          <span className="sr-only">Music</span>
          <select
            value={track}
            onChange={(e) => onTrack(e.target.value as TrackId)}
            className="max-w-[7.5rem] truncate rounded-full bg-white/10 px-2.5 py-1 text-xs text-cream ring-1 ring-white/15 [&>option]:text-pine"
            data-testid="tour-music"
            aria-label="Background music"
          >
            {TRACKS.map((t) => (
              <option key={t.id} value={t.id}>
                {t.id === "off" ? t.label : "♪ " + t.label}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          onClick={onBack}
          disabled={!canBack}
          className="btn btn-sm btn-ghost-light px-2.5 disabled:opacity-30"
          aria-label="Back one step"
        >
          <Icon name="arrowRight" className="h-3.5 w-3.5 rotate-180" />
          <span className="hidden lg:inline">Back</span>
        </button>
        <button
          type="button"
          onClick={onPause}
          className="btn btn-sm btn-ghost-light px-2.5"
          aria-pressed={paused}
          aria-label={paused ? "Play the tour" : "Pause the tour"}
          data-testid="tour-pause"
        >
          <span aria-hidden="true" className="text-[13px] leading-none">{paused ? "▶" : "❚❚"}</span>
          <span className="hidden lg:inline">{paused ? "Play" : "Pause"}</span>
        </button>
        <button
          type="button"
          onClick={onRestart}
          className="btn btn-sm btn-ghost-light px-2.5"
          aria-label="Start over"
        >
          <Icon name="refresh" className="h-3.5 w-3.5" />
          <span className="hidden lg:inline">Start over</span>
        </button>
        <button
          type="button"
          onClick={onMute}
          className="btn btn-sm btn-ghost-light px-2.5"
          aria-pressed={muted}
          aria-label={muted ? "Turn sound on" : "Turn sound off"}
        >
          <Icon name={muted ? "micOff" : "volume"} className="h-3.5 w-3.5" />
          <span className="hidden lg:inline">
            {muted ? "Sound off" : "Sound on"}
          </span>
        </button>
        <TourBackLink className="btn btn-sm btn-outline-light ml-1 whitespace-normal px-2 py-0.5 text-center text-[11px] leading-tight max-w-[5.6rem] sm:max-w-none sm:whitespace-nowrap sm:px-2.5 sm:text-xs" />
      </div>
      </div>
      <p className="yt-badge" data-testid="walkthrough-badge">
        <span aria-hidden="true">✦</span> {WALKTHROUGH.badge}
      </p>
    </header>
  );
}

function Intro({
  title,
  summary,
  length,
  onStart,
  share,
}: {
  title: string;
  summary: string;
  length: string;
  onStart: (sound: boolean) => void;
  share: { slug: string; title: string };
}) {
  return (
    <main className="relative flex flex-1 items-center justify-center px-4 pb-16">
      <Snowfall count={30} />
      <div className="relative w-full max-w-lg text-center motion-safe:animate-rise-in">
        <p className="inline-flex items-center gap-2 rounded-full border border-gold/30 bg-white/5 px-3 py-1 text-xs font-semibold tracking-wide text-gold-300">
          <Icon name="play" className="h-3 w-3" />
          A little walkthrough · {length}
        </p>
        <h1 className="mt-5 font-display text-4xl leading-tight font-semibold tracking-tight sm:text-5xl">
          {title}
        </h1>
        <p className="mx-auto mt-4 max-w-md text-base leading-relaxed text-cream/75 sm:text-lg">
          {summary}
        </p>
        <p className="mx-auto mt-5 max-w-md rounded-2xl bg-white/[0.07] px-4 py-3 font-display text-lg leading-snug text-gold-300 ring-1 ring-gold/25" data-testid="walkthrough-opener">
          {WALKTHROUGH.opener}
        </p>
        <div className="mt-8 flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={() => onStart(true)}
            className="btn btn-lg btn-gold"
            data-testid="tour-start"
            autoFocus
          >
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
        <div className="mt-6 flex justify-center">
          <ShareDemoButton slug={share.slug} title={share.title} testId="intro-share" />
        </div>
        <p className="mt-6 text-xs text-cream/50">
          Every line is also shown on screen. You can use your own details;
          nothing is sent or saved.
        </p>
      </div>
    </main>
  );
}

/** v6.11 the steps a refresher plays: its own, or the main story's from..to. */
function partSteps(all: TourStep[], part: TourPart | null): TourStep[] {
  if (!part) return all;
  if (part.steps) return part.steps;
  const a = Math.max(0, all.findIndex((s) => s.id === part.from));
  const bRaw = all.findIndex((s) => s.id === part.to);
  const b = bRaw < 0 ? all.length - 1 : bRaw;
  return all.slice(a, b + 1);
}
