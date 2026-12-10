/**
 * v6.9 drop-in moments: guests who can't stay for the whole party pick one or two
 * short moments to join online with the same invitation link (or by phone, when the
 * site has dial-in turned on). Four everyday moments are always offered unless the
 * host hides one; hosts can add a time to any moment and add up to three of their own.
 */
export type MomentKey = string;
export type MomentRow = { key: string; label: string | null; at: string | null; hidden: boolean };
export type Moment = { key: string; label: string; at: string | null; custom: boolean };

export const PRESET_MOMENTS: { key: string; label: string; hint: string }[] = [
  { key: "toast", label: "The toast", hint: "Raise a glass with everyone" },
  { key: "gifts", label: "Gift exchange", hint: "Watch the gifts get opened" },
  { key: "kids", label: "Time with the kids", hint: "Say hi to the little ones" },
  { key: "hi", label: "Just to say hi", hint: "Pop in for a few minutes" },
];
export const MAX_PICKS = 2;
export const MAX_CUSTOM = 3;
export const MOMENT_KEY_RE = /^(toast|gifts|kids|hi|c[1-9])$/;

/** The card's moments in order: timed ones first (by time), then the rest. */
export function momentsFor(rows: MomentRow[] | null | undefined): Moment[] {
  const byKey = new Map((rows ?? []).map((r) => [r.key, r]));
  const presets = PRESET_MOMENTS.flatMap((p) => {
    const r = byKey.get(p.key);
    return r?.hidden ? [] : [{ key: p.key, label: p.label, at: r?.at ?? null, custom: false }];
  });
  const custom = (rows ?? [])
    .filter((r) => /^c[1-9]$/.test(r.key) && r.label && !r.hidden)
    .map((r) => ({ key: r.key, label: r.label as string, at: r.at ?? null, custom: true }));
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
