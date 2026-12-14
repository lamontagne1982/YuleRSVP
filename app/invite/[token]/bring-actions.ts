"use server";

import { createClient } from "@/lib/supabase/server";

type Item = { id: string; label: string; mine: boolean; name: string | null };
type Res = { items?: Item[]; error?: string };

function itemsOf(data: unknown): Item[] {
  const d = data as { items?: Item[] } | null;
  return Array.isArray(d?.items) ? d!.items! : [];
}

export async function bringAdd(token: string, label: string): Promise<Res> {
  if (typeof token !== "string" || token.length < 16 || token.length > 64) return { error: "Invite not found." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("bring_item_add", { p_token: token, p_label: String(label ?? "").slice(0, 80) });
  if (error) return { error: error.message.includes("up to 5") ? "You can add up to 5 things." : "We couldn't add that. Please try again." };
  return { items: itemsOf(data) };
}

export async function bringRemove(token: string, itemId: string): Promise<Res> {
  if (typeof token !== "string" || token.length < 16 || token.length > 64) return { error: "Invite not found." };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("bring_item_remove", { p_token: token, p_item_id: itemId });
  if (error) return { error: "We couldn't remove that. Please try again." };
  return { items: itemsOf(data) };
}
