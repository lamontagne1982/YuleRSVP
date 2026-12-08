import { addDays, daysBetween, giftName } from "@/lib/gift-v2";

/**
 * The card page's "Next step" bar (spec 0.5): one sentence and one button for
 * the single thing the host should do next. Pure, so it is easy to test.
 */
export type NextStepInput = {
  cardId: string;
  today: string;
  partyDate: string;
  category: string | null | undefined;
  hasRoom: boolean;
  guests: number;
  replied: number;
  /** Guests with an email address who were never emailed (and haven't unsubscribed). */
  unsentWithEmail: number;
  /** Guests never emailed at all (no email on file either). */
  neverInvited: number;
  hostNameMissing: boolean;
  gift: {
    on: boolean;
    v2: boolean;
    joinBy: string | null;
    drawn: boolean;
    locked: boolean;
    note: "short" | "households" | null;
  };
};

export type NextStep = { tag?: string; text: string; button: string; href: string };

export function nextStep(i: NextStepInput): NextStep {
  const g = giftName(i.category);
  if (i.today > i.partyDate) {
    return { tag: "After the party", text: "Thank you for hosting. Replies and anything shared stay here for you.", button: "See your guests", href: "#guests" };
  }
  if (i.today === i.partyDate) {
    return i.hasRoom
      ? { tag: "Party day", text: "Open the room so online guests can say hello.", button: "Open the room", href: `/cards/${i.cardId}/live` }
      : { tag: "Party day", text: "Today's the day! Your party-day plan is ready.", button: "See the plan", href: "#plan" };
  }
  if (i.guests === 0) {
    return { text: "Add the people you want to invite.", button: "Add guests", href: "#add-guests" };
  }
  if (i.hostNameMissing) {
    return { text: "Add your name so guests know who's inviting them.", button: "Add your name", href: "#your-name" };
  }
  if (i.gift.on && i.gift.v2 && i.gift.drawn && !i.gift.locked) {
    return { tag: "Gift exchange", text: "Names are drawn. Send them when you're ready.", button: "Send matches", href: "#gift" };
  }
  if (i.gift.on && i.gift.v2 && i.gift.note && !i.gift.drawn) {
    return {
      tag: "Gift exchange",
      text: i.gift.note === "short" ? `The ${g} needs at least 3 people before names can be drawn.` : `Your households make a ${g} draw impossible. Change a group to draw names.`,
      button: "Fix it",
      href: "#gift",
    };
  }
  if (i.unsentWithEmail > 0 && i.unsentWithEmail === i.neverInvited && i.replied === 0) {
    return { text: "Send your invitations. Nothing goes out until you press the button.", button: "Send invites", href: "#guests" };
  }
  if (i.hasRoom && addDays(i.today, 1) === i.partyDate) {
    return { tag: "Tomorrow", text: "Tomorrow! Test your camera and microphone.", button: "Test now", href: `/check?from=${encodeURIComponent(`/cards/${i.cardId}`)}` };
  }
  if (i.gift.on && i.gift.v2 && i.gift.joinBy && !i.gift.drawn && i.today <= i.gift.joinBy) {
    const left = daysBetween(i.today, i.gift.joinBy);
    if (left <= 7) {
      return {
        tag: "Gift exchange",
        text: left === 0 ? `Today is the last day to join the ${g}.` : `${left} ${left === 1 ? "day" : "days"} left to join the ${g}.`,
        button: "Remind guests",
        href: "#gift",
      };
    }
  }
  if (i.unsentWithEmail > 0) {
    return { text: `${i.unsentWithEmail} ${i.unsentWithEmail === 1 ? "guest hasn't" : "guests haven't"} been sent an invitation yet.`, button: "Send invites", href: "#guests" };
  }
  if (i.replied < i.guests) {
    return { text: `${i.replied} of ${i.guests} have replied. Remind the others?`, button: "Send a reminder", href: "#guests" };
  }
  return { text: "Everyone has replied. You're all set.", button: "See replies", href: "#guests" };
}
