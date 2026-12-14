"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Icon } from "@/components/icons";
import { toast } from "@/components/toaster";
import { MAX_PICKS, PRESET_MOMENTS, joinAroundLine, momentTimeLabel, type Moment } from "@/lib/moments";
import { markGrabBag, saveMomentPicks } from "./actions";

export type DialinLine = { number: string; display: string; code: string };

/** "Prefer the phone? Call (555) 123-4567 and enter 1234567." Only rendered when dial-in is set up. */
export function PhoneLine({ dialin, className = "" }: { dialin: DialinLine | null; className?: string }) {
  if (!dialin) return null;
  return (
    <p className={"flex items-start gap-2 text-sm text-pine " + className} data-testid="dialin-line">
      <Icon name="phone" className="mt-0.5 h-4 w-4 shrink-0 text-frost" />
      <span>
        Prefer the phone? Call{" "}
        <a href={"tel:" + dialin.number} className="font-semibold whitespace-nowrap text-berry hover:underline">
          {dialin.display}
        </a>{" "}
        and enter <strong className="font-semibold tracking-wide">{dialin.code}</strong>.
      </span>
    </p>
  );
}

function joinNames(list: string[]): string {
  return list.length <= 1 ? (list[0] ?? "") : list.slice(0, -1).join(", ") + " and " + list[list.length - 1];
}

/**
 * v6.9 drop-in moments on the invitation: a guest who can't stay for the whole party
 * picks one or two moments to pop into the video room for. Same invitation link on the day.
 */
export function DropInMoments({
  token,
  moments,
  initial,
  hostFirst,
  dialin,
  online = false,
  zone = null,
}: {
  /** v6.16: "New York time", so the times mean something. */
  zone?: string | null;
  /** v6.11: the guest replied "I'll join online" to an in-person party with a call. */
  online?: boolean;
  token: string;
  moments: Moment[];
  initial: string[];
  hostFirst: string | null;
  dialin: DialinLine | null;
}) {
  const router = useRouter();
  const [picks, setPicks] = useState<string[]>(initial);
  const [pending, start] = useTransition();
  if (moments.length === 0) return null;
  const host = hostFirst || "your host";

  function toggle(key: string) {
    const next = picks.includes(key) ? picks.filter((k) => k !== key) : [...picks, key];
    if (next.length > MAX_PICKS) {
      toast("Pick up to two moments. Tap one to swap it.", "info");
      return;
    }
    const before = picks;
    setPicks(next);
    start(async () => {
      const r = await saveMomentPicks(token, next);
      if (r.error) {
        setPicks(before);
        toast(r.error, "error");
        return;
      }
      router.refresh();
    });
  }

  const chosen = moments.filter((m) => picks.includes(m.key)).map((m) => m.label.toLowerCase().replace(/^the /, "the "));
  return (
    <section id="moments" className="mt-6 scroll-mt-6 rounded-2xl bg-frost/10 px-5 py-5 ring-1 ring-frost/25" aria-labelledby="moments-heading" data-testid="drop-in-moments">
      <h2 id="moments-heading" className="flex items-center gap-2 font-display text-xl font-semibold text-pine">
        <Icon name="video" className="h-5 w-5 text-frost" />
        {online ? "Which moments will you join?" : "Can't stay for the whole party?"}
      </h2>
      <p className="mt-1 text-sm text-muted">
        {online
          ? `Pick up to two and ${host} will know to look out for you on the call. ${zone ? "Times are in " + zone + "." : ""}`
          : `Drop in by video or phone for a moment or two. Pick up to two and ${host} will know to look out for you. No app or account. ${zone ? "Times are in " + zone + "." : ""}`}
      </p>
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
                disabled={pending}
                onClick={() => toggle(m.key)}
                data-testid={"moment-" + m.key}
                className={"flex min-h-14 w-full items-center gap-3 rounded-2xl px-4 py-3 text-left ring-1 transition disabled:opacity-80 " + (on ? "bg-pine text-cream ring-pine" : "bg-white text-pine ring-line/70 hover:ring-frost")}
              >
                <span className={"flex h-6 w-6 shrink-0 items-center justify-center rounded-full ring-1 " + (on ? "bg-cream text-pine ring-cream" : "ring-line")}>
                  {on && <Icon name="check" className="h-3.5 w-3.5" strokeWidth={2.8} />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] font-semibold leading-snug">{m.label}</span>
                  {hint && <span className={"block text-xs " + (on ? "text-cream/80" : "text-muted")}>{hint}</span>}
                </span>
                {at && <span data-testid={"moment-at-" + m.key} className={"shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold " + (on ? "bg-cream/15" : "bg-frost/10 text-pine")}>{at}</span>}
              </button>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 min-h-5 text-sm" role="status" aria-live="polite">
        {picks.length > 0 ? (
          <span className="inline-flex items-start gap-1.5 font-semibold text-pine">
            <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              You&apos;re dropping in for {joinNames(chosen)}. {joinAroundLine(moments, picks) ?? ""} On the day, open this invitation and tap Join the room.
            </span>
          </span>
        ) : (
          <span className="text-muted">Tap a moment. You can change it any time.</span>
        )}
      </p>
      <PhoneLine dialin={dialin} className="mt-2" />
    </section>
  );
}

/** v6.9 grab bag: one tap so the host knows you have a gift (and stops reminders). */
export function GrabBagReady({ token, initial }: { token: string; initial: boolean }) {
  const router = useRouter();
  const [ready, setReady] = useState(initial);
  const [pending, start] = useTransition();
  return (
    <div className="mt-3" data-testid="grab-ready">
      <button
        type="button"
        disabled={pending}
        aria-pressed={ready}
        className={"btn w-full " + (ready ? "btn-outline" : "btn-pine")}
        onClick={() =>
          start(async () => {
            const r = await markGrabBag(token, !ready);
            if (r.error) {
              toast(r.error, "error");
              return;
            }
            setReady(!ready);
            toast(!ready ? "Nice! Your host can see you're ready." : "Marked as not ready yet");
            router.refresh();
          })
        }
      >
        <Icon name={ready ? "check" : "gift"} className="h-4 w-4" />
        {ready ? "You've got your grab bag gift" : "I've got my grab bag gift"}
      </button>
    </div>
  );
}
