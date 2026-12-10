import type { Card, GiftHandoff } from "@/lib/types";
import { formatBudget } from "@/lib/gift";

/**
 * Gift exchange v2 (v6.6): join-by date, automatic random draw, households,
 * redraw before names go out, progress marks, anonymous questions.
 * Off unless GIFT_V2=true (server env). Read on the server only.
 */
export function giftV2Enabled(): boolean {
  return (process.env.GIFT_V2 ?? "").trim().toLowerCase() === "true";
}

/**
 * Affiliate ("Find it") links: built in v6.7 (lib/affiliate.ts), still off unless
 * AFFILIATE_ENABLED is exactly "true". Web pages only, never email or texts.
 */
const AFFILIATE_LINKS_BUILT = true as boolean;
export function affiliateEnabled(): boolean {
  return AFFILIATE_LINKS_BUILT && (process.env.AFFILIATE_ENABLED ?? "").trim() === "true";
}

/** A card runs the v2 flow when the flag is on and it has a join-by date. */
export function isGiftV2(card: Pick<Card, "gift_mode" | "ss_join_by">, enabled = giftV2Enabled()): boolean {
  return enabled && card.gift_mode === "secret_santa" && Boolean(card.ss_join_by);
}

/** "Secret Santa" on Christmas cards, "Gift exchange" on every other occasion (spec 6.1). */
export function giftName(category: string | null | undefined, lower = false): string {
  const name = category === "christmas" || !category ? "Secret Santa" : "Gift exchange";
  return lower && name === "Gift exchange" ? "gift exchange" : name;
}

/** Default handoff from the card's Where setting. */
export function defaultHandoff(inPerson: boolean, online: boolean): GiftHandoff {
  if (inPerson && online) return "mixed";
  return inPerson ? "party" : "mail";
}

export function handoffOf(card: Pick<Card, "ss_handoff" | "in_person" | "live_room_enabled">): GiftHandoff {
  return card.ss_handoff ?? defaultHandoff(card.in_person ?? true, card.live_room_enabled);
}

export const HANDOFF_LABEL: Record<GiftHandoff, string> = {
  party: "At the party",
  mail: "By mail",
  mixed: "Some of each",
};

export const HANDOFF_SHORT: Record<GiftHandoff, string> = {
  party: "gifts at the party",
  mail: "gifts by mail",
  mixed: "some gifts by mail",
};

/** Calendar math on YYYY-MM-DD strings (no time zones involved). */
export function addDays(iso: string, days: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  if (!m) return iso;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]) + days));
  return d.toISOString().slice(0, 10);
}

export function daysBetween(fromIso: string, toIso: string): number {
  const a = Date.parse(`${fromIso.slice(0, 10)}T00:00:00Z`);
  const b = Date.parse(`${toIso.slice(0, 10)}T00:00:00Z`);
  return Math.round((b - a) / 86_400_000);
}

/** Today (YYYY-MM-DD) in a time zone. */
export function todayIn(timeZone: string | null | undefined, now = Date.now()): string {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: timeZone || "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  } catch {
    return new Date(now).toISOString().slice(0, 10);
  }
}

function dateParts(iso: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso);
  return m ? new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12)) : null;
}

/** "Fri, Dec 11" */
export function shortDay(iso: string | null | undefined): string {
  const d = iso ? dateParts(iso) : null;
  return d ? new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }).format(d) : "";
}

/** "Friday, December 11" */
export function longDay(iso: string | null | undefined): string {
  const d = iso ? dateParts(iso) : null;
  return d ? new Intl.DateTimeFormat("en-US", { weekday: "long", month: "long", day: "numeric", timeZone: "UTC" }).format(d) : "";
}

/** "Dec 11" */
export function monthDay(iso: string | null | undefined): string {
  const d = iso ? dateParts(iso) : null;
  return d ? new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" }).format(d) : "";
}

/** Default join-by: 14 days before for mail/mixed, 7 for at the party, never before today + 2. */
export function defaultJoinBy(partyDate: string, handoff: GiftHandoff, today: string): string {
  const wanted = addDays(partyDate, handoff === "party" ? -7 : -14);
  const earliest = addDays(today, 2);
  const pick = wanted < earliest ? earliest : wanted;
  return pick >= partyDate ? addDays(partyDate, -1) : pick;
}

/** Edit-page helper for the join-by date. */
export function joinByCheck(joinBy: string, partyDate: string, handoff: GiftHandoff): { error?: string; warning?: string } {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(joinBy)) return { error: "Pick a join-by date." };
  // v6.11: joining closes with replies (default: the party date). People are matched the
  // moment they join, so a late date no longer delays anyone else's shopping.
  if (joinBy > partyDate) return { error: "The reply-by date can't be after the party." };
  const shop = daysBetween(joinBy, partyDate);
  if (handoff === "mail" && shop < 5) {
    return { warning: "Anyone who joins in the last few days may not have time to mail a gift. An earlier reply-by date helps." };
  }
  return {};
}

export type GiftState = "off" | "collecting" | "closed" | "drawn-held" | "revealed" | "done";

/** One place for the gift exchange state (spec 6.3). */
export function giftState(
  card: Pick<Card, "gift_mode" | "ss_join_by" | "ss_drawn_at" | "ss_locked_at" | "party_date" | "timezone">,
  today = todayIn(card.timezone),
): GiftState {
  if (card.gift_mode !== "secret_santa") return "off";
  if (today > card.party_date) return "done";
  if (card.ss_locked_at) return "revealed";
  if (card.ss_drawn_at) return "drawn-held";
  if (card.ss_join_by && today > card.ss_join_by) return "closed";
  return "collecting";
}

/** "Secret Santa · up to $30 · gifts at the party · join by Fri, Dec 11" */
export function giftSubtitle(card: Card): string {
  const parts = [giftName(card.category)];
  const budget = formatBudget(card.gift_budget, card.gift_currency);
  if (budget) parts.push(`up to ${budget}`);
  parts.push(HANDOFF_SHORT[handoffOf(card)]);
  if (card.ss_join_by) parts.push(`join by ${shortDay(card.ss_join_by)}`);
  return parts.join(" · ");
}

/** The suggested mail-by date: party minus 6 days. */
export function mailByDate(partyDate: string): string {
  return addDays(partyDate, -6);
}

/** "3 days left" / "Last day" / null when closed. */
export function daysLeftLabel(joinBy: string, today: string): { text: string; urgent: boolean } | null {
  const n = daysBetween(today, joinBy);
  if (n < 0) return null;
  if (n === 0) return { text: "Last day", urgent: true };
  return { text: `${n} ${n === 1 ? "day" : "days"} left`, urgent: n <= 1 };
}

/** Is a draw possible with these households? (No household more than half.) */
export function drawFeasible(people: number, householdSizes: number[]): boolean {
  if (people < 3) return false;
  const biggest = Math.max(1, ...householdSizes);
  return biggest * 2 <= people;
}

/** Parse "Name, email" lines typed by the host (fast start). */
export function parsePeopleLines(raw: string): { name: string; email: string | null }[] {
  const out: { name: string; email: string | null }[] = [];
  const seen = new Set<string>();
  for (const line of raw.split(/\r?\n|;/)) {
    const text = line.trim();
    if (!text) continue;
    const emailMatch = /[^\s,<>]+@[^\s,<>]+\.[^\s,<>]+/.exec(text);
    const email = emailMatch ? emailMatch[0].toLowerCase() : null;
    const name = (emailMatch ? text.replace(emailMatch[0], "") : text)
      .replace(/[<>"]/g, "")
      .replace(/[,\s]+$/g, "")
      .replace(/^[,\s]+/g, "")
      .trim()
      .slice(0, 80);
    const finalName = name || (email ? email.split("@")[0] : "");
    if (!finalName) continue;
    const key = (email ?? finalName).toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ name: finalName, email });
    if (out.length >= 50) break;
  }
  return out;
}
