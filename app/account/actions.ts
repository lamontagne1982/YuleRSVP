"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { authErrorMessage } from "@/lib/auth-messages";
import { friendlyDbError, isSchemaOutdated } from "@/lib/db-error";
import { getSiteOrigin } from "@/lib/site";
import { normalizeUsername, usernameProblem } from "@/lib/username";

export type AccountResult = { ok: boolean; message: string };

export async function updateProfileAction(input: { displayName: string; username: string }): Promise<AccountResult> {
  const { supabase, userId } = await requireUser();
  const displayName = input.displayName.trim();
  if (displayName.length > 80) return { ok: false, message: "Your name is too long (80 characters max)." };
  const username = normalizeUsername(input.username);
  if (username) {
    const problem = usernameProblem(username);
    if (problem) return { ok: false, message: problem };
  }
  const { error } = await supabase
    .from("profiles")
    .update({ display_name: displayName || null, username: username || null })
    .eq("id", userId);
  if (error) {
    if (isSchemaOutdated(error)) return { ok: false, message: "Run migrations/003_v5.sql in Supabase to turn on usernames." };
    if (error.code === "23505") return { ok: false, message: "That username is taken. Please pick another." };
    return { ok: false, message: friendlyDbError(error, "We couldn't save your profile. Please try again.") };
  }
  revalidatePath("/", "layout");
  return { ok: true, message: "Saved" };
}

export async function chooseUsernameAction(username: string): Promise<AccountResult> {
  const { supabase, userId } = await requireUser();
  const problem = usernameProblem(username);
  if (problem) return { ok: false, message: problem };
  const { error } = await supabase.from("profiles").update({ username: normalizeUsername(username) }).eq("id", userId);
  if (error) {
    if (error.code === "23505") return { ok: false, message: "That username is taken. Please pick another." };
    return { ok: false, message: friendlyDbError(error, "We couldn't save that. Please try again.") };
  }
  revalidatePath("/", "layout");
  return { ok: true, message: `You're @${normalizeUsername(username)}` };
}

export async function dismissUsernamePromptAction(): Promise<void> {
  const { supabase, userId } = await requireUser();
  await supabase.from("profiles").update({ username_prompt_dismissed_at: new Date().toISOString() }).eq("id", userId);
  revalidatePath("/dashboard");
}

export async function changeEmailAction(email: string): Promise<AccountResult> {
  const { supabase } = await requireUser();
  const value = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return { ok: false, message: "Please enter a valid email address." };
  const origin = await getSiteOrigin();
  const { error } = await supabase.auth.updateUser(
    { email: value },
    { emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent("/account?notice=email_changed")}` },
  );
  if (error) return { ok: false, message: authErrorMessage(error) };
  return {
    ok: true,
    message: `Check ${value} for a confirmation link. Depending on your settings, your current address may get one too.`,
  };
}

export async function updatePasswordAction(password: string, confirm: string): Promise<AccountResult> {
  const { supabase } = await requireUser();
  if (password.length < 8) return { ok: false, message: "Please choose a password of at least 8 characters." };
  if (password !== confirm) return { ok: false, message: "The two passwords don't match." };
  const { error } = await supabase.auth.updateUser({ password });
  if (error) {
    if (/reauthentication/i.test(`${error.code} ${error.message}`)) {
      return {
        ok: false,
        message: "For security, sign out and use “Forgot password?” to set a new one (Secure password change is on).",
      };
    }
    return { ok: false, message: authErrorMessage(error) };
  }
  return { ok: true, message: "Your password was updated." };
}

/** Permanently deletes the host's cards, guests, contacts, profile and login (migration 004). */
export async function deleteAccountAction(confirmText: string): Promise<AccountResult> {
  if (confirmText.trim().toUpperCase() !== "DELETE") return { ok: false, message: "Type DELETE to confirm." };
  const { supabase } = await requireUser();
  const { data, error } = await supabase.rpc("delete_my_account");
  if (error) {
    if (isSchemaOutdated(error)) return { ok: false, message: "Run migrations/004_v6.sql in Supabase to turn on account deletion." };
    return { ok: false, message: friendlyDbError(error, "We couldn't delete your account. Please try again.") };
  }
  await supabase.auth.signOut();
  const r = data as { cards_deleted: number; login_deleted: boolean } | null;
  return {
    ok: true,
    message: r?.login_deleted === false
      ? "Your cards, guests and contacts were deleted. Your sign-in will be removed shortly."
      : "Your account was deleted.",
  };
}

/** First-run tour: mark done, or replay from Account. */
export async function setTutorialDoneAction(done: boolean): Promise<void> {
  const { supabase, userId } = await requireUser();
  await supabase.from("profiles").update({ tutorial_done_at: done ? new Date().toISOString() : null }).eq("id", userId);
  revalidatePath("/dashboard");
}
