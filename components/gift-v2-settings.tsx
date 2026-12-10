"use client";

import { useState } from "react";
import { Icon } from "@/components/icons";
import { defaultHandoff, defaultJoinBy, HANDOFF_LABEL, joinByCheck, longDay, mailByDate, todayIn } from "@/lib/gift-v2";
import type { GiftHandoff } from "@/lib/types";

const HANDOFF_HINT: Record<GiftHandoff, string> = {
  party: "Everyone brings their gift to the party.",
  mail: "Gifts are mailed. Guests can share an address privately with their Santa.",
  mixed: "Some bring gifts to the party, some mail them.",
};

/**
 * v6.6 gift exchange settings in the card form (GIFT_V2). Everything has a
 * sensible default, so a host can skip straight past it.
 */
export function GiftV2Settings({
  giftWord,
  partyDate,
  replyBy,
  timeZone,
  inPerson,
  online,
  drawn,
  requireJoinBy,
  initial,
}: {
  giftWord: string;
  partyDate: string;
  /** v6.11: the card's reply-by date (the party date when empty). Joining closes with it. */
  replyBy: string;
  timeZone: string;
  inPerson: boolean;
  online: boolean;
  /** Names are already drawn: the join-by date can't change. */
  drawn: boolean;
  /** New cards need a join-by date; older cards may keep none. */
  requireJoinBy: boolean;
  initial: {
    handoff: string;
    joinBy: string;
    everyoneIn?: boolean;
    autoDraw?: boolean;
    hold?: boolean;
    wishlists: boolean;
  };
}) {
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(partyDate);
  const [pickedHandoff, setHandoff] = useState<GiftHandoff | null>(
    (["party", "mail", "mixed"] as const).find((h) => h === initial.handoff) ?? null,
  );
  const handoff = pickedHandoff ?? defaultHandoff(inPerson, online);
  // v6.11: one date. Joining the gift exchange closes with replies.
  const joinBy = drawn && initial.joinBy ? initial.joinBy : /^\d{4}-\d{2}-\d{2}$/.test(replyBy) ? replyBy : requireJoinBy && validDate ? partyDate : "";
  const check = joinBy && validDate && !drawn ? joinByCheck(joinBy, partyDate, handoff) : {};
  void timeZone;
  void todayIn;
  void defaultJoinBy;

  return (
    <div className="space-y-5 rounded-2xl border border-line/60 bg-cream-50/70 p-4">
      <input type="hidden" name="gift_v2" value="1" />
      <input type="hidden" name="ss_handoff" value={handoff} />
      <input type="hidden" name="ss_join_by" value={joinBy} />
      <input type="hidden" name="ss_auto_draw" value="on" />

      <fieldset>
        <legend className="text-sm font-semibold">How will gifts change hands?</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          {(["party", "mail", "mixed"] as const).map((h) => (
            <label key={h} className="cursor-pointer">
              <input
                type="radio"
                name="ss_handoff_choice"
                value={h}
                checked={handoff === h}
                onChange={() => setHandoff(h)}
                className="peer sr-only"
              />
              <span className="block h-full rounded-2xl border-2 border-line/70 bg-white p-3 text-sm transition peer-checked:border-berry peer-checked:shadow-card peer-focus-visible:ring-4 peer-focus-visible:ring-gold/40">
                <span className="block font-semibold">{HANDOFF_LABEL[h]}</span>
                <span className="mt-0.5 block text-xs leading-relaxed text-muted">{HANDOFF_HINT[h]}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <div data-testid="gift-how-it-works" className="space-y-1 text-sm">
        <p>
          Guests join the {giftWord} on their invitation after they reply. You&rsquo;re in too.
        </p>
        <p className="text-xs text-muted">
          As soon as 3 people are in, everyone sees their person right away. Nobody gets themselves or their household.
          {joinBy ? ` Joining closes with replies, after ${longDay(joinBy)}.` : ""}
          {joinBy && handoff !== "party" && validDate ? ` Suggested mail-by date: ${longDay(mailByDate(partyDate))}.` : ""}
        </p>
        {check.error && (
          <p role="alert" className="mt-2 text-sm text-berry">
            {check.error}
          </p>
        )}
        {check.warning && (
          <p className="mt-2 flex items-start gap-2 text-sm text-gold-900">
            <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
            {check.warning}
          </p>
        )}
      </div>

      <label className="flex cursor-pointer items-start gap-3 text-sm">
        <input type="checkbox" name="ss_wishlists" defaultChecked={initial.wishlists} className="mt-1 h-4 w-4 accent-berry" />
        <span>
          <span className="font-semibold">Wish lists</span>
          <span className="block text-xs text-muted">Each person can tap a few gift ideas, so their Santa knows what they&rsquo;d like.</span>
        </span>
      </label>
    </div>
  );
}
