"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/login");
}

/** v6.12: the first-sign-in tour prompt was dismissed or the tour started. It never shows again. */
export async function dismissTourPrompt(): Promise<void> {
  const supabase = await createClient();
  await supabase.rpc("tour_prompt_done");
}
