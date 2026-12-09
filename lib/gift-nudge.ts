import { formatBudget } from "@/lib/gift";
import { longDay } from "@/lib/gift-v2";
import type { SimpleEmail } from "@/lib/messaging/gift-v2-messages";

/** v6.9 "friendly reminder" email to a player who hasn't marked "I've got my gift". Never a text. */
export function giftNudgeEmail(p: {
  name: string;
  hostFirst: string | null;
  title: string | null;
  partyDate: string;
  kind: "santa" | "grab";
  budget: number | string | null;
  currency: string | null;
}): SimpleEmail {
  const first = p.name.trim().split(/\s+/)[0] || "there";
  const host = p.hostFirst ?? "Your host";
  const party = p.title?.trim() || (p.hostFirst ? p.hostFirst + "'s party" : "the party");
  const limit = formatBudget(p.budget, p.currency ?? "USD");
  const when = longDay(p.partyDate);
  const what = p.kind === "santa" ? "your Secret Santa gift" : "a gift for the grab bag";
  return {
    subject: "A friendly reminder about " + what,
    preheader: party + " is " + when + ". Tap once when you have it.",
    eyebrow: p.kind === "santa" ? "Secret Santa" : "Grab bag",
    heading: "Hi " + first + ", just a friendly reminder",
    paragraphs: [
      host + " asked us to remind everyone who hasn't picked up " + what + " yet. " + party + " is " + when + "." + (limit ? " The limit is " + limit + "." : ""),
      p.kind === "santa"
        ? "Your invitation shows who you're shopping for, their wish list and a few gift ideas. When you have the gift, tap I've got my gift so we stop reminding you."
        : "Your invitation has a few gift ideas. When you have the gift, tap I've got my grab bag gift so we stop reminding you.",
    ],
    button: "Open my invitation",
    footer: "You're getting this because you're in the gift exchange for " + party + ".",
  };
}
