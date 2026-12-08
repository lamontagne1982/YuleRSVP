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
  timeZone,
  inPerson,
  online,
  drawn,
  requireJoinBy,
  initial,
}: {
  giftWord: string;
  partyDate: string;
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
    everyoneIn: boolean;
    autoDraw: boolean;
    hold: boolean;
    wishlists: boolean;
  };
}) {
  const validDate = /^\d{4}-\d{2}-\d{2}$/.test(partyDate);
  // Until the host picks, the handoff follows the card's Where setting and the
  // join-by date follows the party date.
  const [pickedHandoff, setHandoff] = useState<GiftHandoff | null>(
    (["party", "mail", "mixed"] as const).find((h) => h === initial.handoff) ?? null,
  );
  const handoff = pickedHandoff ?? defaultHandoff(inPerson, online);
  const [pickedDate, setJoinBy] = useState<string | null>(initial.joinBy || null);
  const joinBy = pickedDate ?? (requireJoinBy && validDate ? defaultJoinBy(partyDate, handoff, todayIn(timeZone)) : "");
  const [autoDraw, setAutoDraw] = useState(initial.autoDraw);

  const check = joinBy && validDate && !drawn ? joinByCheck(joinBy, partyDate, handoff) : {};

  return (
    <div className="space-y-5 rounded-2xl border border-line/60 bg-cream-50/70 p-4">
      <input type="hidden" name="gift_v2" value="1" />
      <input type="hidden" name="ss_handoff" value={handoff} />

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

      <div>
        <label className="field-label max-w-xs">
          Join by
          {drawn ? (
            <>
              <input type="hidden" name="ss_join_by" value={joinBy} />
              <span className="mt-1 block text-sm font-normal text-muted">{longDay(joinBy)} (names are drawn, so this stays)</span>
            </>
          ) : (
            <input
              type="date"
              name="ss_join_by"
              value={joinBy}
              max={validDate ? partyDate : undefined}
              required={requireJoinBy}
              onChange={(e) => setJoinBy(e.target.value)}
              className="input"
            />
          )}
        </label>
        <p className="mt-1 text-xs text-muted">
          {joinBy
            ? `Guests can join the ${giftWord} until the end of ${longDay(joinBy)}. It shows on the invitation, the email and the link preview.`
            : "Leave empty to draw names yourself, like before."}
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

      <fieldset className="space-y-3">
        <legend className="text-sm font-semibold">Who&rsquo;s in?</legend>
        <label className="flex cursor-pointer items-start gap-3 text-sm">
          <input type="radio" name="ss_everyone_in" value="" defaultChecked={!initial.everyoneIn} className="mt-1 h-4 w-4 accent-berry" />
          <span>
            <span className="font-semibold">Guests choose to join</span>
            <span className="block text-xs text-muted">They tap &ldquo;I&rsquo;m in&rdquo; on their invitation. You can also add people yourself.</span>
          </span>
        </label>
        <label className="flex cursor-pointer items-start gap-3 text-sm">
          <input type="radio" name="ss_everyone_in" value="on" defaultChecked={initial.everyoneIn} className="mt-1 h-4 w-4 accent-berry" />
          <span>
            <span className="font-semibold">Everyone who says yes</span>
            <span className="block text-xs text-muted">Anyone who replies Coming or Maybe is in, unless they opt out.</span>
          </span>
        </label>
      </fieldset>

      <fieldset className="space-y-3">
        <legend className="text-sm font-semibold">When joining closes</legend>
        <label className="flex cursor-pointer items-start gap-3 text-sm">
          <input
            type="checkbox"
            name="ss_auto_draw"
            checked={autoDraw}
            onChange={(e) => setAutoDraw(e.target.checked)}
            className="mt-1 h-4 w-4 accent-berry"
          />
          <span>
            <span className="font-semibold">Draw names automatically</span>
            <span className="block text-xs text-muted">The morning after the join-by date. Nobody draws themselves or their household.</span>
          </span>
        </label>
        {autoDraw && (
          <label className="ml-7 flex cursor-pointer items-start gap-3 text-sm">
            <input type="checkbox" name="ss_hold_for_review" defaultChecked={initial.hold} className="mt-1 h-4 w-4 accent-berry" />
            <span>
              <span className="font-semibold">Let me look before names go out</span>
              <span className="block text-xs text-muted">Otherwise everyone gets their match by email right away.</span>
            </span>
          </label>
        )}
        <label className="flex cursor-pointer items-start gap-3 text-sm">
          <input type="checkbox" name="ss_wishlists" defaultChecked={initial.wishlists} className="mt-1 h-4 w-4 accent-berry" />
          <span>
            <span className="font-semibold">Wish lists</span>
            <span className="block text-xs text-muted">Each person can tap a few gift ideas, so their Santa knows what they&rsquo;d like.</span>
          </span>
        </label>
      </fieldset>
    </div>
  );
}
