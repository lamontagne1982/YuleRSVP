"use client";

import { useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/avatar";
import { CardArt } from "@/components/card-art";
import { Icon } from "@/components/icons";
import type { ScreenProps } from "@/components/tour/screens/screen-props";
import { TOUR_SHARE_URL } from "@/components/tour/screens/gift-panel";
import { shortDay } from "@/lib/gift-v2";
import { shareDescription, shareHint, shareTitle, shareWays, shareWhen } from "@/lib/share-link";
import { TOUR_HOST_LAST } from "@/components/tour/screens/v620";
import { chosenGuests, featuredGuest, shortName } from "@/lib/tour/helpers";
import type { TourData } from "@/lib/tour/types";
import { tourGroupText } from "@/components/tour/screens/v611";

const ME_BLUE = "bg-[#2f6fb3] text-white";

/** The link preview a messaging app draws for /i/<code> (from its Open Graph tags and image). */
function LinkPreview({
  data,
  mine,
  onOpen,
  hint = false,
}: {
  data: TourData;
  mine: boolean;
  onOpen?: () => void;
  /** v6.16: show the new preview wording (the hint about video and phone, and the small formats line). */
  hint?: boolean;
}) {
  const when = shareWhen(data.date, data.time || null);
  const gift = data.secretSanta
    ? ` Join the Secret Santa by ${shortDay(data.joinBy)}${data.budget ? ` (spending limit $${data.budget})` : ""}.`
    : "";
  const body = (
    <>
      <span className="relative block aspect-[1.91/1] overflow-hidden bg-pine-950">
        <CardArt
          design={data.design}
          className="absolute inset-y-0 right-0 h-full w-[46%]"
        />
        <span className={"absolute left-0 flex w-[58%] flex-col justify-center bg-gradient-to-r from-cream via-cream to-cream/0 px-3.5 " + (hint ? "top-0 bottom-[27px]" : "inset-y-0")}>
          <span className="text-[9px] font-semibold tracking-[0.2em] text-berry uppercase">
            You&apos;re invited
          </span>
          <span className="mt-1 font-display text-[15px] leading-tight font-semibold text-pine">
            {data.title}
          </span>
          <span className="mt-1.5 inline-flex self-start rounded-full bg-pine px-2 py-0.5 text-[9px] font-bold text-cream">
            {when}
          </span>
        </span>
        {/* v6.20: the ways to join, big, in a band across the bottom (as on the real preview image). */}
        {hint && (
          <span className="absolute inset-x-0 bottom-0 flex gap-1 border-t-2 border-gold bg-pine px-2 py-1.5" data-testid="preview-formats">
            {shareWays({ in_person: data.inPerson, virtual: data.virtual }, true).map((w) => (
              <span key={w} className="rounded-full bg-cream px-1.5 py-0.5 text-[8.5px] font-bold whitespace-nowrap text-pine">{w}</span>
            ))}
          </span>
        )}
      </span>
      <span className="block px-3 py-2 text-left">
        <span className="block text-[13px] leading-snug font-semibold text-black/85">
          {hint ? shareTitle(data.hostName + " " + TOUR_HOST_LAST, { in_person: data.inPerson, virtual: data.virtual }, true) : data.hostName + " invited you"}
        </span>
        <span className="mt-0.5 line-clamp-2 block text-[11px] leading-snug text-black/55">
          {hint
            ? shareDescription({ title: data.title, when, hint: shareHint({ in_person: data.inPerson, virtual: data.virtual }, true) })
            : `${data.title} · ${when}.${gift} Tap to see your invitation and RSVP.`}
        </span>
        <span className="mt-1 block text-[11px] text-black/40">
          yulersvp.com
        </span>
      </span>
    </>
  );
  const cls =
    "block w-[15.5rem] overflow-hidden rounded-2xl bg-[#e9e9eb] ring-1 ring-black/5 " +
    (mine ? "rounded-br-md" : "rounded-bl-md");
  return onOpen ? (
    <button
      type="button"
      onClick={onOpen}
      className={cls + " transition active:scale-[0.98]"}
      data-tour="open-link"
    >
      {body}
    </button>
  ) : (
    <span className={cls}>{body}</span>
  );
}

function Bubble({
  from,
  mine,
  children,
}: {
  from?: string;
  mine?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={"flex flex-col " + (mine ? "items-end" : "items-start")}>
      {from && (
        <span className="mb-0.5 ml-3 text-[11px] text-black/45">{from}</span>
      )}
      <span
        className={
          "max-w-[78%] rounded-[1.15rem] px-3.5 py-2 text-[15px] leading-snug " +
          (mine
            ? ME_BLUE + " rounded-br-md"
            : "bg-[#e9e9eb] text-black/90 rounded-bl-md")
        }
      >
        {children}
      </span>
    </div>
  );
}

/**
 * A phone's messaging app with the family group chat (not part of YuleRSVP).
 * props.as: "host" (the organizer pastes the card's invite link and sends it) or
 * "friend" (the friend sees it in the same chat and taps the preview).
 * v6.12 props.kind "shop": a week later the host pastes the shop reminder copied from the card
 * page (the invite from last week is higher up in the thread).
 */
export function MessagesScreen({ data, act, props }: ScreenProps) {
  const as = (props.as as string) ?? "host";
  const shop = props.kind === "shop";
  const previewHint = props.previewHint === true;
  const friend = featuredGuest(data);
  const people = chosenGuests(data);
  const others = people.filter((p) => p.id !== friend?.id).slice(0, 2);
  const [draft, setDraft] = useState("");
  const [sent, setSent] = useState(as === "friend");
  const [pasteShown, setPasteShown] = useState(false);
  const timers = useRef<number[]>([]);
  useEffect(
    () => () => timers.current.forEach((t) => window.clearTimeout(t)),
    [],
  );
  const bottom = useRef<HTMLDivElement>(null);
  useEffect(() => {
    bottom.current?.scrollIntoView({ block: "end" });
  }, [sent]);

  const linkText = "https://" + TOUR_SHARE_URL;
  const myLine = "Party at my place! Here's the invite, tap to RSVP.";
  const shopText = shop ? tourGroupText(data) : "";

  function paste() {
    setPasteShown(false);
    setDraft(shop ? shopText : myLine + " " + linkText);
    act({ on: "click", target: "paste" });
  }
  function send() {
    if (!draft.trim()) return;
    setDraft("");
    setSent(true);
    act({ on: "click", target: "chat-send" });
    timers.current.push(
      window.setTimeout(() => act({ on: "event", target: "chat-sent" }), 2200),
    );
  }

  const meName =
    as === "host" ? data.hostName : friend ? shortName(friend.name) : "You";
  return (
    <div
      className="flex min-h-[calc(100dvh-var(--yt-top))] items-stretch justify-center bg-[radial-gradient(ellipse_at_top,#1d3b30,#0e1f19_70%)] sm:items-center sm:py-8"
      data-testid="messages-app"
    >
      <div className="flex w-full flex-col bg-white sm:h-[min(46rem,calc(100dvh-var(--yt-top)-var(--yt-coach)-3rem))] sm:max-w-[24rem] sm:overflow-hidden sm:rounded-[2.4rem] sm:shadow-2xl sm:ring-[10px] sm:ring-black">
        {/* Header */}
        <div className="flex shrink-0 flex-col items-center border-b border-black/10 bg-[#f6f6f7]/95 px-4 pt-3 pb-2">
          <div className="flex w-full items-center">
            <span className="flex items-center text-[15px] text-[#2f6fb3]">
              <Icon name="chevronRight" className="h-4 w-4 rotate-180" />
              Back
            </span>
          </div>
          <div className="-mt-3 flex -space-x-2">
            {people.slice(0, 3).map((p) => (
              <Avatar
                key={p.id}
                name={p.name}
                className="h-8 w-8 text-[11px] ring-2 ring-[#f6f6f7]"
              />
            ))}
          </div>
          <p className="mt-1 text-[12px] font-semibold text-black/80">
            {data.chatName}
          </p>
          <p className="text-[10px] text-black/40">
            {people.length + 1} people
          </p>
        </div>

        {/* Messages */}
        <div
          className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-y-auto px-3 py-4"
          data-testid="chat-thread"
        >
          <p className="text-center text-[10px] text-black/40">{shop ? "Last week" : "Today 9:41 AM"}</p>
          <Bubble from={others[0] ? shortName(others[0].name) : "Aunt Linda"}>
            Who&apos;s hosting this year?
          </Bubble>
          <Bubble from={others[1] ? shortName(others[1].name) : "Grandma Rose"}>
            {data.hostName}, you said you would!
          </Bubble>
          {shop ? (
            <>
              <Bubble mine>{myLine}</Bubble>
              <div className="flex flex-col items-end">
                <LinkPreview data={data} mine />
              </div>
              <p className="text-center text-[10px] text-black/40">Today 10:02 AM</p>
              {sent && (
                <div className="yt-pop flex flex-col items-end" data-tour="shop-text-sent">
                  <Bubble mine>
                    <span className="whitespace-pre-line">{shopText}</span>
                  </Bubble>
                  <span className="mt-0.5 mr-1 text-[10px] text-black/40">Delivered</span>
                </div>
              )}
            </>
          ) : as === "friend" ? (
            <>
              <Bubble from={data.hostName}>{myLine}</Bubble>
              <div className="flex flex-col items-start">
                <LinkPreview
                  data={data}
                  mine={false}
                  hint={previewHint}
                  onOpen={() => act({ on: "click", target: "open-link" })}
                />
              </div>
            </>
          ) : (
            sent && (
              <>
                <Bubble mine>{myLine}</Bubble>
                <div className="yt-pop flex flex-col items-end">
                  <LinkPreview data={data} mine />
                  <span className="mt-0.5 mr-1 text-[10px] text-black/40">
                    Delivered
                  </span>
                </div>
              </>
            )
          )}
          <div ref={bottom} />
        </div>

        {/* Compose */}
        <div className="relative shrink-0 border-t border-black/10 bg-[#f6f6f7] px-3 pt-2 pb-4">
          {as === "host" && !sent && pasteShown && (
            <button
              type="button"
              onClick={paste}
              className="yt-pop absolute -top-10 left-6 rounded-lg bg-black/85 px-3 py-1.5 text-[13px] font-semibold text-white shadow-lg"
              data-tour="paste"
            >
              Paste
            </button>
          )}
          <div className="flex items-end gap-2">
            <span className="mb-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-black/10 text-black/50">
              <Icon name="plus" className="h-4 w-4" />
            </span>
            <label className="min-w-0 flex-1">
              <span className="sr-only">Message</span>
              <textarea
                rows={draft ? 3 : 1}
                value={draft}
                readOnly={as === "friend"}
                onChange={(e) => setDraft(e.target.value)}
                onFocus={() => as === "host" && !draft && setPasteShown(true)}
                onClick={() => {
                  if (as !== "host" || draft) return;
                  setPasteShown(true);
                  act({ on: "click", target: "chat-input" });
                }}
                placeholder={
                  as === "friend" ? "Message" : "Message " + data.chatName
                }
                className="block w-full resize-none rounded-[1.2rem] border border-black/15 bg-white px-3.5 py-1.5 text-[15px] leading-snug text-black/90 outline-none placeholder:text-black/35"
                data-tour="chat-input"
              />
            </label>
            <button
              type="button"
              onClick={send}
              disabled={!draft.trim()}
              aria-label="Send"
              className={
                "mb-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition " +
                (draft.trim() ? ME_BLUE : "bg-black/10 text-black/30")
              }
              data-tour="chat-send"
            >
              <Icon
                name="arrowRight"
                className="h-4 w-4 -rotate-90"
                strokeWidth={2.6}
              />
            </button>
          </div>
          <p className="sr-only">Signed in as {meName}</p>
        </div>
      </div>
    </div>
  );
}
