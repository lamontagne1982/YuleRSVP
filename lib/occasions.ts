/**
 * Occasion registry: categories, card designs, category copy and theme tokens.
 * Adding an occasion or design is a code change only (cards.design and
 * cards.category are validated text columns, migration 004).
 */

export type CategoryId =
  | "christmas" | "birthday" | "new_year" | "hanukkah" | "thanksgiving" | "reunion" | "easter" | "general" | "ramadan" | "eid_fitr" | "eid_adha"
  // v6.22
  | "passover" | "rosh_hashanah" | "halloween" | "july_fourth" | "memorial_day" | "labor_day" | "mothers_day" | "fathers_day" | "other_holiday"
  | "diwali" | "holi" | "kwanzaa" | "st_patricks" | "oktoberfest"
  | "graduation" | "retirement" | "baby_shower" | "housewarming" | "bar_bat_mitzvah" | "baptism" | "first_communion" | "quinceanera" | "going_away" | "celebration_of_life"
  | "super_bowl" | "block_party" | "game_night" | "barbecue";

/** v6.22: the four sections of the party picker. */
export type OccasionGroupId = "holidays" | "cultural" | "life" | "together";

/**
 * v6.22: how gifts work for a kind of party.
 * - exchange: guests can swap gifts (Secret Santa on Christmas, "Gift exchange" everywhere else). Every kind that
 *   existed before v6.22 except "Other event" keeps exactly the gift options it had.
 * - honoree: gifts for the guest of honor. The host names who it's for and guests get gift ideas for that
 *   person. No names are drawn.
 * - potluck: no gifts to start. "Who's bringing what" is offered instead; the host can still turn on a
 *   gift exchange or grab bag.
 * - none: no gift features at all (Celebration of Life).
 */
export type GiftSetup = "exchange" | "honoree" | "potluck" | "none";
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
  /** v6.22: picker section. */
  group: OccasionGroupId;
  /** v6.22: how gifts work (see GiftSetup). */
  giftSetup: GiftSetup;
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
  /** v6.22: the card form's question for the guest of honor ("Who's graduating?"). Birthday keeps "Whose birthday?". */
  honoreeAsk?: string;
  honoreePlaceholder?: string;
  /** v6.22: the line under the card ("Congratulations, Maya!") and the envelope and email headline ("Maya's graduation"). */
  honoreeLine?: (who: string) => string;
  honoreeHeadline?: (who: string) => string;
  /** v6.22: an extra line on the gift exchange (Kwanzaa: handmade gifts are traditional). */
  giftHint?: string;
  /** v6.22: light page background (dark text around the card). */
  lightPage?: boolean;
  /** v6.22: the opening effects this kind offers (default: all). */
  effects?: EffectId[];
};

const WARM_CREAM = "linear-gradient(180deg,#fbf6ea 0%,#f3ead6 100%)";

export const CATEGORIES: Category[] = [
  {
    id: "christmas",
    group: "holidays",
    giftSetup: "exchange",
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
    group: "life",
    giftSetup: "exchange",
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
    group: "holidays",
    giftSetup: "exchange",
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
    group: "holidays",
    giftSetup: "exchange",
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
    group: "holidays",
    giftSetup: "exchange",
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
    group: "together",
    giftSetup: "exchange",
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
    group: "holidays",
    giftSetup: "exchange",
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
    group: "cultural",
    giftSetup: "exchange",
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
    group: "cultural",
    giftSetup: "exchange",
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
    group: "cultural",
    giftSetup: "exchange",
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
    group: "together",
    // v6.22: an existing kind, so it keeps the gift exchange setup it had in v6.21.
    giftSetup: "exchange",
    label: "Other event",
    blurb: "Dinners, team parties and any other reason",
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
  // ---------------------------------------------------------------------------
  // v6.22: new kinds of party. Holidays.
  // ---------------------------------------------------------------------------
  {
    id: "passover",
    group: "holidays",
    giftSetup: "potluck",
    label: "Passover",
    blurb: "The Seder, matzah and family",
    defaultTitle: "Passover Seder",
    defaultGreeting: "Join us at our Seder table!",
    defaultEffect: "petals",
    eyebrow: "You're invited",
    sealGlyph: "✡",
    honoree: false,
    santaTracker: false,
    tracker: null,
    giftWord: "gift exchange",
    theme: {
      pageBg: "radial-gradient(1200px 600px at 50% -10%,#3b5b8f 0%,#24406b 55%,#152a49 100%)",
      envelope: "#f7f4ec",
      envelopeEdge: "#e2dccb",
      seal: "#2b4f86",
      sealText: "#f1d58a",
      accent: "#2b4f86",
      panel: "#24406b",
      panelText: "#f7f4ec",
      panelLabel: "#f1d58a",
    },
  },
  {
    id: "rosh_hashanah",
    group: "holidays",
    giftSetup: "potluck",
    label: "Rosh Hashanah",
    blurb: "Apples and honey for a sweet new year",
    defaultTitle: "Rosh Hashanah dinner",
    defaultGreeting: "Wishing you a sweet new year. Come celebrate with us!",
    defaultEffect: "gold_dust",
    eyebrow: "You're invited",
    sealGlyph: "✡",
    honoree: false,
    santaTracker: false,
    tracker: null,
    giftWord: "gift exchange",
    theme: {
      pageBg: "radial-gradient(1200px 600px at 50% -10%,#8e2f2b 0%,#5e1d1d 55%,#3a1112 100%)",
      envelope: "#fbf5e8",
      envelopeEdge: "#ead9b8",
      seal: "#9b2c2a",
      sealText: "#f4d27a",
      accent: "#9b2c2a",
      panel: "#5e1d1d",
      panelText: "#fbf5e8",
      panelLabel: "#f4d27a",
    },
  },
  {
    id: "halloween",
    group: "holidays",
    giftSetup: "potluck",
    label: "Halloween",
    blurb: "Costumes, pumpkins and treats",
    defaultTitle: "Halloween party",
    defaultGreeting: "Come in costume! Treats for everyone.",
    defaultEffect: "sparkles",
    eyebrow: "You're invited",
    sealGlyph: "✦",
    honoree: false,
    santaTracker: false,
    tracker: null,
    giftWord: "gift exchange",
    theme: {
      pageBg: "radial-gradient(1200px 600px at 50% -10%,#3d2a5c 0%,#24183a 55%,#140d22 100%)",
      envelope: "#fbf1e2",
      envelopeEdge: "#ecd6b5",
      seal: "#e0731f",
      sealText: "#24183a",
      accent: "#d1621a",
      panel: "#24183a",
      panelText: "#fbf1e2",
      panelLabel: "#f6a347",
    },
  },
  {
    id: "july_fourth",
    group: "holidays",
    giftSetup: "potluck",
    label: "Fourth of July",
    blurb: "Fireworks, flags and a cookout",
    defaultTitle: "Fourth of July cookout",
    defaultGreeting: "Celebrate the Fourth with us! Food, friends and fireworks.",
    defaultEffect: "sparkles",
    eyebrow: "You're invited",
    sealGlyph: "★",
    honoree: false,
    santaTracker: false,
    tracker: null,
    giftWord: "gift exchange",
    theme: {
      pageBg: "radial-gradient(1200px 600px at 50% -10%,#2a4778 0%,#1a2f55 55%,#0f1d38 100%)",
      envelope: "#fbf8f1",
      envelopeEdge: "#e4ddd0",
      seal: "#b5272d",
      sealText: "#fbf8f1",
      accent: "#b5272d",
      panel: "#1a2f55",
      panelText: "#fbf8f1",
      panelLabel: "#f2c75c",
    },
  },
  {
    id: "memorial_day",
    group: "holidays",
    giftSetup: "potluck",
    label: "Memorial Day",
    blurb: "Remembering, together, at the first cookout",
    defaultTitle: "Memorial Day cookout",
    defaultGreeting: "Join us as we remember, give thanks and spend the day together.",
    defaultEffect: "none",
    eyebrow: "You're invited",
    sealGlyph: "★",
    honoree: false,
    santaTracker: false,
    tracker: null,
    giftWord: "gift exchange",
    theme: {
      pageBg: "linear-gradient(180deg,#1d2f4f 0%,#2e4a72 100%)",
      envelope: "#fbf8f1",
      envelopeEdge: "#e4ddd0",
      seal: "#8f2a2e",
      sealText: "#fbf8f1",
      accent: "#8f2a2e",
      panel: "#1d2f4f",
      panelText: "#fbf8f1",
      panelLabel: "#e9c46a",
    },
  },
  {
    id: "labor_day",
    group: "holidays",
    giftSetup: "potluck",
    label: "Labor Day",
    blurb: "One last summer get-together",
    defaultTitle: "Labor Day cookout",
    defaultGreeting: "Let's send off the summer together!",
    defaultEffect: "sparkles",
    eyebrow: "You're invited",
    sealGlyph: "☀",
    honoree: false,
    santaTracker: false,
    tracker: null,
    giftWord: "gift exchange",
    theme: {
      pageBg: "linear-gradient(180deg,#f6d9a8 0%,#eab07a 55%,#d98b5f 100%)",
      envelope: "#fffaf0",
      envelopeEdge: "#efdcbc",
      seal: "#2f5f8a",
      sealText: "#fff3cf",
      accent: "#2f5f8a",
      panel: "#2c4f6e",
      panelText: "#fffaf0",
      panelLabel: "#f6cf72",
    },
    lightPage: true,
  },
  {
    id: "mothers_day",
    group: "holidays",
    giftSetup: "honoree",
    label: "Mother's Day",
    blurb: "Brunch and flowers for Mom",
    defaultTitle: "Mother's Day brunch",
    defaultGreeting: "Join us for a Mother's Day brunch!",
    defaultEffect: "petals",
    eyebrow: "You're invited",
    sealGlyph: "♥",
    honoree: true,
    honoreeAsk: "Who are we celebrating?",
    honoreePlaceholder: "Mom",
    honoreeLine: (who) => "Celebrating " + who + "!",
    honoreeHeadline: (who) => "Celebrating " + who,
    santaTracker: false,
    tracker: null,
    giftWord: "gift exchange",
    theme: {
      pageBg: "linear-gradient(180deg,#fdeff2 0%,#f7d9e1 100%)",
      envelope: "#ffffff",
      envelopeEdge: "#f0d9de",
      seal: "#c2577a",
      sealText: "#fff3d6",
      accent: "#b0466a",
      panel: "#6a3550",
      panelText: "#fff7f8",
      panelLabel: "#f7cf7c",
    },
    lightPage: true,
  },
  {
    id: "fathers_day",
    group: "holidays",
    giftSetup: "honoree",
    label: "Father's Day",
    blurb: "A day for Dad",
    defaultTitle: "Father's Day cookout",
    defaultGreeting: "Come celebrate Dad with us!",
    defaultEffect: "none",
    eyebrow: "You're invited",
    sealGlyph: "★",
    honoree: true,
    honoreeAsk: "Who are we celebrating?",
    honoreePlaceholder: "Dad",
    honoreeLine: (who) => "Celebrating " + who + "!",
    honoreeHeadline: (who) => "Celebrating " + who,
    santaTracker: false,
    tracker: null,
    giftWord: "gift exchange",
    theme: {
      pageBg: "linear-gradient(180deg,#1f3b4d 0%,#2f5568 100%)",
      envelope: "#f7f4ee",
      envelopeEdge: "#e0d9cc",
      seal: "#2f5568",
      sealText: "#f2d58a",
      accent: "#2f6b86",
      panel: "#1f3b4d",
      panelText: "#f7f4ee",
      panelLabel: "#f2d58a",
    },
  },
  {
    id: "other_holiday",
    group: "holidays",
    giftSetup: "exchange",
    label: "Other holiday",
    blurb: "Any holiday you celebrate",
    defaultTitle: "Holiday party",
    defaultGreeting: "Celebrate the holiday with us!",
    defaultEffect: "sparkles",
    eyebrow: "You're invited",
    sealGlyph: "✶",
    honoree: false,
    santaTracker: false,
    tracker: null,
    giftWord: "gift exchange",
    theme: {
      pageBg: "radial-gradient(1200px 600px at 50% -10%,#3a4f6e 0%,#24354f 55%,#162235 100%)",
      envelope: "#f8f4ea",
      envelopeEdge: "#e4dcc8",
      seal: "#7a3b5c",
      sealText: "#f4d78a",
      accent: "#7a3b5c",
      panel: "#24354f",
      panelText: "#f8f4ea",
      panelLabel: "#f4d78a",
    },
  },
  // ---------------------------------------------------------------------------
  // Cultural celebrations
  // ---------------------------------------------------------------------------
  {
    id: "diwali",
    group: "cultural",
    giftSetup: "exchange",
    label: "Diwali",
    blurb: "The festival of lights, sweets and family",
    defaultTitle: "Diwali celebration",
    defaultGreeting: "Happy Diwali! Come celebrate the festival of lights with us.",
    defaultEffect: "gold_dust",
    eyebrow: "You're invited",
    sealGlyph: "✺",
    honoree: false,
    santaTracker: false,
    tracker: null,
    giftWord: "gift exchange",
    theme: {
      pageBg: "radial-gradient(1200px 600px at 50% -10%,#7a2a5a 0%,#4d1640 55%,#2c0b27 100%)",
      envelope: "#fff7e8",
      envelopeEdge: "#f0dcb4",
      seal: "#d9822b",
      sealText: "#4d1640",
      accent: "#b8561c",
      panel: "#4d1640",
      panelText: "#fff7e8",
      panelLabel: "#f7c45a",
    },
  },
  {
    id: "holi",
    group: "cultural",
    giftSetup: "potluck",
    label: "Holi",
    blurb: "The festival of colors",
    defaultTitle: "Holi party",
    defaultGreeting: "Happy Holi! Wear white and come play with color.",
    defaultEffect: "confetti",
    eyebrow: "You're invited",
    sealGlyph: "✺",
    honoree: false,
    santaTracker: false,
    tracker: null,
    giftWord: "gift exchange",
    theme: {
      pageBg: "linear-gradient(135deg,#ffe3f1 0%,#fff2c9 50%,#d9f3ff 100%)",
      envelope: "#ffffff",
      envelopeEdge: "#ecdfe8",
      seal: "#d63c8a",
      sealText: "#fff6c9",
      accent: "#c22f7a",
      panel: "#3b2a6b",
      panelText: "#ffffff",
      panelLabel: "#ffd45a",
    },
    lightPage: true,
  },
  {
    id: "kwanzaa",
    group: "cultural",
    giftSetup: "exchange",
    label: "Kwanzaa",
    blurb: "Seven principles, the kinara and a feast",
    defaultTitle: "Kwanzaa celebration",
    defaultGreeting: "Join us to light the kinara and share a feast.",
    defaultEffect: "gold_dust",
    eyebrow: "You're invited",
    sealGlyph: "✶",
    honoree: false,
    santaTracker: false,
    tracker: null,
    giftWord: "gift exchange",
    giftHint: "Kwanzaa gifts, called zawadi, are traditionally handmade or educational, especially for children.",
    theme: {
      pageBg: "radial-gradient(1200px 600px at 50% -10%,#3a5a2a 0%,#24391a 55%,#141f0e 100%)",
      envelope: "#fbf3e2",
      envelopeEdge: "#e8d5b0",
      seal: "#a8261f",
      sealText: "#f4d27a",
      accent: "#a8261f",
      panel: "#24391a",
      panelText: "#fbf3e2",
      panelLabel: "#f4d27a",
    },
  },
  {
    id: "st_patricks",
    group: "cultural",
    giftSetup: "potluck",
    label: "Saint Patrick's Day",
    blurb: "Shamrocks, music and a little luck",
    defaultTitle: "Saint Patrick's Day party",
    defaultGreeting: "Wear your green and join us for a little luck!",
    defaultEffect: "sparkles",
    eyebrow: "You're invited",
    sealGlyph: "☘",
    honoree: false,
    santaTracker: false,
    tracker: null,
    giftWord: "gift exchange",
    theme: {
      pageBg: "radial-gradient(1200px 600px at 50% -10%,#2f8a4f 0%,#1d5e35 55%,#103a20 100%)",
      envelope: "#f7f6ec",
      envelopeEdge: "#dfe0c8",
      seal: "#1d6b3a",
      sealText: "#f2d36b",
      accent: "#1d6b3a",
      panel: "#1d5e35",
      panelText: "#f7f6ec",
      panelLabel: "#f2d36b",
    },
  },
  {
    id: "oktoberfest",
    group: "cultural",
    giftSetup: "potluck",
    label: "Oktoberfest",
    blurb: "Pretzels, music and good company",
    defaultTitle: "Oktoberfest party",
    defaultGreeting: "Grab a pretzel and join us for Oktoberfest!",
    defaultEffect: "none",
    eyebrow: "You're invited",
    sealGlyph: "✦",
    honoree: false,
    santaTracker: false,
    tracker: null,
    giftWord: "gift exchange",
    theme: {
      pageBg: "linear-gradient(180deg,#eaf2fb 0%,#d4e4f5 100%)",
      envelope: "#ffffff",
      envelopeEdge: "#d9e2ee",
      seal: "#2a5d9c",
      sealText: "#fff3c4",
      accent: "#2a5d9c",
      panel: "#5a3a1f",
      panelText: "#fff8ec",
      panelLabel: "#f4c75a",
    },
    lightPage: true,
  },
  // ---------------------------------------------------------------------------
  // Life events
  // ---------------------------------------------------------------------------
  {
    id: "graduation",
    group: "life",
    giftSetup: "honoree",
    label: "Graduation",
    blurb: "Caps off to the graduate",
    defaultTitle: "Graduation party",
    defaultGreeting: "Come celebrate our graduate!",
    defaultEffect: "confetti",
    eyebrow: "You're invited",
    sealGlyph: "★",
    honoree: true,
    honoreeAsk: "Who's graduating?",
    honoreePlaceholder: "Maya",
    honoreeLine: (who) => "Congratulations, " + who + "!",
    honoreeHeadline: (who) => who + "'s graduation",
    santaTracker: false,
    tracker: null,
    giftWord: "gift exchange",
    theme: {
      pageBg: "radial-gradient(1200px 600px at 50% -10%,#2a3566 0%,#1a2248 55%,#0f142e 100%)",
      envelope: "#f8f5ec",
      envelopeEdge: "#e3dcc8",
      seal: "#1a2248",
      sealText: "#e9c46a",
      accent: "#b08a2e",
      panel: "#1a2248",
      panelText: "#f8f5ec",
      panelLabel: "#e9c46a",
    },
  },
  {
    id: "retirement",
    group: "life",
    giftSetup: "honoree",
    label: "Retirement",
    blurb: "Cheers to the next chapter",
    defaultTitle: "Retirement party",
    defaultGreeting: "Join us to celebrate a wonderful career and the next chapter!",
    defaultEffect: "gold_dust",
    eyebrow: "You're invited",
    sealGlyph: "✦",
    honoree: true,
    honoreeAsk: "Who's retiring?",
    honoreePlaceholder: "Linda",
    honoreeLine: (who) => "Happy retirement, " + who + "!",
    honoreeHeadline: (who) => who + "'s retirement",
    santaTracker: false,
    tracker: null,
    giftWord: "gift exchange",
    theme: {
      pageBg: "linear-gradient(180deg,#fbeedd 0%,#f1d9bd 100%)",
      envelope: "#fffaf2",
      envelopeEdge: "#ecdcc4",
      seal: "#2f6b6b",
      sealText: "#fff1c9",
      accent: "#2f6b6b",
      panel: "#2c4f52",
      panelText: "#fffaf2",
      panelLabel: "#f2cf7a",
    },
    lightPage: true,
  },
  {
    id: "baby_shower",
    group: "life",
    giftSetup: "honoree",
    label: "Baby shower",
    blurb: "Welcoming a little one",
    defaultTitle: "Baby shower",
    defaultGreeting: "A little one is on the way! Join us for a baby shower.",
    defaultEffect: "petals",
    eyebrow: "You're invited",
    sealGlyph: "♥",
    honoree: true,
    honoreeAsk: "Who's the baby shower for?",
    honoreePlaceholder: "Priya",
    honoreeLine: (who) => "A baby shower for " + who,
    honoreeHeadline: (who) => "A baby shower for " + who,
    santaTracker: false,
    tracker: null,
    giftWord: "gift exchange",
    theme: {
      pageBg: "linear-gradient(180deg,#eef6f7 0%,#f8eef3 100%)",
      envelope: "#ffffff",
      envelopeEdge: "#e2e6e8",
      seal: "#7fa9b8",
      sealText: "#fffaf0",
      accent: "#5f8f9f",
      panel: "#3f5f6b",
      panelText: "#ffffff",
      panelLabel: "#f6dc94",
    },
    lightPage: true,
  },
  {
    id: "housewarming",
    group: "life",
    giftSetup: "honoree",
    label: "Housewarming",
    blurb: "Come see the new place",
    defaultTitle: "Housewarming party",
    defaultGreeting: "We've moved! Come see the new place.",
    defaultEffect: "sparkles",
    eyebrow: "You're invited",
    sealGlyph: "⌂",
    honoree: true,
    honoreeAsk: "Whose new home?",
    honoreePlaceholder: "Sam and Alex",
    honoreeLine: (who) => "Welcome home, " + who + "!",
    honoreeHeadline: (who) => who + "'s housewarming",
    santaTracker: false,
    tracker: null,
    giftWord: "gift exchange",
    theme: {
      pageBg: "linear-gradient(180deg,#f4efe4 0%,#e7dcc6 100%)",
      envelope: "#ffffff",
      envelopeEdge: "#e7e0d2",
      seal: "#3f6b5a",
      sealText: "#f6e7c1",
      accent: "#3f6b5a",
      panel: "#2f4f44",
      panelText: "#fbf6ea",
      panelLabel: "#f2d97a",
    },
    lightPage: true,
  },
  {
    id: "bar_bat_mitzvah",
    group: "life",
    giftSetup: "honoree",
    label: "Bar or Bat Mitzvah",
    blurb: "A coming of age, and a big mazel tov",
    defaultTitle: "Bar or Bat Mitzvah celebration",
    defaultGreeting: "Please join us for a joyful celebration. Mazel tov!",
    defaultEffect: "gold_dust",
    eyebrow: "You're invited",
    sealGlyph: "✡",
    honoree: true,
    honoreeAsk: "Who are we celebrating?",
    honoreePlaceholder: "Noah",
    honoreeLine: (who) => "Mazel tov, " + who + "!",
    honoreeHeadline: (who) => "Celebrating " + who,
    santaTracker: false,
    tracker: null,
    giftWord: "gift exchange",
    theme: {
      pageBg: "radial-gradient(1200px 600px at 50% -10%,#24477a 0%,#162e54 55%,#0c1c36 100%)",
      envelope: "#f8f6ef",
      envelopeEdge: "#dfdccf",
      seal: "#c9a227",
      sealText: "#162e54",
      accent: "#24477a",
      panel: "#162e54",
      panelText: "#f8f6ef",
      panelLabel: "#ecd27c",
    },
  },
  {
    id: "baptism",
    group: "life",
    giftSetup: "honoree",
    label: "Baptism or Christening",
    blurb: "A blessed day for a little one",
    defaultTitle: "Baptism celebration",
    defaultGreeting: "Please join us as we celebrate this blessed day.",
    defaultEffect: "petals",
    eyebrow: "You're invited",
    sealGlyph: "✝",
    honoree: true,
    honoreeAsk: "Who's being baptized or christened?",
    honoreePlaceholder: "Lucas",
    honoreeLine: (who) => "Celebrating " + who,
    honoreeHeadline: (who) => "Celebrating " + who,
    santaTracker: false,
    tracker: null,
    giftWord: "gift exchange",
    theme: {
      pageBg: "linear-gradient(180deg,#f3f7fb 0%,#e4edf6 100%)",
      envelope: "#ffffff",
      envelopeEdge: "#dfe5ee",
      seal: "#8aa6c8",
      sealText: "#fffaf0",
      accent: "#5a7ca6",
      panel: "#3e5677",
      panelText: "#ffffff",
      panelLabel: "#f1d68c",
    },
    lightPage: true,
  },
  {
    id: "first_communion",
    group: "life",
    giftSetup: "honoree",
    label: "First Communion",
    blurb: "A special day of faith",
    defaultTitle: "First Communion celebration",
    defaultGreeting: "Please join us to celebrate this special day.",
    defaultEffect: "petals",
    eyebrow: "You're invited",
    sealGlyph: "✝",
    honoree: true,
    honoreeAsk: "Whose First Communion?",
    honoreePlaceholder: "Sofia",
    honoreeLine: (who) => who + "'s First Communion",
    honoreeHeadline: (who) => who + "'s First Communion",
    santaTracker: false,
    tracker: null,
    giftWord: "gift exchange",
    theme: {
      pageBg: "linear-gradient(180deg,#fbf8f0 0%,#efe8d6 100%)",
      envelope: "#ffffff",
      envelopeEdge: "#e8e0cc",
      seal: "#b8953a",
      sealText: "#ffffff",
      accent: "#9a7a2a",
      panel: "#4a4234",
      panelText: "#fffdf6",
      panelLabel: "#f1d68c",
    },
    lightPage: true,
  },
  {
    id: "quinceanera",
    group: "life",
    giftSetup: "honoree",
    label: "Quinceañera",
    blurb: "Celebrating her fifteenth birthday",
    defaultTitle: "Quinceañera",
    defaultGreeting: "Please join us to celebrate a very special fifteenth birthday!",
    defaultEffect: "sparkles",
    eyebrow: "You're invited",
    sealGlyph: "♛",
    honoree: true,
    honoreeAsk: "Whose quinceañera?",
    honoreePlaceholder: "Isabella",
    honoreeLine: (who) => who + "'s quinceañera",
    honoreeHeadline: (who) => who + "'s quinceañera",
    santaTracker: false,
    tracker: null,
    giftWord: "gift exchange",
    theme: {
      pageBg: "radial-gradient(1200px 600px at 50% -10%,#7a2f6a 0%,#521c4a 55%,#300f2c 100%)",
      envelope: "#fff7f8",
      envelopeEdge: "#efd9df",
      seal: "#c94f8a",
      sealText: "#fff1c4",
      accent: "#b33e78",
      panel: "#521c4a",
      panelText: "#fff7f8",
      panelLabel: "#f6d27a",
    },
  },
  {
    id: "going_away",
    group: "life",
    giftSetup: "honoree",
    label: "Going-away party",
    blurb: "A warm send-off",
    defaultTitle: "Going-away party",
    defaultGreeting: "Come give a warm send-off before the big move!",
    defaultEffect: "confetti",
    eyebrow: "You're invited",
    sealGlyph: "✈",
    honoree: true,
    honoreeAsk: "Who are we sending off?",
    honoreePlaceholder: "Jordan",
    honoreeLine: (who) => "A send-off for " + who,
    honoreeHeadline: (who) => "A send-off for " + who,
    santaTracker: false,
    tracker: null,
    giftWord: "gift exchange",
    theme: {
      pageBg: "linear-gradient(180deg,#dff0fb 0%,#c3e0f4 100%)",
      envelope: "#ffffff",
      envelopeEdge: "#d6e2ec",
      seal: "#2f6fa8",
      sealText: "#fff3c4",
      accent: "#2f6fa8",
      panel: "#24496e",
      panelText: "#ffffff",
      panelLabel: "#f6cf6b",
    },
    lightPage: true,
  },
  {
    id: "celebration_of_life",
    group: "life",
    giftSetup: "none",
    label: "Celebration of Life",
    blurb: "Remembering someone we love",
    defaultTitle: "Celebration of Life",
    defaultGreeting: "Please join us as we gather to remember and celebrate a life well lived.",
    defaultEffect: "none",
    eyebrow: "You're invited",
    sealGlyph: "❦",
    honoree: true,
    honoreeAsk: "Whose life are we celebrating?",
    honoreePlaceholder: "Ruth Ellis",
    honoreeLine: (who) => "Celebrating the life of " + who,
    honoreeHeadline: (who) => "Celebrating the life of " + who,
    santaTracker: false,
    tracker: null,
    giftWord: "gift exchange",
    effects: ["none", "petals"],
    theme: {
      pageBg: "linear-gradient(180deg,#eef0ee 0%,#dfe4e1 100%)",
      envelope: "#ffffff",
      envelopeEdge: "#dde2df",
      seal: "#5f7268",
      sealText: "#f4efe2",
      accent: "#4f6359",
      panel: "#3e4c46",
      panelText: "#f7f8f6",
      panelLabel: "#e6dcc0",
    },
    lightPage: true,
  },
  // ---------------------------------------------------------------------------
  // Get-togethers
  // ---------------------------------------------------------------------------
  {
    id: "super_bowl",
    group: "together",
    giftSetup: "potluck",
    label: "Super Bowl party",
    blurb: "The big game and bigger snacks",
    defaultTitle: "Super Bowl party",
    defaultGreeting: "Come watch the big game with us! Bring your appetite.",
    defaultEffect: "confetti",
    eyebrow: "You're invited",
    sealGlyph: "★",
    honoree: false,
    santaTracker: false,
    tracker: null,
    giftWord: "gift exchange",
    theme: {
      pageBg: "radial-gradient(1200px 600px at 50% -10%,#2f6b3a 0%,#1d4a27 55%,#102e17 100%)",
      envelope: "#f8f6ef",
      envelopeEdge: "#e0dccd",
      seal: "#7a4423",
      sealText: "#fbf3df",
      accent: "#7a4423",
      panel: "#1d4a27",
      panelText: "#f8f6ef",
      panelLabel: "#f2d36b",
    },
  },
  {
    id: "block_party",
    group: "together",
    giftSetup: "potluck",
    label: "Block party",
    blurb: "The whole neighborhood, out front",
    defaultTitle: "Block party",
    defaultGreeting: "Neighbors, come on out! Bring a dish and your lawn chair.",
    defaultEffect: "confetti",
    eyebrow: "You're invited",
    sealGlyph: "✦",
    honoree: false,
    santaTracker: false,
    tracker: null,
    giftWord: "gift exchange",
    theme: {
      pageBg: "linear-gradient(180deg,#fff4d6 0%,#ffe1b3 100%)",
      envelope: "#ffffff",
      envelopeEdge: "#efe0c4",
      seal: "#e0532f",
      sealText: "#fff6d6",
      accent: "#c9462a",
      panel: "#2f5a74",
      panelText: "#ffffff",
      panelLabel: "#ffd45a",
    },
    lightPage: true,
  },
  {
    id: "game_night",
    group: "together",
    giftSetup: "potluck",
    label: "Game night",
    blurb: "Cards, board games and snacks",
    defaultTitle: "Game night",
    defaultGreeting: "Game night at our place! Bring your favorite game.",
    defaultEffect: "sparkles",
    eyebrow: "You're invited",
    sealGlyph: "♠",
    honoree: false,
    santaTracker: false,
    tracker: null,
    giftWord: "gift exchange",
    theme: {
      pageBg: "radial-gradient(1200px 600px at 50% -10%,#3b2f6b 0%,#251d48 55%,#15102b 100%)",
      envelope: "#fbf7ef",
      envelopeEdge: "#e4ddcd",
      seal: "#d6453a",
      sealText: "#fff3c4",
      accent: "#c43a30",
      panel: "#251d48",
      panelText: "#fbf7ef",
      panelLabel: "#f6cf5a",
    },
  },
  {
    id: "barbecue",
    group: "together",
    giftSetup: "potluck",
    label: "Barbecue",
    blurb: "Fire up the grill",
    defaultTitle: "Backyard barbecue",
    defaultGreeting: "Come hungry! We're firing up the grill.",
    defaultEffect: "none",
    eyebrow: "You're invited",
    sealGlyph: "✦",
    honoree: false,
    santaTracker: false,
    tracker: null,
    giftWord: "gift exchange",
    theme: {
      pageBg: "linear-gradient(180deg,#fdf1e2 0%,#f4d8b8 100%)",
      envelope: "#fffaf3",
      envelopeEdge: "#eedcc2",
      seal: "#b5352a",
      sealText: "#fff3d6",
      accent: "#a83226",
      panel: "#4a2e1f",
      panelText: "#fffaf3",
      panelLabel: "#f6c45a",
    },
    lightPage: true,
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
  // v6.22: more designs for the kinds that had only one or two
  { id: "ny_clock", category: "new_year", label: "Midnight clock" },
  { id: "hanukkah_window", category: "hanukkah", label: "Menorah in the window" },
  { id: "fall_table", category: "thanksgiving", label: "Harvest table" },
  { id: "reunion_picnic", category: "reunion", label: "Picnic under the oak" },
  { id: "reunion_photos", category: "reunion", label: "Family photos" },
  { id: "easter_meadow", category: "easter", label: "Bunny in the meadow" },
  { id: "easter_hunt", category: "easter", label: "Egg hunt" },
  { id: "ramadan_table", category: "ramadan", label: "Dates and tea at sunset" },
  { id: "eid_fitr_lanterns", category: "eid_fitr", label: "Lanterns and stars" },
  { id: "eid_fitr_sweets", category: "eid_fitr", label: "Sweets and gifts" },
  { id: "eid_adha_feast", category: "eid_adha", label: "Shared feast" },
  { id: "eid_adha_lanterns", category: "eid_adha", label: "Lantern and crescent" },
  { id: "general_table", category: "general", label: "Dinner table" },
  // v6.22: new kinds of party
  { id: "passover_seder", category: "passover", label: "Seder plate" },
  { id: "passover_matzah", category: "passover", label: "Matzah and wine" },
  { id: "passover_blossoms", category: "passover", label: "Spring blossoms" },
  { id: "rh_apples", category: "rosh_hashanah", label: "Apples and honey" },
  { id: "rh_shofar", category: "rosh_hashanah", label: "Shofar" },
  { id: "rh_pomegranate", category: "rosh_hashanah", label: "Pomegranates" },
  { id: "hw_pumpkin", category: "halloween", label: "Jack-o'-lantern" },
  { id: "hw_house", category: "halloween", label: "Spooky house and moon" },
  { id: "hw_ghosts", category: "halloween", label: "Friendly ghosts" },
  { id: "j4_fireworks", category: "july_fourth", label: "Red, white and blue fireworks" },
  { id: "j4_bunting", category: "july_fourth", label: "Flag bunting" },
  { id: "j4_picnic", category: "july_fourth", label: "Watermelon picnic" },
  { id: "mem_flags", category: "memorial_day", label: "Flags on the lawn" },
  { id: "mem_poppies", category: "memorial_day", label: "Poppies" },
  { id: "mem_star", category: "memorial_day", label: "Waving flag" },
  { id: "labor_picnic", category: "labor_day", label: "End-of-summer picnic" },
  { id: "labor_lake", category: "labor_day", label: "Lake at sunset" },
  { id: "labor_hardhat", category: "labor_day", label: "Hard hat and lunch box" },
  { id: "mom_bouquet", category: "mothers_day", label: "Bouquet" },
  { id: "mom_tray", category: "mothers_day", label: "Breakfast tray" },
  { id: "mom_heart", category: "mothers_day", label: "Heart of flowers" },
  { id: "dad_tie", category: "fathers_day", label: "Necktie" },
  { id: "dad_tools", category: "fathers_day", label: "Toolbox" },
  { id: "dad_coffee", category: "fathers_day", label: "Coffee and the paper" },
  { id: "hol_garland", category: "other_holiday", label: "Garland and lights" },
  { id: "hol_calendar", category: "other_holiday", label: "Circled date" },
  { id: "hol_stars", category: "other_holiday", label: "Starry banner" },
  { id: "diwali_diyas", category: "diwali", label: "Row of diyas" },
  { id: "diwali_rangoli", category: "diwali", label: "Rangoli" },
  { id: "diwali_lanterns", category: "diwali", label: "Sky lanterns" },
  { id: "holi_clouds", category: "holi", label: "Clouds of color" },
  { id: "holi_bowls", category: "holi", label: "Bowls of color" },
  { id: "holi_marigolds", category: "holi", label: "Marigolds and color" },
  { id: "kwanzaa_kinara", category: "kwanzaa", label: "Kinara" },
  { id: "kwanzaa_harvest", category: "kwanzaa", label: "Harvest on the mat" },
  { id: "kwanzaa_kente", category: "kwanzaa", label: "Kente cloth pattern" },
  { id: "stpat_shamrocks", category: "st_patricks", label: "Shamrocks" },
  { id: "stpat_rainbow", category: "st_patricks", label: "Rainbow and pot of gold" },
  { id: "stpat_hat", category: "st_patricks", label: "Green hat and clover" },
  { id: "okt_steins", category: "oktoberfest", label: "Raised steins" },
  { id: "okt_pretzels", category: "oktoberfest", label: "Pretzels" },
  { id: "okt_bunting", category: "oktoberfest", label: "Blue and white bunting" },
  { id: "grad_cap", category: "graduation", label: "Cap and diploma" },
  { id: "grad_toss", category: "graduation", label: "Caps in the air" },
  { id: "grad_books", category: "graduation", label: "Stack of books" },
  { id: "retire_beach", category: "retirement", label: "Beach chair at sunset" },
  { id: "retire_fishing", category: "retirement", label: "Gone fishing" },
  { id: "retire_garden", category: "retirement", label: "Garden and watering can" },
  { id: "baby_onesies", category: "baby_shower", label: "Onesies on the line" },
  { id: "baby_stork", category: "baby_shower", label: "Stork and bundle" },
  { id: "baby_blocks", category: "baby_shower", label: "Baby blocks" },
  { id: "home_house", category: "housewarming", label: "Welcome home" },
  { id: "home_keys", category: "housewarming", label: "House keys" },
  { id: "home_doormat", category: "housewarming", label: "Doormat and plants" },
  { id: "mitzvah_torah", category: "bar_bat_mitzvah", label: "Torah scroll" },
  { id: "mitzvah_star", category: "bar_bat_mitzvah", label: "Star of David" },
  { id: "mitzvah_chair", category: "bar_bat_mitzvah", label: "Lifted on a chair" },
  { id: "baptism_dove", category: "baptism", label: "Dove" },
  { id: "baptism_shell", category: "baptism", label: "Shell and water" },
  { id: "baptism_cross", category: "baptism", label: "Cross and lilies" },
  { id: "comm_chalice", category: "first_communion", label: "Chalice" },
  { id: "comm_wheat", category: "first_communion", label: "Cross and wheat" },
  { id: "comm_rosary", category: "first_communion", label: "Rosary" },
  { id: "quince_tiara", category: "quinceanera", label: "Tiara" },
  { id: "quince_gown", category: "quinceanera", label: "Ball gown" },
  { id: "quince_roses", category: "quinceanera", label: "Fifteen and roses" },
  { id: "away_suitcase", category: "going_away", label: "Suitcase" },
  { id: "away_plane", category: "going_away", label: "Plane over the clouds" },
  { id: "away_map", category: "going_away", label: "Map and pin" },
  { id: "col_candle", category: "celebration_of_life", label: "Candle" },
  { id: "col_lilies", category: "celebration_of_life", label: "White lilies" },
  { id: "col_sunset", category: "celebration_of_life", label: "Sunset over the water" },
  { id: "sb_football", category: "super_bowl", label: "Football and goalposts" },
  { id: "sb_snacks", category: "super_bowl", label: "Game-day snacks" },
  { id: "sb_stadium", category: "super_bowl", label: "Stadium lights" },
  { id: "block_street", category: "block_party", label: "Street party" },
  { id: "block_balloons", category: "block_party", label: "Bunting and balloons" },
  { id: "block_chalk", category: "block_party", label: "Sidewalk chalk" },
  { id: "game_cards", category: "game_night", label: "Playing cards" },
  { id: "game_dice", category: "game_night", label: "Dice" },
  { id: "game_board", category: "game_night", label: "Board game" },
  { id: "bbq_grill", category: "barbecue", label: "Grill" },
  { id: "bbq_skewers", category: "barbecue", label: "Skewers and corn" },
  { id: "bbq_picnic", category: "barbecue", label: "Checkered picnic" },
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

/** v6.22: the party picker's four sections, in order, each with its kinds in order. */
export const OCCASION_GROUPS: { id: OccasionGroupId; label: string; examples: string; kinds: CategoryId[] }[] = [
  {
    id: "holidays",
    label: "Holidays",
    examples: "Christmas, Hanukkah, Easter, Fourth of July and more",
    kinds: ["christmas", "hanukkah", "new_year", "thanksgiving", "easter", "passover", "rosh_hashanah", "halloween", "july_fourth", "memorial_day", "labor_day", "mothers_day", "fathers_day", "other_holiday"],
  },
  {
    id: "cultural",
    label: "Cultural celebrations",
    examples: "Diwali, Kwanzaa, Saint Patrick's Day and more",
    kinds: ["diwali", "holi", "ramadan", "eid_fitr", "eid_adha", "kwanzaa", "st_patricks", "oktoberfest"],
  },
  {
    id: "life",
    label: "Life events",
    examples: "Birthday, graduation, baby shower and more",
    kinds: ["birthday", "graduation", "retirement", "baby_shower", "housewarming", "bar_bat_mitzvah", "baptism", "first_communion", "quinceanera", "going_away", "celebration_of_life"],
  },
  {
    id: "together",
    label: "Get-togethers",
    examples: "Barbecue, game night, block party and more",
    kinds: ["barbecue", "game_night", "block_party", "super_bowl", "reunion", "general"],
  },
];

export function groupOf(category: string | null | undefined): OccasionGroupId {
  return categoryOf(category).group;
}

/** v6.22: how gifts work for this kind of party (see GiftSetup). */
export function giftSetupOf(category: string | null | undefined): GiftSetup {
  return categoryOf(category).giftSetup;
}

/** v6.22: Celebration of Life has no gift features at all. */
export function giftsAllowed(category: string | null | undefined): boolean {
  return giftSetupOf(category) !== "none";
}

/** v6.22: can the host turn on a gift exchange or grab bag for this kind? (Not for honoree kinds or Celebration of Life.) */
export function exchangeAllowed(category: string | null | undefined): boolean {
  const g = giftSetupOf(category);
  return g === "exchange" || g === "potluck";
}

/** v6.22: does this kind name a guest of honor whose age is worth asking? Birthday only. */
export function honoreeAgeAsked(category: string | null | undefined): boolean {
  return categoryOf(category).id === "birthday";
}

/** v6.22: the card form's guest-of-honor question. */
export function honoreeAsk(category: string | null | undefined): string {
  return categoryOf(category).honoreeAsk ?? "Whose birthday?";
}

/** v6.22: opening effects this kind offers. Celebration of Life offers only None and Petals. */
export function effectsFor(category: string | null | undefined): { id: EffectId; label: string }[] {
  const allowed = categoryOf(category).effects;
  return allowed ? EFFECTS.filter((e) => allowed.includes(e.id)) : EFFECTS;
}

/**
 * v6.22: are gift ideas for the guest of honor shown? Honoree kinds: on unless the host turned them off
 * (cards.honoree_gifts = false). Birthday: only when the host turned them on (off by default). Others: never.
 */
export function honoreeGiftsOn(category: string | null | undefined, setting: boolean | null | undefined): boolean {
  const c = categoryOf(category);
  if (c.giftSetup === "honoree") return setting !== false;
  if (c.id === "birthday") return setting === true;
  return false;
}

/** v6.22: first name for "Gifts for Maya" ("Sam and Alex" stays whole; "Ruth Ellis" becomes "Ruth"). */
export function honoreeFirstName(name: string | null | undefined): string {
  const n = (name ?? "").trim();
  if (!n) return "";
  if (/ and | & /i.test(n)) return n;
  return n.split(/\s+/)[0];
}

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
  if (category !== "birthday") {
    // v6.22: other kinds with a guest of honor ("Congratulations, Maya!").
    const c = CATEGORIES.find((x) => x.id === category);
    const who = name?.trim();
    return c?.honoree && c.honoreeLine && who ? c.honoreeLine(who) : null;
  }
  const who = name?.trim();
  if (who && age != null) return `${who} is turning ${age}!`;
  if (who) return `${who}'s birthday`;
  if (age != null) return `Turning ${age}!`;
  return null;
}

/** Headline the envelope and emails use: "Maya's 7th birthday". */
export function occasionHeadline(category: string, name: string | null | undefined, age: number | null | undefined): string | null {
  if (category !== "birthday") {
    // v6.22: "Maya's graduation". Null without a name, as before for every kind but Birthday.
    const c = CATEGORIES.find((x) => x.id === category);
    const who = name?.trim();
    return c?.honoree && c.honoreeHeadline && who ? c.honoreeHeadline(who) : null;
  }
  const who = name?.trim();
  if (who && age != null) return `${who}'s ${ordinal(age)} birthday`;
  if (who) return `${who}'s birthday`;
  if (age != null) return `A ${ordinal(age)} birthday`;
  return "A birthday party";
}

/** Light page backgrounds need dark text around the card. */
export function isLightPage(category: string | null | undefined): boolean {
  const c = categoryOf(category);
  return c.id === "birthday" || c.id === "thanksgiving" || c.id === "general" || c.lightPage === true;
}
