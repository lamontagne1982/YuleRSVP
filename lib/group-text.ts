import { daysBetween } from "@/lib/gift-v2";

/** v6.12: the copy-and-paste message for the host's own group text (free, from their phone). */
export function groupTextReminder(opts: { title: string | null; partyDate: string | null; today: string; hostFirst: string | null; link: string; santaWord: string }): string {
  const days = opts.partyDate ? daysBetween(opts.today, opts.partyDate) : null;
  const when = days === null || days < 0 ? "" : days === 0 ? " is today" : days === 1 ? " is tomorrow" : ` is in ${days} days`;
  const party = opts.title?.trim() || "the party";
  return [
    `Friendly reminder: ${party}${when}! If you haven't picked up your ${opts.santaWord} gift yet, now's a good time.`,
    opts.link
      ? `Your invitation has your person's wish list and gift ideas, and you can tap "I bought the gift" when you're done: ${opts.link}`
      : `Your invitation (in the email I sent) has your person's wish list and gift ideas, and you can tap "I bought the gift" when you're done.`,
    opts.hostFirst ? `- ${opts.hostFirst}` : "",
  ].filter(Boolean).join("\n");
}
