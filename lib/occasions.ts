/**
 * Occasion registry: categories, card designs, category copy and theme tokens.
 * Adding an occasion or design is a code change only (cards.design and
 * cards.category are validated text columns, migration 004).
 */

export type CategoryId = "christmas" | "birthday" | "new_year" | "hanukkah" | "thanksgiving" | "reunion" | "easter" | "general" | "ramadan" | "eid_fitr" | "eid_adha";
export type EffectId = "none" | "snow" | "sparkles" | "confetti" | "gold_dust" | "petals" | "balloons";
export type EffectIntensity = "soft" | "medium" | "full";

export type TrackerKind = "santa" | "bunny";

export type Theme = {
  /** Page background behind the invitation. */
  pageBg: string;
  /** Envelope paper and wax seal. */
  envelope: string;
  envelopeEdge: string;
  seal: string;
  sealText: string;
  /** Accent for eyebrows and highlights. */
  accent: string;
  /** "When" panel background and text. */
  panel: string;
  panelText: string;
  panelLabel: string;
};

export type Category = {
  id: CategoryId;
  label: string;
  /** Short line under the category tile. */
  blurb: string;
  /** Default title/greeting for a new card. */
  defaultTitle: string;
  defaultGreeting: string;
  defaultEffect: EffectId;
  /** Eyebrow above the card: "You're invited". */
  eyebrow: string;
  /** Monogram on the wax seal. */
  sealGlyph: string;
  /** Has an honoree (birthday person). */
  honoree: boolean;
  /** Santa tracker on the invite. */
  santaTracker: boolean;
  /**
   * v6.13 holiday tracker in the party room (and the tour): "santa" for Christmas, "bunny" for
   * Easter (same globe, the Easter Bunny over the far side of the Earth), null for the rest.
   */
  tracker: TrackerKind | null;
  /** Gift exchange wording. */
  giftWord: string;
  theme: Theme;
};

const WARM_CREAM = "linear-gradient(180deg,#fbf6ea 0%,#f3ead6 100%)";

export const CATEGORIES: Category[] = [
  {
    id: "christmas",
    label: "Christmas & holidays",
    blurb: "Trees, snow and Secret Santa",
    defaultTitle: "Christmas party",
    defaultGreeting: "You're invited to our Christmas party!",
    defaultEffect: "snow",
    eyebrow: "You're invited",
    sealGlyph: "✶",
    honoree: false,
    santaTracker: true,
    tracker: "santa",
    giftWord: "Secret Santa",
    theme: {
      pageBg: "radial-gradient(1200px 600px at 50% -10%,#2a5a43 0%,#173527 55%,#0f241a 100%)",
      envelope: "#f4ead2",
      envelopeEdge: "#e2d2ad",
      seal: "#8f2424",
      sealText: "#f2d97a",
      accent: "#a83232",
      panel: "#1f4a36",
      panelText: "#fbf6ea",
      panelLabel: "#f2d97a",
    },
  },
  {
    id: "birthday",
    label: "Birthday",
    blurb: "Cakes, balloons and confetti",
    defaultTitle: "Birthday party",
    defaultGreeting: "Come celebrate with us!",
    defaultEffect: "confetti",
    eyebrow: "You're invited",
    sealGlyph: "★",
    honoree: true,
    santaTracker: false,
    tracker: null,
    giftWord: "gift swap",
    theme: {
      pageBg: "radial-gradient(1200px 600px at 50% -10%,#ffe3ec 0%,#fbd3e0 40%,#f1c6d8 100%)",
      envelope: "#fff7f2",
      envelopeEdge: "#f2d8cf",
      seal: "#d6457a",
      sealText: "#fff3c4",
      accent: "#c2336b",
      panel: "#3c2a5c",
      panelText: "#fff7f2",
      panelLabel: "#ffd56b",
    },
  },
  {
    id: "new_year",
    label: "New Year's",
    blurb: "Fireworks and a midnight toast",
    defaultTitle: "New Year's Eve",
    defaultGreeting: "Ring in the new year with us!",
    defaultEffect: "gold_dust",
    eyebrow: "You're invited",
    sealGlyph: "✦",
    honoree: false,
    santaTracker: false,
    tracker: null,
    giftWord: "gift swap",
    theme: {
      pageBg: "radial-gradient(1200px 600px at 50% -10%,#2b2f5a 0%,#151834 55%,#0b0d1f 100%)",
      envelope: "#f6f0e2",
      envelopeEdge: "#e3d6b8",
      seal: "#1b1e3d",
      sealText: "#e9c46a",
      accent: "#b08a2e",
      panel: "#14173a",
      panelText: "#f6f0e2",
      panelLabel: "#e9c46a",
    },
  },
  {
    id: "hanukkah",
    label: "Hanukkah",
    blurb: "Candlelight, latkes and dreidels",
    defaultTitle: "Hanukkah gathering",
    defaultGreeting: "Join us to light the candles!",
    defaultEffect: "sparkles",
    eyebrow: "You're invited",
    sealGlyph: "✡",
    honoree: false,
    santaTracker: false,
    tracker: null,
    giftWord: "gift swap",
    theme: {
      pageBg: "radial-gradient(1200px 600px at 50% -10%,#2e5b9a 0%,#1c3c6e 55%,#122847 100%)",
      envelope: "#f4f6fb",
      envelopeEdge: "#d6deec",
      seal: "#1f4f91",
      sealText: "#f3d27a",
      accent: "#2a5ea8",
      panel: "#1c3c6e",
      panelText: "#f4f6fb",
      panelLabel: "#f3d27a",
    },
  },
  {
    id: "thanksgiving",
    label: "Thanksgiving & Friendsgiving",
    blurb: "Harvest tables and gratitude",
    defaultTitle: "Friendsgiving",
    defaultGreeting: "Come share a table and give thanks with us.",
    defaultEffect: "petals",
    eyebrow: "You're invited",
    sealGlyph: "❦",
    honoree: false,
    santaTracker: false,
    tracker: null,
    giftWord: "gift swap",
    theme: {
      pageBg: "radial-gradient(1200px 600px at 50% -10%,#f7d9b0 0%,#e9b98a 45%,#c9875a 100%)",
      envelope: "#fbf3e6",
      envelopeEdge: "#ead6b8",
      seal: "#9a4a1f",
      sealText: "#fbe3a8",
      accent: "#a5501f",
      panel: "#5a3016",
      panelText: "#fbf3e6",
      panelLabel: "#f6c56b",
    },
  },
  {
    id: "reunion",
    label: "Family reunion",
    blurb: "Every branch of the family, in one place or many.",
    defaultTitle: "Family reunion",
    defaultGreeting: "It has been too long. Come see everyone!",
    defaultEffect: "gold_dust",
    eyebrow: "You're invited to the reunion",
    sealGlyph: "❦",
    honoree: false,
    santaTracker: false,
    tracker: null,
    giftWord: "gift exchange",
    theme: {
      pageBg: "linear-gradient(180deg,#16251b 0%,#3d5a3a 100%)",
      envelope: "#f6ecd6",
      envelopeEdge: "#e2d2ad",
      seal: "#9a4a22",
      sealText: "#f2d97a",
      accent: "#c9a227",
      panel: "#2d4a35",
      panelText: "#f6ecd6",
      panelLabel: "#e3c976",
    },
  },
  {
    id: "easter",
    label: "Easter",
    blurb: "Brunch, egg hunts and spring",
    defaultTitle: "Easter brunch",
    defaultGreeting: "Hop on over for Easter brunch!",
    defaultEffect: "petals",
    eyebrow: "You're invited",
    sealGlyph: "✿",
    honoree: false,
    santaTracker: false,
    tracker: "bunny",
    giftWord: "basket swap",
    theme: {
      pageBg: "linear-gradient(180deg,#fbf7ee 0%,#eef3e4 100%)",
      envelope: "#ffffff",
      envelopeEdge: "#e3e6d6",
      seal: "#8a6bb8",
      sealText: "#fff6d8",
      accent: "#6f8f4e",
      panel: "#4b6a3a",
      panelText: "#fbf7ee",
      panelLabel: "#f6d77a",
    },
  },
  {
    id: "ramadan",
    label: "Ramadan Iftar",
    blurb: "Breaking the fast together at sunset",
    defaultTitle: "Ramadan Iftar",
    defaultGreeting: "Join us for Iftar!",
    defaultEffect: "sparkles",
    eyebrow: "You're invited",
    sealGlyph: "☾",
    honoree: false,
    santaTracker: false,
    tracker: null,
    giftWord: "gift exchange",
    theme: {
      pageBg: "radial-gradient(1200px 600px at 50% -10%,#14684d 0%,#0b3d2e 55%,#05281f 100%)",
      envelope: "#f7f3e6",
      envelopeEdge: "#e3dcc2",
      seal: "#0f5a43",
      sealText: "#f3d27a",
      accent: "#0f5a43",
      panel: "#0b3d2e",
      panelText: "#f7f3e6",
      panelLabel: "#f3d27a",
    },
  },
  {
    id: "eid_fitr",
    label: "Eid al-Fitr",
    blurb: "Celebrating the end of Ramadan",
    defaultTitle: "Eid al-Fitr celebration",
    defaultGreeting: "Eid Mubarak! Come celebrate with us.",
    defaultEffect: "sparkles",
    eyebrow: "You're invited",
    sealGlyph: "☾",
    honoree: false,
    santaTracker: false,
    tracker: null,
    giftWord: "gift exchange",
    theme: {
      pageBg: "radial-gradient(1200px 600px at 50% -10%,#1a7a58 0%,#0d4a38 55%,#06301f 100%)",
      envelope: "#fbf7ea",
      envelopeEdge: "#e6dfc6",
      seal: "#b8892a",
      sealText: "#0b3d2e",
      accent: "#0f5a43",
      panel: "#0d4a38",
      panelText: "#fbf7ea",
      panelLabel: "#f6dc8a",
    },
  },
  {
    id: "eid_adha",
    label: "Eid al-Adha",
    blurb: "Family, feasting and giving",
    defaultTitle: "Eid al-Adha gathering",
    defaultGreeting: "Eid Mubarak! Join us for a feast.",
    defaultEffect: "sparkles",
    eyebrow: "You're invited",
    sealGlyph: "☾",
    honoree: false,
    santaTracker: false,
    tracker: null,
    giftWord: "gift exchange",
    theme: {
      pageBg: "radial-gradient(1200px 600px at 50% -10%,#155e63 0%,#0b3d40 55%,#052628 100%)",
      envelope: "#fbf7ea",
      envelopeEdge: "#e6dfc6",
      seal: "#b8892a",
      sealText: "#06301f",
      accent: "#0f5a43",
      panel: "#0b3d40",
      panelText: "#fbf7ea",
      panelLabel: "#f6dc8a",
    },
  },
  {
    id: "general",
    label: "Any occasion",
    blurb: "Dinners, showers, team parties",
    defaultTitle: "Get-together",
    defaultGreeting: "We'd love for you to join us.",
    defaultEffect: "sparkles",
    eyebrow: "You're invited",
    sealGlyph: "♥",
    honoree: false,
    santaTracker: false,
    tracker: null,
    giftWord: "gift swap",
    theme: {
      pageBg: WARM_CREAM,
      envelope: "#ffffff",
      envelopeEdge: "#e7e0d2",
      seal: "#3f6b5a",
      sealText: "#f6e7c1",
      accent: "#3f6b5a",
      panel: "#2f4f44",
      panelText: "#fbf6ea",
      panelLabel: "#f2d97a",
    },
  },
];

export type Design = { id: string; category: CategoryId; label: string };

export const DESIGNS: Design[] = [
  // Christmas
  { id: "snowman", category: "christmas", label: "Snowman" },
  { id: "christmas_tree", category: "christmas", label: "Christmas tree" },
  { id: "xmas_wreath", category: "christmas", label: "Front-door wreath" },
  { id: "xmas_village", category: "christmas", label: "Silent night village" },
  { id: "xmas_gingerbread", category: "christmas", label: "Gingerbread house" },
  { id: "xmas_ornaments", category: "christmas", label: "Glass ornaments" },
  { id: "xmas_fireplace", category: "christmas", label: "Stockings by the fire" },
  { id: "xmas_sleigh", category: "christmas", label: "Sleigh across the moon" },
  { id: "xmas_poinsettia", category: "christmas", label: "Poinsettia" },
  // Birthday
  { id: "bday_cake", category: "birthday", label: "Layer cake" },
  { id: "bday_balloons", category: "birthday", label: "Balloon bunch" },
  { id: "bday_number", category: "birthday", label: "Big number" },
  { id: "bday_hats", category: "birthday", label: "Party hats" },
  { id: "bday_cupcake", category: "birthday", label: "Cupcake" },
  { id: "bday_garden", category: "birthday", label: "Garden bouquet" },
  { id: "bday_stars", category: "birthday", label: "Wish upon a star" },
  // New Year's
  { id: "ny_fireworks", category: "new_year", label: "Midnight fireworks" },
  { id: "ny_champagne", category: "new_year", label: "Champagne toast" },
  // Hanukkah
  { id: "hanukkah_menorah", category: "hanukkah", label: "Menorah" },
  { id: "hanukkah_dreidel", category: "hanukkah", label: "Dreidels & gelt" },
  // Thanksgiving
  { id: "fall_wreath", category: "thanksgiving", label: "Autumn wreath" },
  { id: "fall_pumpkins", category: "thanksgiving", label: "Harvest pumpkins" },
  // Family reunion
  { id: "family_tree", category: "reunion", label: "Family tree" },
  // Easter
  { id: "easter_eggs", category: "easter", label: "Painted eggs" },
  // v6.21 Ramadan and Eid
  { id: "ramadan_lanterns", category: "ramadan", label: "Crescent and lanterns" },
  { id: "ramadan_mosque", category: "ramadan", label: "Crescent over the mosque" },
  { id: "eid_fitr_moon", category: "eid_fitr", label: "Eid crescent" },
  { id: "eid_adha_moon", category: "eid_adha", label: "Eid crescent" },
  // General
  { id: "general_lanterns", category: "general", label: "String lights" },
  { id: "general_florals", category: "general", label: "Florals" },
];

export const EFFECTS: { id: EffectId; label: string }[] = [
  { id: "snow", label: "Snow" },
  { id: "sparkles", label: "Sparkles" },
  { id: "confetti", label: "Confetti" },
  { id: "gold_dust", label: "Gold dust" },
  { id: "petals", label: "Petals" },
  { id: "balloons", label: "Balloons" },
  { id: "none", label: "None" },
];

export const INTENSITIES: { id: EffectIntensity; label: string }[] = [
  { id: "soft", label: "Gentle" },
  { id: "medium", label: "Lively" },
  { id: "full", label: "Showstopper" },
];

export function isCategory(value: unknown): value is CategoryId {
  return CATEGORIES.some((c) => c.id === value);
}
export function isDesign(value: unknown): boolean {
  return DESIGNS.some((d) => d.id === value);
}
export function isEffect(value: unknown): value is EffectId {
  return EFFECTS.some((e) => e.id === value);
}
export function isIntensity(value: unknown): value is EffectIntensity {
  return INTENSITIES.some((e) => e.id === value);
}

/** v6.13: which holiday tracker a card's party room shows (null: none). */
export function trackerOf(category: string | null | undefined): TrackerKind | null {
  return categoryOf(category).tracker;
}

export function categoryOf(id: string | null | undefined): Category {
  return CATEGORIES.find((c) => c.id === id) ?? CATEGORIES[0];
}
export function designOf(id: string | null | undefined): Design {
  return DESIGNS.find((d) => d.id === id) ?? DESIGNS[0];
}
export function designsFor(category: CategoryId): Design[] {
  return DESIGNS.filter((d) => d.category === category);
}
export function designLabel(id: string | null | undefined): string {
  return designOf(id).label;
}

/** 1 → "1st", 22 → "22nd". */
export function ordinal(n: number): string {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] ?? s[v] ?? s[0]);
}

/** "Maya is turning 7!" / "Maya's birthday" / null for non-birthday cards. */
export function honoreeLine(category: string, name: string | null | undefined, age: number | null | undefined): string | null {
  if (category !== "birthday") return null;
  const who = name?.trim();
  if (who && age != null) return `${who} is turning ${age}!`;
  if (who) return `${who}'s birthday`;
  if (age != null) return `Turning ${age}!`;
  return null;
}

/** Headline the envelope and emails use: "Maya's 7th birthday". */
export function occasionHeadline(category: string, name: string | null | undefined, age: number | null | undefined): string | null {
  if (category !== "birthday") return null;
  const who = name?.trim();
  if (who && age != null) return `${who}'s ${ordinal(age)} birthday`;
  if (who) return `${who}'s birthday`;
  if (age != null) return `A ${ordinal(age)} birthday`;
  return "A birthday party";
}

/** Light page backgrounds need dark text around the card. */
export function isLightPage(category: string | null | undefined): boolean {
  const id = categoryOf(category).id;
  return id === "birthday" || id === "thanksgiving" || id === "general";
}
