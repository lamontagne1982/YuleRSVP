import Link from "next/link";
import { giftName } from "@/lib/gift-v2";
import { drawNames, lockDraw, resetDraw, setHostCanView } from "@/app/cards/[id]/actions";
import { ActionForm, ActionSwitch } from "@/components/action-form";
import { Avatar } from "@/components/avatar";
import { Icon } from "@/components/icons";
import { LocalTime } from "@/components/local-time";
import { formatBudget, grabBagLine } from "@/lib/gift";
import type { Card, RsvpStatus } from "@/lib/types";

export type GiftGuest = { id: string; name: string; status: RsvpStatus; optedIn: boolean };
export type GiftPairing = { giver: string; recipient: string };
export type GiftSendRow = {
  id: string;
  guest: string;
  kind: "match" | "reminder" | "join_reminder" | "shop_nudge";
  channel: "email" | "sms";
  status: "pending" | "sent" | "failed";
  error: string | null;
  updated_at: string;
};

/** "2026-12-06" from an ISO date minus N days (calendar math, no time zones involved). */
function minusDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d - days));
  return date.toISOString().slice(0, 10);
}
function shortDate(isoDate: string): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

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

export function GiftHostPanel({
  card,
  guests,
  pairings,
  sends,
  offerJoinBy = false,
}: {
  card: Card;
  guests: GiftGuest[];
  pairings: GiftPairing[];
  sends: GiftSendRow[];
  /** v6.6: GIFT_V2 is on but this card has no join-by date yet. */
  offerJoinBy?: boolean;
}) {
  const editHref = `/cards/${card.id}/edit`;
  const header = (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <p className="eyebrow">Gift exchange</p>
        <h2 className="mt-1 font-display text-2xl font-semibold">
          {card.gift_mode === "secret_santa" ? giftName(card.category) : card.gift_mode === "grab_bag" ? "Grab bag" : "No gift exchange"}
        </h2>
      </div>
      <Link href={editHref} className="btn btn-outline btn-sm">
        <Icon name="settings" className="h-3.5 w-3.5" />
        Gift settings
      </Link>
    </div>
  );

  if (card.gift_mode === "none") {
    return (
      <section className="surface p-6">
        {header}
        <p className="mt-3 max-w-xl text-sm text-muted">
          Add a grab bag (everyone brings one wrapped gift) or a {giftName(card.category) === "Secret Santa" ? "Secret Santa" : "gift exchange"} with wishlists and a private name draw.
        </p>
      </section>
    );
  }

  const budget = formatBudget(card.gift_budget, card.gift_currency);

  if (card.gift_mode === "grab_bag") {
    return (
      <section className="surface p-6">
        {header}
        <div className="mt-4 flex items-start gap-4 rounded-2xl bg-parchment/60 p-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-berry text-cream">
            <Icon name="gift" className="h-5 w-5" />
          </span>
          <div>
            <p className="text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">Guests see</p>
            <p className="mt-0.5 font-display text-lg text-pine">{grabBagLine(card.gift_budget, card.gift_currency)}</p>
            {card.gift_note && <p className="mt-0.5 text-sm text-muted">{card.gift_note}</p>}
          </div>
        </div>
      </section>
    );
  }

  // Secret Santa
  const eligible = guests.filter((g) => g.status === "accepted" || g.status === "tentative");
  const joined = guests.filter((g) => g.optedIn);
  const waiting = eligible.filter((g) => !g.optedIn);
  const drawn = Boolean(card.ss_drawn_at);
  const locked = Boolean(card.ss_locked_at);
  const canDraw = joined.length >= 3 && !locked;
  const fields = { card_id: card.id };
  const sendDate = minusDays(card.party_date, card.ss_send_days_before);
  const reminderDate = minusDays(card.party_date, 3);
  const sent = sends.filter((s) => s.status === "sent").length;
  const failed = sends.filter((s) => s.status === "failed").length;

  return (
    <section className="surface p-6">
      {header}
      <p className="mt-2 text-sm text-muted">
        {budget ? `Budget up to ${budget}` : "No budget set"}
        {card.gift_note ? ` · ${card.gift_note}` : ""}
      </p>
      {offerJoinBy && !card.ss_drawn_at && (
        <p className="mt-3 rounded-2xl bg-gold/15 px-4 py-3 text-sm text-pine">
          Want names drawn automatically?{" "}
          <Link href={`${editHref}#gift-settings`} className="font-semibold underline underline-offset-2">
            Set a join-by date
          </Link>
          .
        </p>
      )}

      <div className="mt-6 grid gap-8 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <ol className="space-y-4 border-line/50 lg:border-r lg:pr-6">
          <Step n={1} title="Guests join" done={joined.length >= 3} active={!drawn}>
            {joined.length} joined. Guests who are coming, {(card as Card & { party_kind?: string | null }).party_kind === "online" ? "in person or online" : "in person or dropping in by video or phone"}, can opt in on their invite.
          </Step>
          <Step n={2} title="Draw names" done={drawn} active={joined.length >= 3 && !drawn}>
            Random and private. Nobody draws themselves.
          </Step>
          <Step n={3} title="Lock and reveal" done={locked} active={drawn && !locked}>
            {card.ss_delivery === "automatic"
              ? `Matches go out by email and text on ${shortDate(sendDate)}${card.ss_send_days_before > 3 ? `, with a reminder on ${shortDate(reminderDate)}` : ""}.`
              : "Each guest reveals their match on their own invite."}
          </Step>
        </ol>

        <div className="min-w-0 space-y-6">
          <div>
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="text-sm font-semibold">
                Participants <span className="font-normal text-muted">({joined.length})</span>
              </h3>
              {locked ? (
                <span className="chip border-pine/20 bg-pine text-cream">
                  <Icon name="lock" className="h-3 w-3" /> Locked
                </span>
              ) : drawn ? (
                <span className="chip border-gold/40 bg-gold/15 text-pine">Drawn, not locked</span>
              ) : null}
            </div>
            {joined.length === 0 ? (
              <p className="mt-2 rounded-xl bg-cream-50 px-4 py-3 text-sm text-muted">
                No one has joined yet. Guests see a &ldquo;Join the {giftName(card.category) === "Secret Santa" ? "Secret Santa" : "gift exchange"}&rdquo; switch after they reply.
              </p>
            ) : (
              <ul className="mt-3 flex flex-wrap gap-2">
                {joined.map((g) => (
                  <li key={g.id} className="flex items-center gap-2 rounded-full bg-white py-1 pr-3.5 pl-1 text-sm ring-1 ring-line/70">
                    <Avatar name={g.name} className="h-7 w-7 text-[11px]" />
                    {g.name}
                  </li>
                ))}
              </ul>
            )}
            {waiting.length > 0 && (
              <p className="mt-3 text-xs text-muted">
                Not joined yet: {waiting.map((g) => g.name).join(", ")}
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            {!locked && (
              <ActionForm
                action={drawNames}
                fields={fields}
                disabled={!canDraw}
                title={canDraw ? undefined : "At least 3 participants are needed"}
                className={drawn ? "btn btn-outline" : "btn btn-pine"}
                pendingLabel="Drawing…"
                confirm={drawn ? "Draw names again? Everyone gets a new match." : undefined}
              >
                <Icon name="shuffle" className="h-4 w-4" />
                {drawn ? "Redraw" : "Draw names"}
              </ActionForm>
            )}
            {drawn && !locked && (
              <ActionForm
                action={lockDraw}
                fields={fields}
                className="btn btn-primary"
                pendingLabel="Locking…"
                confirm={
                  card.ss_delivery === "automatic"
                    ? "Lock the names? Guests can reveal their match, and emails go out on schedule."
                    : "Lock the names? Guests can then reveal who they're shopping for."
                }
              >
                <Icon name="lock" className="h-4 w-4" />
                Lock names
              </ActionForm>
            )}
            {locked && (
              <ActionForm
                action={resetDraw}
                fields={fields}
                className="btn btn-outline text-berry"
                pendingLabel="Resetting…"
                confirm="Reset the draw? Everyone's match is cleared and guests who already looked will get someone new after the next draw."
              >
                <Icon name="unlock" className="h-4 w-4" />
                Reset draw
              </ActionForm>
            )}
            {!canDraw && !locked && joined.length < 3 && (
              <p className="self-center text-xs text-muted">Needs at least 3 participants.</p>
            )}
          </div>

          <div className="rounded-2xl border border-line/60 bg-cream-50/70 p-4">
            <ActionSwitch
              action={setHostCanView}
              cardId={card.id}
              checked={card.ss_host_can_view}
              label="Show me the pairings"
              hint="Off by default, so you can keep the surprise. Guests only ever see their own match."
            />
            {card.ss_host_can_view && drawn && pairings.length > 0 && (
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

          {card.ss_delivery === "automatic" && (
            <div>
              <h3 className="flex items-center justify-between text-sm font-semibold">
                Delivery
                <span className="text-xs font-normal text-muted">
                  {sent} sent{failed ? ` · ${failed} failed` : ""}
                </span>
              </h3>
              {sends.length === 0 ? (
                <p className="mt-2 text-sm text-muted">
                  {locked
                    ? `Nothing sent yet. Matches go out on ${shortDate(sendDate)}.`
                    : "Lock the names to schedule the emails."}
                </p>
              ) : (
                <ul className="mt-2 divide-y divide-line/40 rounded-2xl ring-1 ring-line/60">
                  {sends.slice(0, 12).map((s) => (
                    <li key={s.id} className="flex items-center gap-3 px-4 py-2.5 text-sm">
                      <Icon name={s.channel === "email" ? "mail" : "message"} className="h-4 w-4 shrink-0 text-muted" />
                      <span className="min-w-0 flex-1 truncate">
                        <span className="font-medium">{s.guest}</span>
                        <span className="text-muted"> · {s.kind === "match" ? "Match" : "Reminder"}</span>
                      </span>
                      <span
                        title={s.error ?? undefined}
                        className={`chip ${
                          s.status === "sent"
                            ? "border-pine/15 bg-pine/10 text-pine"
                            : s.status === "failed"
                              ? "border-berry/20 bg-berry/10 text-berry"
                              : "border-gold/30 bg-gold/10 text-pine"
                        }`}
                      >
                        {s.status === "sent" ? "Sent" : s.status === "failed" ? "Failed" : "Sending"}
                      </span>
                      <span className="hidden text-xs text-muted sm:inline">
                        <LocalTime iso={s.updated_at} />
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
