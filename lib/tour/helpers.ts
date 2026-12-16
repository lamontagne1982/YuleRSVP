import type { Tally } from "@/lib/rsvp";
import type { TourContact, TourData, TourReply } from "@/lib/tour/types";

/** A Saturday at least a week away, as yyyy-mm-dd (local time). */
export function nextPartyDate(now: Date): string {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 7);
  while (d.getDay() !== 6) d.setDate(d.getDate() + 1);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

/** The visitor's own time zone (the real form fills this in the same way). */
export function browserZone(): string {
  try {
    return (
      Intl.DateTimeFormat().resolvedOptions().timeZone || "America/New_York"
    );
  } catch {
    return "America/New_York";
  }
}

/** The contacts on the card, in list order. */
export function chosenGuests(data: TourData): TourContact[] {
  return data.contacts.filter((c) => data.guestIds.includes(c.id));
}

/**
 * The guest whose side we watch. By email: Aunt Linda when she's invited, otherwise the
 * first guest. By group chat: the friend who taps the link (Uncle Joe), when invited.
 */
export function featuredGuest(data: TourData): TourContact | null {
  const guests = chosenGuests(data);
  // v6.11: the story follows Uncle Joe on both paths (email and the group chat).
  const want = data.friendId;
  return (
    guests.find((g) => g.id === want) ??
    guests.find((g) => g.id === "linda") ??
    guests[0] ??
    null
  );
}

/** "her" / "his" for the example contacts. */
export function pronoun(
  data: TourData,
  c: TourContact | null = featuredGuest(data),
): "her" | "his" {
  return ["joe", "chris", "sam"].includes(c?.id ?? "") ? "his" : "her";
}

/**
 * v6.19: the words for the guest the story follows, so every line says "he" for Uncle Joe, "she" for
 * Aunt Linda and "they" when we don't know. Verbs follow the pronoun: be ("is" or "are"), have, "doesn't"
 * or "don't", and v("tap") for "taps" or "tap".
 */
export type GuestPronouns = {
  he: string;
  He: string;
  him: string;
  his: string;
  His: string;
  hers: string;
  /** "he's", "she's", "they're" */
  hes: string;
  Hes: string;
  be: "is" | "are";
  have: "has" | "have";
  doesnt: "doesn't" | "don't";
  /** The verb after he/she/they: v("tap") is "taps" for he and she, "tap" for they. */
  v: (verb: string) => string;
};

const HE = new Set(["joe", "chris", "sam"]);
const SHE = new Set(["linda", "rose", "maya"]);

/** "he", "she" or "they", from the contact's id, or else from a title in the name (Uncle, Aunt, Grandma...). */
export function pronounKind(c: TourContact | null): "he" | "she" | "they" {
  if (!c) return "they";
  if (HE.has(c.id)) return "he";
  if (SHE.has(c.id)) return "she";
  const title = c.name.trim().split(/\s+/)[0].toLowerCase();
  if (/^(uncle|grandpa|granddad|papa|mr\.?|brother|dad)$/.test(title)) return "he";
  if (/^(aunt|auntie|grandma|nana|mama|mrs\.?|ms\.?|sister|mom)$/.test(title)) return "she";
  return "they";
}

export function pronounsFor(c: TourContact | null): GuestPronouns {
  const kind = pronounKind(c);
  const cap = (w: string) => w.charAt(0).toUpperCase() + w.slice(1);
  const set =
    kind === "he"
      ? { he: "he", him: "him", his: "his", hers: "his", hes: "he's" }
      : kind === "she"
        ? { he: "she", him: "her", his: "her", hers: "hers", hes: "she's" }
        : { he: "they", him: "them", his: "their", hers: "theirs", hes: "they're" };
  const plural = kind === "they";
  return {
    ...set,
    He: cap(set.he),
    His: cap(set.his),
    Hes: cap(set.hes),
    be: plural ? "are" : "is",
    have: plural ? "have" : "has",
    doesnt: plural ? "don't" : "doesn't",
    v: (verb: string) => (plural ? verb : /[^aeiou]y$/.test(verb) ? verb.slice(0, -1) + "ies" : verb.endsWith("s") || verb.endsWith("sh") || verb.endsWith("ch") || verb.endsWith("x") ? verb + "es" : verb + "s"),
  };
}

/** The pronouns for the guest whose side we watch. */
export function guestPronouns(data: TourData): GuestPronouns {
  return pronounsFor(featuredGuest(data));
}

/**
 * Who our guest shops for in the Secret Santa: someone joining online (so the mailing
 * address shows), never themselves. Maya when she's invited.
 */
export function giftRecipient(data: TourData): TourContact | null {
  const me = featuredGuest(data);
  const others = chosenGuests(data).filter((g) => g.id !== me?.id);
  return (
    others.find((g) => g.id === data.giftRecipientId) ??
    others.find((g) => g.id === "maya") ??
    others[0] ??
    // v6.24: with only one guest picked, the example person to shop for is still someone else.
    data.contacts.find((c) => c.id === (me?.id === "maya" ? "sam" : "maya")) ??
    null
  );
}

/**
 * Who's in the Secret Santa on the organizer's card page: our guest (once they join)
 * plus everyone with a pretend reply of Coming (in person or online).
 */
export function santaPlayers(data: TourData): TourContact[] {
  const me = featuredGuest(data);
  return guestReplies(data)
    .filter((r) =>
      r.contact.id === me?.id
        ? data.giftJoined
        : r.reply === "in_person" || r.reply === "virtual",
    )
    .map((r) => r.contact);
}

/** First name of a contact ("Aunt Linda" stays "Aunt Linda"; "Maya Chen" -> "Maya"). */
export function shortName(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (
    parts.length > 1 &&
    /^(grandma|grandpa|aunt|uncle|cousin|nana|papa)$/i.test(parts[0])
  )
    return name.trim();
  return parts[0] ?? name;
}

/** "Maya, Joe and Grandma Rose" */
export function listNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

export type TourGuestReply = {
  contact: TourContact;
  reply: TourReply;
  note: string;
  simulated: boolean;
};

/**
 * Who answered what on the card page. The featured guest's reply is the one the
 * visitor sent from the invitation; of the others, one can't make it and one joins
 * online (pretend replies, so every kind of answer shows up). Anyone else hasn't replied.
 */
export function guestReplies(data: TourData): TourGuestReply[] {
  const featured = featuredGuest(data);
  const recipient = data.secretSanta ? giftRecipient(data) : null;
  let other = 0;
  return chosenGuests(data).map((contact) => {
    if (contact.id !== featured?.id && contact.id === recipient?.id) {
      // The person our guest shops for is joining online (so their address shows).
      return {
        contact,
        reply: data.virtual ? "virtual" : "in_person",
        note: "",
        simulated: true,
      };
    }
    if (contact.id === featured?.id) {
      return {
        contact,
        reply: data.reply === "pending" ? "in_person" : data.reply,
        note: data.reply === "pending" ? "" : data.replyNote.trim(),
        simulated: false,
      };
    }
    other += 1;
    if (other === 1)
      return {
        contact,
        reply: "declined",
        note: "So sorry, we're away that week. Have a wonderful time!",
        simulated: true,
      };
    if (other === 2)
      return {
        contact,
        reply: "in_person",
        note: "Count us in!",
        simulated: true,
      };
    return { contact, reply: "pending", note: "", simulated: true };
  });
}

/** Counts in the same shape as lib/rsvp.ts tallies(), so the real RsvpBar and RsvpLegend can draw them. */
export function tallyOf(replies: TourReply[]): Tally {
  const t: Tally = {
    total: 0,
    accepted: 0,
    in_person: 0,
    virtual: 0,
    declined: 0,
    tentative: 0,
    pending: 0,
  };
  for (const r of replies) {
    t.total += 1;
    t[r] += 1;
    if (r === "in_person" || r === "virtual") t.accepted += 1;
  }
  return t;
}
