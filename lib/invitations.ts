import type { ServerClient } from "@/lib/auth";
import { isUuid } from "@/lib/validation";

/**
 * Invite contacts to a card. Skips contacts already invited. The database trigger
 * generates the private token; we only send card_id, contact_id and recipient_name
 * (copied from the contact so the envelope shows their name).
 */
export async function inviteContacts(
  supabase: ServerClient,
  cardId: string,
  contactIds: string[],
  /** Invite type for the new guests (null = the card's default type). */
  inviteTypeId: string | null = null,
): Promise<{ added: number; error: string | null }> {
  const ids = [...new Set(contactIds.filter(isUuid))];
  if (ids.length === 0) return { added: 0, error: null };

  const [contactsRes, existingRes] = await Promise.all([
    supabase.from("contacts").select("id, name").in("id", ids),
    supabase.from("invitations").select("contact_id").eq("card_id", cardId),
  ]);

  if (contactsRes.error || existingRes.error) {
    console.error("inviteContacts lookup", contactsRes.error ?? existingRes.error);
    return { added: 0, error: "Could not look up those contacts." };
  }

  const already = new Set(
    (existingRes.data ?? []).map((row: { contact_id: string }) => row.contact_id),
  );
  const rows = (contactsRes.data ?? [])
    .filter((contact: { id: string }) => !already.has(contact.id))
    .map((contact: { id: string; name: string }) => ({
      card_id: cardId,
      contact_id: contact.id,
      recipient_name: contact.name,
      ...(inviteTypeId && isUuid(inviteTypeId) ? { invite_type_id: inviteTypeId } : {}),
    }));

  if (rows.length === 0) return { added: 0, error: null };

  const { error } = await supabase.from("invitations").insert(rows);
  if (error) {
    console.error("inviteContacts insert", error);
    return {
      added: 0,
      error:
        error.code === "23505"
          ? "Some of those contacts were already invited."
          : "Could not add those guests. Please try again.",
    };
  }

  return { added: rows.length, error: null };
}
