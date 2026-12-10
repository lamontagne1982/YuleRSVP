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

/**
 * v6.7: invite contacts, giving members of a contact group with a default way to
 * join (In person / Online / Either) that joining choice instead of `inviteTypeId`.
 * `rawDefaults` is the picker's JSON { contactId: "online" | ... }.
 */
export async function inviteWithGroupDefaults(
  supabase: ServerClient,
  cardId: string,
  contactIds: string[],
  inviteTypeId: string | null,
  rawDefaults: FormDataEntryValue | null,
): Promise<{ added: number; error: string | null }> {
  let defaults: Record<string, string> = {};
  if (typeof rawDefaults === "string" && rawDefaults.length < 20000) {
    try {
      const parsed = JSON.parse(rawDefaults) as unknown;
      if (parsed && typeof parsed === "object") defaults = parsed as Record<string, string>;
    } catch {
      defaults = {};
    }
  }
  const keys = new Set(Object.values(defaults).filter((k) => k === "in_person" || k === "online" || k === "either" || k === "drop_in"));
  let typeFor = new Map<string, string>();
  if (keys.size > 0) {
    const { data } = await supabase.from("invite_types").select("id, system_key").eq("card_id", cardId).not("system_key", "is", null);
    typeFor = new Map(((data ?? []) as { id: string; system_key: string }[]).map((t) => [t.system_key, t.id]));
  }
  const groups = new Map<string | null, string[]>();
  for (const id of contactIds) {
    const t = typeFor.get(defaults[id] ?? "") ?? inviteTypeId;
    groups.set(t, [...(groups.get(t) ?? []), id]);
  }
  let added = 0;
  for (const [t, ids] of groups) {
    const r = await inviteContacts(supabase, cardId, ids, t);
    if (r.error) return { added, error: r.error };
    added += r.added;
  }
  return { added, error: null };
}
