"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { PublicRsvpResult, RsvpChoice } from "@/lib/types";

const ALLOWED: readonly RsvpChoice[] = ["accepted", "declined", "tentative"];

export async function submitRsvp(
  token: string,
  status: RsvpChoice,
  note: string,
): Promise<{ data: PublicRsvpResult | null; error: string | null }> {
  if (!token || token.length < 16) {
    return { data: null, error: "Invite not found." };
  }
  if (!ALLOWED.includes(status)) {
    return { data: null, error: "Choose accept, decline, or tentative." };
  }

  const cleanedNote = note.trim();
  if (cleanedNote.length > 1000) {
    return { data: null, error: "Note is too long (1,000 characters max)." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("submit_public_rsvp", {
    p_token: token,
    p_status: status,
    p_note: cleanedNote.length ? cleanedNote : null,
  });

  if (error) {
    return { data: null, error: error.message };
  }

  revalidatePath(`/invite/${token}`);
  return { data: data as PublicRsvpResult, error: null };
}
