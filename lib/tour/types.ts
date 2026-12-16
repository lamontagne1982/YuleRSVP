/**
 * Guided tours (/tour/...): the step schema.
 *
 * A tour is pure data (lib/tour/tours/*.ts). The player in components/tour/
 * reads it, renders each step's screen full width (the same breakpoints as the
 * real pages), rings the control to use, shows the subtitle bar and speaks the line.
 *
 * Nothing here touches the database or the network. Everything a visitor types
 * stays in the browser tab and is gone when they leave.
 */

/** Whose screen a step shows. Drives the "You (the organizer)" / "Aunt Linda (your guest)" chip in the top bar. */
export type TourSide = "host" | "guest";

/**
 * Something the visitor did on a screen. Screens report these with act():
 * - click:  they clicked a control (target = its data-tour id or a name the screen picks)
 * - submit: they submitted a form (target = the form's name, optional)
 * - event:  something a screen announces by name, e.g. "envelope-opened"
 */
export type TourAction = { on: "click" | "submit" | "event"; target?: string };

/**
 * What moves the tour forward (or switches to the next beat inside a step).
 * - click / submit / event: wait for that action on the screen (see TourAction)
 * - continue: the subtitle bar shows its own button (label optional)
 * - auto:     move on by itself, afterMs after the narration finishes
 */
export type TourTrigger =
  | { on: "choice"; options: TourChoice[] }
  | { on: "click"; target: string }
  | { on: "submit"; target?: string }
  | { on: "event"; target: string }
  | { on: "continue"; label?: string }
  | { on: "auto"; afterMs?: number };

/**
 * A fork in the story: the subtitle bar shows one button per option. Picking one
 * saves `set` into the tour data, and later steps use `when` to follow that path.
 */
export type TourChoice = {
  /** v6.24: may depend on the tour's data, so the button names the same guest as the narration. */
  label: string | ((d: TourData) => string);
  /** v6.12: one short line saying what's different about this path. */
  detail?: string | ((d: TourData) => string);
  icon?: string;
  set: Partial<TourData>;
};

/**
 * The ring around the control to use. Each target is either a data-tour id on the
 * screen ("send-all") or a CSS selector ("textarea[name=greeting]"), so the ring can
 * sit on real app components too. "frame >> selector" reaches inside an iframe
 * (the email in the mail app).
 * - pointer: also show a small hand on the first target
 * - sequence: ring the targets one after another (a guided read of a form), then
 *   settle on the last one
 */
export type TourHighlight = {
  targets: string[];
  pointer?: boolean;
  sequence?: boolean;
  /** Milliseconds per target in sequence mode (default 1500). */
  sequenceMs?: number;
};

/** Which screen to render. `id` is a key of SCREENS in components/tour/screens/index.ts. */
export type TourScreen = {
  id: string;
  /** Extra settings for that screen component (each screen documents its own). */
  props?: Record<string, unknown>;
  /** Defaults to "host". v6.11: may depend on the story's path (Joe online or in person). */
  side?: TourSide | ((data: TourData) => TourSide);
  /**
   * Where this screen is, shown in the top bar: a web address ("yulersvp.com/dashboard")
   * or "mail" for the guest's inbox.
   */
  place?: string;
  /** v6.11: whose screen this is when it isn't the featured guest (e.g. "Grandma Rose"). */
  person?: string;
};

/**
 * How the visitor gets from the previous step to this one. Never a jump cut:
 * - stay:   the same page; the ring moves and the page scrolls to the next part
 * - page:   a normal page change inside the site (a quick fade, like a page load)
 * - window: the same person switches to another window or app (the new window slides
 *           in over the old one, which steps back). `title` labels the window.
 * - person: we switch to another person. Fade to dark, show a caption card
 *           ("Meanwhile, Aunt Linda checks her email…"), fade in.
 */
export type TourTransition =
  | { kind: "stay" }
  | { kind: "page" }
  | { kind: "window"; title: string | ((data: TourData) => string) }
  | { kind: "person"; caption: string | ((data: TourData) => string) };

/**
 * A later moment inside the same step: after `after` happens, show this highlight and prompt.
 * Example: on the card page, first ring "Send invites", then "Send invites to all", then
 * the confirm button.
 */
export type TourBeat = {
  after: TourTrigger;
  highlight?: TourHighlight;
  prompt?: string;
};

export type TourStep = {
  /** Stable id, e.g. "sign-in". Used in tests. */
  id: string;
  /** Only play this step when this is true (e.g. `(d) => d.path === "link"`). Skipped otherwise, both ways. */
  when?: (data: TourData) => boolean;
  /** Short scene title shown in the subtitle bar, e.g. "Party details". */
  title: string;
  screen: TourScreen;
  /** How we got here from the previous step (default "page"). */
  transition?: TourTransition;
  highlight?: TourHighlight;
  /** Short on-screen instruction, e.g. "Click Sign in." */
  prompt?: string;
  /** Spoken line, used verbatim by the speech engine. Write the name as "Yule R.S.V.P.". */
  narration: string | ((data: TourData) => string);
  /** On-screen caption. Defaults to the narration with "Yule R.S.V.P." shown as "YuleRSVP". */
  caption?: string | ((data: TourData) => string);
  /** A recorded voice file (e.g. "/tour/audio/sign-in.mp3" in public/). Used instead of the browser voice. */
  audioSrc?: string;
  /** What finishes this step. */
  advanceOn: TourTrigger;
  /**
   * v6.23: hold the narration until this action happens on the screen (the visitor taps the ringed
   * control, or the screen finishes its own animation), so the line plays after the action.
   * Without it the line plays as the step opens.
   */
  narrateOn?: TourTrigger;
  /** Later beats inside this step (see TourBeat). */
  beats?: TourBeat[];
  /**
   * The small "how you got here" label shown as the step opens, e.g. "You clicked New card".
   * A function can use what the visitor typed.
   */
  arrivedVia?: string | ((data: TourData) => string);
  /** v6.11: the chapter this step starts or belongs to ("Secret Santa"). Shown in the subtitle bar and the chapter menu. */
  chapter?: string;
  /** v6.11: the background music lifts for a celebration as this step opens. */
  music?: "lift";
  /**
   * v6.12: when the screen (not the visitor) finishes the step, e.g. a timer that fires
   * "arrived", wait for the narration to end first. Defaults to true for "event" steps
   * without a prompt (nothing for the visitor to do), so the voice is never cut off.
   */
  waitForVoice?: boolean;
  /** v6.12: the "Your path" pill in the subtitle bar ("Email", "Online"). Empty hides it. */
  pathLabel?: string | ((data: TourData) => string);
};

/**
 * v6.11 a refresher: one short part of the tour with its own address (/tour/<slug>?part=<id>).
 * It reuses the main story's steps and screens (from..to), starts from a ready-made state,
 * opens with a scene-setter, and ends with "Watch the whole walkthrough" and "Back to the list".
 * A part can bring its own steps instead (the online cooking party).
 */
export type TourPart = {
  id: string;
  /** "Just show me how to…" label, e.g. "Send invitations (email or a group-chat link)". */
  title: string;
  /** Which kind of party it shows, said in its intro. */
  kind: string;
  /** The scene-setter caption it opens with ("Uncle Joe tapped the link in the family group text"). */
  intro: string | ((data: TourData) => string);
  /** Whose screen the scene-setter introduces. */
  introSide?: TourSide;
  from?: string;
  to?: string;
  steps?: TourStep[];
  /** The ready-made state it starts from. */
  data: (base: TourData) => Partial<TourData>;
  /** Shown in TOUR.md: what got merged in here. */
  note?: string;
};

/** A person in the example contact list. */
export type TourContact = { id: string; name: string; email: string };

/** A guest's reply, as the tour shows it. The same three choices guests get on the real invitation. */
export type TourReply = "in_person" | "virtual" | "declined" | "pending";

/**
 * Everything the visitor types, carried from screen to screen.
 * Later tours can add optional fields here.
 */
export type TourData = {
  email: string;
  password: string;
  /** The organizer's first name, shown in the app header and on the invitation. */
  hostName: string;
  design: string;
  title: string;
  greeting: string;
  /** yyyy-mm-dd */
  date: string;
  /** hh:mm, 24-hour ("" = no start time) */
  time: string;
  endTime: string;
  /** IANA zone ("" = the visitor's own zone) */
  timezone: string;
  inPerson: boolean;
  virtual: boolean;
  address: string;
  instructions: string;
  contacts: TourContact[];
  /** Ids of the contacts on the card, in list order. */
  guestIds: string[];
  /** The invitations were emailed (card page). */
  sent: boolean;
  /** The guest's reply on the invitation. */
  reply: TourReply;
  replyNote: string;
  /** How the invitations go out: by email, or one link pasted in a group chat. "" until chosen. */
  path: "" | "email" | "link";
  /** The friend who taps the link in the group chat. */
  friendId: string;
  /** The group chat's name. */
  chatName: string;
  /** Secret Santa on the card, its spending limit (dollars, as typed) and join-by date. */
  secretSanta: boolean;
  budget: string;
  joinBy: string;
  /** The guest we follow joined the Secret Santa. */
  giftJoined: boolean;
  /** The organizer drew names. */
  drawn: boolean;
  /** Who our guest shops for, and that person's mailing address (they added it themselves). */
  giftRecipientId: string;
  recipientAddress: string;
  /** Gift ideas our guest put on their own wish list (catalog ids). */
  wishIds: string[];
  /** v6.11: Uncle Joe joins online (the main story) or comes in person (the fork). */
  joeOnline: boolean;
  /** v6.21: the kind of party picked at the start of the tour ("" until picked, treated as a Gathering). */
  partyKind?: "" | "gathering" | "online";
  /** v6.11: the guest confirmed their mailing address / bought the gift / host sent a reminder. */
  addressConfirmed: boolean;
  bought: boolean;
  reminded: boolean;
  /** v6.11: fields filled on the sample store's checkout. */
  storeFilled: string[];
  /** v6.11: a recipe was added (the online cooking party). */
  recipeAdded: boolean;
  /** v6.12: the guest joined YuleRSVP texts (the existing, unchanged checkbox). */
  smsOptIn?: boolean;
  /** v6.12: the host copied the group-text shop reminder. */
  groupTextCopied?: boolean;
  /** v6.12: the fork's "Share a link" button already copied the invite link. */
  linkCopied?: boolean;
  /** v6.12: the gift Joe opened at the store (a wish or a catalog idea). */
  pickedIdea?: string;
  /** v6.13: how Joe gets into the video party: the email link, the registered reminder text's link, or his landline. */
  joinWay?: "email" | "text" | "phone";
  /** v6.13: the occasion (picks the holiday tracker: Santa for Christmas, the Easter Bunny for Easter). */
  occasion?: "christmas" | "easter";
  /** v6.22: the guest of honor the host names on the card ("Who's graduating?"). */
  honoree?: string;
  /** v6.16: when the room opens (hh:mm) once the host anchors it to the gift exchange ("30 minutes before Gift exchange"). */
  opensAt?: string;
  /** v6.16: the moments the guest we follow picked (keys). */
  moments616?: string[];
  /** v6.24: the guest saved the gift's tracking link (only the giver ever sees it). */
  tracked?: boolean;
  /** v6.24: the party's teams (player keys), made by the host and reused by Yule Know It. */
  gameTeams?: string[][];
  /** v6.24: the teams are in their own video spaces. */
  teamsApart?: boolean;
};

export type TourDefinition = {
  /** URL slug: /tour/<slug>. */
  slug: string;
  title: string;
  /** One sentence for the /tour index and the page description. */
  summary: string;
  /** Rough length, e.g. "About 3 minutes". */
  length: string;
  /** A design id from lib/occasions.ts for the index card thumbnail. */
  art: string;
  /** Example values, built when the tour starts (so dates are always in the future). */
  initialData: (now: Date) => TourData;
  steps: TourStep[];
  /** Optional screen shown after the last step (e.g. the dashboard with the new card on it). */
  epilogue?: TourScreen;
  /** v6.11: refreshers, listed on /tour under "Just show me how to…". */
  parts?: TourPart[];
  /** v6.11: the scene-setter the whole walkthrough opens with, and the kind of party it shows. */
  intro?: string | ((data: TourData) => string);
  kind?: string;
};

/** Resolve a value that may depend on what the visitor typed. */
export function resolve<T>(
  value: T | ((data: TourData) => T),
  data: TourData,
): T {
  return typeof value === "function"
    ? (value as (data: TourData) => T)(data)
    : value;
}

/** The narration a step speaks. */
export function narrationOf(
  step: Pick<TourStep, "narration">,
  data: TourData,
): string {
  return resolve(step.narration, data);
}

/** The caption a step shows: its own caption, or the narration with the product name written normally. */
export function captionOf(
  step: Pick<TourStep, "caption" | "narration">,
  data: TourData,
): string {
  if (step.caption) return resolve(step.caption, data);
  // "Welcome to Yule R.S.V.P. Click..." -> "Welcome to YuleRSVP. Click..." (the last dot also ends the sentence).
  return narrationOf(step, data).replace(
    /Yule R\.S\.V\.P\.(\s+(?=[A-Z])|$)?/g,
    (_m, end?: string) => (end !== undefined ? `YuleRSVP.${end}` : "YuleRSVP"),
  );
}

/** Does this action satisfy this trigger? */
export function triggerMatches(
  trigger: TourTrigger | undefined,
  action: TourAction,
): boolean {
  if (!trigger) return false;
  if (
    trigger.on === "continue" ||
    trigger.on === "auto" ||
    trigger.on === "choice"
  )
    return false;
  if (trigger.on !== action.on) return false;
  if (trigger.on === "submit")
    return !trigger.target || trigger.target === action.target;
  return trigger.target === action.target;
}
