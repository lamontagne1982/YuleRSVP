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
import { TourHostShell } from "@/components/tour/screens/parts";
import { parseRecipeText } from "@/lib/shared-items";
import { amountParts, recipeFromHtml, tidySteps } from "@/lib/recipe-import";
import { RecipePreview } from "@/components/recipe-preview";
import { featuredGuest, giftRecipient, shortName } from "@/lib/tour/helpers";
import type { TourData } from "@/lib/tour/types";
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

function useToast() {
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

function useLater() {
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);
  return (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };
}

function partyDay(d: TourData) {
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
const plus = (hhmm: string, minutes: number) => {
  const [h, m] = hhmm.split(":").map(Number);
  const t = (h || 18) * 60 + (m || 0) + minutes;
  return timeLabel(String(Math.floor(t / 60) % 24).padStart(2, "0") + ":" + String(t % 60).padStart(2, "0"));
};

/** The invitation page around a section (same backdrop and card as the real invitation). */
function InviteFrame({ data, children, status }: { data: TourData; children: React.ReactNode; status?: string }) {
  const g = featuredGuest(data);
  return (
    <div className="min-h-[calc(100dvh-52px)] bg-pine-950 px-4 py-8 sm:py-12">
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

const replyStatus = (d: TourData) => (d.joeOnline ? "✓ You're joining online" : "✓ You're coming in person");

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

export function StoreScreen({ data, update, act }: ScreenProps) {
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
    <div className="min-h-[calc(100dvh-52px)] bg-[#f6f7f9] text-[#1d2733]" data-testid="sample-store">
      <div className="bg-[#fff4d6] px-4 py-2 text-center text-xs font-semibold text-[#6b4e00]" data-tour="store-label">
        Example checkout · a made-up store, to show how it works. Real stores look different.
      </div>
      <header className="flex items-center justify-between border-b border-[#e3e6ea] bg-white px-5 py-3">
        <p className="text-lg font-bold tracking-tight">Maple &amp; Co. <span className="text-xs font-normal text-[#6b7480]">(example store)</span></p>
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
function HostFrame({ data, children }: { data: TourData; children: React.ReactNode }) {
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

export function PartyDayScreen({ data, act, props }: ScreenProps) {
  const host = props.host === true;
  const online = props.online === true || !data.inPerson;
  const joeOnline = data.joeOnline || online;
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
      {(host || joeOnline) && !online && <p className="relative mt-3 text-center text-xs text-cream/60">No camera? Call 1-555-0100 and enter 4821 to join by phone.</p>}
    </div>
  );
  if (!host) return <InviteFrame data={data} status={online || joeOnline ? "✓ You're joining online" : "✓ You're coming in person"}>{panel}</InviteFrame>;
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
              Text the party-day reminder to the {opted} who opted in
            </button>
            <span className="text-xs text-muted">Says &ldquo;The party is today at {timeLabel(start).replace(":00 ", "").replace(" PM", "pm").replace(" AM", "am").toLowerCase()}&rdquo; with their link. Once per guest.</span>
          </div>
        </section>
      )}
      {!online && (
        <section className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-line/60" data-tour="moment-counts">
          <h3 className="font-display text-lg font-semibold">Who&apos;s joining online, moment by moment</h3>
          <ul className="mt-2 divide-y divide-line/50 text-sm">
            <li className="flex justify-between gap-3 py-2"><span>Hello and welcome, {timeLabel(start)}</span><span className="text-muted">3 · Grandma, Joe, Maya</span></li>
            <li className="flex justify-between gap-3 py-2"><span>Gift exchange, {plus(start, 60)}</span><span className="text-muted">5 · Grandma, Joe, Maya, Linda, Chris</span></li>
            <li className="flex justify-between gap-3 py-2"><span>Where&apos;s Santa?, {plus(start, 90)}</span><span className="text-muted">2 · Grandma, Joe</span></li>
          </ul>
          <p className="mt-2 text-xs text-muted">You can join from your phone too: call 1-555-0100 and enter 4821.</p>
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
    <div className="min-h-[calc(100dvh-52px)] bg-pine-950 px-4 py-10 text-cream">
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

const RECIPE = {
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

export function RoomScreen({ data, act, props, settled = true }: ScreenProps) {
  const mode = (props.mode as "arrive" | "moment" | "santa" | "cook" | "cookHost") ?? "arrive";
  const hostView = mode === "cookHost" || props.host === true || !data.joeOnline;
  const later = useLater();
  const { say, node } = useToast();
  const g = featuredGuest(data);
  const [arrived, setArrived] = useState(mode !== "arrive");
  const [celebrate, setCelebrate] = useState<number | null>(null);
  const [santa, setSanta] = useState(false);
  const [ready, setReady] = useState<null | "ready" | "wait">(null);
  const [big, setBig] = useState(false);
  const [step, setStep] = useState(1);
  const [counts, setCounts] = useState({ ready: 3, wait: 1 });
  // v6.12: arrivals and the celebration start once the transition card is gone, so they're seen.
  const started = useRef<string | null>(null);
  useEffect(() => {
    if (!settled || started.current === mode) return;
    started.current = mode;
    if (mode === "arrive") {
      later(() => {
        setArrived(true);
        say("Grandma Rose just joined by phone");
      }, 1400);
      later(() => say("Maya just arrived"), 4200);
      later(() => act({ on: "event", target: "arrived" }), 5600);
    }
    if (mode === "moment") {
      later(() => {
        setCelebrate(Date.now());
        act({ on: "event", target: "celebrate" });
      }, 1200);
      later(() => act({ on: "event", target: "celebrated" }), 5600);
    }
    if (mode === "cookHost") later(() => setCounts({ ready: 4, wait: 1 }), 2200);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per mode (the room stays on screen between steps)
  }, [mode, settled]);
  const tiles: Tile[] = [
    { name: data.hostName + "'s living room", host: true },
    ...(arrived ? [{ name: "Grandma Rose", phone: true }] : []),
    { name: "Aunt Linda" },
    ...(mode !== "arrive" || arrived ? [{ name: "Maya Chen" }] : []),
    { name: "Chris Rivera" },
    hostView ? { name: data.hostName, host: true, you: true } : { name: g?.name ?? "You", you: true },
  ];
  const cook = mode === "cook" || mode === "cookHost";
  return (
    <div className="relative min-h-[calc(100dvh-52px)] overflow-hidden bg-pine-950 text-cream" data-testid="tour-room">
      {node}
      {/* The celebration belongs to the gift-exchange step only (no banner over later steps). */}
      {celebrate && mode === "moment" && <MomentCelebration key={celebrate} label="Gift exchange" />}
      <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-2.5">
        <p className="truncate font-display text-lg font-semibold">{data.title}</p>
        <p className="shrink-0 rounded-full bg-white/10 px-3 py-1 text-xs">{tiles.length} here · 1 by phone</p>
      </div>
      <div className={"grid gap-2 p-3 " + (cook ? "sm:grid-cols-2 lg:w-[calc(100%-31rem)] lg:grid-cols-2" : "grid-cols-2 sm:grid-cols-3")} data-tour="room-grid">
        {tiles.map((t) => (
          <div key={t.name} className={"relative flex aspect-video items-center justify-center rounded-2xl ring-1 " + (t.phone ? "bg-[#1c3a2e] ring-gold/40 arrive-toast" : "bg-[radial-gradient(ellipse_at_center,#2d5c45,#0d231a)] ring-white/10")} data-tour={t.phone ? "phone-tile" : undefined}>
            {t.phone ? (
              <span className="flex flex-col items-center gap-1 text-sm">
                <span className="text-3xl" aria-hidden="true">☎</span>
                Grandma Rose · on the phone
              </span>
            ) : (
              <Avatar name={t.name} className="h-14 w-14 text-lg" />
            )}
            <span className="absolute bottom-2 left-2 rounded-full bg-black/45 px-2 py-0.5 text-xs">
              {t.you ? "You" : t.name}
              {t.host && !t.you ? " · host" : ""}
            </span>
          </div>
        ))}
      </div>
      {!cook && (
        <div className="flex flex-wrap justify-center gap-2 px-3 pb-6">
          <button type="button" className="btn btn-sm btn-outline-light">Mic</button>
          <button type="button" className="btn btn-sm btn-outline-light">Camera</button>
          <button type="button" className="btn btn-sm btn-outline-light">✋ Raise hand</button>
          {data.secretSanta !== undefined && (
            <button type="button" className="btn btn-sm btn-gold" onClick={() => { setSanta(true); act({ on: "event", target: "santa-open" }); }} data-tour="santa-open">
              🎅 Where&apos;s Santa?
            </button>
          )}
        </div>
      )}
      {santa && !cook && (
        <TourSantaPanel />
      )}
      {cook && (
        <aside className="absolute inset-x-0 bottom-0 z-20 flex max-h-[70dvh] flex-col rounded-t-3xl bg-cream text-pine shadow-lift sm:inset-y-3 sm:right-3 sm:left-auto sm:max-h-none sm:w-[30rem] sm:rounded-3xl" data-tour="cook-panel">
          <div className="flex items-center gap-2 border-b border-line/60 py-2 pr-2 pl-4">
            <h2 className="min-w-0 flex-1 truncate font-display text-lg font-semibold">🍲 {RECIPE.title}</h2>
            <button type="button" className="rounded-xl px-2 py-1.5 text-sm font-semibold text-muted hover:bg-parchment" onClick={() => { setBig((b) => !b); act({ on: "click", target: "cook-bigger" }); }} data-tour="cook-bigger">
              {big ? "Smaller text" : "Make text bigger"}
            </button>
            <button type="button" className="rounded-xl px-2 py-1.5 text-sm font-semibold text-muted hover:bg-parchment" onClick={() => { say("The print window opens here"); act({ on: "click", target: "cook-print" }); }} data-tour="cook-print">
              Print recipe
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-3">
            <span className="rounded-full bg-gold px-3 py-1 text-sm font-bold text-pine-950">
              Step {step + 1} of {RECIPE.steps.length}
              {hostView ? ", everyone follows you" : ", following " + data.hostName}
            </span>
            <p className={"mt-3 rounded-3xl bg-white p-5 font-display leading-snug ring-2 ring-gold shadow-[0_0_0_6px_rgb(244_201_93/0.25)] transition " + (big ? "text-[2.1rem]" : "text-2xl")} data-tour="cook-step">
              {amountParts(RECIPE.steps[step]).map((p, i) => (p.amount ? <mark key={i} className="rounded bg-gold/35 px-1 text-pine-950">{p.text}</mark> : <span key={i}>{p.text}</span>))}
            </p>
            {hostView ? (
              <>
                <p className="mt-3 rounded-2xl bg-parchment px-4 py-2.5 text-base font-semibold" data-tour="cook-counts">
                  👍 {counts.ready} ready · ✋ {counts.wait} need a minute
                  <span className="block text-sm font-normal text-muted">Waiting on Grandma</span>
                </p>
                <div className="mt-4 grid grid-cols-2 gap-3">
                  <button type="button" className="btn btn-outline min-h-14 text-lg" onClick={() => setStep((s) => Math.max(0, s - 1))}>Back</button>
                  <button type="button" className="btn btn-pine min-h-14 text-lg" onClick={() => { setStep((s) => Math.min(RECIPE.steps.length - 1, s + 1)); setCounts({ ready: 0, wait: 0 }); act({ on: "click", target: "cook-next" }); }} data-tour="cook-next">Next</button>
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
        </aside>
      )}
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

export function RecipeAddScreen({ data, update, act }: ScreenProps) {
  const later = useLater();
  const [link, setLink] = useState("https://www.example-recipes.test/grandmas-gingerbread");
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
        <p className="text-sm text-cream/70">Everyone can open it on party day and cook along, one big step at a time.</p>
        <div className="mt-4 flex gap-2" data-tour="recipe-link-row">
          <input value={link} onChange={(e) => setLink(e.target.value)} aria-label="Link to a recipe page" className="min-w-0 flex-1 rounded-xl bg-white/10 px-3 py-2 text-sm text-cream ring-1 ring-white/15" />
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
        <div className="mt-2 flex flex-wrap gap-2 text-sm">
          <button type="button" className="btn btn-sm btn-outline-light" onClick={() => { fillFrom(PASTED); act({ on: "click", target: "recipe-paste" }); act({ on: "event", target: "recipe-loaded" }); }} data-tour="recipe-paste">
            <Icon name="copy" className="h-4 w-4" /> Or paste the text
          </button>
          <button type="button" className="btn btn-sm btn-outline-light" onClick={() => { setReading("pdf"); act({ on: "click", target: "recipe-pdf" }); later(() => { setReading(null); fillFrom(PASTED); act({ on: "event", target: "recipe-loaded" }); }, 1300); }} data-tour="recipe-pdf">
            <Icon name="book" className="h-4 w-4" /> {reading === "pdf" ? "Reading gingerbread.pdf…" : "Or upload a PDF"}
          </button>
        </div>
        {title && (
          <div className="mt-4 space-y-3 text-sm" data-tour="recipe-fields">
            <label className="block font-semibold">Recipe name<input value={title} onChange={(e) => setTitle(e.target.value)} className="mt-1 block w-full rounded-xl bg-white/10 px-3 py-2 text-cream ring-1 ring-white/15" /></label>
            <RecipePreview ingredients={ing} steps={steps} />
          </div>
        )}
        <button type="button" disabled={!title} className="btn btn-gold mt-4 w-full" onClick={() => { setShared(true); update({ recipeAdded: true }); act({ on: "click", target: "recipe-share" }); later(() => act({ on: "event", target: "recipe-shared" }), 1200); }} data-tour="recipe-share">
          {shared ? "Shared ✓" : "Share the recipe"}
        </button>
      </section>
    </HostFrame>
  );
}

/** v6.12: the real Where's Santa globe, over the far side of the Earth from the party. */
function TourSantaPanel() {
  const [where, setWhere] = useState<{ city: string; country: string; next: string | null } | null>(null);
  return (
    <aside
      className="absolute inset-x-0 bottom-0 z-30 flex h-[62dvh] flex-col overflow-hidden rounded-t-3xl bg-[#071a33]/95 text-cream shadow-lift ring-1 ring-white/10 sm:inset-y-3 sm:right-3 sm:left-auto sm:h-auto sm:w-[min(48vw,40rem)] sm:rounded-3xl"
      data-tour="santa-panel"
    >
      <h2 className="border-b border-white/10 px-4 py-2.5 font-display text-base font-semibold">🛷 Santa tracker</h2>
      <RoomGlobe timeZone="America/New_York" className="min-h-0 flex-1" onState={setWhere} />
      <div className="border-t border-white/10 px-4 py-3" data-tour="santa-where">
        <p className="font-display text-lg font-semibold">{where ? "Santa is over " + [where.city, where.country].filter(Boolean).join(", ") : "Santa is getting ready"}</p>
        <p className="text-sm text-cream/70">It&apos;s the middle of the night there, on the far side of the world. Everyone in the room sees the same globe.</p>
      </div>
    </aside>
  );
}
