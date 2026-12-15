import Link from "next/link";
import { resetDraw, setHostCanView } from "@/app/cards/[id]/actions";
import { giftDrawNow, giftHouseholdsFromGroups, giftRemindJoin, giftRemoveGroup, giftResolveJoinRequest, giftSendMatches } from "@/app/cards/[id]/gift-actions";
import { ActionForm, ActionSwitch } from "@/components/action-form";
import { Avatar } from "@/components/avatar";
import { Icon } from "@/components/icons";
import { GiftAddPeopleForm, GiftFixForm, GiftGroupForm, type PickPerson } from "@/components/gift-v2-forms";
import { TipCard } from "@/components/tip-card";
import type { GiftPairing, GiftSendRow } from "@/components/gift-host-panel";
import { formatBudget } from "@/lib/gift";
import {
  daysLeftLabel,
  drawFeasible,
  giftName,
  giftState,
  handoffOf,
  HANDOFF_SHORT,
  longDay,
  mailByDate,
  shortDay,
  todayIn,
} from "@/lib/gift-v2";
import type { Card, RsvpStatus } from "@/lib/types";

export type GiftV2Guest = {
  id: string;
  name: string;
  status: RsvpStatus;
  optedIn: boolean;
  excluded: boolean;
  hasEmail: boolean;
};
export type GiftV2Group = { id: string; name: string | null; members: string[] };
export type GiftV2Progress = { total: number; ready: number; arrived: number; waiting: string[] };
/** v6.7: "Ask to join" requests after the join-by date. */
export type GiftJoinRequest = { id: string; name: string };

function Step({ n, title, done, active, children }: { n: number; title: string; done: boolean; active: boolean; children?: React.ReactNode }) {
  return (
    <li className="relative flex gap-3 pb-1">
      <span
        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ring-4 ring-white ${
          done ? "bg-pine text-gold-300" : active ? "bg-berry text-cream" : "bg-parchment text-muted"
        }`}
      >
        {done ? <Icon name="check" className="h-3.5 w-3.5" strokeWidth={2.6} /> : n}
      </span>
      <div className="min-w-0 pt-0.5">
        <p className={`text-sm font-semibold ${done || active ? "text-pine" : "text-muted"}`}>{title}</p>
        {children && <div className="mt-0.5 text-xs leading-relaxed text-muted">{children}</div>}
      </div>
    </li>
  );
}

function Disclosure({ title, hint, open, children }: { title: string; hint?: string; open?: boolean; children: React.ReactNode }) {
  return (
    <details className="group rounded-2xl border border-line/60 bg-cream-50/70" open={open}>
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 px-4 py-3">
        <span>
          <span className="block text-sm font-semibold">{title}</span>
          {hint && <span className="block text-xs text-muted">{hint}</span>}
        </span>
        <Icon name="chevronRight" className="h-4 w-4 shrink-0 text-muted transition group-open:rotate-90" />
      </summary>
      <div className="border-t border-line/50 px-4 py-4">{children}</div>
    </details>
  );
}

/**
 * v6.6 gift exchange panel (GIFT_V2 on and a join-by date set).
 * Four plain steps: people join, names are drawn, matches go out, gifts change hands.
 */
export function GiftHostPanelV2({
  card,
  guests,
  groups,
  progress,
  pairings,
  sends,
  requests = [],
  householdGroups = 0,
  showTip = false,
  hideProgress = false,
  instant = false,
  addressIds = null,
}: {
  /** v6.10 (migration 013): people who join after the draw are matched on the spot. */
  instant?: boolean;
  /** v6.10: guests who added a mailing address (the address itself is never sent to the host). */
  addressIds?: string[] | null;
  card: Card;
  guests: GiftV2Guest[];
  groups: GiftV2Group[];
  progress: GiftV2Progress | null;
  pairings: GiftPairing[];
  sends: GiftSendRow[];
  /** v6.7 */
  requests?: GiftJoinRequest[];
  /** How many of the host's contact groups are marked "household". */
  householdGroups?: number;
  /** First visit: a short "how this works" tip card. */
  showTip?: boolean;
  /** v6.9: the "Who has their gift" panel shows progress instead. */
  hideProgress?: boolean;
}) {
  const fields = { card_id: card.id };
  const today = todayIn(card.timezone);
  const state = giftState(card, today);
  const name = giftName(card.category);
  const lower = giftName(card.category, true);
  const handoff = handoffOf(card);
  const budget = formatBudget(card.gift_budget, card.gift_currency);
  const joinBy = card.ss_join_by as string;
  const left = daysLeftLabel(joinBy, today);

  const joined = guests.filter((g) => g.optedIn && !g.excluded);
  const notJoined = guests.filter((g) => !g.optedIn && !g.excluded && (g.status === "accepted" || g.status === "tentative"));
  const leftOut = guests.filter((g) => g.excluded);
  const candidates: PickPerson[] = guests
    .filter((g) => !g.optedIn && !g.excluded && g.status !== "declined")
    .map((g) => ({ id: g.id, name: g.name, note: g.status === "accepted" ? "Coming" : g.status === "tentative" ? "Maybe" : "Hasn't replied" }));
  const nameOf = new Map(guests.map((g) => [g.id, g.name]));
  const groupSizes = groups.map((g) => g.members.filter((m) => joined.some((j) => j.id === m)).length);
  const feasible = drawFeasible(joined.length, groupSizes);
  const drawn = state === "drawn-held" || state === "revealed" || state === "done";
  const locked = state === "revealed" || state === "done";
  const sent = sends.filter((s) => s.status === "sent").length;
  const failed = sends.filter((s) => s.status === "failed").length;
  const noEmail = joined.filter((g) => !g.hasEmail);

  let banner: { tone: "info" | "warn" | "good"; text: string } | null = null;
  if (state === "collecting") {
    banner = {
      tone: "info",
      text: card.ss_auto_draw
        ? `Names are drawn automatically the morning after ${longDay(joinBy)}${card.ss_hold_for_review ? ". We'll hold them so you can look first." : ", and everyone gets their match by email."}`
        : `Joining closes after ${longDay(joinBy)}. Then you draw names here.`,
    };
  } else if (state === "closed") {
    banner =
      card.ss_draw_note === "short"
        ? { tone: "warn", text: `Joining has closed, but only ${joined.length} ${joined.length === 1 ? "person" : "people"} joined. At least 3 are needed. Add people below, then draw.` }
        : card.ss_draw_note === "households" || !feasible
          ? { tone: "warn", text: "Names couldn't be drawn: one group is more than half the people. Change the groups below, then draw." }
          : { tone: "info", text: card.ss_auto_draw ? "Joining has closed. Names will be drawn this morning." : "Joining has closed. Draw names when you're ready." };
  } else if (state === "drawn-held") {
    banner = { tone: "good", text: "Names are drawn. Nobody has been told yet. Draw again if you like, then send the matches." };
  } else if (state === "revealed") {
    banner = { tone: "good", text: `Matches went out${card.ss_locked_at ? ` on ${shortDay(card.ss_locked_at.slice(0, 10))}` : ""}. Everyone can see who they're giving to on their invitation.` };
  }

  return (
    <section id="gift" className="surface scroll-mt-24 p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Gift exchange</p>
          <h2 className="mt-1 font-display text-2xl font-semibold">{name}</h2>
          <p className="mt-1 text-sm text-muted">
            {[budget ? `Spending limit ${budget}` : "No spending limit", HANDOFF_SHORT[handoff].replace(/^./, (ch) => ch.toUpperCase()), `Join by ${shortDay(joinBy)}`].join(" · ")}
          </p>
        </div>
        <Link href={`/cards/${card.id}/edit#gift-settings`} className="btn btn-outline btn-sm">
          <Icon name="settings" className="h-3.5 w-3.5" />
          Gift settings
        </Link>
      </div>

      {banner && (
        <p
          role="status"
          className={`mt-4 rounded-2xl px-4 py-3 text-sm ${
            banner.tone === "warn" ? "bg-berry/10 text-berry" : banner.tone === "good" ? "bg-pine/10 text-pine" : "bg-gold/15 text-pine"
          }`}
        >
          {banner.text}
          {state === "collecting" && left && <span className="font-semibold"> {left.text}.</span>}
        </p>
      )}

      <div className="mt-6 grid gap-8 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <ol className="space-y-4 border-line/50 lg:border-r lg:pr-6">
          <Step n={1} title="People join" done={state !== "collecting"} active={state === "collecting"}>
            {joined.length} in so far. Join by {shortDay(joinBy)}.
          </Step>
          <Step n={2} title="Names are drawn" done={drawn} active={state === "closed"}>
            {card.ss_auto_draw ? `Automatically, on ${shortDay(nextDay(joinBy))}.` : "You draw them here."} Nobody draws themselves or their household.
          </Step>
          <Step n={3} title="Everyone gets their match" done={locked} active={state === "drawn-held"}>
            {instant
              ? "Right away: a private email to each person, and it's on their invitation too. Anyone who joins later is matched on the spot."
              : <>A private email to each person, and it&rsquo;s on their invitation too.</>}
          </Step>
          <Step n={4} title="Gifts change hands" done={state === "done"} active={locked}>
            {handoff === "party"
              ? `Bring it to the party on ${shortDay(card.party_date)}.`
              : `Mail gifts by ${shortDay(mailByDate(card.party_date))}, then open them together on ${shortDay(card.party_date)}.`}
          </Step>
        </ol>

        <div className="min-w-0 space-y-6">
          {showTip && (
            <TipCard id="gift" title={`How the ${lower} works`}>
              {instant
                ? "Guests join from their invitation. Draw names whenever you're ready (or they're drawn for you the morning after the join-by date). Everyone sees their person right away, and anyone who joins later is matched on the spot. You never see who drew whom unless you turn that on."
                : "Guests join from their invitation by the date you pick. Names are drawn for you the next morning, and each person gets a private email with their match and wish list. You never see who drew whom unless you turn that on."}
            </TipCard>
          )}
          {requests.length > 0 && state !== "done" && (
            <div className="rounded-2xl border border-gold/50 bg-gold/10 p-4" data-testid="gift-join-requests">
              <h3 className="text-sm font-semibold">Asked to join</h3>
              <p className="mt-0.5 text-xs text-muted">
                {locked
                  ? "They missed the join-by date. Approving gives them a match and changes one other person's match. Both are told by email."
                  : "They missed the join-by date and asked if they can still join."}
              </p>
              <ul className="mt-3 space-y-2">
                {requests.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-line/60">
                    <span className="flex min-w-0 items-center gap-2 font-medium">
                      <Avatar name={r.name} className="h-7 w-7 text-[11px]" />
                      <span className="truncate">{r.name}</span>
                    </span>
                    <span className="flex gap-2">
                      <ActionForm action={giftResolveJoinRequest} fields={{ ...fields, request_id: r.id, approve: "true" }} className="btn btn-pine btn-sm" pendingLabel="Adding…">
                        Approve
                      </ActionForm>
                      <ActionForm action={giftResolveJoinRequest} fields={{ ...fields, request_id: r.id, approve: "false" }} className="btn btn-outline btn-sm" pendingLabel="Saving…">
                        Say no
                      </ActionForm>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div>
            <h3 className="text-sm font-semibold">
              In the {lower} <span className="font-normal text-muted">({joined.length})</span>
            </h3>
            {joined.length === 0 ? (
              <p className="mt-2 rounded-xl bg-cream-50 px-4 py-3 text-sm text-muted">
                Nobody yet. Guests can join from their invitation, or you can add people below.
              </p>
            ) : (
              <ul className="mt-3 flex flex-wrap gap-2">
                {joined.map((g) => (
                  <li key={g.id} className="flex items-center gap-2 rounded-full bg-white py-1 pr-3.5 pl-1 text-sm ring-1 ring-line/70">
                    <Avatar name={g.name} className="h-7 w-7 text-[11px]" />
                    {g.name}
                    {addressIds && handoff !== "party" && addressIds.includes(g.id) && (
                      <span title={"Added a mailing address (only their " + (name === "Secret Santa" ? "Secret Santa" : "gift giver") + " can see it)"} className="text-pine/70">
                        <Icon name="pin" className="h-3.5 w-3.5" />
                        <span className="sr-only">(mailing address added)</span>
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {!drawn && notJoined.length > 0 && (
              <p className="mt-3 text-sm text-muted">Said yes but haven&rsquo;t joined: {notJoined.map((g) => g.name).join(", ")}</p>
            )}
            {leftOut.length > 0 && <p className="mt-1 text-xs text-muted">Left out on purpose: {leftOut.map((g) => g.name).join(", ")}</p>}
            {noEmail.length > 0 && !locked && (
              <p className="mt-1 text-xs text-muted">
                No email for {noEmail.map((g) => g.name).join(", ")}. They&rsquo;ll see their match on their invitation link instead.
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(state === "collecting" || state === "closed") && (
              <ActionForm
                action={giftDrawNow}
                fields={fields}
                disabled={joined.length < 3 || !feasible}
                title={joined.length < 3 ? "At least 3 people are needed" : undefined}
                className={state === "closed" ? "btn btn-primary" : "btn btn-outline"}
                pendingLabel="Drawing…"
                confirm={
                  state === "collecting"
                    ? instant
                      ? `Draw names now? Everyone sees their person right away. Anyone who joins by ${shortDay(joinBy)} is matched on the spot.`
                      : `Draw names now? Joining closes for everyone, even though the join-by date is ${shortDay(joinBy)}.`
                    : undefined
                }
              >
                <Icon name="shuffle" className="h-4 w-4" />
                Draw names now
              </ActionForm>
            )}
            {state === "drawn-held" && (
              <>
                <ActionForm action={giftSendMatches} fields={fields} className="btn btn-primary" pendingLabel="Sending…" confirm="Send everyone their match now?">
                  <Icon name="send" className="h-4 w-4" />
                  Send the matches
                </ActionForm>
                <ActionForm action={giftDrawNow} fields={fields} className="btn btn-outline" pendingLabel="Drawing…">
                  <Icon name="shuffle" className="h-4 w-4" />
                  Draw again
                </ActionForm>
              </>
            )}
            {state === "collecting" && notJoined.some((g) => g.hasEmail) && (
              <ActionForm
                action={giftRemindJoin}
                fields={fields}
                className="btn btn-outline"
                pendingLabel="Sending…"
                confirm={`Email a reminder to guests who said yes but haven't joined the ${lower}?`}
              >
                <Icon name="mail" className="h-4 w-4" />
                Remind them by email
              </ActionForm>
            )}
            {joined.length < 3 && !drawn && <p className="text-xs text-muted">At least 3 people are needed to draw names.</p>}
            {instant && state === "collecting" && joined.length >= 3 && (
              <p className="text-xs text-muted" data-testid="instant-note">No waiting: everyone sees their person the moment you draw, and anyone who joins later is matched right away.</p>
            )}
            {instant && locked && (
              <p className="text-xs text-muted" data-testid="instant-note">Anyone who joins by {shortDay(joinBy)} gets their person right away.</p>
            )}
          </div>

          {locked && !hideProgress && progress && progress.total > 0 && (
            <div>
              <h3 className="text-sm font-semibold">How it&rsquo;s going</h3>
              <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-parchment" aria-hidden>
                <div className="h-full rounded-full bg-pine" style={{ width: `${Math.round((progress.ready / progress.total) * 100)}%` }} />
              </div>
              <p className="mt-2 text-sm">
                {progress.ready} of {progress.total} have their gift ready
                {handoff !== "party" ? ` · ${progress.arrived} arrived` : ""}.
              </p>
              {progress.waiting.length > 0 && progress.waiting.length < progress.total && (
                <p className="mt-1 text-xs text-muted">Still shopping: {progress.waiting.join(", ")}</p>
              )}
            </div>
          )}

          {!locked && (
            <Disclosure title="Add people" hint="Tick guests on this card, or type names" open={joined.length === 0}>
              <GiftAddPeopleForm cardId={card.id} candidates={candidates} />
            </Disclosure>
          )}

          {!locked && (
            <Disclosure title="Couples and households" hint="People in the same group won't draw each other">
              {groups.length > 0 && (
                <ul className="mb-4 space-y-2">
                  {groups.map((g) => (
                    <li key={g.id} className="flex items-center justify-between gap-3 rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-line/60">
                      <span className="min-w-0">
                        {g.name && <span className="font-semibold">{g.name}: </span>}
                        {g.members.map((m) => nameOf.get(m) ?? "Removed guest").join(", ")}
                      </span>
                      <ActionForm action={giftRemoveGroup} fields={{ ...fields, group_id: g.id }} className="btn btn-outline btn-sm" pendingLabel="Removing…">
                        Remove
                      </ActionForm>
                    </li>
                  ))}
                </ul>
              )}
              {householdGroups > 0 && (
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-3 py-2.5 ring-1 ring-line/60">
                  <p className="text-sm">
                    You have {householdGroups} household {householdGroups === 1 ? "group" : "groups"} in your guest list.
                  </p>
                  <ActionForm action={giftHouseholdsFromGroups} fields={fields} className="btn btn-outline btn-sm" pendingLabel="Adding…">
                    Use them here
                  </ActionForm>
                </div>
              )}
              {joined.length > 0 ? (
                <GiftGroupForm cardId={card.id} people={joined.map((g) => ({ id: g.id, name: g.name }))} groupSizes={groupSizes} />
              ) : (
                <p className="text-sm text-muted">Groups can be made once people have joined.</p>
              )}
            </Disclosure>
          )}

          {drawn && (
            <div className="rounded-2xl border border-line/60 bg-cream-50/70 p-4">
              <ActionSwitch
                action={setHostCanView}
                cardId={card.id}
                checked={card.ss_host_can_view}
                label="Show me who has whom"
                hint="Off by default, so you can keep the surprise."
              />
              {card.ss_host_can_view && pairings.length > 0 && (
                <ul className="mt-4 grid gap-2 sm:grid-cols-2">
                  {pairings.map((p) => (
                    <li key={p.giver} className="flex items-center gap-2 rounded-xl bg-white px-3 py-2 text-sm ring-1 ring-line/60">
                      <span className="truncate font-semibold">{p.giver}</span>
                      <Icon name="arrowRight" className="h-3.5 w-3.5 shrink-0 text-berry" />
                      <span className="truncate">{p.recipient}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}

          {locked && state !== "done" && (
            <Disclosure title="Fix a match" hint="Someone dropped out or joined late?">
              <p className="mb-4 text-sm text-muted">
                Only the people affected get a new match, and they&rsquo;re told by email. Everyone else keeps theirs.
              </p>
              <div className="space-y-4">
                <GiftFixForm cardId={card.id} mode="add" people={candidates} word={lower} />
                <GiftFixForm cardId={card.id} mode="remove" people={joined.map((g) => ({ id: g.id, name: g.name }))} word={lower} />
              </div>
            </Disclosure>
          )}

          {sends.length > 0 && (
            <Disclosure title="Emails sent" hint={`${sent} sent${failed ? ` · ${failed} didn't go through` : ""}`}>
              <ul className="divide-y divide-line/40">
                {sends.slice(0, 20).map((s) => (
                  <li key={s.id} className="flex items-center gap-3 py-2 text-sm">
                    <Icon name="mail" className="h-4 w-4 shrink-0 text-muted" />
                    <span className="min-w-0 flex-1 truncate">
                      <span className="font-medium">{s.guest}</span>
                      <span className="text-muted"> · {SEND_LABEL[s.kind] ?? "Email"}</span>
                    </span>
                    <span className={s.status === "failed" ? "text-berry" : "text-muted"} title={s.error ?? undefined}>
                      {s.status === "sent" ? "Sent" : s.status === "failed" ? "Didn't go through" : "Sending"}
                    </span>
                  </li>
                ))}
              </ul>
            </Disclosure>
          )}

          {locked && state !== "done" && (
            <ActionForm
              action={resetDraw}
              fields={fields}
              className="btn btn-outline btn-sm text-berry"
              pendingLabel="Starting over…"
              confirm="Start over? Everyone's match is cleared, and people who already looked will get someone new. Use this only if something went wrong."
            >
              <Icon name="refresh" className="h-3.5 w-3.5" />
              Start over
            </ActionForm>
          )}
        </div>
      </div>
    </section>
  );
}

const SEND_LABEL: Record<string, string> = {
  match: "Their match",
  reminder: "Reminder",
  join_reminder: "Join reminder",
  shop_nudge: "Shopping reminder",
  party_morning: "Party-morning email",
};

function nextDay(iso: string): string {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
}
