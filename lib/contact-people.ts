/**
 * v6.15: the small rules behind the Contacts page, pure so they can be tested.
 * - new people typed inline while making a group,
 * - the words on the Delete confirm (who, which groups, which guest lists),
 * - the snapshot the Undo toast uses to put a deleted contact back.
 */
import { EMAIL_RE } from "@/lib/validation";

export type NewPerson = { name: string; email: string; phone: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Validates the "add someone new" rows from the New group form (same rules as the Add contact form). */
export function cleanNewPeople(
  names: string[],
  emails: string[],
  phones: string[],
): { people: NewPerson[]; error: string | null } {
  const people: NewPerson[] = [];
  for (let i = 0; i < names.length; i++) {
    const name = (names[i] ?? "").trim();
    const email = (emails[i] ?? "").trim();
    const phone = (phones[i] ?? "").trim();
    if (!name && !email && !phone) continue;
    if (!name) return { people: [], error: "Please enter a name for each new person." };
    if (name.includes("@")) return { people: [], error: "Use the person's name, like “Aunt Mabel”. Their email goes in the Email box." };
    if (name.length > 120) return { people: [], error: "That name is too long." };
    if (phone.length > 40) return { people: [], error: "That phone number is too long." };
    if (email && !EMAIL_RE.test(email)) return { people: [], error: `The email for ${name} doesn't look right.` };
    people.push({ name, email, phone });
  }
  if (people.length > 30) return { people: [], error: "Add up to 30 new people at a time." };
  return { people, error: null };
}

/** "Family", "Family and Work", "Family, Work and Friends". */
export function listNames(names: string[]): string {
  if (names.length <= 1) return names.join("");
  return names.slice(0, -1).join(", ") + " and " + names[names.length - 1];
}

/**
 * What the Delete confirm says. A contact on a card's guest list can't be deleted (the database
 * refuses), so the confirm says so first and offers no Delete button.
 */
export function deleteConfirm(name: string, groupNames: string[], guestLists: string[]) {
  if (guestLists.length > 0) {
    const where = listNames(guestLists.slice(0, 3).map((t) => "“" + t + "”")) + (guestLists.length > 3 ? " and " + (guestLists.length - 3) + " more" : "");
    return {
      blocked: true,
      title: `${name} is on a guest list`,
      body: `${name} is invited to ${where}. Take them off that guest list first, then you can delete them here. Nothing was changed.`,
    };
  }
  const groups = groupNames.length ? ` and from ${groupNames.length === 1 ? "the" : "all your"} ${listNames(groupNames)} group${groupNames.length === 1 ? "" : "s"}` : "";
  return {
    blocked: false,
    title: `Delete ${name}?`,
    body: `This removes ${name} from your contacts${groups}. No party's guest list changes. You'll have 10 seconds to undo.`,
  };
}

export const UNDO_SECONDS = 10;

export type DeletedContact = { id: string; name: string; email: string | null; phone: string | null; groupIds: string[] };

/** Checks a snapshot sent back by the Undo toast (never trust the browser). */
export function parseDeletedContact(value: unknown): DeletedContact | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  if (typeof v.id !== "string" || !UUID.test(v.id)) return null;
  if (typeof v.name !== "string" || !v.name.trim() || v.name.length > 120) return null;
  const email = typeof v.email === "string" && v.email ? v.email : null;
  if (email && !EMAIL_RE.test(email)) return null;
  const phone = typeof v.phone === "string" && v.phone ? v.phone.slice(0, 40) : null;
  const groupIds = Array.isArray(v.groupIds) ? v.groupIds.filter((g): g is string => typeof g === "string" && UUID.test(g)).slice(0, 30) : [];
  return { id: v.id, name: v.name.trim(), email, phone, groupIds };
}
