/**
 * v6.9 drop-in moments: guests who can't stay for the whole party pick one or two
 * short moments to join online with the same invitation link (or by phone, when the
 * site has dial-in turned on). Four everyday moments are always offered unless the
 * host hides one; hosts can add a time to any moment and add up to three of their own.
 */
export type MomentKey = string;
export type MomentRow = { key: string; label: string | null; at: string | null; hidden: boolean; /** v6.16 (016): "about" (true, the default) or exactly "at". */ approx?: boolean };
export type Moment = { key: string; label: string; at: string | null; custom: boolean; /** "about 4:00 PM" (true) or "4:00 PM". */ approx: boolean };

export const PRESET_MOMENTS: { key: string; label: string; hint: string }[] = [
  { key: "toast", label: "The toast", hint: "Raise a glass with everyone" },
  { key: "gifts", label: "Gift exchange", hint: "Watch the gifts get opened" },
  { key: "kids", label: "Time with the kids", hint: "Say hi to the little ones" },
  { key: "hi", label: "Just to say hi", hint: "Drop in for a few minutes" },
];
export const MAX_PICKS = 2;
export const MAX_CUSTOM = 3;
export const MOMENT_KEY_RE = /^(toast|gifts|kids|hi|c[1-9])$/;

/** v6.22: the preset moments a kind of party offers (Celebration of Life has no gift exchange moment). */
export function presetMomentsFor(category?: string | null): typeof PRESET_MOMENTS {
  return category === "celebration_of_life" ? PRESET_MOMENTS.filter((p) => p.key !== "gifts") : PRESET_MOMENTS;
}

/** The card's moments in order: timed ones first (by time), then the rest. v6.22: pass the category to leave out presets the kind doesn't offer. */
export function momentsFor(rows: MomentRow[] | null | undefined, category?: string | null): Moment[] {
  const byKey = new Map((rows ?? []).map((r) => [r.key, r]));
  const presets = presetMomentsFor(category).flatMap((p) => {
    const r = byKey.get(p.key);
    return r?.hidden ? [] : [{ key: p.key, label: p.label, at: r?.at ?? null, custom: false, approx: r?.approx !== false }];
  });
  const custom = (rows ?? [])
    .filter((r) => /^c[1-9]$/.test(r.key) && r.label && !r.hidden)
    .map((r) => ({ key: r.key, label: r.label as string, at: r.at ?? null, custom: true, approx: r.approx !== false }));
  return [...presets, ...custom].sort((a, b) => (a.at && b.at ? a.at.localeCompare(b.at) : a.at ? -1 : b.at ? 1 : 0));
}

/** "19:30" -> "7:30 PM". */
export function momentTime(at: string | null | undefined): string | null {
  const m = /^(\d{2}):(\d{2})/.exec(at ?? "");
  if (!m) return null;
  const h = Number(m[1]);
  return (h % 12 || 12) + ":" + m[2] + " " + (h < 12 ? "AM" : "PM");
}

export function momentLabel(moments: Moment[], key: string): string {
  return moments.find((m) => m.key === key)?.label ?? PRESET_MOMENTS.find((p) => p.key === key)?.label ?? "A moment";
}

/** What the invitation page gets from get_invite_extras (migration 012). */
export type InviteExtras = {
  moments: MomentRow[];
  my_moments: string[];
  grab_player: boolean;
  grab_ready: boolean;
  santa_ready: boolean;
  dialin_code: string | null;
  /** v6.16 (016): the party's zone and start ("19:00"), for the room schedule. */
  timezone?: string | null;
  party_time?: string | null;
  /** v6.16 (016): the host's welcome line is on; text null = the standard wording for this guest's type. */
  welcome_on?: boolean;
  welcome_text?: string | null;
};

/** What the card page gets from card_extras_v69 (migration 012). */
export type CardExtras = {
  host_set: string[];
  moments: MomentRow[];
  picks: { invitation_id: string; key: string }[];
  santa: { invitation_id: string; ready: boolean }[];
  grab: { invitation_id: string; ready: boolean }[];
  nudged_at: string | null;
  dialin_code: string | null;
};

/* ----------------------------------------------------------------------------
 * v6.16: times for the parts of the party ("about 4:00 PM"), the join-around
 * line, the room schedule (Now / Up next) and the room opening relative to a moment.
 * Pure functions so the host panel, invitation, lobby, emails and tests agree.
 * ------------------------------------------------------------------------- */

/** Minutes after midnight for "16:05" (null when there is no time). */
export function clockMinutes(at: string | null | undefined): number | null {
  const m = /^(\d{2}):(\d{2})/.exec(at ?? "");
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

/** 965 -> "4:05 PM" (wraps past midnight). */
export function minutesLabel(total: number): string {
  const t = ((Math.round(total) % 1440) + 1440) % 1440;
  const h = Math.floor(t / 60);
  return (h % 12 || 12) + ":" + String(t % 60).padStart(2, "0") + " " + (h < 12 ? "AM" : "PM");
}

/** "about 4:00 PM" or "4:00 PM" (null with no time). */
export function momentTimeLabel(m: { at: string | null; approx?: boolean }): string | null {
  const t = momentTime(m.at);
  return t ? (m.approx === false ? t : "about " + t) : null;
}

/** "Gift exchange, about 4:00 PM" (just the label with no time). */
export function momentWithTime(m: { label: string; at: string | null; approx?: boolean }): string {
  const t = momentTimeLabel(m);
  return t ? m.label + ", " + t : m.label;
}

/** How a moment reads inside a sentence: "the gift exchange". */
export function momentPhrase(m: { key: string; label: string }): string {
  const known: Record<string, string> = { toast: "the toast", gifts: "the gift exchange", kids: "time with the kids", hi: "a quick hello" };
  return known[m.key] ?? m.label;
}

/** Guests are asked to arrive a few minutes early. */
export const JOIN_EARLY_MINUTES = 5;

/** "16:00" -> "3:55 PM". */
export function joinAround(at: string | null | undefined): string | null {
  const t = clockMinutes(at);
  return t === null ? null : minutesLabel(t - JOIN_EARLY_MINUTES);
}

/**
 * "Join around 3:55 PM for the gift exchange." For a guest's picks that have a time, in time order.
 * Null when none of their picks has a time.
 */
export function joinAroundLine(moments: Moment[], mine: string[]): string | null {
  const picked = moments.filter((m) => mine.includes(m.key) && m.at).sort((a, b) => (a.at as string).localeCompare(b.at as string));
  if (picked.length === 0) return null;
  const parts = picked.map((m) => "around " + joinAround(m.at) + " for " + momentPhrase(m));
  return "Join " + (parts.length === 1 ? parts[0] : parts.slice(0, -1).join(", ") + " and " + parts[parts.length - 1]) + ".";
}

/**
 * The line in emails and the lobby. A guest who picked timed moments gets "Join around 3:55 PM for the
 * gift exchange."; anyone else gets the schedule ("The toast, about 3:30 PM · Gift exchange, about 4:00 PM").
 */
export function momentsEmailLine(moments: Moment[], mine: string[], zone?: string | null): string | null {
  const timed = moments.filter((m) => m.at);
  if (timed.length === 0) return null;
  const tail = zone ? " Times are in " + zone + "." : "";
  const mineLine = joinAroundLine(moments, mine);
  if (mineLine) return mineLine + tail;
  return "The plan: " + timed.map(momentWithTime).join(" · ") + "." + tail;
}

/**
 * A gentle note (never a block) when a moment's time falls outside the party: "That's before the party
 * starts at 3:00 PM". Needs the start time; the end defaults to four hours later like the party window.
 */
export function momentWindowWarning(at: string | null | undefined, startTime: string | null | undefined, endTime?: string | null): string | null {
  const t = clockMinutes(at);
  const s = clockMinutes(startTime);
  if (t === null || s === null) return null;
  let e = clockMinutes(endTime);
  if (e === null) e = s + 240;
  else if (e <= s) e += 1440;
  const day = t < s && t + 1440 <= e ? t + 1440 : t; // after midnight inside a late party
  if (day < s) return "That's before the party starts at " + minutesLabel(s) + ".";
  if (day > e) return "That's after the party ends at " + minutesLabel(e) + ".";
  return null;
}

export type ScheduleItem = { moment: Moment; minutes: number | null; state: "done" | "now" | "next" | "later" | "untimed" };

/** How long a moment counts as "Now" after its time, unless the host starts the next one. */
export const NOW_WINDOW_MINUTES = 20;

/**
 * The room's schedule: timed moments in time order marked Now / Up next, then the untimed ones.
 * "Now" is the latest moment whose time has come and is under 20 minutes old, or one the host just
 * started ("Start a moment"); "Up next" is the first later one.
 */
export function scheduleState(moments: Moment[], nowMinutes: number | null, started: string[] = []): ScheduleItem[] {
  const timed = moments.filter((m) => m.at).map((m) => ({ moment: m, minutes: clockMinutes(m.at) as number })).sort((a, b) => a.minutes - b.minutes);
  const untimed = moments.filter((m) => !m.at);
  let nowIdx = -1;
  if (nowMinutes !== null) timed.forEach((t, i) => { if (nowMinutes >= t.minutes && nowMinutes < t.minutes + NOW_WINDOW_MINUTES) nowIdx = i; });
  const startedIdx = timed.reduce((acc, t, i) => (started.includes(t.moment.key) ? i : acc), -1);
  if (startedIdx >= 0) nowIdx = startedIdx;
  let nextIdx = nowIdx >= 0 ? nowIdx + 1 : nowMinutes === null ? 0 : timed.findIndex((t) => t.minutes > (nowMinutes as number));
  if (nextIdx >= timed.length) nextIdx = -1;
  const known = nowMinutes !== null || nowIdx >= 0;
  const items: ScheduleItem[] = timed.map((t, i) => ({
    moment: t.moment,
    minutes: t.minutes,
    state: i === nowIdx ? "now" : i === nextIdx ? "next" : known && i < (nextIdx >= 0 ? nextIdx : timed.length) ? "done" : "later",
  }));
  return [...items, ...untimed.map((m) => ({ moment: m, minutes: null, state: "untimed" as const }))];
}

/** Minutes since midnight in a time zone right now. */
export function minutesNowIn(zone: string | null | undefined, ms: number = Date.now()): number | null {
  try {
    const parts = new Intl.DateTimeFormat("en-US", { timeZone: zone || undefined, hourCycle: "h23", hour: "2-digit", minute: "2-digit" }).formatToParts(ms);
    const h = Number(parts.find((p) => p.type === "hour")?.value);
    const m = Number(parts.find((p) => p.type === "minute")?.value);
    return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null;
  } catch {
    return null;
  }
}

/* ---- the room opens N minutes before the start, or before a moment (migration 016) ---- */

/** Minutes before the START that the room opens (the same math as private.card_opens_effective in 016). */
export function effectiveOpens(lead: number, anchorAt: string | null | undefined, startTime: string | null | undefined): number {
  const a = clockMinutes(anchorAt);
  const s = clockMinutes(startTime);
  if (a === null || s === null) return lead;
  return Math.min(240, Math.max(-720, Math.round(lead + s - a)));
}

/** The moment a card's room opening is anchored to, only when it is still visible with a time. */
export function openingAnchor(anchorKey: string | null | undefined, moments: Moment[]): Moment | null {
  if (!anchorKey) return null;
  return moments.find((m) => m.key === anchorKey && m.at) ?? null;
}

/** "3:30 PM": when the room opens. */
export function opensAtLabel(minutesBeforeStart: number, startTime: string | null | undefined): string | null {
  const s = clockMinutes(startTime);
  return s === null ? null : minutesLabel(s - minutesBeforeStart);
}

/** "30 minutes", "1 hour", "an hour and a half". */
export function leadWords(minutes: number): string {
  if (minutes === 60) return "1 hour";
  if (minutes === 90) return "an hour and a half";
  if (minutes > 0 && minutes % 60 === 0) return minutes / 60 + " hours";
  return minutes + (minutes === 1 ? " minute" : " minutes");
}

/** Spoken on the phone: "half an hour", "an hour", "fifteen minutes". */
export function leadSpoken(minutes: number): string {
  const known: Record<number, string> = { 5: "five minutes", 10: "ten minutes", 15: "fifteen minutes", 20: "twenty minutes", 30: "half an hour", 45: "forty-five minutes", 60: "an hour", 90: "an hour and a half", 120: "two hours" };
  return known[minutes] ?? leadWords(minutes);
}

/** When the host picked a moment that has since lost its time (or was removed). */
export function openingFallbackNote(anchorKey: string | null | undefined, moments: Moment[], lead: number): string | null {
  if (!anchorKey || openingAnchor(anchorKey, moments)) return null;
  return "The room opens " + (lead === 0 ? "at the start" : leadWords(lead) + " before the start") + " because the moment you chose no longer has a time.";
}
