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
  return `Hi ${firstName(opts.recipientName)}! You're invited to ${opts.cardTitle} on ${opts.when}. Please RSVP here: ${opts.url}`;
}

export function inviteShareSubject(cardTitle: string): string {
  return `You're invited to ${cardTitle}`;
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

export function mailtoHref(email: string, subject: string, body: string): string {
  return `mailto:${email.trim()}?subject=${encodeLinkText(subject)}&body=${encodeLinkText(body)}`;
}

/**
 * SMS link for iOS and macOS Messages: `sms:NUMBER&body=...`.
 * iOS/macOS use an ampersand, not the `?body=` form from RFC 5724 / Android.
 * Digits are kept, plus a leading "+" for international numbers.
 */
export function smsHref(phone: string, body: string): string {
  const number = phone.trim().replace(/[^\d+]/g, "");
  return `sms:${number}&body=${encodeLinkText(body)}`;
}
