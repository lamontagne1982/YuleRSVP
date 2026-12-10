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

/** The guest whose side we watch: Aunt Linda when she's invited, otherwise the first guest. */
export function featuredGuest(data: TourData): TourContact | null {
  const guests = chosenGuests(data);
  return guests.find((g) => g.id === "linda") ?? guests[0] ?? null;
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
  let other = 0;
  return chosenGuests(data).map((contact) => {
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
    if (other === 2 && data.virtual)
      return { contact, reply: "virtual", note: "", simulated: true };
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
