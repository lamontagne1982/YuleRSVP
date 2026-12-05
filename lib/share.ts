/** First whitespace-separated word of a name, for a greeting. */
export function firstName(fullName: string): string {
  return fullName.trim().split(/\s+/)[0] || "there";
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

export function mailtoHref(email: string, subject: string, body: string): string {
  const params = new URLSearchParams({ subject, body });
  return `mailto:${email}?${params.toString()}`;
}

/**
 * SMS link for iOS and macOS Messages: `sms:NUMBER&body=...`.
 * iOS/macOS use an ampersand, not the `?body=` form from RFC 5724 / Android.
 * Digits are kept, plus a leading "+" for international numbers.
 */
export function smsHref(phone: string, body: string): string {
  const number = phone.trim().replace(/[^\d+]/g, "");
  return `sms:${number}&body=${encodeURIComponent(body)}`;
}
