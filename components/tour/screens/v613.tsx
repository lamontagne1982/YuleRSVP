"use client";

import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/icons";
import { optInWelcomeSms, reminderSms, smsTime } from "@/lib/messaging/sms-copy";
import { featuredGuest, guestPronouns, shortName } from "@/lib/tour/helpers";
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
    <div className="min-h-[calc(100dvh-var(--yt-top,52px))] bg-[#eceae6] p-2 sm:p-6" data-testid="recipe-site">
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
    <div className="flex min-h-[calc(100dvh-var(--yt-top,52px))] items-start justify-center bg-[radial-gradient(ellipse_at_top,#2b4a7a,#0d1b33_70%)] px-4 py-8" data-testid="join-ways">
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
            <p className="text-sm [overflow-wrap:anywhere]">{text}</p>
          </div>
          <div className="rounded-2xl bg-white/15 p-3 text-white ring-1 ring-white/20" data-tour="notif-phone">
            <p className="flex items-center gap-1.5 text-[11px] font-semibold text-white/70 uppercase">☎ On the kitchen counter</p>
            <p className="mt-0.5 text-sm">{guestPronouns(data).His} landline. The invitation says: {DIALIN_SENTENCE}</p>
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
  // v6.16: the room opens at the host's chosen time ("30 minutes before the gift exchange"), when she set one.
  const at = timeLabel(data.opensAt || data.time || "18:00");
  const party = (data.hostName ? data.hostName + "'s " : "") + data.title;
  return (
    <div className="min-h-[calc(100dvh-var(--yt-top,52px))] bg-[#f4f1ea] p-2 sm:p-6" data-testid="party-mail">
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
          <p className="max-w-[85%] rounded-[1.2rem] bg-[#e9e9eb] px-3.5 py-2 [overflow-wrap:anywhere]" data-tour="party-text-msg" data-testid="party-text-msg">
            {before}
            <button type="button" className="text-left text-[#2f6fb3] underline [overflow-wrap:anywhere]" onClick={() => act({ on: "click", target: "text-link" })} data-tour="text-link">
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
const LETTERS: Record<string, string> = { "2": "ABC", "3": "DEF", "4": "GHI", "5": "JKL", "6": "MNO", "7": "PQRS", "8": "TUV", "9": "WXYZ", "0": "+" };

/** Reveals a line word by word, as if it were being spoken. "speaking" is true until the last word is out (plus a beat). */
function useSpoken(text: string | null, msPerWord = 150) {
  const [state, setState] = useState<{ text: string | null; n: number }>({ text: null, n: 0 });
  const words = text ? text.split(" ") : [];
  const n = state.text === text ? state.n : 0;
  useEffect(() => {
    if (!text) return;
    const total = text.split(" ").length;
    const id = window.setInterval(() => {
      setState((s) => {
        const cur = s.text === text ? s.n : 0;
        return { text, n: Math.min(total + 4, cur + 1) };
      });
    }, msPerWord);
    return () => window.clearInterval(id);
  }, [text, msPerWord]);
  return { words, shown: Math.min(n, words.length), speaking: text !== null && n < words.length + 3 };
}

function PhoneKey({ k, pressed }: { k: string; pressed: boolean }) {
  return (
    <span
      className="flex select-none flex-col items-center justify-center font-semibold transition-all duration-100"
      style={{
        height: "12.2cqw",
        borderRadius: "3.4cqw / 3.1cqw",
        color: pressed ? "#2b1d00" : "#f1f3f5",
        background: pressed ? "linear-gradient(180deg,#f2c14e,#b98f2d)" : "linear-gradient(180deg,#646b75 0%,#3a4048 55%,#2c3138 100%)",
        transform: pressed ? "translateY(.8cqw)" : "none",
        boxShadow: pressed
          ? "0 .15cqw 0 #0c0e11, 0 0 3cqw rgba(242,193,78,.55), inset 0 .3cqw 1cqw rgba(0,0,0,.45)"
          : "0 .9cqw 0 #0b0d10, 0 1.6cqw 2cqw rgba(0,0,0,.55), inset 0 .35cqw .4cqw rgba(255,255,255,.3)",
      }}
    >
      <span style={{ fontSize: "5.6cqw", lineHeight: 1 }}>{k}</span>
      {LETTERS[k] && <span style={{ fontSize: "1.9cqw", letterSpacing: ".18em", opacity: 0.6, marginTop: ".4cqw" }}>{LETTERS[k]}</span>}
    </span>
  );
}

type Stage = "idle" | "calling" | "prompt" | "code" | "connected";

/** A classic candy-bar cell phone (not a smart phone): small screen, soft keys, call and end keys, a rubbery keypad. Sized by its own width (cqw). */
function FeaturePhone({ stage, dialed, code, press, title, canCall, onCall, clock = "6:00 PM" }: { clock?: string; stage: Stage; dialed: string; code: string; press: string | null; title: string; canCall: boolean; onCall: () => void }) {
  const number = dialed.length > 6 ? "(" + dialed.slice(0, 3) + ") " + dialed.slice(3, 6) + "-" + dialed.slice(6) : dialed;
  const lcd = "#d6efff";
  return (
    <div className="relative" style={{ height: "var(--ph)", aspectRatio: "100 / 184", containerType: "inline-size" }} data-testid="feature-phone">
      <div
        className="absolute inset-0"
        style={{
          borderRadius: "15cqw 15cqw 19cqw 19cqw / 13cqw 13cqw 19cqw 19cqw",
          background: "linear-gradient(155deg,#555d68 0%,#2a2f37 36%,#15181c 100%)",
          boxShadow: "0 4cqw 9cqw rgba(0,0,0,.7), 0 0 0 .5cqw #08090b, inset 0 .55cqw .7cqw rgba(255,255,255,.3), inset 0 -1.4cqw 2.4cqw rgba(0,0,0,.7)",
        }}
      />
      <div className="pointer-events-none absolute inset-0" style={{ borderRadius: "15cqw 15cqw 19cqw 19cqw / 13cqw 13cqw 19cqw 19cqw", background: "linear-gradient(118deg,rgba(255,255,255,.14) 0%,rgba(255,255,255,0) 34%)" }} />
      <div className="absolute inset-0 flex flex-col justify-between" style={{ padding: "5cqw 8cqw 7cqw" }}>
        <div>
          {/* earpiece: where the voice comes out */}
          <div className="mx-auto" style={{ width: "26cqw", height: "2.2cqw", borderRadius: "9cqw", background: "#05070a", boxShadow: "inset 0 .4cqw .6cqw rgba(0,0,0,.9), 0 .3cqw 0 rgba(255,255,255,.12)" }} data-testid="earpiece" />
          {/* the screen */}
          <div style={{ marginTop: "4cqw", padding: "2cqw", borderRadius: "4.5cqw", background: "#04060a", boxShadow: "inset 0 0 1.6cqw #000, 0 .3cqw 0 rgba(255,255,255,.1)" }}>
            <div
              className="relative flex flex-col overflow-hidden"
              style={{ height: "66cqw", borderRadius: "3cqw", color: lcd, background: "linear-gradient(180deg,#17415f 0%,#0c2a44 55%,#081c30 100%)", boxShadow: "inset 0 0 4cqw rgba(0,0,0,.5)", fontFamily: "var(--font-mono, ui-monospace, monospace)" }}
              data-tour="phone-display"
              data-testid="phone-lcd"
            >
              <div className="flex items-center justify-between" style={{ padding: "1.6cqw 2.4cqw", fontSize: "3.3cqw", background: "rgba(0,0,0,.25)" }}>
                <span className="flex items-end gap-[.5cqw]" aria-hidden="true">
                  {[1.2, 2, 2.8, 3.6].map((h) => (
                    <i key={h} style={{ width: ".9cqw", height: h + "cqw", background: lcd, display: "block", opacity: h < 3.4 ? 1 : 0.4 }} />
                  ))}
                </span>
                <span>{clock}</span>
                <span aria-hidden="true" style={{ width: "5cqw", height: "2.4cqw", border: ".35cqw solid " + lcd, borderRadius: ".5cqw", position: "relative", display: "block" }}>
                  <i style={{ position: "absolute", inset: ".3cqw", right: "1.2cqw", background: "#7be0a0", display: "block" }} />
                </span>
              </div>
              <div className="flex flex-1 flex-col items-center justify-center text-center" style={{ padding: "2cqw 3cqw", gap: "1.6cqw" }}>
                {stage === "idle" && (
                  <>
                    <span style={{ fontSize: "3.4cqw", opacity: 0.7, letterSpacing: ".18em" }}>DIAL</span>
                    <span style={{ fontSize: "7.6cqw", letterSpacing: ".02em", minHeight: "9cqw" }}>
                      {number}
                      <span className="yt-caret">▌</span>
                    </span>
                  </>
                )}
                {stage === "calling" && (
                  <>
                    <span style={{ fontSize: "3.4cqw", opacity: 0.7, letterSpacing: ".18em" }}>CALLING</span>
                    <span style={{ fontSize: "7.6cqw" }}>{number}</span>
                    <span style={{ fontSize: "4cqw", color: "#7be0a0" }}>YuleRSVP party line…</span>
                  </>
                )}
                {(stage === "prompt" || stage === "code") && (
                  <>
                    <span style={{ fontSize: "3.4cqw", color: "#7be0a0", letterSpacing: ".18em" }}>● CONNECTED</span>
                    <span style={{ fontSize: "4.4cqw", opacity: 0.9 }}>Party code</span>
                    <span style={{ fontSize: "7.6cqw", letterSpacing: ".14em", minHeight: "9cqw" }} data-testid="phone-code">
                      {code}
                      <span className="yt-caret">▌</span>
                    </span>
                  </>
                )}
                {stage === "connected" && (
                  <>
                    <span style={{ fontSize: "3.4cqw", color: "#7be0a0", letterSpacing: ".18em" }}>✓ YOU&apos;RE IN</span>
                    <span style={{ fontSize: "5cqw", lineHeight: 1.25 }}>{title}</span>
                    <span style={{ fontSize: "3.6cqw", opacity: 0.75 }}>Party code</span>
                    <span style={{ fontSize: "5cqw", letterSpacing: ".14em" }} data-testid="phone-code">{code}</span>
                  </>
                )}
              </div>
              <div className="flex justify-between" style={{ padding: "1.4cqw 2.6cqw", fontSize: "3.6cqw", background: "rgba(0,0,0,.28)" }}>
                <span>{stage === "idle" ? "Call" : "Menu"}</span>
                <span>{stage === "idle" ? "Clear" : "Hide"}</span>
              </div>
            </div>
          </div>
        </div>
        {/* soft keys and the little navigation ring */}
        <div className="flex items-center justify-between" style={{ height: "14cqw" }} aria-hidden="true">
          <span style={{ width: "21cqw", height: "6.4cqw", borderRadius: "3.2cqw", background: "linear-gradient(180deg,#6c737d,#3a4048)", boxShadow: "0 .6cqw 0 #0b0d10, inset 0 .3cqw .3cqw rgba(255,255,255,.3)" }} />
          <span className="flex items-center justify-center" style={{ width: "15cqw", height: "15cqw", borderRadius: "50%", background: "conic-gradient(from 210deg,#6b727c,#2c3138,#575e68,#2c3138,#6b727c)", boxShadow: "0 .8cqw 1.6cqw rgba(0,0,0,.6), inset 0 .3cqw .4cqw rgba(255,255,255,.35)" }}>
            <span style={{ width: "6.4cqw", height: "6.4cqw", borderRadius: "50%", background: "linear-gradient(180deg,#3a4048,#1d2126)", boxShadow: "inset 0 .3cqw .4cqw rgba(255,255,255,.25)" }} />
          </span>
          <span style={{ width: "21cqw", height: "6.4cqw", borderRadius: "3.2cqw", background: "linear-gradient(180deg,#6c737d,#3a4048)", boxShadow: "0 .6cqw 0 #0b0d10, inset 0 .3cqw .3cqw rgba(255,255,255,.3)" }} />
        </div>
        {/* call and end */}
        <div className="grid grid-cols-2" style={{ gap: "6cqw" }}>
          <button
            type="button"
            onClick={onCall}
            disabled={!canCall}
            className="flex items-center justify-center text-white disabled:opacity-70"
            style={{ height: "11cqw", borderRadius: "5.5cqw", background: "linear-gradient(180deg,#43b867,#23813f)", boxShadow: (stage === "calling" ? "0 .2cqw 0 #0b3a1b" : "0 .9cqw 0 #0b3a1b") + ", 0 1.6cqw 2cqw rgba(0,0,0,.5), inset 0 .35cqw .4cqw rgba(255,255,255,.4)", transform: stage === "calling" ? "translateY(.7cqw)" : "none" }}
            data-tour="phone-call"
            aria-label="Call"
          >
            <span style={{ width: "5.5cqw", height: "5.5cqw", display: "flex" }}><Icon name="phone" className="h-full w-full" /></span>
          </button>
          <span className="flex items-center justify-center text-white" style={{ height: "11cqw", borderRadius: "5.5cqw", background: "linear-gradient(180deg,#d65a52,#962d28)", boxShadow: "0 .9cqw 0 #3d0f0c, 0 1.6cqw 2cqw rgba(0,0,0,.5), inset 0 .35cqw .4cqw rgba(255,255,255,.35)" }} aria-hidden="true">
            <span style={{ width: "5.5cqw", height: "5.5cqw", display: "flex", transform: "rotate(135deg)" }}><Icon name="phone" className="h-full w-full" /></span>
          </span>
        </div>
        {/* the keypad */}
        <div className="grid grid-cols-3" style={{ gap: "2.2cqw" }} data-tour="keypad">
          {KEYS.map((k) => (
            <PhoneKey key={k} k={k} pressed={press === k} />
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * v6.15 the landline scene: a classic cell phone on a dark, warm table. The voice on the line comes out of the earpiece:
 * sound arcs and ripples pulse while a line is "spoken", and the words appear in a speech bubble word by word.
 * Dial, hear the real prompts (lib/dialin-prompts.ts), key in the party code and pound.
 */
export function PhoneDialScreen({ data, act, props, settled = true }: ScreenProps) {
  const who = (props.who as string) ?? "Uncle Joe";
  const later = useLater();
  const [dialed, setDialed] = useState("");
  const [stage, setStage] = useState<Stage>("idle");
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
  function call() {
    setStage("calling");
    act({ on: "click", target: "phone-call" });
    later(() => {
      setStage("prompt");
      act({ on: "event", target: "ivr-welcome" });
    }, 1700);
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
    }, 250 + keys.length * 330 + 600);
    // Stay on the phone while the voice says "connecting you…", so the arrival is seen before we cut to the room.
    later(() => act({ on: "event", target: "phone-connected" }), 250 + keys.length * 330 + 600 + 3600);
  }
  const line =
    stage === "calling"
      ? "Ring… ring…"
      : stage === "prompt" || stage === "code"
        ? IVR.welcome.replace("Yule R.S.V.P.", "YuleRSVP")
        : stage === "connected"
          ? IVR.connect(data.title)
          : null;
  const spoken = useSpoken(line, stage === "calling" ? 420 : 150);
  const talking = spoken.speaking && stage !== "code";
  const dim = stage === "code";
  return (
    <div
      className="relative flex min-h-[calc(100dvh-var(--yt-top,52px))] flex-col items-center overflow-hidden bg-[radial-gradient(ellipse_at_50%_28%,#3d2a17_0%,#1a1c16_38%,#08140f_78%)] px-4 pt-3 pb-6 text-cream"
      style={{ "--ph": "min(48dvh, 30rem)" } as React.CSSProperties}
      data-testid="phone-dial"
    >
      {/* warm lamp bokeh and the edge of the table */}
      <div className="pointer-events-none absolute inset-0" aria-hidden="true">
        {[
          ["8%", "18%", "5rem"],
          ["86%", "26%", "7rem"],
          ["72%", "70%", "4rem"],
          ["14%", "74%", "6rem"],
        ].map(([l, t, s], i) => (
          <span key={i} className="yt-bokeh absolute rounded-full" style={{ left: l, top: t, width: s, height: s, animationDelay: i * 0.9 + "s" }} />
        ))}
        <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-black/55 to-transparent" />
      </div>
      <p className="relative z-10 rounded-full bg-white/10 px-3 py-1 text-[11px] font-semibold tracking-[0.2em] text-cream/80 uppercase ring-1 ring-white/15">{who}&apos;s phone</p>
      {/* what the voice says */}
      <div className="relative z-10 mt-3 flex min-h-[9.5rem] w-full max-w-[26rem] items-end justify-center">
        {line && (
          <div
            className={"relative rounded-3xl bg-cream px-5 py-3.5 text-center text-pine shadow-[0_18px_40px_-12px_rgba(0,0,0,.7)] ring-2 ring-gold/60 transition-opacity duration-500 " + (dim ? "opacity-60" : "opacity-100")}
            data-tour="phone-bubble"
            data-testid="phone-bubble"
          >
            <p className="text-[10px] font-semibold tracking-[0.22em] text-berry uppercase">{stage === "calling" ? "Ringing" : "The voice on the line"}</p>
            <p className="mt-1 font-display text-[15px] leading-snug sm:text-[17px]">
              {spoken.words.map((w, i) => (
                <span key={i} className={i < spoken.shown ? "opacity-100" : "opacity-0"} style={{ transition: "opacity 120ms" }}>
                  {w}
                  {i < spoken.words.length - 1 ? " " : ""}
                </span>
              ))}
            </p>
            {stage === "prompt" && (
              <button type="button" className="btn btn-pine btn-sm mt-3" onClick={typeCode} data-tour="phone-code">
                Type the code {TOUR_DIALIN.code}, then #
              </button>
            )}
            <span className="absolute -bottom-2 left-1/2 h-4 w-4 -translate-x-1/2 rotate-45 bg-cream ring-2 ring-gold/60 [clip-path:polygon(100%_0,100%_100%,0_100%)]" aria-hidden="true" />
          </div>
        )}
      </div>
      {/* sound coming out of the earpiece */}
      <div className="relative z-0 h-10 w-28" data-testid="sound-arcs" data-talking={talking ? "yes" : "no"} aria-hidden="true">
        <div className="absolute bottom-0 left-1/2 h-14 w-14 -translate-x-1/2 translate-y-[85%]">
          {talking && [0, 0.8, 1.6].map((d) => <span key={d} className="yt-ring" style={{ animationDelay: d + "s" }} />)}
        </div>
        <svg viewBox="0 0 112 40" className="relative h-full w-full overflow-visible">
          {[14, 26, 38].map((r, i) => (
            <path
              key={r}
              d={"M " + (56 - r * 0.86) + " " + (40 - r * 0.5) + " A " + r + " " + r + " 0 0 1 " + (56 + r * 0.86) + " " + (40 - r * 0.5)}
              fill="none"
              stroke="#f2c14e"
              strokeWidth="3.2"
              strokeLinecap="round"
              className={talking ? "yt-arc" : ""}
              style={{ animationDelay: i * 0.22 + "s", opacity: talking ? undefined : 0 }}
            />
          ))}
        </svg>
      </div>
      <div className="relative z-10 -mt-0.5">
        <FeaturePhone clock={timeLabel(data.opensAt || data.time || "18:00")} stage={stage} dialed={dialed} code={code} press={press} title={data.title} canCall={stage === "idle" && dialed.length >= TOUR_DIALIN.digits.length} onCall={call} />
      </div>
    </div>
  );
}
