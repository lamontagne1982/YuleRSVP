/**
 * v6.16: the optional welcome line near the top of an invitation ("meet you where you are").
 * One pure function so the invitation, the host preview and the tests agree.
 */

export const WELCOME_MAX = 300;

/** What the host sees as the placeholder / starting wording on the card form. */
export const WELCOME_EXAMPLE = "Come in person if you can, or drop in by video or phone, even for a few minutes. We just want to see you.";

export type WelcomeInput = {
  /** The host's own words, or null for the standard wording. */
  text: string | null;
  /** This guest's invitation includes coming in person. */
  inPerson: boolean;
  /** This guest can join by video. */
  virtual: boolean;
  /** This guest has no grab bag and no Secret Santa (a Drop in, no pressure invitation). */
  noGifts: boolean;
  /** A phone dial-in is on for this party. */
  phone: boolean;
};

export function cleanWelcomeText(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const t = raw.replace(/[\u0000-\u0008\u000b-\u001f\u007f<>]/g, "").replace(/[ \t]+/g, " ").trim().slice(0, WELCOME_MAX);
  return t || null;
}

/** The sentence a guest sees, tailored to their type. */
export function welcomeLine(i: WelcomeInput): string {
  const how = i.phone ? "video or phone" : "video";
  const dropInType = !i.inPerson && i.noGifts;
  const custom = cleanWelcomeText(i.text);
  if (custom) return dropInType ? custom + " No gifts, no pressure, just say hi." : custom;
  if (i.inPerson && i.virtual) return `Come in person if you can. Can't make it? Drop in by ${how}, even for a few minutes. We just want to see you.`;
  if (i.inPerson) return "Come in person if you can. We just want to see you.";
  if (dropInType) return `Drop in by ${how}, even for a few minutes. No gifts, no pressure, just say hi. We just want to see you.`;
  return `Drop in by ${how}, even for a few minutes. We just want to see you.`;
}
