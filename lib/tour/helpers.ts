import type { TourContact, TourData, TourReply } from "@/lib/tour/types";

/** "jamie.lee@example.com" -> "Jamie". Falls back to "Your host" when there's nothing usable. */
export function hostFirstName(email: string): string {
  const local = email.trim().split("@")[0] ?? "";
  const word = local.split(/[._+\-\d]+/).find((w) => w.length > 1) ?? "";
  if (!word) return "Your host";
  return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
}

/** A Saturday at least a week away, as yyyy-mm-dd (local time). */
export function nextPartyDate(now: Date): string {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 7);
  while (d.getDay() !== 6) d.setDate(d.getDate() + 1);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${mm}-${dd}`;
}

/** The contacts the visitor checked, in list order. */
export function chosenGuests(data: TourData): TourContact[] {
  return data.contacts.filter((c) => data.guestIds.includes(c.id));
}

/** First name of a contact ("Grandma Rose" stays "Grandma Rose"; "Maya Chen" -> "Maya"). */
export function shortName(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length > 1 && /^(grandma|grandpa|aunt|uncle|cousin|nana|papa)$/i.test(parts[0])) return name.trim();
  return parts[0] ?? name;
}

/** "Maya, Joe and Grandma Rose" */
export function listNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? "";
  return `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;
}

export type TourGuestReply = { contact: TourContact; reply: TourReply; note: string; simulated: boolean };

/**
 * Who answered what on the card page. The first guest is the visitor's own reply
 * from the guest view; the next two are pretend replies arriving (a no and a maybe),
 * so every kind of answer shows up. Anyone else is still waiting.
 */
export function guestReplies(data: TourData): TourGuestReply[] {
  return chosenGuests(data).map((contact, i) => {
    if (i === 0) {
      return {
        contact,
        reply: data.reply === "pending" ? "coming" : data.reply,
        note: data.reply === "pending" ? "" : data.replyNote.trim(),
        simulated: false,
      };
    }
    if (i === 1) return { contact, reply: "declined", note: "So sorry, we're away that week. Have a wonderful time!", simulated: true };
    if (i === 2) return { contact, reply: "maybe", note: "Hoping to! I'll know by the weekend.", simulated: true };
    return { contact, reply: "pending", note: "", simulated: true };
  });
}
