import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { ActivityItem } from "@/lib/activity";
import type { BreakoutRoom } from "@/lib/breakouts";
import type { ContactGroup } from "@/lib/contact-groups";

/**
 * v6.7 card-page data. Every read is separate and forgiving: before migration
 * 010 the tables and functions are missing, and the page simply shows what it
 * showed in v6.6.
 */

export type GiftEvent = { kind: "drawn" | "sent" | "all_ready" | "added" | "removed" | "ask"; at: string; name?: string; count?: number; affected?: number; status?: string };

export async function loadGiftJoinRequests(supabase: SupabaseClient, cardId: string): Promise<{ id: string; name: string }[]> {
  const { data, error } = await supabase.rpc("gift_join_requests_for_host", { p_card_id: cardId });
  if (error || !Array.isArray(data)) return [];
  return (data as { id: string; name: string }[]).map((r) => ({ id: r.id, name: r.name || "A guest" }));
}

export async function loadGiftEvents(supabase: SupabaseClient, cardId: string): Promise<GiftEvent[]> {
  const { data, error } = await supabase.rpc("gift_activity_for_host", { p_card_id: cardId });
  if (error || !Array.isArray(data)) return [];
  return data as GiftEvent[];
}

/** Gift exchange events as Activity feed rows (never who drew whom). */
export function giftActivityItems(events: GiftEvent[], cardId: string, cardTitle: string | null, word: string): ActivityItem[] {
  return events.map((e, i) => {
    const text =
      e.kind === "drawn" ? `Names were drawn for the ${word}${e.count ? ` (${e.count} people)` : ""}` :
      e.kind === "sent" ? `Matches went out for the ${word}` :
      e.kind === "all_ready" ? "Everyone in the exchange has their gift ready" :
      e.kind === "added" ? `${e.name ?? "A guest"} was added to the ${word} late` :
      e.kind === "removed" ? `${e.name ?? "A guest"} was taken out of the ${word}` :
      `${e.name ?? "A guest"} asked to join the ${word}${e.status === "approved" ? " (approved)" : e.status === "dismissed" ? " (declined)" : ""}`;
    return { id: `g:${e.kind}:${i}:${e.at}`, at: e.at, kind: "gift", text, cardId, cardTitle };
  });
}

/** How many of the host's contact groups are households (for "Use them here"). */
export async function countHouseholdGroups(supabase: SupabaseClient): Promise<number> {
  const { count, error } = await supabase.from("contact_groups").select("id", { count: "exact", head: true }).eq("is_household", true);
  return error ? 0 : (count ?? 0);
}

/** The host's contact groups with member ids (Contacts page, Add guests quick chips). */
export async function loadContactGroups(supabase: SupabaseClient): Promise<{ groups: ContactGroup[]; ready: boolean }> {
  const { data, error } = await supabase
    .from("contact_groups")
    .select("id, name, default_joining, is_household, contact_group_members(contact_id)")
    .order("name");
  if (error) return { groups: [], ready: false };
  const rows = (data ?? []) as { id: string; name: string; default_joining: ContactGroup["defaultJoining"]; is_household: boolean; contact_group_members: { contact_id: string }[] | null }[];
  return {
    ready: true,
    groups: rows.map((g) => ({ id: g.id, name: g.name, defaultJoining: g.default_joining, isHousehold: g.is_household, memberIds: (g.contact_group_members ?? []).map((m) => m.contact_id) })),
  };
}

/** "Last party's guests": contacts on the host's most recent other card that has guests. */
export async function loadLastPartyGuests(supabase: SupabaseClient, exceptCardId?: string): Promise<{ title: string; contactIds: string[] } | null> {
  let q = supabase.from("cards").select("id, title, party_date, invitations(contact_id)").order("party_date", { ascending: false }).limit(8);
  if (exceptCardId) q = q.neq("id", exceptCardId);
  const { data, error } = await q;
  if (error || !data) return null;
  for (const c of data as { id: string; title: string; invitations: { contact_id: string }[] | null }[]) {
    const ids = [...new Set((c.invitations ?? []).map((i) => i.contact_id).filter(Boolean))];
    if (ids.length > 0) return { title: c.title, contactIds: ids };
  }
  return null;
}

/** Breakout rooms set up on a card (host; RLS owner only). */
export async function loadBreakouts(supabase: SupabaseClient, cardId: string): Promise<{ rooms: BreakoutRoom[]; ready: boolean }> {
  const { data, error } = await supabase
    .from("live_breakouts")
    .select("id, name, emoji, grown_up_recommended, only_invitations, is_open, sort_order")
    .eq("card_id", cardId)
    .order("sort_order")
    .order("created_at");
  if (error) return { rooms: [], ready: false };
  return {
    ready: true,
    rooms: ((data ?? []) as { id: string; name: string; emoji: string | null; grown_up_recommended: boolean; only_invitations: string[] | null; is_open: boolean }[]).map((r) => ({
      id: r.id,
      name: r.name,
      emoji: r.emoji,
      grownUp: r.grown_up_recommended,
      only: r.only_invitations,
      open: r.is_open,
    })),
  };
}

/** Did migration 010 run? (A cheap column read; an older database just says no.) */
export async function v67Ready(supabase: SupabaseClient): Promise<boolean> {
  const { error } = await supabase.from("cards").select("party_morning_email").limit(1);
  return !error;
}

/** Quick-add chips: contact groups plus "Last party's guests". */
export function quickGroupsFrom(groups: ContactGroup[], last: { title: string; contactIds: string[] } | null) {
  const chips = groups.map((g) => ({ id: g.id, name: g.name, memberIds: g.memberIds, defaultJoining: g.defaultJoining }));
  if (last && last.contactIds.length > 0) chips.push({ id: "last-party", name: "Last party's guests", memberIds: last.contactIds, defaultJoining: null });
  return chips;
}
