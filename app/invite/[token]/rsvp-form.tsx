"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Icon, type IconName } from "@/components/icons";
import { StatusBadge } from "@/components/status-badge";
import { toast } from "@/components/toaster";
import type { AttendMode, RsvpPick, RsvpStatus } from "@/lib/types";
import { submitRsvp } from "./actions";

type Choice = { pick: RsvpPick; label: string; hint: string; icon: IconName; on: string };

const IN_PERSON: Choice = {
  pick: "in_person",
  label: "I'll be there in person",
  hint: "Save me a seat",
  icon: "pin",
  on: "border-pine bg-pine text-cream",
};
const VIRTUAL: Choice = {
  pick: "virtual",
  label: "I'll join online",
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

export function RsvpForm({
  token,
  initialStatus,
  initialMode,
  initialNote,
  inPerson,
  virtual,
  partyInPerson = inPerson,
  dropIn = false,
  replyBy = null,
  closed = false,
}: {
  /** v6.11: "Please reply by December 18". */
  replyBy?: string | null;
  /** v6.11: past the reply-by date; the guest can't change their reply (the host still can). */
  closed?: boolean;
  token: string;
  initialStatus: RsvpStatus;
  initialMode: AttendMode | null;
  initialNote: string | null;
  /** The host is hosting in person (there's a location). */
  inPerson: boolean;
  /** The host added a virtual gathering. */
  virtual: boolean;
  /** The party itself has an in-person gathering (even if this guest's invitation doesn't). */
  partyInPerson?: boolean;
  /** v6.21: on a Gathering the video choice is "drop in by video or phone". */
  dropIn?: boolean;
}) {
  const router = useRouter();
  // Online-only gathering: the "virtual" choice simply means "I'll be there".
  const DROP: Choice = { ...VIRTUAL, label: "Drop in by video or phone", hint: "Say hi for a few minutes, from wherever you are" };
  const virtualChoice: Choice = dropIn && (inPerson || partyInPerson)
    ? DROP
    : inPerson
    ? VIRTUAL
    : partyInPerson
      ? { ...VIRTUAL, label: "I'll join online", hint: "On the video call" }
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
  const [isPending, startTransition] = useTransition();

  function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!pick) {
      setError(`Please choose ${choices.map((c) => c.label).join(", ").replace(/, ([^,]*)$/, " or $1")}.`);
      return;
    }
    const chosen = pick;
    const wasUpdate = alreadyResponded;
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = await submitRsvp(token, chosen, note);
      if (result.error) {
        setError(result.error);
        toast(result.error, "error");
        return;
      }
      const text =
        chosen === "virtual"
          ? "Wonderful! You're joining online. Come back to this page when the room opens."
          : wasUpdate
            ? "Your reply has been updated."
            : "Thank you! Your reply was sent to your host. You can change it any time with this same link.";
      setMessage(text);
      toast(wasUpdate ? "Reply updated" : "Reply sent to your host");
      router.refresh();
    });
  }

  const byDay = replyBy ? new Date(replyBy + "T12:00:00").toLocaleDateString("en-US", { month: "long", day: "numeric" }) : null;
  if (closed) {
    return (
      <div className="space-y-3" data-testid="replies-closed">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-2xl font-semibold text-pine">Your reply</h2>
          {alreadyResponded && <StatusBadge status={initialStatus} mode={initialMode} />}
        </div>
        <p className="rounded-xl bg-parchment/70 px-4 py-3 text-sm text-muted">
          Replies closed on {byDay}. {alreadyResponded ? "Need to change yours? Just ask your host." : "Want to come? Just ask your host."}
        </p>
      </div>
    );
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

      <p className="-mt-2 text-center text-xs text-muted">
        {byDay ? `Please reply by ${byDay}. You can change it until then.` : "You can change this any time, even on the day."}
      </p>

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

      <button type="submit" disabled={isPending} className="btn btn-primary btn-lg w-full">
        <Icon name="send" className="h-4 w-4" />
        {isPending ? "Sending…" : alreadyResponded ? "Update my reply" : "Send my reply"}
      </button>
    </form>
  );
}
