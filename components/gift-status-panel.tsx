"use client";

import { useState, useTransition } from "react";
import { sendGiftReminder } from "@/app/cards/[id]/v69-actions";
import { Icon } from "@/components/icons";
import { toast } from "@/components/toaster";

type Person = { id: string; name: string; ready: boolean };

function dayIn(iso: string | number, timeZone: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));
}

function whenText(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", { timeZone, month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(iso));
}

function Group({ title, people, testid }: { title: string; people: Person[]; testid: string }) {
  if (people.length === 0) return null;
  const ready = people.filter((p) => p.ready).length;
  const sorted = [...people].sort((a, b) => Number(a.ready) - Number(b.ready) || a.name.localeCompare(b.name));
  return (
    <div className="mt-4" data-testid={testid}>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm font-semibold text-pine">{title}</p>
        <p className="text-xs text-muted">
          {ready} of {people.length} {people.length === 1 ? "has" : "have"} their gift
        </p>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-line/40" aria-hidden="true">
        <div className="h-full rounded-full bg-pine" style={{ width: Math.round((ready / people.length) * 100) + "%" }} />
      </div>
      <ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
        {sorted.map((p) => (
          <li key={p.id} className="flex items-center justify-between gap-3 rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-line/50">
            <span className="min-w-0 break-words text-pine">{p.name}</span>
            {p.ready ? (
              <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-pine">
                <Icon name="check" className="h-3.5 w-3.5" /> Has it
              </span>
            ) : (
              <span className="shrink-0 text-xs font-semibold text-berry">Not yet</span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * v6.9: who has their gift (Secret Santa givers once names go out, and grab bag
 * players), without showing who is buying for whom, plus one friendly email reminder
 * a day for the people who don't have it yet. Never a text.
 */
export function GiftStatusPanel({
  cardId,
  santa,
  grab,
  nudgedAt,
  timeZone,
  emailReady,
  santaWord = "Secret Santa",
  today,
}: {
  /** Today in the party's time zone (YYYY-MM-DD), from the server. */
  today: string;
  cardId: string;
  santa: Person[];
  grab: Person[];
  nudgedAt: string | null;
  timeZone: string;
  emailReady: boolean;
  santaWord?: string;
}) {
  const [pending, start] = useTransition();
  const [last, setLast] = useState(nudgedAt);
  const waiting = new Set([...santa, ...grab].filter((p) => !p.ready).map((p) => p.id)).size;
  const sentToday = last ? dayIn(last, timeZone) === today : false;
  if (santa.length === 0 && grab.length === 0) return null;
  return (
    <section id="gift-status" className="surface scroll-mt-24 p-5 sm:p-6" data-testid="gift-status">
      <h2 className="flex items-center gap-2 font-display text-xl font-semibold">
        <Icon name="gift" className="h-5 w-5 text-berry" />
        Who has their gift
      </h2>
      <p className="mt-1 text-sm text-muted">Guests tap I&apos;ve got my gift on their invitation. You never see who is buying for whom.</p>
      <Group title={santaWord} people={santa} testid="gift-status-santa" />
      <Group title="Grab bag" people={grab} testid="gift-status-grab" />

      <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-line/50 pt-4">
        {waiting > 0 ? (
          <>
            <button
              type="button"
              className="btn btn-pine"
              disabled={pending || sentToday || !emailReady}
              data-testid="send-gift-reminder"
              onClick={() =>
                start(async () => {
                  const r = await sendGiftReminder(cardId);
                  if (!r.ok) {
                    toast(r.error ?? "The reminder didn't go out.", "error");
                    return;
                  }
                  setLast(new Date().toISOString());
                  toast(r.message ?? "Reminder sent");
                })
              }
            >
              <Icon name="mail" className="h-4 w-4" />
              {pending ? "Sending…" : "Send a friendly reminder"}
            </button>
            <p className="min-w-[12rem] flex-1 text-xs text-muted" data-testid="gift-reminder-note">
              {!emailReady
                ? "Email isn't set up for this site yet."
                : sentToday
                  ? "Reminder sent today. You can send another tomorrow."
                  : (waiting === 1 ? "Emails the 1 person who doesn't have their gift yet." : "Emails the " + waiting + " people who don't have their gift yet.") + " Once a day at most."}
              {last ? <span className="block">Last reminder sent {whenText(last, timeZone)}.</span> : null}
            </p>
          </>
        ) : (
          <p className="flex items-center gap-2 text-sm font-semibold text-pine">
            <Icon name="check" className="h-4 w-4" /> Everyone has their gift.
          </p>
        )}
      </div>
    </section>
  );
}
