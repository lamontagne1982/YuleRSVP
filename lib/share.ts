import { inSentence } from "@/lib/grammar";

/** First whitespace-separated word of a name, for a greeting. */
const FAMILY_TITLES = new Set([
  "aunt", "auntie", "uncle", "cousin", "grandma", "grandpa", "granny", "nana", "papa",
  "mr", "mr.", "mrs", "mrs.", "ms", "ms.", "dr", "dr.",
]);

/** Friendly greeting name: "Aunt Mabel Henderson" → "Aunt Mabel", "Sam Whitaker" → "Sam", "The Okafors" → "The Okafors". */
export function firstName(fullName: string): string {
  const words = fullName.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "there";
  const lead = words[0].toLowerCase();
  if (lead === "the") return words.join(" ");
  if (FAMILY_TITLES.has(lead) && words.length > 1) return `${words[0]} ${words[1]}`;
  return words[0];
}

/** Prefilled Email / Text body for a guest's private invite link. */
export function inviteShareBody(opts: {
  recipientName: string;
  cardTitle: string;
  when: string;
  url: string;
}): string {
  return `Hi ${firstName(opts.recipientName)}! You're invited to ${inSentence(opts.cardTitle)} on ${opts.when}. Please RSVP here: ${opts.url}`;
}

/**
 * Percent-encode for mailto:/sms: links. Spaces become %20 (never "+":
 * mail apps show a literal "+" because mailto is not form-encoded).
 * Also encodes ' ( ) * ! which encodeURIComponent leaves alone.
 */
export function encodeLinkText(value: string): string {
  return encodeURIComponent(value).replace(
    /[!'()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );
}

/**
 * SMS link that opens Messages with the note filled in, on iPhone, iPad, Mac and
 * Android: `sms:+15551234567?&body=...`.
 * v6.8 fix: the old `sms:NUMBER&body=` form only worked on Apple devices; on
 * Android the "&body=…" became part of the phone number. "?&body=" works on both.
 * US/Canada numbers saved as "(555) 123-4567" become +15551234567.
 */
export function smsHref(phone: string, body: string): string {
  const trimmed = phone.trim();
  const digits = trimmed.replace(/\D/g, "");
  const number = trimmed.startsWith("+")
    ? `+${digits}`
    : digits.length === 10
      ? `+1${digits}`
      : digits.length === 11 && digits.startsWith("1")
        ? `+${digits}`
        : digits;
  return `sms:${number}?&body=${encodeLinkText(body)}`;
}
