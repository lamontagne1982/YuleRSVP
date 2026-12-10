"use client";

import { useState, useTransition } from "react";
import { ShowMeHow } from "@/components/show-me-how";
import { recordGroupTextReminder, sendGiftReminder } from "@/app/cards/[id]/v69-actions";
import { Icon } from "@/components/icons";
import { toast } from "@/components/toaster";
import { CopyButton } from "@/components/copy-button";

type Person = { id: string; name: string; ready: boolean };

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
 * players), without showing who is buying for whom. v6.12: ONE reminder action,
 * "Remind the 4 still shopping": a once-only email per person (the database enforces it),
 * with "Copy a message for your group text" beside it (free, sent from the host's own
 * phone, like the invitation's Copy link). Never a paid text.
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
  partyDate = null,
  groupText = null,
  emailedIds = [],
}: {
  /** v6.12: the ready-to-paste group-text reminder (built on the server). */
  groupText?: string | null;
  /** v6.12: people who already had their one reminder email. */
  emailedIds?: string[];
  /** v6.11: the party date, for "7 days to go". */
  partyDate?: string | null;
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
  const [emailed, setEmailed] = useState<Set<string>>(() => new Set(emailedIds));
  const waitingIds = [...new Set([...santa, ...grab].filter((p) => !p.ready).map((p) => p.id))];
  const waiting = waitingIds.length;
  const toEmail = waitingIds.filter((id) => !emailed.has(id)).length;
  if (santa.length === 0 && grab.length === 0) return null;
  const everyone = new Set([...santa, ...grab].map((p) => p.id)).size;
  const days = partyDate ? Math.round((Date.parse(partyDate + "T12:00:00Z") - Date.parse(today + "T12:00:00Z")) / 86_400_000) : null;
  const daysText = days === null || days < 0 ? "" : days === 0 ? "Party day. " : days === 1 ? "1 day to go. " : days + " days to go. ";
  return (
    <section id="gift-status" className="surface scroll-mt-24 p-5 sm:p-6" data-testid="gift-status">
      <h2 className="flex items-center gap-2 font-display text-xl font-semibold">
        <Icon name="gift" className="h-5 w-5 text-berry" />
        <span className="flex-1">Who has their gift</span>
        <ShowMeHow part="check-in" />
      </h2>
      <p className="mt-2 rounded-xl bg-parchment/70 px-4 py-2.5 font-display text-lg font-semibold text-pine" data-testid="gift-status-line" aria-live="polite">
        {daysText}
        {waiting === 0 ? "Everyone has their gift." : waiting + " of " + everyone + " still need to buy a gift."}
      </p>
      <p className="mt-1 text-sm text-muted">Guests tap I bought the gift on their invitation. You never see who is buying for whom.</p>
      <Group title={santaWord} people={santa} testid="gift-status-santa" />
      <Group title="Grab bag" people={grab} testid="gift-status-grab" />

      <div className="mt-5 border-t border-line/50 pt-4" data-testid="gift-remind">
        {waiting > 0 ? (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                className="btn btn-pine"
                disabled={pending || toEmail === 0 || !emailReady}
                data-testid="send-gift-reminder"
                onClick={() =>
                  start(async () => {
                    const r = await sendGiftReminder(cardId);
                    if (!r.ok) {
                      toast(r.error ?? "The reminder didn't go out.", "error");
                      return;
                    }
                    setLast(new Date().toISOString());
                    setEmailed(new Set(waitingIds));
                    toast(r.message ?? "Reminder sent");
                  })
                }
              >
                <Icon name="mail" className="h-4 w-4" />
                {pending ? "Sending…" : toEmail === waiting || toEmail === 0 ? "Remind the " + waiting + " still shopping" : "Remind the " + toEmail + " not reminded yet"}
              </button>
              {groupText && (
                <CopyButton
                  text={groupText}
                  label="Copy a message for your group text"
                  toastMessage="Copied. Paste it into your group text."
                  className="btn btn-outline"
                  iconClassName="h-4 w-4"
                  onCopied={() => {
                    void recordGroupTextReminder(cardId);
                  }}
                />
              )}
            </div>
            <p className="mt-2 text-xs text-muted" data-testid="gift-reminder-note">
              {!emailReady
                ? "Email isn't set up for this site yet. The group-text message is free: paste it from your own phone."
                : toEmail === 0
                  ? "Everyone still shopping already had their one reminder email. The group-text message is free to send from your own phone."
                  : "Emails each of them once (one reminder per person per party). Or paste the message into your own group text, free."}
              {last ? <span className="block">Last reminder {whenText(last, timeZone)}.</span> : null}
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
