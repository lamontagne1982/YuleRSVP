"use client";

import { useEffect, useRef, useState } from "react";
import { EnvelopeReveal } from "@/app/invite/[token]/envelope-reveal";
import { Icon, type IconName } from "@/components/icons";
import { TourInviteCard } from "@/components/tour/screens/parts";
import type { ScreenProps } from "@/components/tour/screens/screen-props";
import { chosenGuests, hostFirstName, shortName } from "@/lib/tour/helpers";
import type { TourReply } from "@/lib/tour/types";

type Choice = { reply: Exclude<TourReply, "pending">; label: string; icon: IconName; on: string };

const CHOICES: Choice[] = [
  { reply: "coming", label: "Coming", icon: "check", on: "border-pine bg-pine text-cream" },
  { reply: "declined", label: "Can't come", icon: "x", on: "border-berry bg-berry text-cream" },
  { reply: "maybe", label: "Maybe", icon: "help", on: "border-gold bg-gold text-pine-950" },
];

/** How long the real envelope takes to open (envelope-reveal.tsx: 700 + 1050 + 850 ms). */
const OPEN_MS = 2650;

/**
 * Scene 8: the guest's invitation, opened from the real animated envelope
 * (app/invite/[token]/envelope-reveal.tsx), with Coming / Can't come / Maybe and a note.
 */
export function GuestInviteScreen({ data, update, act }: ScreenProps) {
  const guest = chosenGuests(data)[0];
  const guestName = guest ? shortName(guest.name) : "Alex";
  const [opened, setOpened] = useState(false);
  const [pick, setPick] = useState<TourReply>("pending");
  const [note, setNote] = useState(data.replyNote);
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  function onEnvelope(e: React.MouseEvent) {
    if (opened || !(e.target instanceof Element) || !e.target.closest(".env-hit")) return;
    setOpened(true);
    act({ on: "click", target: "envelope" });
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    timer.current = window.setTimeout(() => act({ on: "event", target: "envelope-opened" }), reduce ? 60 : OPEN_MS);
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (pick === "pending") {
      setError("Pick Coming, Can't come or Maybe.");
      return;
    }
    setError(null);
    update({ reply: pick, replyNote: note });
    act({ on: "submit", target: "rsvp" });
  }

  const reply = (
    <form onSubmit={onSubmit} className="mt-7 space-y-4 border-t border-line/60 pt-6">
      <h4 className="font-display text-2xl font-semibold text-pine">Will you join us?</h4>
      <div role="radiogroup" aria-label="Your reply" className="grid grid-cols-3 gap-2" data-tour="rsvp-choices">
        {CHOICES.map((c) => {
          const on = pick === c.reply;
          return (
            <button
              key={c.reply}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => setPick(c.reply)}
              className={`flex flex-col items-center gap-1.5 rounded-2xl border-2 px-1.5 py-3 text-center transition ${
                on ? `${c.on} shadow-card` : "border-line/70 bg-white text-pine hover:border-pine/40"
              }`}
            >
              <span className={`flex h-8 w-8 items-center justify-center rounded-full ${on ? "bg-white/20" : "bg-parchment"}`}>
                <Icon name={c.icon} className="h-4 w-4" strokeWidth={2.4} />
              </span>
              <span className="text-[13px] leading-tight font-semibold">{c.label}</span>
            </button>
          );
        })}
      </div>
      <p className="-mt-1 text-center text-xs text-muted">You can change this any time.</p>
      <label className="field-label">
        Note for {hostFirstName(data.email)} <span className="font-normal text-muted">(optional)</span>
        <textarea value={note} onChange={(e) => setNote(e.target.value)} rows={2} maxLength={300} className="input" />
      </label>
      {error && (
        <p role="alert" className="rounded-xl bg-berry/10 px-3.5 py-2.5 text-sm text-berry">
          {error}
        </p>
      )}
      <button type="submit" data-tour="rsvp-send" className="btn btn-primary btn-lg w-full">
        <Icon name="send" className="h-4 w-4" />
        Send my reply
      </button>
    </form>
  );

  return (
    <div className="relative min-h-full overflow-hidden bg-pine-950 px-3 pt-6 pb-10 text-cream @md:px-5">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(45,92,69,0.55),transparent_60%),radial-gradient(ellipse_at_bottom,rgba(122,31,31,0.3),transparent_60%)]" />
      <div className="relative flex justify-center" data-tour="envelope" onClickCapture={onEnvelope}>
        <EnvelopeReveal recipientName={guestName} hostName={hostFirstName(data.email)} category="christmas" effect="none">
          <TourInviteCard data={data} guestName={guestName} footer={reply} />
        </EnvelopeReveal>
      </div>
    </div>
  );
}
