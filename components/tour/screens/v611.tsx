"use client";

import { RoomGlobe } from "@/components/santa/room-globe";

import { useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/avatar";
import { GiftAddressConfirm } from "@/components/gift-address-confirm";
import { BudgetPill, GiftCatalog } from "@/components/gift-catalog";
import { GiftShopView, ShipDetails, type ShipField, type ShipParts, type ShopWish } from "@/components/gift-shop-view";
import { Icon } from "@/components/icons";
import { MomentCelebration, MomentCountdown, PartyLights, PartySnow, WhosIn, type WhoPerson } from "@/components/party-day";
import { catalogIdea, ideaImage } from "@/lib/gift-catalog";
import { addDays, monthDay } from "@/lib/gift-v2";
import { groupTextReminder } from "@/lib/group-text";
import { TourHostShell, WalkHint } from "@/components/tour/screens/parts";
import { ScheduleSheet } from "@/components/live/schedule-sheet";
import { clockMinutes } from "@/lib/moments";
import { demoMoments, demoTimes } from "@/lib/tour/moments616";
import { parseRecipeText } from "@/lib/shared-items";
import { amountParts, recipeFromHtml, tidySteps } from "@/lib/recipe-import";
import { RecipePreview } from "@/components/recipe-preview";
import { featuredGuest, giftRecipient, shortName } from "@/lib/tour/helpers";
import type { TourData } from "@/lib/tour/types";
import { TOUR_DIALIN } from "@/lib/tour/dialin";
import { EXAMPLE_TRACKING_LINK } from "@/lib/tour/examples";
import { GiftTracking } from "@/components/gift-tracking";
import { detectTracking, type Tracking } from "@/lib/tracking";
import type { ScreenProps } from "@/components/tour/screens/screen-props";

/**
 * v6.11 tour screens: the gift exchange (join, address, three wishes, shopping with a sample
 * store), the host's check-in and own invitation, party day, the video party lobby and room,
 * and adding a recipe. They use the real shared components where the app has them
 * (GiftAddressConfirm, GiftShopView, ShipDetails, PartyLights, WhosIn, MomentCelebration)
 * and copies of the live-room layout elsewhere (the real room needs a LiveKit connection).
 * Nothing is sent or saved.
 */

const TAG = "yulersvp-20";
const D = "$";

/** Uncle Joe's address from last year's party with the same host (prefilled; he confirms it). */
const JOE_ADDRESS = { full_name: "Joe Bennett", street: "7 Birch Road", unit: "", city: "Burlington", region: "VT", postal: "05401" };
/** Maya's address, typed by Maya on her invitation. Only her Secret Santa sees it. */
const MAYA_SHIP: ShipParts = { full_name: "Maya Chen", street: "48 Alder Street", unit: "Apt 3", city: "Portland", region: "OR", postal: "97214" };
const wish = (id: string): ShopWish => ({ label: catalogIdea(id)?.title ?? id, kind: "idea", idea_id: "cat-" + id });
const MAYA_WISHES: ShopWish[] = ["book-light", "bath-set", "tea-sampler", "dutch-oven"].map(wish);
const MAYA_LAST_YEAR: ShopWish[] = ["cozy-socks", "scarf"].map(wish);
/** Ideas Joe can save (three is the gentle target). */

export const PEOPLE_IN: WhoPerson[] = [
  { name: "Grandma Rose", phone: true },
  { name: "Jamie", host: true },
  { name: "Linda" },
  { name: "Maya" },
  { name: "Chris" },
];

export function useToast() {
  const [toast, setToast] = useState<{ m: string; n: number } | null>(null);
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 2800);
    return () => window.clearTimeout(t);
  }, [toast]);
  const say = (m: string) => setToast((t) => ({ m, n: (t?.n ?? 0) + 1 }));
  const node = toast ? (
    <div className="pointer-events-none fixed inset-x-0 top-20 z-40 flex justify-center px-3">
      <div key={toast.n} className="arrive-toast max-w-full rounded-full bg-pine px-4 py-2 text-center text-sm font-semibold text-cream shadow-lift ring-1 ring-gold/40" role="status" data-testid="tour-toast">
        {toast.m}
      </div>
    </div>
  ) : null;
  return { say, node };
}

export function useLater(key?: unknown) {
  const timers = useRef<number[]>([]);
  // v6.24: a screen's pending timers end when it goes away, and also when its stage (key) changes,
  // so nothing from an earlier step can fire into a later one (or after Back).
  useEffect(
    () => () => {
      timers.current.forEach((t) => window.clearTimeout(t));
      timers.current = [];
    },
    [key],
  );
  return (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };
}

export function partyDay(d: TourData) {
  try {
    return new Date(d.date + "T12:00:00").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
  } catch {
    return d.date;
  }
}
export const timeLabel = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  if (Number.isNaN(h)) return "";
  return ((h + 11) % 12) + 1 + ":" + String(m || 0).padStart(2, "0") + (h < 12 ? " AM" : " PM");
};
/** The party's start plus some minutes, as "7:00 PM". */
export const plus = (hhmm: string, minutes: number) => {
  const [h, m] = hhmm.split(":").map(Number);
  const t = (h || 18) * 60 + (m || 0) + minutes;
  return timeLabel(String(Math.floor(t / 60) % 24).padStart(2, "0") + ":" + String(t % 60).padStart(2, "0"));
};

/** The invitation page around a section (same backdrop and card as the real invitation). */
export function InviteFrame({ data, children, status, who }: { data: TourData; children: React.ReactNode; status?: string; who?: string }) {
  const g = who ? { name: who } : featuredGuest(data);
  return (
    <div className="min-h-[calc(100dvh-var(--yt-top,52px))] bg-pine-950 px-4 py-8 sm:py-12">
      <div className="mx-auto w-full max-w-xl overflow-hidden rounded-[1.75rem] bg-cream p-1.5 text-pine shadow-[0_40px_80px_-30px_rgb(0_0_0/0.55)] ring-1 ring-gold/50">
        <div className="overflow-hidden rounded-[1.4rem] border border-gold/45">
          <header className="bg-parchment px-6 pt-6 pb-5 text-center">
            <p className="text-[11px] font-semibold tracking-[0.34em] text-berry uppercase">You&apos;re invited</p>
            <h1 className="mt-1 font-display text-3xl font-semibold">{data.title}</h1>
            <p className="mt-1 text-sm text-muted">
              {partyDay(data)}
              {data.time ? " · " + timeLabel(data.time) : ""}
            </p>
            {status && <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-pine ring-1 ring-line/60">{status}</p>}
          </header>
          <div className="space-y-5 px-5 py-6 sm:px-7">{children}</div>
        </div>
      </div>
      <p className="mt-4 text-center text-xs text-cream/50">{g ? g.name + "'s own invitation link" : ""}</p>
    </div>
  );
}

function GiftBox({ data, children }: { data: TourData; children: React.ReactNode }) {
  const label = Number(data.budget) ? D + Number(data.budget) : null;
  return (
    <section className="rounded-2xl bg-parchment/70 px-5 py-5 ring-1 ring-gold/40" data-tour="gift-section">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-berry text-cream shadow-sm">
          <Icon name="gift" className="h-5 w-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-display text-xl font-semibold text-pine">Secret Santa</h2>
          <p className="text-sm text-muted">{label ? "Gifts up to " + label : "A gift swap"}</p>
        </div>
      </div>
      {children}
    </section>
  );
}

const replyStatus = (d: TourData) => (d.joeOnline ? (d.partyKind !== "online" ? "✓ You're dropping in by video or phone" : "✓ You're joining online") : "✓ You're coming in person");

/* ------------------------------------------------------------------ */
/* Joe joins the gift exchange, confirms his address, saves three wishes */

export function JoeGiftScreen({ data, update, act, props }: ScreenProps) {
  const mode = (props.mode as "join" | "wish") ?? "join";
  const later = useLater();
  const { say, node } = useToast();
  const [joined, setJoined] = useState(data.giftJoined);
  const [saved, setSaved] = useState<string[]>(data.wishIds);
  const replyBy = data.joinBy || data.date;
  const join = () => {
    if (joined) return;
    setJoined(true);
    update({ giftJoined: true });
    say("You're in the Secret Santa");
    act({ on: "click", target: "gift-join" });
    later(() => act({ on: "event", target: "gift-joined" }), 1800);
  };
  const toggle = (id: string) => {
    const on = !saved.includes(id);
    const next = on ? [...saved, id] : saved.filter((x) => x !== id);
    setSaved(next);
    update({ wishIds: next });
    act({ on: "click", target: "wish-add" });
    if (on && next.length === 3) later(() => act({ on: "event", target: "wishes-done" }), 1500);
  };
  return (
    <InviteFrame data={data} status={replyStatus(data)}>
      {node}
      <GiftBox data={data}>
        {!joined ? (
          <>
            <p className="mt-4 text-sm text-pine" data-testid="gift-join-status">
              You&apos;re not in the gift exchange. You can join any time before {monthDay(addDays(replyBy, 1))}.
            </p>
            <button type="button" className="btn btn-pine mt-3 w-full" onClick={join} data-tour="gift-join">
              <Icon name="gift" className="h-4 w-4" /> Join the gift exchange
            </button>
          </>
        ) : (
          <p className="yt-pop mt-4 rounded-xl bg-white px-4 py-3 text-sm text-pine ring-1 ring-gold/50" data-tour="gift-joined-note">
            <span className="font-semibold">You&apos;re in!</span> With you there are 3 people, so your person is ready whenever you want to look.
          </p>
        )}
        {joined && mode === "join" && (
          <div className="mt-5" data-tour="address">
            <GiftAddressConfirm
              initial={{ ...JOE_ADDRESS, source: "earlier", asked: true } as never}
              onSave={async (p) => {
                update({ addressConfirmed: true });
                later(() => act({ on: "event", target: "address-confirmed" }), 1600);
                return { ...JOE_ADDRESS, ...(p ?? {}), source: "saved", confirmed_at: new Date().toISOString() } as never;
              }}
            />
          </div>
        )}
        {joined && mode === "wish" && (
          <div className="mt-5" data-testid="wish-chips" data-tour="wish-list">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-display text-lg font-semibold text-pine">Your wish list</p>
              <BudgetPill label={Number(data.budget) ? D + Number(data.budget) : null} />
            </div>
            {/* v6.12: the real wish catalog (price, kind, who it's for, age, sort; 6 at a time). */}
            <div data-tour="wish-ideas">
              <GiftCatalog
                tag={null}
                limit={Number(data.budget) || null}
                limitLabel={Number(data.budget) ? D + Number(data.budget) : null}
                pill={false}
                title="Pick a few things you'd love"
                subtitle="Filter by price, kind, who it's for and age."
                added={new Set(saved)}
                onAdd={(idea) => toggle(idea.id)}
                onFilter={() => act({ on: "click", target: "catalog-filter" })}
              />
            </div>
            <p className="mt-3 text-sm" data-testid="wish-summary" data-tour="wish-summary">
              {saved.length === 0 ? (
                <span className="text-muted">Tap an idea to save it. Three gives your Secret Santa a nice choice.</span>
              ) : saved.length < 3 ? (
                <span className="text-muted">
                  {saved.length} {saved.length === 1 ? "idea" : "ideas"} saved. One or two more gives your Secret Santa a nice choice.
                </span>
              ) : (
                <span className="font-semibold text-pine">{saved.length} ideas saved. Your Secret Santa can see them.</span>
              )}
            </p>
          </div>
        )}
      </GiftBox>
    </InviteFrame>
  );
}

/* ------------------------------------------------------------------ */
/* Joe finds his person and shops                                      */

type Chip = "under25" | "25to50" | "50plus" | null;

export function ShopScreen({ data, update, act, props }: ScreenProps) {
  const later = useLater();
  const { say, node } = useToast();
  const back = props.back === true;
  const [open, setOpen] = useState(back);
  const [pending, setPending] = useState(false);
  const [chip, setChip] = useState<Chip>(null);
  const who = giftRecipient(data);
  const name = who ? shortName(who.name) : "Maya";
  const budget = Number(data.budget) || null;
  const unwrap = () => {
    if (open || pending) return;
    setPending(true);
    act({ on: "click", target: "unwrap" });
    later(() => {
      setPending(false);
      setOpen(true);
    }, 900);
    later(() => act({ on: "event", target: "revealed" }), 2000);
  };
  return (
    <InviteFrame data={data} status={replyStatus(data)}>
      {node}
      <GiftBox data={data}>
        {!open ? (
          <button type="button" onClick={unwrap} data-tour="unwrap" className="group relative mt-4 block h-56 w-full overflow-hidden rounded-[1.4rem] bg-berry shadow-lift ring-1 ring-black/10">
            <span aria-hidden="true" className="absolute inset-y-0 left-1/2 w-8 -translate-x-1/2 bg-gold" />
            <span aria-hidden="true" className="absolute inset-x-0 top-[38%] h-8 -translate-y-1/2 bg-gold" />
            <span className="absolute inset-x-6 bottom-5 rounded-2xl bg-cream px-4 py-3 text-center shadow-lg ring-1 ring-gold/50">
              <span className="block text-[10px] font-semibold tracking-[0.28em] text-berry uppercase">{pending ? "Unwrapping…" : "Tap to unwrap"}</span>
              <span className="mt-1 block font-display text-xl font-semibold text-pine">Who are you shopping for?</span>
            </span>
          </button>
        ) : (
          <div className={(back ? "" : "yt-pop ") + "mt-4 rounded-2xl bg-cream px-5 py-4 text-center ring-1 ring-gold/60"} data-tour="santa-name">
            <p className="text-[11px] font-semibold tracking-[0.3em] text-berry uppercase">You&apos;re shopping for</p>
            <p className="mt-1 font-display text-4xl font-semibold text-pine">{name}</p>
            <p className="mt-1 text-sm text-muted">Their list, in your budget, is just below.</p>
          </div>
        )}
        {open && (
          <div className="mt-4">
            <GiftShopView
              name={name}
              budget={budget}
              budgetLabel={budget ? D + budget : null}
              wishes={MAYA_WISHES}
              lastYear={{ title: "Last Christmas", items: MAYA_LAST_YEAR }}
              tag={TAG}
              ship={MAYA_SHIP}
              shipUpdatedAt={null}
              bought={data.bought}
              onBought={(on) => {
                update({ bought: on });
                say(on ? "Shopping done ✓" : "Marked as not bought yet");
                if (on) later(() => act({ on: "event", target: "bought" }), 1800);
              }}
              onOpenStore={() => {
                update({ pickedIdea: "book-light" });
                act({ on: "event", target: "open-store" });
              }}
              onCopy={() => say("Copied")}
              chip={chip}
              onChip={(c) => {
                setChip(c);
                act({ on: "click", target: "chip" });
              }}
            />
            {props.track === true && data.bought && (
              <div
                onClickCapture={(e) => {
                  const t = (e.target as Element).closest("[data-tour]")?.getAttribute("data-tour");
                  if (t === "track-paste" || t === "track-save") later(() => act({ on: "click", target: t }), 0);
                }}
              >
              <GiftTracking
                recipient={name}
                tour
                tourPaste={EXAMPLE_TRACKING_LINK}
                initial={data.tracked ? { ...(detectTracking(EXAMPLE_TRACKING_LINK) as Tracking), added_at: "" } : null}
                save={async (raw) => {
                  if (!raw) return { data: null, error: null };
                  const t = detectTracking(raw);
                  if ("error" in t) return { data: null, error: t.error };
                  update({ tracked: true } as Partial<TourData>);
                  later(() => act({ on: "event", target: "tracking-saved" }), 1400);
                  return { data: { ...t, added_at: new Date().toISOString() }, error: null };
                }}
              />
              </div>
            )}
            {!data.bought && !back && (
              <GiftCatalog
                tag={null}
                limit={budget}
                limitLabel={budget ? D + budget : null}
                pill={false}
                title={"More ideas in your budget"}
                subtitle={"If nothing on " + name + "'s list grabs you."}
                onOpenIdea={(idea) => {
                  update({ pickedIdea: idea.id });
                  act({ on: "event", target: "open-store" });
                }}
                onFilter={() => act({ on: "click", target: "catalog-filter" })}
              />
            )}
          </div>
        )}
      </GiftBox>
    </InviteFrame>
  );
}

/* ------------------------------------------------------------------ */
/* The sample store checkout (an example, not a real store)            */

const STORE_FIELDS: { id: Exclude<ShipField, "all">; label: string }[] = [
  { id: "full_name", label: "Full name" },
  { id: "street", label: "Street address" },
  { id: "unit", label: "Apt, suite, unit" },
  { id: "city", label: "City" },
  { id: "region", label: "State" },
  { id: "postal", label: "ZIP code" },
];

export function StoreScreen({ data, update, act, props }: ScreenProps) {
  // v6.24: the Online Party tour shows an example Amazon checkout (labelled as an example page).
  const amazon = props.brand === "amazon";
  const later = useLater();
  const [filled, setFilled] = useState<string[]>(data.storeFilled);
  const [ordered, setOrdered] = useState(false);
  const ideaId = data.pickedIdea ?? "book-light";
  const idea = catalogIdea(ideaId);
  const who = giftRecipient(data);
  const name = who ? shortName(who.name) : "Maya";
  const all = STORE_FIELDS.filter((f) => MAYA_SHIP[f.id]).every((f) => filled.includes(f.id));
  const fill = (f: ShipField) => {
    const next = f === "all" ? STORE_FIELDS.map((x) => x.id as string) : Array.from(new Set([...filled, f]));
    setFilled(next);
    update({ storeFilled: next });
    act({ on: "click", target: "copy" });
    if (STORE_FIELDS.filter((x) => MAYA_SHIP[x.id]).every((x) => next.includes(x.id))) act({ on: "event", target: "filled" });
  };
  const order = () => {
    if (!all || ordered) return;
    setOrdered(true);
    act({ on: "click", target: "place-order" });
    later(() => act({ on: "event", target: "ordered" }), 2200);
  };
  return (
    <div className="min-h-[calc(100dvh-var(--yt-top,52px))] bg-[#f6f7f9] text-[#1d2733]" data-testid="sample-store">
      <div className="bg-[#fff4d6] px-4 py-2 text-center text-xs font-semibold text-[#6b4e00]" data-tour="store-label">
        {amazon ? "An example page, to show how it works. The real Amazon checkout looks different." : "Example checkout · a made-up store, to show how it works. Real stores look different."}
      </div>
      <header className="flex items-center justify-between border-b border-[#e3e6ea] bg-white px-5 py-3">
        {amazon ? (
          <p className="text-lg font-bold tracking-tight">Amazon checkout <span className="text-xs font-normal text-[#6b7480]">(an example page)</span></p>
        ) : (
          <p className="text-lg font-bold tracking-tight">Maple &amp; Co. <span className="text-xs font-normal text-[#6b7480]">(example store)</span></p>
        )}
        <p className="text-sm text-[#6b7480]">Secure checkout</p>
      </header>
      <div className="mx-auto grid max-w-5xl gap-5 px-4 py-6 lg:grid-cols-[1fr_20rem]">
        <div className="space-y-4">
          <section className="rounded-xl bg-white p-4 ring-1 ring-[#e3e6ea]" data-tour="store-copy">
            <p className="text-sm font-semibold">From your YuleRSVP invitation</p>
            <p className="mb-2 text-xs text-[#6b7480]">Tap Copy next to each line, then paste it in the matching box below.</p>
            <ShipDetails name={name} ship={MAYA_SHIP} onCopy={(f) => fill(f)} />
          </section>
          <section className="rounded-xl bg-white p-4 ring-1 ring-[#e3e6ea]">
            <h2 className="text-base font-bold">Shipping address</h2>
            <p className="mt-2 rounded-lg bg-[#fff4d6] px-3 py-2 text-[13px] leading-snug text-[#6b4e00]" data-testid="walk-hint" role="note">
              This is just the walkthrough, so nothing here is real. Tap <strong>Copy</strong> beside a line above to fill its box, then <strong>Place order</strong>.
            </p>
            <div className="mt-3 grid gap-3 sm:grid-cols-2" data-tour="store-fields">
              {STORE_FIELDS.map((f) => {
                const v = filled.includes(f.id) ? (MAYA_SHIP[f.id] ?? "") : "";
                return (
                  <label key={f.id} className={"block text-xs font-semibold text-[#4a5562] " + (f.id === "full_name" || f.id === "street" ? "sm:col-span-2" : "")}>
                    {f.label}
                    <input readOnly value={v} className={"mt-1 block w-full rounded-lg border px-3 py-2 text-sm text-[#1d2733] transition " + (v ? "border-[#3a8f5a] bg-[#f1faf4]" : "border-[#cfd4da] bg-white")} data-field={f.id} />
                  </label>
                );
              })}
            </div>
          </section>
        </div>
        <aside className="h-fit rounded-xl bg-white p-4 ring-1 ring-[#e3e6ea]">
          <div className="flex gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- small static illustration */}
            <img src={ideaImage(ideaId)} alt="" className="h-16 w-16 rounded-lg bg-[#f7f1e6] object-cover" />
            <div className="text-sm">
              <p className="font-semibold">{idea?.title ?? "Book light"}</p>
              <p className="text-[#6b7480]">Gift wrap · ships to {name}</p>
              <p className="mt-1 font-semibold">{idea ? D + idea.low + "–" + D + idea.high : D + "22.99"} <span className="text-xs font-normal text-[#5f6b76]">example price</span></p>
            </div>
          </div>
          <button type="button" onClick={order} disabled={!all} className={"mt-4 w-full rounded-full px-4 py-2.5 text-sm font-bold transition " + (all ? "bg-[#f2b632] text-[#1d2733] hover:brightness-95" : "bg-[#e3e6ea] text-[#8a939d]")} data-tour="place-order">
            {ordered ? "Order placed ✓" : "Place order"}
          </button>
          {ordered && <p className="yt-pop mt-3 rounded-lg bg-[#f1faf4] px-3 py-2 text-sm text-[#25603c]">Thanks! Your order is on its way to {name}.</p>}
        </aside>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* The host's check-in, own invitation, and party-day view            */

const NEED_BUY = ["Chris", "Sam", "Grandma Rose", "Linda"];

/**
 * v6.12: the host's card page inside the real signed-in frame (nav with the page you're on,
 * "Your cards" above the card title), so every host step shows where you are.
 */
export function HostFrame({ data, children }: { data: TourData; children: React.ReactNode }) {
  return (
    <TourHostShell
      hostName={data.hostName}
      active="Cards"
      eyebrow={<span data-tour="page-crumb">Your cards › {data.title}</span>}
      title={<span data-tour="page-title">{data.title}</span>}
      subtitle={partyDay(data) + (data.time ? " · " + timeLabel(data.time) : "")}
    >
      <div className="space-y-5">{children}</div>
    </TourHostShell>
  );
}

/** v6.12 check-in: one reminder action (a once-only email + a message for the host's own group text). */
export function HostCheckScreen({ data, update, act }: ScreenProps) {
  const later = useLater();
  const { say, node } = useToast();
  const [emailed, setEmailed] = useState(Boolean(data.reminded));
  const [copied, setCopied] = useState(Boolean(data.groupTextCopied));
  const remind = () => {
    if (emailed) return;
    setEmailed(true);
    update({ reminded: true });
    say("Reminder emailed to 4 people.");
    act({ on: "click", target: "remind-shop" });
  };
  const copy = () => {
    setCopied(true);
    update({ groupTextCopied: true });
    say("Copied. Paste it into your group text.");
    act({ on: "click", target: "copy-group" });
    later(() => act({ on: "event", target: "group-copied" }), 900);
  };
  return (
    <HostFrame data={data}>
      {node}
      <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-line/60" data-tour="gift-status">
        <h2 className="flex items-center gap-2 font-display text-xl font-semibold">
          <Icon name="gift" className="h-5 w-5 text-berry" /> Secret Santa
        </h2>
        <p className="mt-2 text-lg font-semibold" data-testid="gift-status-line" data-tour="gift-status-line">
          7 days to go. 4 of 9 still need to buy a gift.
        </p>
        <p className="mt-1 text-sm text-muted">Still shopping: {NEED_BUY.join(", ")}. You see who has bought, never who they&apos;re buying for.</p>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <button type="button" className="btn btn-pine" onClick={remind} disabled={emailed} data-tour="remind-shop">
            <Icon name="mail" className="h-4 w-4" />
            {emailed ? "Reminder emailed" : "Remind the 4 still shopping"}
          </button>
          <button type="button" className={"btn " + (emailed ? "btn-gold" : "btn-outline")} onClick={copy} data-tour="copy-group">
            <Icon name="copy" className="h-4 w-4" />
            {copied ? "Copied" : "Copy a message for your group text"}
          </button>
        </div>
        <p className="mt-2 text-sm text-muted" data-tour="remind-note">
          {emailed
            ? "Emailed the 4 still shopping. Each person gets one reminder email per party, so nobody is nagged."
            : "Emails each of them once (one reminder per person per party). Or paste the message into your own group text, free."}
        </p>
      </section>
    </HostFrame>
  );
}

/** The same message the card page copies (lib/group-text.ts), for the tour's party. */
export function tourGroupText(data: TourData): string {
  return groupTextReminder({
    title: data.title,
    partyDate: data.date,
    today: addDays(data.date, -7),
    hostFirst: data.hostName,
    link: "https://www.yulersvp.com/i/Hx7Kq2Pm",
    santaWord: "Secret Santa",
  });
}

/** The host's own invitation: same page guests get, with "you're the host". */
export function OwnInviteScreen({ data }: ScreenProps) {
  return (
    <InviteFrame data={data} status="You're the host · this is your own invitation">
      <GiftBox data={data}>
        <p className="mt-4 rounded-xl bg-white px-4 py-3 text-sm text-pine ring-1 ring-gold/50" data-tour="own-gift">
          <span className="font-semibold">You&apos;re in.</span> Hosts are in the gift exchange automatically. You&apos;re shopping for <span className="font-semibold">Grandma Rose</span>, and her wish list is just below.
        </p>
        <p className="mt-3 text-sm text-muted">Your own wish list: 2 ideas saved. Add one more so your Secret Santa has a nice choice.</p>
      </GiftBox>
    </InviteFrame>
  );
}

/** v6.13: the invitation's phone line, word for word as the real one (PhoneLine in drop-in-moments.tsx). */
export function TourPhoneLine({ dark = false }: { dark?: boolean }) {
  return (
    <p className={"relative flex items-start gap-2 rounded-2xl px-4 py-3 text-sm ring-1 " + (dark ? "bg-white/[0.08] text-cream ring-white/15" : "bg-white text-pine ring-line/60")} data-tour="dialin-line" data-testid="dialin-line">
      <Icon name="phone" className={"mt-0.5 h-4 w-4 shrink-0 " + (dark ? "text-gold-300" : "text-frost")} />
      <span>
        Prefer the phone? Call <span className={"font-semibold whitespace-nowrap " + (dark ? "text-gold-300" : "text-berry")}>{TOUR_DIALIN.display}</span> and enter{" "}
        <strong className="font-semibold tracking-wide">{TOUR_DIALIN.code}</strong>.
      </span>
    </p>
  );
}

export function PartyDayScreen({ data, act, props }: ScreenProps) {
  const host = props.host === true;
  const who = typeof props.who === "string" ? props.who : undefined;
  const bunny = data.occasion === "easter";
  const online = props.online === true || !data.inPerson;
  const joeOnline = data.joeOnline || online || Boolean(who);
  const next = online
    ? { label: "The party", at: 0, live: false, inMs: 25 * 60_000 }
    : { label: "Gift exchange", at: 0, live: false, inMs: 25 * 60_000 };
  const start = data.time || "18:00";
  const panel = (
    <div className="pd-panel relative overflow-hidden rounded-3xl bg-pine px-6 pt-10 pb-7 text-cream shadow-lift ring-1 ring-gold/40" data-tour={host ? "host-party-now" : "party-day"}>
      <PartyLights />
      <PartySnow />
      <p className="relative text-[11px] font-semibold tracking-[0.3em] text-gold-300 uppercase">{data.title}</p>
      <h2 className="relative mt-1 font-display text-4xl font-semibold">It&apos;s party day!</h2>
      <div className="relative mt-3" data-tour="next-moment">
        <MomentCountdown next={next} />
      </div>
      {(host || joeOnline) && (
        <div className="relative mt-4" data-tour="whos-in">
          <WhosIn people={PEOPLE_IN} />
        </div>
      )}
      {host || joeOnline ? (
        <button type="button" className="btn btn-gold btn-lg join-glow relative mt-5 w-full" onClick={() => act({ on: "click", target: host ? "host-join" : "join-party" })} data-tour={host ? "host-join" : "join-party"}>
          <Icon name="video" className="h-5 w-5" /> {host ? "Open the video room" : "Join the party"}
        </button>
      ) : (
        <div className="relative mt-4 rounded-2xl bg-white/[0.08] px-4 py-3 text-sm ring-1 ring-white/15" data-tour="in-person-today">
          <p className="font-semibold">See you at {timeLabel(start)}</p>
          <p className="whitespace-pre-line text-cream/80">{data.address}</p>
          <p className="mt-2 text-xs text-cream/60">Running late or snowed in? You can join on the video call instead.</p>
        </div>
      )}
      {(host || joeOnline) && data.virtual && <div className="relative mt-3"><TourPhoneLine dark /></div>}
    </div>
  );
  if (!host) return <InviteFrame data={data} who={who} status={who ? (data.partyKind !== "online" ? "✓ You're dropping in by video or phone" : "✓ You're joining online") : online || joeOnline ? (data.partyKind !== "online" ? "✓ You're dropping in by video or phone" : "✓ You're joining online") : "✓ You're coming in person"}>{panel}</InviteFrame>;
  const opted = data.smsOptIn ? 2 : 1;
  return (
    <HostFrame data={data}>
      {panel}
      {!online && (
        <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-line/60" data-tour="party-day-text">
          <h3 className="flex items-center gap-2 font-display text-lg font-semibold">
            <Icon name="phone" className="h-5 w-5 text-berry" /> Texts
          </h3>
          <div className="mt-3 flex flex-wrap items-center gap-3 rounded-2xl bg-pine/5 px-4 py-3 ring-1 ring-pine/20" data-testid="party-day-text-all">
            <button type="button" className="btn btn-sm btn-pine h-auto whitespace-normal text-left" onClick={() => act({ on: "click", target: "party-day-text-all" })}>
              <Icon name="clock" className="h-3.5 w-3.5" />
              Text the party-day reminder to the {opted} who get texts
            </button>
            <span className="text-xs text-muted">Says &ldquo;The party is today at {timeLabel(start).replace(":00 ", "").replace(" PM", "pm").replace(" AM", "am").toLowerCase()}&rdquo; with their link. Once per guest.</span>
          </div>
        </section>
      )}
      {!online && (
        <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-line/60" data-tour="moment-counts">
          <h3 className="font-display text-lg font-semibold">Who&apos;s dropping in, moment by moment</h3>
          <ul className="mt-2 divide-y divide-line/50 text-sm">
            <li className="flex justify-between gap-3 py-2"><span>Hello and welcome, {timeLabel(start)}</span><span className="text-muted">3 · Grandma, Joe, Maya</span></li>
            <li className="flex justify-between gap-3 py-2"><span>Gift exchange, {plus(start, 60)}</span><span className="text-muted">5 · Grandma, Joe, Maya, Linda, Chris</span></li>
            <li className="flex justify-between gap-3 py-2"><span>{bunny ? "Where's the Easter Bunny?" : "Where's Santa?"}, {plus(start, 90)}</span><span className="text-muted">2 · Grandma, Joe</span></li>
          </ul>
          <p className="mt-2 text-xs text-muted" data-tour="host-dialin">Phone dial-in for anyone without a camera: call {TOUR_DIALIN.display} and enter {TOUR_DIALIN.code}. It&apos;s on every online guest&apos;s invitation.</p>
        </section>
      )}
    </HostFrame>
  );
}

/* ------------------------------------------------------------------ */
/* The video party: lobby and room (a copy of the live room's layout) */

export function LobbyScreen({ data, act }: ScreenProps) {
  const g = featuredGuest(data);
  const first = g ? shortName(g.name).replace(/^Uncle /, "") : "there";
  return (
    <div className="min-h-[calc(100dvh-var(--yt-top,52px))] bg-pine-950 px-4 py-10 text-cream">
      <div className="mx-auto max-w-md text-center">
        <p className="text-[11px] font-semibold tracking-[0.3em] text-gold-300 uppercase">{data.title}</p>
        <h1 className="mt-2 font-display text-3xl font-semibold">Merry Christmas, {first}</h1>
        <div className="mx-auto mt-5 flex aspect-video w-full items-center justify-center rounded-3xl bg-[radial-gradient(ellipse_at_center,#2d5c45,#0d231a)] ring-1 ring-gold/30">
          <Avatar name={g?.name ?? "You"} className="h-20 w-20 text-2xl ring-4 ring-gold/40" />
        </div>
        <div className="mt-3 flex justify-center gap-2 text-xs text-cream/75">
          <span className="rounded-full bg-white/10 px-3 py-1.5">Camera on</span>
          <span className="rounded-full bg-white/10 px-3 py-1.5">Mic on</span>
        </div>
        <div className="mt-4 rounded-2xl bg-white/[0.06] px-4 py-3 text-left ring-1 ring-gold/25" data-tour="lobby-whos-in">
          <WhosIn people={PEOPLE_IN} />
          <p className="mt-1.5 text-xs text-cream/60">They&apos;ll see you the moment you join.</p>
        </div>
        <button type="button" className="btn btn-gold btn-lg join-glow mt-5 w-full" onClick={() => act({ on: "click", target: "lobby-join" })} data-tour="lobby-join">
          Join now
        </button>
      </div>
    </div>
  );
}

type Tile = { name: string; phone?: boolean; host?: boolean; you?: boolean };

export const RECIPE = {
  title: "Grandma's gingerbread",
  ingredients: ["3 cups flour", "1 cup molasses", "2 tsp ginger", "1 tsp cinnamon", "1/2 cup butter", "1 egg"],
  steps: [
    "Whisk the flour, ginger and cinnamon in a big bowl.",
    "Beat the butter and molasses until smooth, then add the egg.",
    "Stir the dry mix into the wet until a soft dough forms.",
    "Chill the dough for 30 minutes.",
    "Roll it out and cut your shapes.",
    "Bake 10 minutes at 350°F.",
  ],
};

/**
 * The room's modes (one RoomScreen stays on screen between steps):
 * - arrive / moment: arrivals, then the gift-exchange celebration
 * - cook / cookHost: the baking moment starts and the recipe opens by itself in the side panel
 * - santa: the same side panel, switched to "Where's Santa?" (v6.13: a toggle, not a second overlay)
 * - bunny: an Easter party: the panel shows the Easter Bunny (refresher)
 * - doc / docJoe: "Show my recipe page as-is": the host turns pages and zooms; everyone follows
 * - phoneArrive: someone calls in from a landline and shows up as a phone tile
 * The side panel never covers a face: tiles reflow beside it (laptop and desktop) or into a
 * strip above it (phone), and it ends above the tour's subtitle bar.
 */
type RoomMode = "arrive" | "moment" | "santa" | "cook" | "cookHost" | "bunny" | "doc" | "docJoe" | "phoneArrive" | "schedule";

export function RoomScreen({ data, act, props, settled = true }: ScreenProps) {
  const mode = (props.mode as RoomMode) ?? "arrive";
  const caller = (props.caller as string) ?? "Grandma Rose";
  const joePhone = data.joinWay === "phone" && data.joeOnline;
  const hostView = mode === "cookHost" || mode === "doc" || mode === "phoneArrive" || mode === "bunny" || props.host === true || !data.joeOnline || joePhone;
  const later = useLater();
  const { say, node } = useToast();
  const g = featuredGuest(data);
  const [arrived, setArrived] = useState(mode !== "arrive" && mode !== "phoneArrive");
  const [celebrate, setCelebrate] = useState<number | null>(null);
  const [tab, setTab] = useState<"cook" | "tracker">(mode === "bunny" || mode === "santa" ? "tracker" : "cook");
  const [ready, setReady] = useState<null | "ready" | "wait">(null);
  const [big, setBig] = useState(false);
  // v6.15: phone callers can only talk. When one "says" something it shows as sound ripples on her tile and a caption bubble.
  const [said, setSaid] = useState<null | { who: string; text: string }>(null);
  const [step, setStep] = useState(1);
  const [counts, setCounts] = useState({ ready: 3, wait: 1 });
  const [doc, setDoc] = useState({ page: mode === "docJoe" ? 2 : 1, zoom: mode === "docJoe" ? 1.5 : 1, y: mode === "docJoe" ? 0.12 : 0 });
  const [panelOpen, setPanelOpen] = useState(mode !== "arrive" && mode !== "moment" && mode !== "phoneArrive" && mode !== "bunny" && mode !== "schedule" && mode !== "santa");
  // v6.16: the room's Schedule (the real ScheduleSheet), Now / Up next, in the same side-panel place.
  const [sched, setSched] = useState(false);
  const [startedKeys, setStartedKeys] = useState<string[]>([]);
  // v6.12: arrivals and the celebration start once the transition card is gone, so they're seen.
  const started = useRef<string | null>(null);
  useEffect(() => {
    if (!settled || started.current === mode) return;
    started.current = mode;
    if (mode === "arrive" || mode === "phoneArrive") {
      later(() => {
        setArrived(true);
        say((mode === "phoneArrive" ? caller : joePhone ? "Uncle Joe" : "Grandma Rose") + " just joined by phone");
      }, 1400);
      if (mode === "arrive") later(() => say("Maya just arrived"), 4200);
      later(() => act({ on: "event", target: "arrived" }), mode === "arrive" ? 5600 : 3400);
    }
    if (mode === "moment") {
      later(() => {
        setPanelOpen(false);
        setSched(false);
        setCelebrate(Date.now());
        act({ on: "event", target: "celebrate" });
      }, 1200);
      later(() => act({ on: "event", target: "celebrated" }), 5600);
    }
    if (mode === "cook" || mode === "doc") {
      // The baking moment opens the recipe by itself, in the one side panel.
      later(() => {
        setTab("cook");
        setPanelOpen(true);
        say(data.hostName + " started the baking moment");
      }, 0);
    }
    if (mode === "cookHost") {
      later(() => setSaid({ who: "Grandma Rose", text: "I'm ready, let's go to the group!" }), 1300);
      later(() => setCounts({ ready: 4, wait: 1 }), 2200);
      later(() => act({ on: "event", target: "phone-said" }), 1500);
    }
    if (mode === "docJoe") later(() => say("Following " + data.hostName), 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per mode (the room stays on screen between steps)
  }, [mode, settled]);
  const phoneTile = (name: string) => ({ name, phone: true });
  const online = data.partyKind === "online";
  const tiles: Tile[] = [
    // v6.24: at an Online Party there is no party cam, so the host is one tile like everyone else.
    ...(online && hostView ? [] : [{ name: online ? data.hostName : data.hostName + "'s living room", host: true }]),
    ...(arrived || mode === "arrive" ? [] : []),
    ...(mode === "phoneArrive"
      ? [...(caller === "Grandma Rose" ? [] : [phoneTile("Grandma Rose")]), ...(arrived ? [phoneTile(caller)] : [])]
      : arrived
        ? [...(g?.name === "Grandma Rose" ? [] : [phoneTile("Grandma Rose")]), ...(joePhone ? [phoneTile("Uncle Joe")] : [])]
        : []),
    // v6.24: the guest we follow appears once, as their own tile.
    ...[{ name: "Aunt Linda" }, ...(mode !== "arrive" || arrived ? [{ name: "Maya Chen" }] : []), { name: "Chris Rivera" }].filter((t) => t.name !== g?.name),
    hostView ? { name: data.hostName, host: true, you: true } : { name: g?.name ?? "You", you: true },
  ];
  const phones = tiles.filter((t) => t.phone).length;
  const bunny = mode === "bunny" || data.occasion === "easter";
  const isDoc = mode === "doc" || mode === "docJoe";
  const hasRecipe = mode !== "bunny" && (isDoc || mode === "cook" || mode === "cookHost" || data.partyKind === "online" || (data as { recipeStory?: boolean }).recipeStory === true);
  const open = panelOpen || sched;
  const schedTimes = demoTimes(data.time);
  const schedMoments = demoMoments(data.time);
  const schedNow = (clockMinutes(schedTimes.gifts) as number) + 2;
  const trackerBtn = bunny ? "🐰 Where's the Easter Bunny?" : "🎅 Where's Santa?";
  return (
    <div className="relative min-h-[calc(100dvh-var(--yt-top,52px))] overflow-hidden bg-pine-950 text-cream" data-testid="tour-room" style={{ "--tp-w": "min(44vw,34rem)" } as React.CSSProperties}>
      {node}
      {/* The celebration belongs to the gift-exchange step only (no banner over later steps). */}
      {celebrate && mode === "moment" && <MomentCelebration key={celebrate} label="Gift exchange" />}
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-2.5">
        <p className="truncate font-display text-lg font-semibold">{data.title}</p>
        <p className="shrink-0 rounded-full bg-white/10 px-3 py-1 text-xs">
          {tiles.length} here{phones ? " · " + phones + " by phone" : ""}
        </p>
      </div>
      <div
        className={
          open
            ? "flex gap-2 overflow-x-auto p-2 sm:grid sm:w-[calc(100%-var(--tp-w)-1.5rem)] sm:grid-cols-2 sm:gap-2 sm:overflow-visible sm:p-3 lg:grid-cols-3"
            : "grid grid-cols-2 gap-2 p-3 sm:grid-cols-3"
        }
        data-tour="room-grid"
      >
        {tiles.map((t) => (
          <div
            key={t.name}
            className={
              "relative flex aspect-video items-center justify-center overflow-hidden rounded-2xl ring-1 " +
              (open ? "w-36 shrink-0 sm:w-auto " : "") +
              (t.phone ? "bg-[#1c3a2e] ring-gold/40 arrive-toast" : "bg-[radial-gradient(ellipse_at_center,#2d5c45,#0d231a)] ring-white/10")
            }
            data-tour={t.phone ? (t.name === "Uncle Joe" || (mode === "phoneArrive" && t.name === caller) ? "phone-tile-new" : "phone-tile") : undefined}
            data-testid="room-tile"
          >
            {t.phone && said?.who === t.name && (
              <span aria-hidden="true">
                <span className="yt-talk-ring" />
                <span className="yt-talk-ring" style={{ animationDelay: "0.6s" }} />
                <span className="yt-talk-ring" style={{ animationDelay: "1.2s" }} />
              </span>
            )}
            {t.phone ? (
              <span className={"relative flex flex-col items-center gap-1 " + (open ? "text-[11px]" : "text-sm") + (said?.who === t.name ? " -translate-y-[1.35rem] sm:-translate-y-[1.6rem]" : "")}>
                <span className={open || said?.who === t.name ? "text-xl" : "text-3xl"} aria-hidden="true">☎</span>
                <span className={open || said?.who === t.name ? "sr-only" + (said?.who === t.name ? "" : " sm:not-sr-only") : "max-sm:sr-only"}>{t.name} · on the phone</span>
              </span>
            ) : (
              <Avatar name={t.name} className={open ? "h-9 w-9 text-sm sm:h-12 sm:w-12 sm:text-base" : "h-14 w-14 text-lg"} />
            )}
            {t.phone && said?.who === t.name && (
              <span className="yt-pop absolute inset-x-1.5 bottom-6 z-10 rounded-xl bg-cream px-2 py-1 text-center text-[10px] leading-tight font-semibold text-pine shadow-lg sm:bottom-7 sm:px-2.5 sm:py-1.5 sm:text-[12px]" data-testid="phone-said" data-tour="phone-said">
                <span className="text-berry">{said.who.split(" ")[0]} {said.who.split(" ")[1]}:</span> &ldquo;{said.text}&rdquo;
              </span>
            )}
            <span className="absolute bottom-1.5 left-1.5 max-w-[calc(100%-0.75rem)] truncate rounded-full bg-black/45 px-2 py-0.5 text-[11px] sm:text-xs">
              {t.you ? "You" : t.name}
              {t.host && !t.you ? " · host" : ""}
            </span>
          </div>
        ))}
      </div>
      {!open && (
        <div className="flex flex-wrap justify-center gap-2 px-3 pb-6">
          <button type="button" className="btn btn-sm btn-outline-light">Mic</button>
          <button type="button" className="btn btn-sm btn-outline-light">Camera</button>
          <button type="button" className="btn btn-sm btn-outline-light">✋ Raise hand</button>
          <button
            type="button"
            className="btn btn-sm btn-outline-light"
            onClick={() => {
              setSched(true);
              setPanelOpen(false);
              act({ on: "click", target: "schedule-open" });
            }}
            data-tour="schedule-open"
            data-testid="schedule-open"
          >
            🕒 Schedule
          </button>
          {(data.secretSanta !== undefined || bunny) && (
            <button
              type="button"
              className="btn btn-sm btn-gold"
              onClick={() => {
                setTab("tracker");
                setPanelOpen(true);
                act({ on: "event", target: "santa-open" });
              }}
              data-tour="santa-open"
            >
              {trackerBtn}
            </button>
          )}
        </div>
      )}
      {sched && (
        <ScheduleSheet
          tour
          moments={schedMoments}
          zone={null}
          started={startedKeys}
          mine={hostView ? [] : data.moments616 ?? ["gifts"]}
          isHost={hostView}
          nowOverride={schedNow}
          onStart={(m) => {
            setStartedKeys((k) => [...k, m.key]);
            say(m.label + " is starting now");
            act({ on: "click", target: "start-now" });
          }}
          onClose={() => setSched(false)}
        />
      )}
      {panelOpen && (
        <aside
          className={
            "absolute inset-x-2 top-[9.7rem] bottom-[calc(var(--yt-coach,0px)+1rem)] z-20 flex flex-col overflow-hidden rounded-3xl shadow-lift ring-1 sm:inset-x-auto sm:top-[3.6rem] sm:right-3 sm:bottom-[calc(var(--yt-coach,0px)+1.25rem)] sm:w-[var(--tp-w)] " +
            (tab === "tracker" ? "bg-[#071a33] text-cream ring-white/10" : "bg-cream text-pine ring-gold/40")
          }
          data-tour="side-panel"
          data-testid="tour-side-panel"
        >
          {hasRecipe && (
            <div className={"flex shrink-0 gap-1 p-1.5 " + (tab === "tracker" ? "bg-black/30" : "bg-parchment")} role="tablist" aria-label="Side panel">
              <button type="button" role="tab" aria-selected={tab === "cook"} className={"flex-1 rounded-xl px-2 py-1.5 text-sm font-semibold " + (tab === "cook" ? "bg-gold text-pine-950" : "opacity-75 hover:opacity-100")} onClick={() => setTab("cook")} data-tour="tab-cook">
                🍲 Recipe
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={tab === "tracker"}
                className={"flex-1 rounded-xl px-2 py-1.5 text-sm font-semibold " + (tab === "tracker" ? "bg-gold text-pine-950" : "opacity-75 hover:opacity-100")}
                onClick={() => {
                  setTab("tracker");
                  act({ on: "event", target: "santa-open" });
                }}
                data-tour="tab-santa"
              >
                {trackerBtn.replace("🎅 ", "🛷 ")}
              </button>
            </div>
          )}
          {tab === "tracker" || !hasRecipe ? (
            <TourTrackerPanel bunny={bunny} />
          ) : isDoc ? (
            <TourDocViewer
              view={doc}
              host={mode === "doc"}
              hostName={data.hostName}
              onView={(v) => {
                setDoc(v);
                act({ on: "click", target: v.zoom !== doc.zoom ? "doc-zoom" : "doc-next" });
              }}
            />
          ) : (
            <>
              <div className="flex shrink-0 items-center gap-2 border-b border-line/60 py-1.5 pr-2 pl-4">
                <h2 className="min-w-0 flex-1 truncate font-display text-base font-semibold sm:text-lg">🍲 {RECIPE.title}</h2>
                <button type="button" className="rounded-xl px-2 py-1.5 text-xs font-semibold text-muted hover:bg-parchment sm:text-sm" onClick={() => { setBig((b) => !b); act({ on: "click", target: "cook-bigger" }); }} data-tour="cook-bigger">
                  {big ? "Smaller text" : "Bigger text"}
                </button>
                <button type="button" className="rounded-xl px-2 py-1.5 text-xs font-semibold text-muted hover:bg-parchment sm:text-sm" onClick={() => { say("The print window opens here"); act({ on: "click", target: "cook-print" }); }} data-tour="cook-print">
                  Print
                </button>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
                <span className="rounded-full bg-gold px-3 py-1 text-sm font-bold text-pine-950">
                  Step {step + 1} of {RECIPE.steps.length}
                  {hostView ? ", everyone follows you" : ", following " + data.hostName}
                </span>
                <p className={"mt-3 rounded-3xl bg-white p-4 font-display leading-snug ring-2 ring-gold shadow-[0_0_0_6px_rgb(244_201_93/0.25)] transition sm:p-5 " + (big ? "text-[1.9rem]" : "text-xl sm:text-2xl")} data-tour="cook-step">
                  {amountParts(RECIPE.steps[step]).map((p, i) => (p.amount ? <mark key={i} className="rounded bg-gold/35 px-1 text-pine-950">{p.text}</mark> : <span key={i}>{p.text}</span>))}
                </p>
                {hostView ? (
                  <>
                    <p className="mt-3 rounded-2xl bg-parchment px-4 py-2.5 text-base font-semibold" data-tour="cook-counts">
                      👍 {counts.ready} ready · ✋ {counts.wait} need a minute
                      <span className="block text-sm font-normal text-muted">☎ Grandma Rose is on the phone, so she tells you out loud</span>
                    </p>
                    <div className="mt-3 grid grid-cols-2 gap-3">
                      <button type="button" className="btn btn-outline min-h-12 text-lg" onClick={() => setStep((s) => Math.max(0, s - 1))}>Back</button>
                      <button type="button" className="btn btn-pine min-h-12 text-lg" onClick={() => { setStep((s) => Math.min(RECIPE.steps.length - 1, s + 1)); setCounts({ ready: 0, wait: 0 }); act({ on: "click", target: "cook-next" }); }} data-tour="cook-next">Next</button>
                    </div>
                  </>
                ) : (
                  <div className="mt-3 grid grid-cols-2 gap-3" data-tour="cook-react">
                    <button type="button" className={"btn min-h-12 text-base " + (ready === "ready" ? "btn-pine" : "btn-outline")} onClick={() => { setReady("ready"); act({ on: "click", target: "cook-ready" }); }} data-tour="cook-ready">👍 Ready</button>
                    <button type="button" className={"btn min-h-12 text-base " + (ready === "wait" ? "btn-pine" : "btn-outline")} onClick={() => { setReady("wait"); act({ on: "click", target: "cook-ready" }); }} data-tour="cook-wait">✋ Need a minute</button>
                  </div>
                )}
                <details className="mt-4 rounded-2xl bg-white ring-1 ring-line/60">
                  <summary className="cursor-pointer px-4 py-3 font-semibold">Ingredients · {RECIPE.ingredients.length}</summary>
                  <ul className="px-4 pb-3 text-sm">{RECIPE.ingredients.map((i) => <li key={i}>{i}</li>)}</ul>
                </details>
              </div>
            </>
          )}
        </aside>
      )}
    </div>
  );
}

/** v6.13 "Show my recipe page as-is" in the room: page flip, zoom and scroll; the host leads, everyone follows. */
export function TourDocViewer({ view, host, hostName, onView }: { view: { page: number; zoom: number; y: number }; host: boolean; hostName: string; onView: (v: { page: number; zoom: number; y: number }) => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const id = window.requestAnimationFrame(() => el.scrollTo({ top: view.y * Math.max(0, el.scrollHeight - el.clientHeight), behavior: "smooth" }));
    return () => window.cancelAnimationFrame(id);
  }, [view]);
  const zooms = [1, 1.5, 2];
  const btn = "flex h-9 w-9 items-center justify-center rounded-full bg-pine/10 text-pine hover:bg-pine/15 disabled:opacity-30";
  return (
    <div className="flex min-h-0 flex-1 flex-col" data-tour="doc-viewer">
      <div className="flex shrink-0 items-center gap-2 border-b border-line/60 py-1.5 pr-2 pl-4">
        <h2 className="min-w-0 flex-1 truncate font-display text-base font-semibold sm:text-lg">📄 Grandma&apos;s recipe card</h2>
        <span className="rounded-full bg-parchment px-2.5 py-1 text-xs font-semibold" data-tour="doc-follow">{host ? "Everyone sees what you see" : "Following " + hostName}</span>
      </div>
      <div ref={box} className="min-h-0 flex-1 overflow-auto bg-[#e9e2d2] p-3" data-testid="doc-scroll">
        <div className="mx-auto origin-top transition-[width] duration-500" style={{ width: Math.round(view.zoom * 100) + "%" }}>
          <ScannedPage page={view.page} />
        </div>
      </div>
      <div className="flex shrink-0 items-center justify-between gap-2 border-t border-line/60 px-3 py-2" data-tour="doc-controls">
        {host ? (
          <>
            <button type="button" className={btn} disabled={view.page <= 1} onClick={() => onView({ ...view, page: view.page - 1, y: 0 })} aria-label="Previous page">‹</button>
            <span className="flex items-center gap-1" data-tour="doc-zoom">
              <button type="button" className={btn} disabled={view.zoom <= 1} onClick={() => onView({ ...view, zoom: zooms[Math.max(0, zooms.indexOf(view.zoom) - 1)] })} aria-label="Zoom out">−</button>
              <span className="w-12 text-center text-xs font-semibold">{view.zoom === 1 ? "Fit" : Math.round(view.zoom * 100) + "%"}</span>
              <button type="button" className={btn} disabled={view.zoom >= 2} onClick={() => onView({ ...view, zoom: zooms[Math.min(zooms.length - 1, zooms.indexOf(view.zoom) + 1)], y: 0.12 })} aria-label="Zoom in" data-tour="doc-zoom-in">+</button>
            </span>
            <span className="text-xs text-muted">Page {view.page} of 2</span>
            <button type="button" className={btn} disabled={view.page >= 2} onClick={() => onView({ ...view, page: view.page + 1, y: 0 })} aria-label="Next page" data-tour="doc-next">›</button>
          </>
        ) : (
          <p className="w-full text-center text-xs text-muted">
            Page {view.page} of 2 · {view.zoom === 1 ? "Fit" : Math.round(view.zoom * 100) + "%"} · {hostName} turns the pages
          </p>
        )}
      </div>
    </div>
  );
}

/** A photographed recipe card (two pages), drawn so it looks like a scan. */
function ScannedPage({ page }: { page: number }) {
  const lines = page === 1 ? RECIPE.ingredients : RECIPE.steps;
  return (
    <div className="aspect-[3/4] w-full rotate-[-0.6deg] rounded-sm bg-[#fdf9ef] p-[7%] font-serif text-[#3b3226] shadow-[0_8px_20px_-8px_rgb(0_0_0/0.45)] ring-1 ring-black/10" style={{ backgroundImage: "repeating-linear-gradient(transparent 0 23px, rgb(120 150 200 / 0.25) 23px 24px)" }} data-testid="scanned-page">
      <p className="text-[clamp(14px,2.4cqw,24px)] italic">{page === 1 ? "Grandma's gingerbread" : "Method"}</p>
      <ol className={"mt-3 space-y-1.5 text-[13px] leading-snug " + (page === 2 ? "list-decimal pl-5" : "")}>
        {lines.map((l) => (
          <li key={l} className="italic">{page === 1 ? "· " + l : l}</li>
        ))}
      </ol>
      <p className="mt-4 text-right text-[12px] italic opacity-70">{page === 1 ? "— Rose, 1987" : "Makes about 24. Ice when cool!"}</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Adding a recipe: paste the text or upload a PDF                     */

const PASTED = "Grandma's gingerbread\n\nIngredients\n" + RECIPE.ingredients.join("\n") + "\n\nSteps\n" + RECIPE.steps.join("\n");

/** A recipe page's schema.org data, as a recipe site publishes it (parsed by the real importer). */
const SAMPLE_RECIPE_PAGE =
  '<script type="application/ld+json">' +
  JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Recipe",
    name: "Grandma's gingerbread",
    recipeIngredient: RECIPE.ingredients,
    // Three long paragraphs, as many recipe sites write them; the importer splits them into six steps.
    recipeInstructions: [
      { "@type": "HowToStep", text: RECIPE.steps[0] + " " + RECIPE.steps[1] },
      { "@type": "HowToStep", text: RECIPE.steps[2] + " " + RECIPE.steps[3] },
      { "@type": "HowToStep", text: RECIPE.steps[4] + " " + RECIPE.steps[5] },
    ],
  }) +
  "</script>";

/** v6.13: the example recipe site the host copies the address from (components/tour/screens/v613.tsx). */
export const RECIPE_SITE_URL = "https://www.hearthandcrumb.example/recipes/grandmas-gingerbread";
const HOWS = [
  { id: "page", label: "Show my recipe page as-is", detail: "A PDF, or photos of the pages" },
  { id: "steps", label: "Turn a recipe link or text into steps", detail: "We tidy it into one step at a time" },
  { id: "type", label: "Type it in myself", detail: "Ingredients and steps, with timers" },
] as const;
const SCANS = ["gingerbread-page-2.jpg", "gingerbread-page-1.jpg"];

export function RecipeAddScreen({ data, update, act, props }: ScreenProps) {
  const later = useLater();
  const [how, setHow] = useState<"page" | "steps" | "type">((props.how as "page" | "steps" | "type") ?? "steps");
  const [scans, setScans] = useState<string[]>([]);
  const [link, setLink] = useState("");
  const [pasteShown, setPasteShown] = useState(false);
  const [title, setTitle] = useState("");
  const [ing, setIng] = useState("");
  const [steps, setSteps] = useState("");
  const [reading, setReading] = useState<null | "link" | "pdf">(null);
  const [shared, setShared] = useState(data.recipeAdded);
  const fillFromPage = () => {
    const r = recipeFromHtml(SAMPLE_RECIPE_PAGE);
    if (!r) return;
    setTitle(r.title);
    setIng(r.ingredients.join("\n"));
    setSteps(tidySteps(r.steps).join("\n"));
  };
  const fillFrom = (text: string) => {
    const p = parseRecipeText(text);
    if (!p) return;
    setTitle(p.title);
    setIng(p.ingredients);
    setSteps(tidySteps(p.steps.split("\n")).join("\n"));
  };
  return (
    <HostFrame data={data}>
      <section className="rounded-2xl bg-pine p-4 text-cream shadow-lift ring-1 ring-gold/40 sm:p-5" data-tour="recipe-add">
        <h2 className="font-display text-xl font-semibold">Share a recipe for the party</h2>
        <p className="text-sm text-cream/70">Everyone can open it on party day and cook along.</p>
        <fieldset className="mt-3 grid gap-1.5 sm:grid-cols-3" data-tour="recipe-how">
          <legend className="sr-only">How do you want to add it?</legend>
          {HOWS.map((h) => (
            <button key={h.id} type="button" onClick={() => { setHow(h.id); act({ on: "click", target: "how-" + h.id }); }} className={"rounded-xl px-3 py-2 text-left ring-1 " + (how === h.id ? "bg-gold text-pine-950 ring-gold" : "bg-white/[0.06] text-cream ring-white/15 hover:bg-white/10")} aria-pressed={how === h.id} data-tour={"how-" + h.id}>
              <span className="block text-sm font-semibold leading-snug">{h.label}</span>
              <span className="block text-xs opacity-75">{h.detail}</span>
            </button>
          ))}
        </fieldset>
        {how === "page" && (
          <div className="mt-4 space-y-2" data-tour="page-upload">
            <button type="button" className="flex w-full flex-col items-center gap-1 rounded-2xl border border-dashed border-white/25 px-4 py-4 text-sm hover:border-gold/60" onClick={() => { setScans(SCANS); act({ on: "click", target: "pick-pages" }); }} data-tour="pick-pages">
              <Icon name="book" className="h-5 w-5 text-gold-300" />
              <span className="font-semibold">{scans.length ? "Add more pages" : "Choose a PDF, or photos of the pages"}</span>
              <span className="text-xs text-cream/55">A scan or a phone photo of the recipe card is fine.</span>
            </button>
            {scans.length > 0 && (
              <ol className="space-y-1.5" data-tour="picked-pages">
                {scans.map((f, i) => (
                  <li key={f} className="flex items-center gap-2 rounded-xl bg-white/[0.07] p-2 text-sm ring-1 ring-white/10">
                    <span className="w-14 text-xs font-semibold text-cream/60">Page {i + 1}</span>
                    <span className="h-10 w-8 shrink-0 rounded bg-[#fdf9ef] ring-1 ring-black/10" aria-hidden="true" />
                    <span className="min-w-0 flex-1 truncate">{f}</span>
                    <button type="button" className="rounded-lg px-2 py-1 hover:bg-white/10 disabled:opacity-30" disabled={i === 0} onClick={() => { const n = scans.slice(); [n[i - 1], n[i]] = [n[i], n[i - 1]]; setScans(n); act({ on: "click", target: "page-up" }); }} aria-label={"Move page " + (i + 1) + " up"} data-tour={i === 1 ? "page-up" : undefined}>↑</button>
                    <button type="button" className="rounded-lg px-2 py-1 hover:bg-white/10 disabled:opacity-30" disabled={i === scans.length - 1} aria-label={"Move page " + (i + 1) + " down"}>↓</button>
                  </li>
                ))}
              </ol>
            )}
            <p className="text-xs text-cream/60">In the party room you turn the pages and zoom, and everyone&apos;s view follows yours.</p>
          </div>
        )}
        {how === "type" && (
          <p className="mt-4 rounded-xl bg-white/[0.06] px-3 py-2 text-sm text-cream/80 ring-1 ring-white/10">Type the ingredients, then add steps one at a time. Move or delete any step, and give it a timer if it needs one.</p>
        )}
        {how === "steps" && (<>
        <WalkHint tone="dark" button="Load recipe" className="mt-4" />
        <p className="mt-3 text-sm text-cream/80" data-tour="recipe-link-help">Paste the web address of any recipe page, like one from your favorite cooking site. Or paste the recipe text, or upload a PDF.</p>
        <div className="relative mt-2 flex gap-2" data-tour="recipe-link-row">
          {pasteShown && !link && (
            <button type="button" className="yt-pop absolute -top-9 left-3 z-10 rounded-lg bg-black/85 px-3 py-1.5 text-[13px] font-semibold text-white shadow-lg" onClick={() => { setLink(RECIPE_SITE_URL); setPasteShown(false); act({ on: "click", target: "link-paste" }); }} data-tour="link-paste">
              Paste
            </button>
          )}
          <input value={link} onChange={(e) => setLink(e.target.value)} onClick={() => { if (!link) { setPasteShown(true); act({ on: "click", target: "link-input" }); } }} placeholder="Paste a link to a recipe page" aria-label="Link to a recipe page" className="min-w-0 flex-1 rounded-xl bg-white/10 px-3 py-2 text-sm text-cream ring-1 ring-white/15 placeholder:text-cream/45" data-tour="link-input" />
          <button
            type="button"
            className="btn btn-sm btn-gold shrink-0"
            onClick={() => {
              setReading("link");
              act({ on: "click", target: "recipe-link-load" });
              later(() => {
                setReading(null);
                fillFromPage();
                act({ on: "event", target: "recipe-loaded" });
              }, 1100);
            }}
            data-tour="recipe-link-load"
          >
            {reading === "link" ? "Loading…" : "Load recipe"}
          </button>
        </div>
        {title && <p className="mt-2 text-xs text-cream/65" data-tour="recipe-why">Why it comes out neat: most recipe sites include step-by-step recipe info behind the page. We read that, then tidy it: one thing per step, amounts and timers marked.</p>}
        <div className="mt-2 flex flex-wrap gap-2 text-sm">
          <button type="button" className="btn btn-sm btn-outline-light" onClick={() => { fillFrom(PASTED); act({ on: "click", target: "recipe-paste" }); act({ on: "event", target: "recipe-loaded" }); }} data-tour="recipe-paste">
            <Icon name="copy" className="h-4 w-4" /> Or paste the text
          </button>
          <button type="button" className="btn btn-sm btn-outline-light" onClick={() => { setReading("pdf"); act({ on: "click", target: "recipe-pdf" }); later(() => { setReading(null); fillFrom(PASTED); act({ on: "event", target: "recipe-loaded" }); }, 1300); }} data-tour="recipe-pdf">
            <Icon name="book" className="h-4 w-4" /> {reading === "pdf" ? "Reading gingerbread.pdf…" : "Or upload a PDF"}
          </button>
        </div>
        </>)}
        {title && (
          <div className="mt-4 space-y-3 text-sm" data-tour="recipe-fields">
            <label className="block font-semibold">Recipe name<input value={title} onChange={(e) => setTitle(e.target.value)} className="mt-1 block w-full rounded-xl bg-white/10 px-3 py-2 text-cream ring-1 ring-white/15" /></label>
            <RecipePreview ingredients={ing} steps={steps} />
          </div>
        )}
        <button type="button" disabled={how === "page" ? scans.length === 0 : !title} className="btn btn-gold mt-4 w-full" onClick={() => { setShared(true); update({ recipeAdded: true }); act({ on: "click", target: "recipe-share" }); later(() => act({ on: "event", target: "recipe-shared" }), 1200); }} data-tour="recipe-share">
          {shared ? "Shared ✓" : "Share the recipe"}
        </button>
      </section>
    </HostFrame>
  );
}

/** v6.12: the real globe, over the far side of the Earth from the party. v6.13: Santa or the Easter Bunny, inside the one side panel. */
function TourTrackerPanel({ bunny = false }: { bunny?: boolean }) {
  const [where, setWhere] = useState<{ city: string; country: string; next: string | null } | null>(null);
  const who = bunny ? "The Easter Bunny" : "Santa";
  return (
    <div className="flex min-h-0 flex-1 flex-col" data-tour="santa-panel" data-testid={bunny ? "bunny-panel" : "santa-panel"}>
      <RoomGlobe timeZone="America/New_York" tracker={bunny ? "bunny" : "santa"} className="min-h-0 flex-1" onState={setWhere} />
      <div className="shrink-0 border-t border-white/10 px-4 py-2.5" data-tour="santa-where">
        <p className="font-display text-base font-semibold sm:text-lg">{where ? who + " is over " + [where.city, where.country].filter(Boolean).join(", ") : who + " is getting ready"}</p>
        <p className="text-xs text-cream/70 sm:text-sm">The middle of the night there, on the far side of the world. Everyone in the room sees the same globe.</p>
      </div>
    </div>
  );
}
