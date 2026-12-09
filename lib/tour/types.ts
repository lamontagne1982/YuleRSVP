/**
 * Guided tours (/tour/...): the step schema.
 *
 * A tour is pure data (lib/tour/tours/*.ts). The player in components/tour/
 * reads it, renders each step's mock screen, draws the highlight ring, shows the
 * prompt and caption, and speaks the narration.
 *
 * Nothing here touches the database or the network. Everything a visitor types
 * stays in the browser tab and is gone when they leave.
 */

/** Which side of the conversation a screen shows. Drives the "What you see" / "What your guest sees" label. */
export type TourSide = "host" | "guest";

/**
 * Something the visitor did on a mock screen. Screens report these with act():
 * - click:  they clicked a control with data-tour="<target>"
 * - submit: they submitted a form (target = the form's name, optional)
 * - event:  something a screen announces by name, e.g. "envelope-opened"
 */
export type TourAction = { on: "click" | "submit" | "event"; target?: string };

/**
 * What moves the tour forward (or switches to the next beat inside a step).
 * - click / submit / event: wait for that action on the screen (see TourAction)
 * - continue: the player shows its own Continue button (label optional)
 * - auto:     move on by itself, afterMs after the narration finishes
 */
export type TourTrigger =
  | { on: "click"; target: string }
  | { on: "submit"; target?: string }
  | { on: "event"; target: string }
  | { on: "continue"; label?: string }
  | { on: "auto"; afterMs?: number };

/**
 * The soft pulsing ring. Each target is the data-tour="..." id of an element on the screen.
 * - pointer: also show a small pointing hand next to the first target
 * - sequence: ring the targets one after another (a gentle guided read of a form), then
 *   settle on the last one. Focusing a field moves the ring to it.
 */
export type TourHighlight = {
  targets: string[];
  pointer?: boolean;
  sequence?: boolean;
  /** Milliseconds per target in sequence mode (default 1600). */
  sequenceMs?: number;
};

/** Which mock screen to render. `id` is a key of SCREENS in components/tour/screens/index.ts. */
export type TourScreen = {
  id: string;
  /** Extra settings for that screen component (each screen documents its own). */
  props?: Record<string, unknown>;
  /** Defaults to "host". */
  side?: TourSide;
  /** The address shown in the mock browser bar, e.g. "yulersvp.com/dashboard". */
  url?: string;
  /** "browser" (default) or "phone" (a phone outline on wide screens; guests usually open on a phone). */
  frame?: "browser" | "phone" | "none";
};

/**
 * A later moment inside the same step: after `after` happens, show this highlight and prompt.
 * Example: Scene 2 first rings the email field, then after the form is sent rings the
 * link inside the mock email.
 */
export type TourBeat = {
  after: TourTrigger;
  highlight?: TourHighlight;
  prompt?: string;
};

export type TourStep = {
  /** Stable id, e.g. "login". Used in the URL hash (#login) and in tests. */
  id: string;
  /** Short scene title shown in the coach panel, e.g. "Party details". */
  title: string;
  /** Single panel: this screen. */
  screen: TourScreen;
  /**
   * Optional second panel for side-by-side steps: `screen` is the host (left) and
   * `guestScreen` the guest (right). Stacked on phones.
   */
  guestScreen?: TourScreen;
  highlight?: TourHighlight;
  /** Short on-screen instruction, e.g. "Type your email, then click the button." */
  prompt?: string;
  /** Spoken line, used verbatim by the speech engine. Write the name as "Yule R.S.V.P.". */
  narration: string;
  /** On-screen caption. Defaults to the narration with "Yule R.S.V.P." shown as "YuleRSVP". */
  caption?: string;
  /** A recorded voice file (e.g. "/tour/audio/login.mp3" in public/). Used instead of the browser voice. */
  audioSrc?: string;
  /** When the line plays. Default: as soon as the step opens (which is right after the visitor's last action). */
  narrateOn?: TourTrigger;
  /** What finishes this step. */
  advanceOn: TourTrigger;
  /** Later beats inside this step (see TourBeat). */
  beats?: TourBeat[];
  /**
   * The small "how you got here" label shown as the step opens, e.g. "You clicked New card".
   * A function can use what the visitor typed.
   */
  arrivedVia?: string | ((data: TourData) => string);
};

/** A person in the example contact list. */
export type TourContact = { id: string; name: string; email: string };

/** A guest's reply, as the tour shows it. Same words as the real app's badges. */
export type TourReply = "coming" | "declined" | "maybe" | "pending";

/**
 * Everything the visitor types, carried from screen to screen.
 * Later tours can add optional fields here.
 */
export type TourData = {
  email: string;
  design: string;
  title: string;
  place: string;
  /** yyyy-mm-dd */
  date: string;
  /** hh:mm, 24-hour */
  time: string;
  greeting: string;
  notes: string;
  contacts: TourContact[];
  /** Ids of the contacts the visitor checked, in list order. */
  guestIds: string[];
  /** The first guest's reply in the guest view. */
  reply: TourReply;
  replyNote: string;
};

export type TourDefinition = {
  /** URL slug: /tour/<slug>. */
  slug: string;
  title: string;
  /** One sentence for the /tour index and the page description. */
  summary: string;
  /** Rough length, e.g. "About 2 minutes". */
  length: string;
  /** A design id from lib/occasions.ts for the index card thumbnail. */
  art: string;
  /** Example values, built when the tour starts (so dates are always in the future). */
  initialData: (now: Date) => TourData;
  steps: TourStep[];
  /** Optional screen shown after the last step (e.g. the dashboard with the new card on it). */
  epilogue?: TourScreen;
};

/** The caption a step shows: its own caption, or the narration with the product name written normally. */
export function captionOf(step: Pick<TourStep, "caption" | "narration">): string {
  if (step.caption) return step.caption;
  // "Welcome to Yule R.S.V.P. Click..." -> "Welcome to YuleRSVP. Click..." (the last dot also ends the sentence).
  return step.narration.replace(/Yule R\.S\.V\.P\.(\s+(?=[A-Z])|$)?/g, (_m, end?: string) =>
    end !== undefined ? `YuleRSVP.${end}` : "YuleRSVP",
  );
}

/** Does this action satisfy this trigger? */
export function triggerMatches(trigger: TourTrigger | undefined, action: TourAction): boolean {
  if (!trigger) return false;
  if (trigger.on === "continue" || trigger.on === "auto") return false;
  if (trigger.on !== action.on) return false;
  if (trigger.on === "submit") return !trigger.target || trigger.target === action.target;
  return trigger.target === action.target;
}
