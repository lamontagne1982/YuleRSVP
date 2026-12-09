import { defaultCardForm, type CardFormValues } from "@/lib/form-state";

/**
 * v6.7 quick starts (spec 4.2): one tap fills today's New card fields. Nothing
 * is saved until the host saves, and every value stays editable. They never
 * create a new "product": they just set the form.
 */
export const QUICK_START_IDS = ["family_christmas", "team_online", "office", "family_far", "reunion", "scratch"] as const;
export type QuickStartId = (typeof QUICK_START_IDS)[number];

export type QuickStart = {
  id: QuickStartId;
  title: string;
  line: string;
  icon: "gift" | "video" | "users" | "globe" | "heart" | "plus";
  values: Partial<CardFormValues>;
  /** Make the suggested breakout rooms when the card is created (reunion). */
  breakouts?: boolean;
};

export const QUICK_STARTS: QuickStart[] = [
  {
    id: "family_christmas",
    title: "Family Christmas",
    line: "In person, Secret Santa up to $30, gifts at the party.",
    icon: "gift",
    values: {
      title: "Family Christmas",
      category: "christmas",
      design: "christmas_tree",
      effect: "snow",
      greeting: "Come home for Christmas! Dinner, carols and Secret Santa.",
      in_person: true,
      live_room_enabled: false,
      gift_secret_santa: true,
      gift_mode: "secret_santa",
      gift_budget: "30",
      ss_handoff: "party",
    },
  },
  {
    id: "team_online",
    title: "Team holiday party (online)",
    line: "Online only, gift exchange up to $25 by mail, everyone who says yes is in.",
    icon: "video",
    values: {
      title: "Team holiday party",
      category: "general",
      design: "general_lanterns",
      effect: "sparkles",
      greeting: "Let's celebrate the year together. Grab a warm drink and join us online.",
      in_person: false,
      live_room_enabled: true,
      virtual_opens_minutes: "15",
      gift_secret_santa: true,
      gift_mode: "secret_santa",
      gift_budget: "25",
      ss_handoff: "mail",
      ss_everyone_in: true,
    },
  },
  {
    id: "office",
    title: "Office party (in person)",
    line: "In person, gift exchange up to $25, gifts at the party.",
    icon: "users",
    values: {
      title: "Office holiday party",
      category: "general",
      design: "general_lanterns",
      effect: "sparkles",
      greeting: "Join us to celebrate the year. Snacks, music and a gift exchange.",
      in_person: true,
      live_room_enabled: false,
      gift_secret_santa: true,
      gift_mode: "secret_santa",
      gift_budget: "25",
      ss_handoff: "party",
    },
  },
  {
    id: "family_far",
    title: "Family near and far",
    line: "In person and online, Secret Santa up to $30, some of each.",
    icon: "globe",
    values: {
      title: "Christmas with everyone",
      category: "christmas",
      design: "snowman",
      effect: "snow",
      greeting: "Near or far, we want you with us this Christmas!",
      in_person: true,
      live_room_enabled: true,
      gift_secret_santa: true,
      gift_mode: "secret_santa",
      gift_budget: "30",
      ss_handoff: "mixed",
    },
  },
  {
    id: "reunion",
    title: "Family reunion",
    line: "In person and online, 11 AM to 6 PM, breakout rooms for each branch.",
    icon: "heart",
    breakouts: true,
    values: {
      title: "Family reunion",
      category: "reunion",
      design: "family_tree",
      effect: "gold_dust",
      greeting: "It has been too long. Come see everyone!",
      in_person: true,
      live_room_enabled: true,
      party_time: "11:00",
      party_end_time: "18:00",
      virtual_opens_minutes: "60",
      gift_secret_santa: false,
      gift_mode: "none",
    },
  },
  {
    id: "scratch",
    title: "Start from scratch",
    line: "Pick everything yourself.",
    icon: "plus",
    values: {},
  },
];

export function quickStartOf(id: unknown): QuickStart | null {
  return QUICK_STARTS.find((q) => q.id === id) ?? null;
}

/** Form values for a quick start (defaults for everything it doesn't set). */
export function quickStartValues(id: unknown): CardFormValues {
  const q = quickStartOf(id);
  return { ...defaultCardForm.values, ...(q?.values ?? {}), quick_start: q?.id ?? "" };
}
