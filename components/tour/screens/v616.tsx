"use client";

import { useEffect, useRef, useState } from "react";
import { CardArt } from "@/components/card-art";
import { Icon } from "@/components/icons";
import { RoomOpensControl } from "@/components/room-opens-control";
import { TourHostShell } from "@/components/tour/screens/parts";
import { useLater, useToast } from "@/components/tour/screens/v611";
import type { ScreenProps } from "@/components/tour/screens/screen-props";
import { GrabBagFinder } from "@/app/invite/[token]/grab-bag-finder";
import { MAX_PICKS, PRESET_MOMENTS, effectiveOpens, joinAroundLine, momentTimeLabel, momentsFor, momentWindowWarning, type Moment } from "@/lib/moments";
import { timeZoneCity } from "@/lib/party-time";
import { browserZone, featuredGuest } from "@/lib/tour/helpers";
import { clockLabel, demoMoments, demoRoomOpens, demoStart, demoTimes } from "@/lib/tour/moments616";
import { AMAZON_DISCLOSURE_LINE } from "@/lib/amazon";
import { AmazonDisclosureLine } from "@/components/amazon-product-card";
import { clockMinutes } from "@/lib/moments";
import { Avatar } from "@/components/avatar";
import { InviteFrame } from "@/components/tour/screens/v611";
import { WelcomeLine } from "@/components/welcome-line";
import { welcomeLine } from "@/lib/welcome";
import { JOIN_SENTENCE } from "@/lib/joining";
import { DROP_IN_NOTE } from "@/lib/invite-types";
import { WhenText } from "@/components/when-text";

/*
 * v6.16 demo screens:
 * - MomentTimesScreen: the host's card page, "Moments people can drop in for" (components/moments-host-panel.tsx):
 *   a time for each part with About / At, and when the room opens (the real RoomOpensControl).
 * - MomentPicksScreen: Uncle Joe's invitation: the parts in time order, "Gift exchange, about 7:30 PM", and
 *   "Join around 7:25 PM for the gift exchange." (the real moment helpers).
 * - GrabBagScreen / AmazonResultsScreen: the grab bag gift finder (the real GrabBagFinder) and an example results page.
 */

const hhmmOf = (mins: number) => String(Math.floor((((mins % 1440) + 1440) % 1440) / 60)).padStart(2, "0") + ":" + String((((mins % 1440) + 1440) % 1440) % 60).padStart(2, "0");

/* ------------------------------------------------------------------ host */

export function MomentTimesScreen({ data, update, act, props }: ScreenProps) {
  const start = demoStart(data.time);
  const times = demoTimes(data.time);
  const preset = (props.preset as string) ?? "";
  const [jumped, setJumped] = useState(preset === "done");
  const [giftAt, setGiftAt] = useState<string>(preset === "done" ? times.gifts : "");
  const [approx, setApprox] = useState(true);
  const [opens, setOpens] = useState<{ lead: number; anchor: string | null }>({ lead: 30, anchor: preset === "done" ? "gifts" : null });
  const [saved, setSaved] = useState(false);
  const later = useLater();
  const { say, node } = useToast();
  const panel = useRef<HTMLElement>(null);
  const moments: Moment[] = demoMoments(data.time, false).map((m) => (m.key === "gifts" ? { ...m, at: giftAt || null, approx } : m));

  function jump() {
    setJumped(true);
    panel.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    act({ on: "click", target: "moments-link" });
  }
  function onOpens(lead: number, anchor: string | null) {
    setOpens({ lead, anchor });
    if (anchor === "gifts" && giftAt) {
      const mins = effectiveOpens(lead, giftAt, start);
      update({ opensAt: hhmmOf((clockMinutes(start) as number) - mins) });
      act({ on: "event", target: "opens-picked" });
    } else if (!anchor) {
      update({ opensAt: undefined });
    }
  }
  function save() {
    setSaved(true);
    say("Moments saved");
    act({ on: "click", target: "save-moments" });
    later(() => act({ on: "event", target: "saved" }), 1600);
  }
  const rows: { key: string; label: string; at: string; custom: boolean }[] = [
    { key: "toast", label: "The toast", at: times.toast, custom: false },
    { key: "gifts", label: "Gift exchange", at: giftAt, custom: false },
    { key: "kids", label: "Time with the kids", at: "", custom: false },
    { key: "hi", label: "Just to say hi", at: "", custom: false },
    { key: "c1", label: "Carols by the piano", at: times.carols, custom: true },
  ];
  const chip = "rounded-full px-3.5 py-1.5 text-sm font-medium ring-1 ring-line/70 bg-white text-pine";
  return (
    <TourHostShell
      hostName={data.hostName}
      active="Cards"
      eyebrow={<span className="inline-flex items-center gap-1">← Your cards</span>}
      title={data.title}
      subtitle="Everything for the party, in one place."
      actions={<span className="btn btn-sm btn-outline">Edit card</span>}
    >
      {node}
      <div className="mx-auto max-w-3xl pb-24" data-testid="tour-moment-times">
        <nav aria-label="On this page" className="flex flex-wrap gap-2" data-tour="card-jump">
          <span className={chip}>Guests</span>
          <span className={chip}>Gift exchange</span>
          <button type="button" onClick={jump} data-tour="moments-link" className={chip + " font-semibold text-berry ring-berry/40 hover:bg-berry/5"}>
            Parts of the party
          </button>
          <span className={chip}>Recipe</span>
        </nav>
        <div className="mt-4 rounded-2xl bg-white p-5 ring-1 ring-line/60">
          <p className="font-display text-lg font-semibold">Your guests</p>
          <p className="mt-1 text-sm text-muted">6 invited. Uncle Joe will join online; most of the family comes over.</p>
        </div>
        <div className="h-16" aria-hidden="true" />
        <section ref={panel} id="moments" className="surface scroll-mt-24 p-5 sm:p-6" data-testid="moments-host" data-tour="moments-panel">
          <h2 className="flex items-center gap-2 font-display text-xl font-semibold">
            <Icon name="video" className="h-5 w-5 text-frost" />
            Moments people can drop in for
          </h2>
          <p className="mt-1 text-sm text-muted">
            Guests who can&apos;t stay for the whole party pick one or two of these on their invitation and pop into the video room with the same link. Add a time so they know when to come: &ldquo;About&rdquo; reads as &ldquo;about 4:00 PM&rdquo;, &ldquo;At&rdquo; as an exact time. Times are in {timeZoneCity(data.timezone || browserZone())} time.
          </p>
          <ul className="mt-4 grid gap-2">
            {rows.map((r) => {
              const at = r.key === "gifts" ? giftAt : r.at;
              const warn = at ? momentWindowWarning(at, start, data.endTime || null) : null;
              const isApprox = r.key === "gifts" ? approx : true;
              return (
                <li key={r.key} className="rounded-2xl bg-white px-4 py-3 ring-1 ring-line/60" data-testid={"host-moment-" + r.key}>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                    <span className="w-full min-w-0 font-semibold text-pine sm:w-auto sm:flex-1">{r.label}</span>
                    <div className="flex items-center gap-2 text-xs text-muted">
                      {at ? (
                        <input
                          type="time"
                          value={at}
                          onChange={(e) => r.key === "gifts" && setGiftAt(e.target.value)}
                          className="input h-9 w-[8.75rem] py-1 text-sm"
                          aria-label={"Time for " + r.label}
                          data-testid={"moment-time-" + r.key}
                        />
                      ) : r.key === "gifts" ? (
                        <button type="button" className="btn btn-sm btn-outline" data-tour="time-gifts" onClick={() => {
                            setGiftAt(times.gifts);
                            act({ on: "click", target: "time-gifts" });
                            later(() => document.querySelector("[data-tour=room-opens-row]")?.scrollIntoView({ behavior: "smooth", block: "center" }), 450);
                          }}>
                          ＋ Add a time
                        </button>
                      ) : (
                        <span className="rounded-full px-3 py-1.5 text-xs text-muted ring-1 ring-line/50">No time</span>
                      )}
                      {at && (
                        <span className="inline-flex overflow-hidden rounded-full ring-1 ring-line/70" role="group" aria-label={"Is the time exact for " + r.label} data-tour={"mode-" + r.key} data-testid={"moment-mode-" + r.key}>
                          {[
                            { v: true, text: "About" },
                            { v: false, text: "At" },
                          ].map((o) => (
                            <button
                              key={o.text}
                              type="button"
                              aria-pressed={isApprox === o.v}
                              onClick={() => r.key === "gifts" && setApprox(o.v)}
                              className={"px-3 py-1.5 text-xs font-semibold transition " + (isApprox === o.v ? "bg-pine text-cream" : "bg-white text-pine hover:bg-cream-50")}
                            >
                              {o.text}
                            </button>
                          ))}
                        </span>
                      )}
                    </div>
                    <span className="btn btn-sm btn-ghost text-muted">{r.custom ? "Remove" : "Don't offer"}</span>
                  </div>
                  {warn && <p className="mt-1 text-xs text-berry">{warn} You can keep it if that&apos;s what you meant.</p>}
                  <p className="mt-1 text-xs text-muted">Nobody yet</p>
                </li>
              );
            })}
          </ul>
          <div className="mt-4 rounded-2xl bg-cream-50 px-4 py-3 ring-1 ring-line/50" data-testid="room-opens-row" data-tour="room-opens-row">
            <p className="mb-1.5 text-sm font-semibold text-pine">Room opens</p>
            <RoomOpensControl lead={opens.lead} anchor={opens.anchor} moments={momentsFor(moments.map((m) => ({ key: m.key, label: m.label, at: m.at, hidden: false, approx: m.approx })))} startTime={start} compact onChange={onOpens} />
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button type="button" className="btn btn-pine" onClick={save} data-tour="save-moments" data-testid="save-moments" disabled={saved}>
              {saved ? "Saved" : "Save moments"}
            </button>
            <p className="text-xs text-muted">Drop-ins show here as guests pick.</p>
          </div>
        </section>
        {jumped && <span className="sr-only" data-testid="jumped">jumped</span>}
      </div>
    </TourHostShell>
  );
}

/* ------------------------------------------------------------------ Joe */

export function MomentPicksScreen({ data, update, act, props }: ScreenProps) {
  const g = featuredGuest(data);
  const moments = momentsFor(demoMoments(data.time).map((m) => ({ key: m.key, label: m.custom ? m.label : null, at: m.at, hidden: false, approx: m.approx })));
  const [picks, setPicks] = useState<string[]>(((props.picked as boolean) ? data.moments616 : undefined) ?? []);
  const zone = timeZoneCity(data.timezone || browserZone()) + " time";
  function toggle(key: string) {
    const next = picks.includes(key) ? picks.filter((k) => k !== key) : [...picks, key];
    if (next.length > MAX_PICKS) return;
    setPicks(next);
    update({ moments616: next });
    if (!picks.includes(key)) act({ on: "click", target: "pick-" + key });
  }
  const chosen = moments.filter((m) => picks.includes(m.key)).map((m) => (m.key === "gifts" ? "the gift exchange" : m.key === "toast" ? "the toast" : m.label.toLowerCase()));
  const around = joinAroundLine(moments, picks);
  const name = g?.name ?? "Uncle Joe";
  return (
    <div className="min-h-[calc(100dvh-var(--yt-top,52px))] bg-pine-950 px-3 py-6 sm:px-6" data-testid="tour-moment-picks">
      <div className="mx-auto max-w-2xl overflow-hidden rounded-3xl bg-cream text-pine shadow-lift ring-1 ring-white/10">
        <header className="px-6 pt-8 text-center">
          <p className="text-[11px] font-semibold tracking-[0.3em] text-berry uppercase">You&apos;re invited</p>
          <p className="mt-1.5 font-display text-lg text-pine/80">{data.title}</p>
          <CardArt design={data.design} className="mx-auto mt-4 h-32 w-32 rounded-2xl shadow-card ring-4 ring-white" />
          <p className="mt-4 text-sm text-muted">
            For <span className="font-semibold text-pine">{name}</span> · from <span className="font-semibold text-pine">{data.hostName}</span>
          </p>
          <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-frost px-4 py-2 text-sm font-semibold text-cream">
            <Icon name="video" className="h-4 w-4" /> You said: I&apos;ll join online
          </p>
        </header>
        <div className="px-4 pt-6 pb-8 sm:px-8">
          <section className="rounded-2xl bg-frost/10 px-5 py-5 ring-1 ring-frost/25" data-testid="drop-in-moments" data-tour="drop-in-moments">
            <h2 className="flex items-center gap-2 font-display text-xl font-semibold text-pine">
              <Icon name="video" className="h-5 w-5 text-frost" />
              Which moments will you join?
            </h2>
            <p className="mt-1 text-sm text-muted">Pick up to two and {data.hostName} will know to look out for you on the call. Times are in {zone}.</p>
            <ul className="mt-4 grid gap-2">
              {moments.map((m) => {
                const on = picks.includes(m.key);
                const hint = PRESET_MOMENTS.find((p) => p.key === m.key)?.hint;
                const at = momentTimeLabel(m);
                return (
                  <li key={m.key}>
                    <button
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggle(m.key)}
                      data-testid={"moment-" + m.key}
                      data-tour={"pick-" + m.key}
                      className={"flex min-h-14 w-full items-center gap-3 rounded-2xl px-4 py-3 text-left ring-1 transition " + (on ? "bg-pine text-cream ring-pine" : "bg-white text-pine ring-line/70 hover:ring-frost")}
                    >
                      <span className={"flex h-6 w-6 shrink-0 items-center justify-center rounded-full ring-1 " + (on ? "bg-cream text-pine ring-cream" : "ring-line")}>{on && <Icon name="check" className="h-3.5 w-3.5" strokeWidth={2.8} />}</span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[15px] leading-snug font-semibold">{m.label}</span>
                        {hint && <span className={"block text-xs " + (on ? "text-cream/80" : "text-muted")}>{hint}</span>}
                      </span>
                      {at && <span data-testid={"moment-at-" + m.key} className={"shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold " + (on ? "bg-cream/15" : "bg-frost/10 text-pine")}>{at}</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
            <p className="mt-3 min-h-5 text-sm" role="status" aria-live="polite" data-tour="pick-status" data-testid="pick-status">
              {picks.length > 0 ? (
                <span className="inline-flex items-start gap-1.5 font-semibold text-pine">
                  <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    You&apos;re dropping in for {chosen.join(" and ")}. {around ?? ""} On the day, open this invitation and tap Join the room.
                  </span>
                </span>
              ) : (
                <span className="text-muted">Tap a moment. You can change it any time.</span>
              )}
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------ grab bag */

type GbStage = "browse" | "search" | "ready";

export function GrabBagScreen({ data, act, props }: ScreenProps) {
  const stage = ((props.stage as GbStage) ?? "browse") as GbStage;
  const [ready, setReady] = useState(false);
  const { say, node } = useToast();
  const later = useLater();
  const g = featuredGuest(data);
  const budget = Number(data.budget) || 30;
  return (
    <div className="min-h-[calc(100dvh-var(--yt-top,52px))] bg-pine-950 px-3 py-6 sm:px-6" data-testid="tour-grab-bag">
      {node}
      <div className="mx-auto max-w-2xl overflow-hidden rounded-3xl bg-cream text-pine shadow-lift ring-1 ring-white/10">
        <header className="px-6 pt-7 text-center">
          <p className="text-[11px] font-semibold tracking-[0.3em] text-berry uppercase">You&apos;re invited</p>
          <p className="mt-1.5 font-display text-lg text-pine/80">{data.title}</p>
          <p className="mt-2 text-sm text-muted">
            For <span className="font-semibold text-pine">{g?.name ?? "Aunt Linda"}</span> · from <span className="font-semibold text-pine">{data.hostName}</span>
          </p>
        </header>
        <div className="px-4 pt-5 pb-8 sm:px-8">
          <section className="@container rounded-2xl bg-parchment/70 px-5 py-5 ring-1 ring-gold/40" data-testid="grab-section" data-tour="grab-section">
            <h2 className="flex items-center gap-2 font-display text-xl font-semibold text-pine">
              <Icon name="gift" className="h-5 w-5 text-berry" />
              Grab bag
            </h2>
            <p className="mt-1 text-sm text-muted">Bring one wrapped gift around ${budget}</p>
            <GrabBagFinder
              tag="yulersvp-20"
              budget={budget}
              currency="USD"
              typeIn={stage === "search" ? "gift card plunger" : undefined}
              onOpen={(w) => act({ on: "click", target: w.kind === "search" ? "grab-search-go" : "grab-cat" })}
            />
            <div className="mt-3" data-testid="grab-ready">
              <button
                type="button"
                aria-pressed={ready}
                data-tour="grab-ready"
                className={"btn w-full " + (ready ? "btn-outline" : "btn-pine")}
                onClick={() => {
                  setReady(!ready);
                  say(!ready ? "Nice! Your host can see you're ready." : "Marked as not ready yet");
                  if (!ready) {
                    act({ on: "click", target: "grab-ready" });
                    later(() => act({ on: "event", target: "grab-ready-done" }), 2600);
                  }
                }}
              >
                <Icon name={ready ? "check" : "gift"} className="h-4 w-4" />
                {ready ? "You've got your grab bag gift" : "I've got my grab bag gift"}
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

const EXAMPLES: Record<string, { title: string; price: string; note: string }[]> = {
  plunger: [
    { title: "Mini toilet plunger gift card holder", price: "$11.99", note: "Example listing" },
    { title: "Plunger gift card holder, set of 2", price: "$16.49", note: "Example listing" },
    { title: "Funny plunger-shaped money holder", price: "$9.95", note: "Example listing" },
    { title: "Toilet-themed novelty card holder", price: "$13.50", note: "Example listing" },
  ],
  // v6.22: gifts for the guest of honor (a graduation).
  keepsake: [
    { title: "Diploma frame with a mat for the graduation photo", price: "$34.99", note: "Example listing" },
    { title: "Engraved class-of keepsake box", price: "$24.95", note: "Example listing" },
    { title: "Graduation shadow box for the cap tassel", price: "$29.99", note: "Example listing" },
    { title: "Photo album for the graduation party", price: "$19.49", note: "Example listing" },
  ],
  holder: [
    { title: "Funny gift card holder: novelty animals", price: "$8.99", note: "Example listing" },
    { title: "Gift card holder shaped like a pizza slice", price: "$10.25", note: "Example listing" },
    { title: "Silly mustache gift card holder, 4 pack", price: "$14.99", note: "Example listing" },
    { title: "Mini toilet plunger gift card holder", price: "$11.99", note: "Example listing" },
  ],
};

/** An example Amazon results page for the demo (no real listings): the search words, the budget filter, the site's tag in the address. */
export function AmazonResultsScreen({ data, act, props }: ScreenProps) {
  const q = (props.q as string) ?? "funny gift card holder";
  const kind = (props.kind as string) === "plunger" ? "plunger" : (props.kind as string) === "keepsake" ? "keepsake" : "holder";
  // v6.22: gifts for the guest of honor have no spending limit.
  const noLimit = props.noLimit === true;
  const budget = Number(data.budget) || 30;
  const [carted, setCarted] = useState(false);
  const list = EXAMPLES[kind];
  return (
    <div className="min-h-[calc(100dvh-var(--yt-top,52px))] bg-[#eceae6] text-[#0f1111]" data-testid="tour-amazon-results">
      <div className="bg-[#131921] px-4 py-3 text-white">
        <div className="mx-auto flex max-w-4xl items-center gap-3">
          <span className="text-lg font-bold tracking-tight">shop</span>
          <div className="flex min-w-0 flex-1 overflow-hidden rounded-lg bg-white text-sm text-[#0f1111]">
            <span className="min-w-0 flex-1 truncate px-3 py-2" data-testid="amazon-query">{q}</span>
            <span className="bg-[#febd69] px-3 py-2 font-semibold">Search</span>
          </div>
        </div>
      </div>
      <div className="mx-auto max-w-4xl px-4 py-4">
        <p className="rounded-lg bg-white/80 px-3 py-2 text-xs text-black/60" data-testid="example-site">
          An example results page, so you can see the idea. Real results on Amazon will differ.
        </p>
        <p className="mt-2 break-all text-xs text-black/50" data-testid="amazon-url">
          {noLimit ? "amazon.com/s?k=" + q.replace(/ /g, "+") + "&tag=yulersvp-20" : "amazon.com/s?k=" + q.replace(/ /g, "+") + "&rh=p_36%3A-" + budget * 100 + "&tag=yulersvp-20"}
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          {!noLimit && (
          <span className="rounded-full bg-white px-3 py-1 font-semibold ring-1 ring-black/20" data-tour="price-filter" data-testid="price-filter">
            Price: up to ${budget}
          </span>
          )}
          <span className="text-black/60">Results for &ldquo;{q}&rdquo;</span>
        </div>
        <ul className="mt-3 grid gap-3 sm:grid-cols-2">
          {list.map((r, i) => (
            <li key={r.title} className="flex gap-3 rounded-xl bg-white p-3 ring-1 ring-black/10">
              <span className="flex h-20 w-20 shrink-0 items-center justify-center rounded-lg bg-[#f3ecd8] text-3xl" aria-hidden="true">{kind === "plunger" ? "🪠" : kind === "keepsake" ? "🎓" : "🎁"}</span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium">{r.title}</span>
                <span className="mt-0.5 block text-lg font-semibold">{r.price}</span>
                <span className="block text-[11px] text-black/45">{r.note}</span>
                {i === 0 && (
                  <button
                    type="button"
                    data-tour="add-to-cart"
                    className="mt-1.5 rounded-full bg-[#ffd814] px-4 py-1.5 text-sm font-semibold"
                    onClick={() => {
                      setCarted(true);
                      act({ on: "click", target: "add-to-cart" });
                    }}
                  >
                    {carted ? "Added to cart ✓" : "Add to cart"}
                  </button>
                )}
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-4">
          <AmazonDisclosureLine text={AMAZON_DISCLOSURE_LINE} />
        </div>
      </div>
    </div>
  );
}

export { clockLabel, demoRoomOpens };
void useEffect;

/* ------------------------------------------------------------------ v6.16: who joins what */

const GG_FAMILY = ["Aunt Linda", "Chris Rivera", "Grandma Rose", "Maya Chen"];
const GG_EXTENDED = ["Uncle Joe", "Sam Patel"];
const GG_GROUPS = [
  { id: "family", name: "Family", count: 4 },
  { id: "extended", name: "Extended family", count: 2 },
];
const GG_TYPES = [
  { id: "either", name: "In person, drop-in if plans change", hint: "Plans to come in person and sees the address. Dropping in by video or phone is there if plans change. Can join the grab bag and Secret Santa." },
  { id: "online", name: "Drop in only", hint: "Drops in by video or phone and never sees the address. Can do Secret Santa from afar, but not the in-person grab bag." },
  { id: "drop", name: "Drop in, no pressure", hint: "Joins by video or phone, never sees the address. No gifts, no grab bag, no Secret Santa." },
];

/** A select-looking button with a list that opens under it, so the tour can point at each choice. */
function GgPicker({
  label,
  tour,
  options,
  value,
  open,
  onToggle,
  onPick,
}: {
  label: string;
  tour: string;
  options: { id: string; name: string; sub?: string }[];
  value: string;
  open: boolean;
  onToggle: () => void;
  onPick: (id: string) => void;
}) {
  const current = options.find((o) => o.id === value);
  return (
    <div className="field-label relative min-w-[10rem] flex-1">
      {label}
      <button
        type="button"
        data-tour={tour}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={onToggle}
        className="input flex min-h-11 w-full items-center justify-between gap-2 text-left"
      >
        <span className={current ? "font-semibold text-pine" : "text-muted"}>{current ? current.name + (current.sub ?? "") : "Pick " + (label === "Group" ? "a group" : "a choice")}</span>
        <Icon name="chevronRight" className={"h-4 w-4 shrink-0 rotate-90 text-muted transition " + (open ? "-rotate-90" : "")} />
      </button>
      {open && (
        <ul role="listbox" aria-label={label} className="yt-pop absolute top-full right-0 left-0 z-30 mt-1 overflow-hidden rounded-2xl bg-white py-1 shadow-lift ring-1 ring-line/70">
          {options.map((o) => (
            <li key={o.id}>
              <button
                type="button"
                role="option"
                aria-selected={o.id === value}
                data-tour={tour + "-" + o.id}
                onClick={() => onPick(o.id)}
                className="flex min-h-11 w-full items-center px-4 py-2 text-left text-sm font-semibold text-pine hover:bg-cream-50"
              >
                {o.name}
                {o.sub}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/**
 * The host's card page, guest list, with the real "Who joins what" bar (components/group-gifts-bar.tsx),
 * drawn the same way. Family (4) stays in the gift exchange; Extended family (2) is put on Drop in, no pressure.
 */
export function GiftGroupsScreen({ act }: ScreenProps) {
  const [group, setGroup] = useState("");
  const [type, setType] = useState("");
  const [openMenu, setOpenMenu] = useState<"" | "group" | "type">("");
  const [applied, setApplied] = useState(false);
  const [busy, setBusy] = useState(false);
  const { say, node } = useToast();
  const later = useLater();
  const hint = GG_TYPES.find((t) => t.id === type)?.hint;
  // v6.17: once applied, the bar shrinks to its summary and the guest list slides up to sit under the tour bar, so the
  // caption box never covers the Family rows (1920, 1440 and 390).
  const wrap = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!applied) return;
    const id = window.setTimeout(() => wrap.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 350);
    return () => window.clearTimeout(id);
  }, [applied]);
  const summary = applied ? "Grab bag: 4 people \u00b7 Secret Santa: 4 \u00b7 Drop in: 2" : "Grab bag: 6 people \u00b7 Secret Santa: 6";

  function apply() {
    if (!group || !type || busy) return;
    setBusy(true);
    later(() => {
      setBusy(false);
      setApplied(true);
      say("2 guests moved to Drop in, no pressure.");
      act({ on: "click", target: "gg-apply" });
      later(() => act({ on: "event", target: "gg-applied" }), 2600);
    }, 700);
  }
  const row = (name: string, groupName: string, dropIn: boolean) => (
    <li key={name} className={"border-b border-line/40 px-4 py-2 sm:px-5 sm:py-2.5 " + (dropIn ? "bg-frost/[0.06]" : "")} data-testid="guest-row" data-group={groupName === "Family" ? "family" : "extended"}>
      <div className="flex min-w-0 items-start gap-3">
        <Avatar name={name} />
        <div className="min-w-0 flex-1">
          <p className="truncate leading-snug">
            <span className="font-semibold text-pine">{name}</span> <span className="text-xs text-muted">· {groupName}</span>
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className={"rounded-full border border-line/70 px-2.5 py-0.5 text-[11px] font-semibold " + (dropIn ? "bg-frost/10 text-frost" : "bg-cream-50 text-pine")}>
              Can join: {dropIn ? "Drop in, no pressure" : "In person + drop-in"}
            </span>
            <span className="hidden text-[11px] text-muted sm:inline">{dropIn ? "No gifts" : "Grab bag \u00b7 Secret Santa"}</span>
          </div>
        </div>
      </div>
    </li>
  );
  return (
    <TourHostShell
      hostName="Jamie"
      active="Cards"
      eyebrow={<span className="inline-flex items-center gap-1">← Your cards</span>}
      title="Christmas party"
      subtitle="Everything for the party, in one place."
      actions={<span className="btn btn-sm btn-outline">Edit card</span>}
    >
      {node}
      <div className="mx-auto max-w-4xl pb-24" data-testid="tour-gift-groups">
        <section id="guests" className="scroll-mt-24">
          <h2 className="font-display text-2xl font-semibold">Guests</h2>
          <p className="mt-1 max-w-2xl text-sm text-muted">Each guest has a private link. Nothing goes out until you click.</p>
        </section>
        <div ref={wrap} style={{ scrollMarginTop: "calc(var(--yt-top, 74px) + 8px)" }}>

        {/* components/group-gifts-bar.tsx */}
        <section className="surface mt-4 p-4 sm:p-5" aria-labelledby="gifts-who-heading" data-testid="group-gifts-bar" data-tour="group-gifts-bar">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h3 id="gifts-who-heading" className="font-display text-lg font-semibold">
              Who joins what
            </h3>
            <p className={"text-sm font-semibold text-pine " + (applied ? "yt-pop" : "")} data-testid="gift-summary" aria-live="polite">
              {summary}
            </p>
          </div>
          {applied && (
            <p className="mt-1 flex items-center gap-2 text-sm text-pine" data-testid="gg-applied-note">
              <Icon name="check" className="h-4 w-4 shrink-0 text-pine" strokeWidth={2.4} />
              Extended family is now on Drop in, no pressure. Family stays in the gift exchange.
            </p>
          )}
          {!applied && (<>
          <p className="mt-1 text-sm text-muted">
            Put a whole group in the gift exchange, or on Drop in, no pressure (video or phone, no address, no gifts). You can still change one guest at a time below.
          </p>
          <div className="mt-3 flex flex-wrap items-end gap-3">
            <GgPicker
              label="Group"
              tour="gg-group"
              options={GG_GROUPS.map((g) => ({ id: g.id, name: g.name, sub: " (" + g.count + " on this card)" }))}
              value={group}
              open={openMenu === "group"}
              onToggle={() => setOpenMenu(openMenu === "group" ? "" : "group")}
              onPick={(id) => {
                setGroup(id);
                setOpenMenu("");
                act({ on: "click", target: "gg-group-" + id });
              }}
            />
            <GgPicker
              label="Can join"
              tour="gg-type"
              options={GG_TYPES}
              value={type}
              open={openMenu === "type"}
              onToggle={() => setOpenMenu(openMenu === "type" ? "" : "type")}
              onPick={(id) => {
                setType(id);
                setOpenMenu("");
                act({ on: "click", target: "gg-type-" + id });
              }}
            />
            <button type="button" data-tour="gg-apply" className="btn btn-primary btn-sm" disabled={!group || !type || busy || applied} aria-busy={busy} onClick={apply}>
              {busy ? "Applying…" : "Apply to the group"}
            </button>
            {hint && !applied ? <p className="w-full text-xs text-muted">{hint}</p> : null}
          </div>
          </>)}
        </section>

        <div className="surface mt-4 overflow-hidden">
          <ul className="grid grid-cols-1 sm:grid-cols-2" data-testid="guest-rows">
            {[...GG_FAMILY.map((n) => ({ n, g: "Family" })), ...GG_EXTENDED.map((n) => ({ n, g: "Extended family" }))].map((x) => row(x.n, x.g, x.g === "Extended family" && applied))}
          </ul>
        </div>
        </div>
      </div>
    </TourHostShell>
  );
}

/**
 * A drop-in guest's invitation (Sam Patel): the real WelcomeLine, the warm note, video or phone,
 * no address and no gifts.
 */
export function DropInInviteScreen({ data }: ScreenProps) {
  const welcome = welcomeLine({ text: null, inPerson: false, virtual: true, noGifts: true, phone: true });
  return (
    <InviteFrame data={data} who="Sam Patel">
      <div className="px-4 pt-6 pb-8 sm:px-8" data-testid="tour-dropin-invite">
        <WelcomeLine text={welcome} />
        <section className="rounded-2xl border border-gold/40 bg-white/70 px-5 py-4" data-testid="dropin-summary">
          <p className="text-[11px] font-semibold tracking-[0.24em] text-muted uppercase">Your invitation</p>
          <p className="mt-1 font-display text-lg leading-snug text-pine">{JOIN_SENTENCE.drop_in}</p>
          <p className="mt-1 text-sm text-muted">The host is also gathering in person; your invitation is for the video room, so the address isn&apos;t shown here.</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            <li className="invite-chip bg-line/20 text-muted ring-1 ring-line/50">
              <Icon name="x" className="h-3.5 w-3.5" />
              In person<span className="font-normal opacity-80">· Not part of your invitation</span>
            </li>
            <li className="invite-chip bg-pine/10 text-pine ring-1 ring-pine/20">
              <Icon name="video" className="h-3.5 w-3.5" />
              Online
            </li>
          </ul>
          <p className="mt-3 flex gap-2 rounded-xl bg-parchment/70 px-3 py-2.5 text-sm text-pine" data-testid="dropin-note">
            <Icon name="star" className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
            {DROP_IN_NOTE}
          </p>
        </section>
        <dl className="mt-3 grid gap-3">
          <div className="rounded-2xl bg-parchment/70 px-4 py-4 text-center">
            <dt className="text-[11px] font-semibold tracking-[0.24em] text-muted uppercase">When</dt>
            <dd className="mt-1 font-display text-xl leading-snug">
              <WhenText date={data.date} time={data.time || null} />
            </dd>
          </div>
          <div className="flex gap-3 rounded-2xl bg-frost/10 px-5 py-4">
            <Icon name="video" className="mt-0.5 h-5 w-5 shrink-0 text-frost" />
            <div>
              <dt className="text-[11px] font-semibold tracking-[0.24em] text-muted uppercase">Where</dt>
              <dd className="mt-0.5 font-medium">Online. A private video room just for this gathering, or join by phone.</dd>
            </div>
          </div>
        </dl>
        <div className="mt-6 border-t border-line/60 pt-5 text-center">
          <span className="btn btn-pine" data-tour="dropin-say-hi">I&apos;ll drop in to say hi</span>
        </div>
      </div>
    </InviteFrame>
  );
}
