"use client";

import { useState } from "react";
import { Icon, type IconName } from "@/components/icons";
import { StatusBadge } from "@/components/status-badge";
import type { AttendMode, RsvpPick, RsvpStatus } from "@/lib/types";

type Choice = { pick: RsvpPick; label: string; hint: string; icon: IconName; on: string };

const IN_PERSON: Choice = {
  pick: "in_person",
  label: "Coming in person",
  hint: "Save me a seat",
  icon: "pin",
  on: "border-pine bg-pine text-cream",
};
const VIRTUAL: Choice = {
  pick: "virtual",
  label: "Joining online",
  hint: "From wherever I am, by video",
  icon: "video",
  on: "border-frost bg-frost text-cream",
};
const DECLINED: Choice = {
  pick: "declined",
  label: "Can't make it",
  hint: "I'll be thinking of you",
  icon: "x",
  on: "border-berry bg-berry text-cream",
};

function currentPick(status: RsvpStatus, mode: AttendMode | null): RsvpPick | null {
  if (status === "accepted") return mode === "virtual" ? "virtual" : "in_person";
  if (status === "declined") return "declined";
  return null;
}

/**
 * Demo-only RSVP for /invite/demo: same buttons and look as the real RsvpForm,
 * but submitting only shows a confirmation on the page. Nothing is sent or saved.
 */
export function DemoRsvp({
  initialStatus,
  initialMode,
  initialNote,
  inPerson,
  virtual,
  partyInPerson = inPerson,
}: {
  initialStatus: RsvpStatus;
  initialMode: AttendMode | null;
  initialNote: string | null;
  /** The host is hosting in person (there's a location). */
  inPerson: boolean;
  /** The host added a virtual gathering. */
  virtual: boolean;
  /** The party itself has an in-person gathering (even if this guest's invitation doesn't). */
  partyInPerson?: boolean;
}) {
  // Online-only gathering: the "virtual" choice simply means "I'll be there".
  const virtualChoice: Choice = inPerson
    ? VIRTUAL
    : partyInPerson
      ? { ...VIRTUAL, label: "Joining online", hint: "See you on screen" }
      : { ...VIRTUAL, label: "I'll be there", hint: "Joining by video" };
  const choices = [inPerson && IN_PERSON, virtual && virtualChoice, DECLINED].filter(Boolean) as Choice[];
  const alreadyResponded = initialStatus !== "pending";
  const [pick, setPick] = useState<RsvpPick | null>(() => {
    const p = currentPick(initialStatus, initialMode);
    return p && choices.some((c) => c.pick === p) ? p : null;
  });
  const [note, setNote] = useState(initialNote ?? "");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!pick) {
      setError(`Please choose ${choices.map((c) => c.label).join(", ").replace(/, ([^,]*)$/, " or $1")}.`);
      return;
    }
    setError(null);
    setMessage("Thank you! This is a demo invitation, so your reply isn't sent or saved anywhere.");
  }

  return (
    <form onSubmit={onSubmit} className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-2xl font-semibold text-pine">
          {alreadyResponded ? "Change your reply" : "Will you join us?"}
        </h2>
        {alreadyResponded && <StatusBadge status={initialStatus} mode={initialMode} />}
      </div>

      <div
        className={`grid gap-2 ${choices.length === 3 ? "grid-cols-3" : choices.length === 2 ? "grid-cols-2" : "grid-cols-1"}`}
        role="radiogroup"
        aria-label="Your reply"
      >
        {choices.map((choice) => {
          const selected = pick === choice.pick;
          return (
            <button
              key={choice.pick}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => setPick(choice.pick)}
              className={`flex flex-col items-center gap-1.5 rounded-2xl border-2 px-2 py-3.5 text-center transition ${
                selected
                  ? `${choice.on} shadow-card`
                  : "border-line/70 bg-white text-pine hover:-translate-y-0.5 hover:border-pine/40"
              }`}
            >
              <span
                className={`flex h-8 w-8 items-center justify-center rounded-full ${selected ? "bg-white/20" : "bg-parchment"}`}
              >
                <Icon name={choice.icon} className="h-4 w-4" strokeWidth={2.4} />
              </span>
              <span className="text-[13px] leading-tight font-semibold sm:text-sm">{choice.label}</span>
              <span className={`hidden text-[11px] leading-tight sm:block ${selected ? "opacity-80" : "text-muted"}`}>
                {choice.hint}
              </span>
            </button>
          );
        })}
      </div>

      <p className="-mt-2 text-center text-xs text-muted">You can change this any time, even on the day.</p>

      <label className="field-label">
        Note for your host <span className="font-normal text-muted">(optional)</span>
        <textarea
          value={note}
          onChange={(event) => setNote(event.target.value)}
          maxLength={1000}
          rows={3}
          className="input"
          placeholder={virtual && !inPerson ? "Can't wait to see everyone!" : "Bringing cookies! Can we bring a plus-one?"}
        />
      </label>

      {error && (
        <p role="alert" className="rounded-xl bg-berry/10 px-4 py-2.5 text-sm text-berry">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="flex items-start gap-2 rounded-xl bg-pine/10 px-4 py-2.5 text-sm text-pine">
          <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0" strokeWidth={2.4} />
          {message}
        </p>
      )}

      <button type="submit" className="btn btn-primary btn-lg w-full">
        <Icon name="send" className="h-4 w-4" />
        {alreadyResponded ? "Update my reply" : "Send my reply"}
      </button>
    </form>
  );
}
