import type { ServerClient } from "@/lib/auth";
import type { CardListRow, ContactListRow } from "@/lib/rsvp";

/** The host's cards, newest first, with each invitation's current status. RLS limits rows to the host. */
export async function listCardsWithTallies(supabase: ServerClient) {
  const { data, error } = await supabase
    .from("cards")
    .select("id, title, design, party_date, party_time, invitations(id, responses(status))")
    .order("created_at", { ascending: false })
    .returns<CardListRow[]>();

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
