import { isSchemaOutdated } from "@/lib/db-error";
import type { ServerClient } from "@/lib/auth";
import type { CardListRow, ContactListRow } from "@/lib/rsvp";

/** The host's cards, newest first, with each invitation's current status. RLS limits rows to the host. */
export async function listCardsWithTallies(supabase: ServerClient) {
  const query = (fields: string) =>
    supabase.from("cards").select(fields).order("created_at", { ascending: false }).returns<CardListRow[]>();
  let { data, error } = await query(
    "id, title, design, party_date, party_time, live_room_enabled, invitations(id, responses(status, attend_mode))",
  );
  // Database not updated yet (migration 003): fall back to the older columns.
  if (isSchemaOutdated(error)) {
    ({ data, error } = await query("id, title, design, party_date, party_time, invitations(id, responses(status))"));
  }

  return { cards: data ?? [], error };
}

export async function listContacts(supabase: ServerClient) {
  const { data, error } = await supabase
    .from("contacts")
    .select("id, name, phone, email, created_at")
    .order("name", { ascending: true })
    .returns<ContactListRow[]>();

  return { contacts: data ?? [], error };
}
