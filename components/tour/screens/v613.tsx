"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { optInWelcomeSms, reminderSms, smsTime } from "@/lib/messaging/sms-copy";
import { featuredGuest, shortName } from "@/lib/tour/helpers";
import { DIALIN_SENTENCE, IVR, TOUR_DIALIN } from "@/lib/tour/dialin";
import type { ScreenProps } from "@/components/tour/screens/screen-props";
import { RECIPE, RECIPE_SITE_URL, timeLabel, useLater, useToast } from "@/components/tour/screens/v611";

/**
 * v6.13 tour screens:
 * - recipeSite: a made-up recipe website (labelled as an example) where the host copies the address
 * - joinWays:   Uncle Joe's phone on party morning: the reminder email and the registered reminder text
 * - partyMail:  the party-morning email (same words as partyMorningEmail, plus the dial-in sentence)
 * - partyText:  the registered party-day reminder text (sms-copy.ts reminderSms, unchanged)
 * - phoneDial:  a landline keypad: dial, hear the real voice prompts, type the party code and #
 * Nothing is sent or dialed.
 */

/** A made-up invitation token, the same shape as a real one (so the text is exactly a registered one). */
const TOKEN = "Hx7Kq2PmT4vR9wLc3nBd8s";
const SITE = "hearthandcrumb.example/recipes/grandmas-gingerbread";

export function RecipeSiteScreen({ act }: ScreenProps) {
  const { say, node } = useToast();
  const [selected, setSelected] = useState(false);
  const [copied, setCopied] = useState(false);
  return (
    <div className="min-h-[calc(100dvh-52px)] bg-[#eceae6] p-2 sm:p-6" data-testid="recipe-site">
      {node}
      <div className="mx-auto max-w-4xl overflow-hidden rounded-xl bg-white shadow-2xl ring-1 ring-black/10">
        {/* Browser chrome with the address bar */}
        <div className="flex items-center gap-2 border-b border-black/10 bg-[#f3f2ef] px-3 py-2">
          <span className="hidden gap-1.5 sm:flex" aria-hidden="true">
            <span className="h-3 w-3 rounded-full bg-[#ff5f57]" />
            <span className="h-3 w-3 rounded-full bg-[#febc2e]" />
            <span className="h-3 w-3 rounded-full bg-[#28c840]" />
          </span>
          <div className="relative min-w-0 flex-1">
            <button
              type="button"
              className={"flex w-full min-w-0 items-center gap-2 rounded-full bg-white px-3 py-1.5 text-left text-[13px] ring-1 " + (selected ? "ring-2 ring-[#2f6fb3]" : "ring-black/10")}
              onClick={() => {
                setSelected(true);
                act({ on: "click", target: "address-bar" });
              }}
              data-tour="address-bar"
            >
              <Icon name="lock" className="h-3 w-3 shrink-0 text-black/45" />
              <span className={"min-w-0 truncate " + (selected ? "bg-[#b3d4fc] text-black" : "text-black/70")}>{selected ? "https://www." + SITE : SITE}</span>
            </button>
            {selected && !copied && (
              <button
                type="button"
                className="yt-pop absolute top-full left-4 z-10 mt-1.5 rounded-lg bg-black/85 px-3 py-1.5 text-[13px] font-semibold text-white shadow-lg"
                onClick={() => {
                  setCopied(true);
                  say("Link copied");
                  act({ on: "click", target: "copy-url" });
                }}
                data-tour="copy-url"
              >
                Copy
              </button>
            )}
          </div>
        </div>
        {/* The example site */}
        <div className="bg-[#fffdf8] px-5 py-6 text-[#3a2f25] sm:px-10">
          <div className="flex items-center justify-between gap-3">
            <p className="font-serif text-xl font-semibold tracking-tight">Hearth &amp; Crumb</p>
            <span className="rounded-full bg-[#f1e6d2] px-2.5 py-0.5 text-[11px] font-semibold text-[#7a5a35]" data-testid="example-site">Example site</span>
          </div>
          <p className="mt-5 text-xs font-semibold tracking-[0.2em] text-[#a2602f] uppercase">Holiday baking</p>
          <h1 className="mt-1 font-serif text-3xl font-semibold sm:text-4xl">{RECIPE.title}</h1>
          <p className="mt-2 text-sm text-[#6b5a48]">Soft, spiced and perfect for cutting into shapes. 24 cookies · 45 minutes</p>
          <div className="mt-4 grid gap-5 sm:grid-cols-[1fr_1.3fr]">
            <div className="flex aspect-[4/3] items-center justify-center rounded-xl bg-[radial-gradient(ellipse_at_center,#e7b77c,#b8763f)] text-6xl" aria-hidden="true">🍪</div>
            <div className="text-sm leading-relaxed">
              <h2 className="font-serif text-lg font-semibold">Ingredients</h2>
              <ul className="mt-1 list-disc pl-5">{RECIPE.ingredients.map((i) => <li key={i}>{i}</li>)}</ul>
              <h2 className="mt-3 font-serif text-lg font-semibold">Method</h2>
              <p className="mt-1">{RECIPE.steps[0]} {RECIPE.steps[1]}</p>
              <p className="mt-1">{RECIPE.steps[2]} {RECIPE.steps[3]}</p>
              <p className="mt-1">{RECIPE.steps[4]} {RECIPE.steps[5]}</p>
            </div>
          </div>
        </div>
      </div>
      <p className="mt-3 text-center text-xs text-black/45">A made-up recipe site, for the tour. Any recipe page works the same way.</p>
    </div>
  );
}

/** Uncle Joe's phone, party morning: the reminder email and the registered reminder text. */
export function JoinWaysScreen({ data }: ScreenProps) {
  const time = smsTime(data.time) ?? "6pm";
  const text = reminderSms(time, TOKEN, data.hostName);
  return (
    <div className="flex min-h-[calc(100dvh-52px)] items-start justify-center bg-[radial-gradient(ellipse_at_top,#2b4a7a,#0d1b33_70%)] px-4 py-8" data-testid="join-ways">
      <div className="w-full max-w-sm text-white">
        <p className="text-center font-display text-6xl font-light tabular-nums">9:41</p>
        <p className="text-center text-sm text-white/75">Party day</p>
        <div className="mt-6 space-y-2.5">
          <div className="rounded-2xl bg-white/85 p-3 text-black shadow-lg backdrop-blur" data-tour="notif-email">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-black/55 uppercase"><Icon name="mail" className="h-3.5 w-3.5" /> Mail · now</p>
            <p className="mt-0.5 text-sm font-semibold">{data.hostName} via YuleRSVP</p>
            <p className="text-sm">Today: {data.title}. Join online at {timeLabel(data.time || "18:00")}</p>
          </div>
          <div className="rounded-2xl bg-white/85 p-3 text-black shadow-lg backdrop-blur" data-tour="notif-text">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-black/55 uppercase"><Icon name="phone" className="h-3.5 w-3.5" /> Messages · now</p>
            <p className="mt-0.5 text-sm font-semibold">YuleRSVP</p>
            <p className="text-sm">{text}</p>
          </div>
          <div className="rounded-2xl bg-white/15 p-3 text-white ring-1 ring-white/20" data-tour="notif-phone">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-white/70 uppercase">☎ On the kitchen counter</p>
            <p className="mt-0.5 text-sm">His landline. The invitation says: {DIALIN_SENTENCE}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

/** The party-morning email (partyMorningEmail in lib/messaging/gift-v2-messages.ts, plus the dial-in sentence). */
export function PartyMailScreen({ data, act }: ScreenProps) {
  const g = featuredGuest(data);
  const [open, setOpen] = useState(false);
  const at = timeLabel(data.time || "18:00");
  const party = (data.hostName ? data.hostName + "'s " : "") + data.title;
  return (
    <div className="min-h-[calc(100dvh-52px)] bg-[#f4f1ea] p-2 sm:p-6" data-testid="party-mail">
      <div className="mx-auto max-w-3xl overflow-hidden rounded-2xl bg-white shadow-lg ring-1 ring-black/10">
        <div className="flex items-center gap-2 border-b border-black/10 px-4 py-2.5 text-sm font-semibold text-black/70"><Icon name="mail" className="h-4 w-4" /> Inbox · {g?.name ?? "Uncle Joe"}</div>
        {!open ? (
          <button type="button" className="flex w-full items-start gap-3 bg-[#eef4ff] px-4 py-3 text-left hover:bg-[#e4edfd]" onClick={() => { setOpen(true); act({ on: "click", target: "party-mail-open" }); }} data-tour="party-mail-open">
            <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-[#2f6fb3]" />
            <span className="min-w-0">
              <span className="block text-sm font-semibold text-black">{data.hostName} via YuleRSVP</span>
              <span className="block truncate text-sm text-black/80">Today: {party}. Join online at {at}</span>
            </span>
          </button>
        ) : (
          <div className="bg-[#f3ecd8] px-3 py-5 sm:px-8">
            <div className="mx-auto max-w-md rounded-2xl bg-white p-6 text-[#173527] shadow ring-1 ring-black/5">
              <p className="text-[11px] font-semibold tracking-[0.3em] text-[#9b2c2c] uppercase">Today</p>
              <h2 className="mt-1 font-serif text-2xl font-semibold">{party} is today</h2>
              <p className="mt-3 text-sm">Hi {g ? shortName(g.name).replace(/^Uncle /, "") : "Joe"}, {party} is today. The room opens at {at}.</p>
              <p className="mt-2 text-sm">Open your invitation and tap Join the room. If you can&apos;t make it after all, you can change your reply there.</p>
              <p className="mt-2 text-sm">{DIALIN_SENTENCE}</p>
              <button type="button" className="mt-4 w-full rounded-full bg-[#9b2c2c] px-4 py-2.5 text-sm font-semibold text-white" onClick={() => act({ on: "click", target: "email-join" })} data-tour="email-join">
                Join the room
              </button>
              <p className="mt-4 text-[11px] text-black/45">Sent by {data.hostName} via YuleRSVP because you&apos;re invited to {party}.</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/** The registered party-day reminder text, word for word (reminderSms), with its link. */
export function PartyTextScreen({ data, act }: ScreenProps) {
  const time = smsTime(data.time) ?? "6pm";
  const welcome = optInWelcomeSms(data.hostName);
  const text = reminderSms(time, TOKEN, data.hostName);
  const link = /https?:\/\/\S+/.exec(text)?.[0] ?? "";
  const [before, after] = link ? text.split(link) : [text, ""];
  return (
    <div className="flex min-h-[calc(100dvh-var(--yt-top))] items-stretch justify-center bg-[radial-gradient(ellipse_at_top,#1d3b30,#0e1f19_70%)] sm:items-center sm:py-8" data-testid="party-text">
      <div className="flex w-full flex-col bg-white sm:h-[min(40rem,calc(100dvh-var(--yt-top)-var(--yt-coach)-3rem))] sm:max-w-[24rem] sm:overflow-hidden sm:rounded-[2.4rem] sm:shadow-2xl sm:ring-[10px] sm:ring-black">
        <div className="flex shrink-0 flex-col items-center border-b border-black/10 bg-[#f6f6f7] px-4 pt-3 pb-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#173527] text-xs font-bold text-[#e3c976]">YR</span>
          <p className="mt-1 text-[12px] font-semibold text-black/80">YuleRSVP</p>
        </div>
        <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto px-3 py-4 text-[15px] leading-snug text-black/90">
          <p className="text-center text-[10px] text-black/40">Last week</p>
          <p className="max-w-[85%] rounded-[1.2rem] bg-[#e9e9eb] px-3.5 py-2">{welcome}</p>
          <p className="text-center text-[10px] text-black/40">Today 9:41 AM</p>
          <p className="max-w-[85%] rounded-[1.2rem] bg-[#e9e9eb] px-3.5 py-2" data-tour="party-text-msg" data-testid="party-text-msg">
            {before}
            <button type="button" className="text-left text-[#2f6fb3] underline" onClick={() => act({ on: "click", target: "text-link" })} data-tour="text-link">
              {link}
            </button>
            {after}
          </p>
        </div>
      </div>
    </div>
  );
}

const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "*", "0", "#"];

/** A landline keypad: dial the number from the invitation, hear the prompts, type the code and pound. */
export function PhoneDialScreen({ data, act, props, settled = true }: ScreenProps) {
  const who = (props.who as string) ?? "Uncle Joe";
  const later = useLater();
  const [dialed, setDialed] = useState("");
  const [stage, setStage] = useState<"idle" | "calling" | "prompt" | "code" | "connected">("idle");
  const [code, setCode] = useState("");
  const [press, setPress] = useState<string | null>(null);
  const ran = useRef(false);
  // Dial the number by itself once the step is on screen (as if read off the invitation).
  useEffect(() => {
    if (!settled || ran.current) return;
    ran.current = true;
    TOUR_DIALIN.digits.split("").forEach((d, i) =>
      later(() => {
        setPress(d);
        setDialed((s) => s + d);
      }, 300 + i * 170),
    );
    later(() => setPress(null), 300 + TOUR_DIALIN.digits.length * 170 + 100);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once
  }, [settled]);
  const numberShown = dialed.length > 6 ? "(" + dialed.slice(0, 3) + ") " + dialed.slice(3, 6) + "-" + dialed.slice(6) : dialed;
  function call() {
    setStage("calling");
    act({ on: "click", target: "phone-call" });
    later(() => {
      setStage("prompt");
      act({ on: "event", target: "ivr-welcome" });
    }, 1400);
  }
  function typeCode() {
    setStage("code");
    act({ on: "click", target: "phone-code" });
    const keys = (TOUR_DIALIN.code + "#").split("");
    keys.forEach((k, i) =>
      later(() => {
        setPress(k);
        setCode((c) => c + k);
      }, 250 + i * 330),
    );
    later(() => {
      setPress(null);
      setStage("connected");
      act({ on: "event", target: "phone-connected" });
    }, 250 + keys.length * 330 + 600);
  }
  const screen =
    stage === "idle"
      ? numberShown || "Dial…"
      : stage === "calling"
        ? "Calling " + TOUR_DIALIN.display + "…"
        : stage === "connected"
          ? IVR.connect(data.title)
          : IVR.welcome.replace("Yule R.S.V.P.", "YuleRSVP");
  return (
    <div className="flex min-h-[calc(100dvh-52px)] items-start justify-center bg-[radial-gradient(ellipse_at_top,#e9dfcb,#cbbd9f_75%)] px-4 py-6" data-testid="phone-dial">
      <div className="w-full max-w-[19rem] rounded-[2rem] bg-[#f6f2ea] p-5 shadow-2xl ring-1 ring-black/15">
        <p className="text-center text-[11px] font-semibold tracking-[0.2em] text-black/45 uppercase">{who}&apos;s landline</p>
        <div className="mt-2 min-h-[5.5rem] rounded-xl bg-[#c8d6b9] px-3 py-2 font-mono text-[13px] leading-snug text-[#20301c] shadow-inner" data-tour="phone-display" aria-live="polite">
          <p className={stage === "prompt" || stage === "connected" || stage === "code" ? "text-[12px]" : "text-lg"}>{screen}</p>
          {(stage === "code" || stage === "connected") && <p className="mt-1 text-base tracking-[0.3em]" data-testid="phone-code">{code}</p>}
        </div>
        <div className="mt-4 grid grid-cols-3 gap-2.5" data-tour="keypad">
          {KEYS.map((k) => (
            <span key={k} className={"flex h-12 items-center justify-center rounded-full text-xl font-semibold ring-1 transition " + (press === k ? "scale-95 bg-[#173527] text-white ring-[#173527]" : "bg-white text-black/80 ring-black/10")}>
              {k}
            </span>
          ))}
        </div>
        {stage === "idle" && (
          <button type="button" className="btn mt-4 w-full bg-[#2f8f4e] text-white hover:bg-[#287a43]" onClick={call} disabled={dialed.length < TOUR_DIALIN.digits.length} data-tour="phone-call">
            <Icon name="phone" className="h-4 w-4" /> Call
          </button>
        )}
        {stage === "prompt" && (
          <button type="button" className="btn btn-pine mt-4 w-full" onClick={typeCode} data-tour="phone-code">
            Type the code {TOUR_DIALIN.code}, then #
          </button>
        )}
        {stage === "connected" && <p className="mt-4 text-center text-sm font-semibold text-[#2f6b3a]">In the party, by phone ☎</p>}
      </div>
    </div>
  );
}
