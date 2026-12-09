"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { authErrorMessage } from "@/lib/auth-messages";
import { friendlyDbError, isSchemaOutdated } from "@/lib/db-error";
import { getSiteOrigin } from "@/lib/site";
import { cleanNamePart, hostNameProblem } from "@/lib/name-input";
import { normalizeUsername, usernameProblem } from "@/lib/username";

export type AccountResult = { ok: boolean; message: string };

/** Save first + last name. Falls back to display_name before migrations/008_v6.5.sql. */
async function writeName(supabase: Awaited<ReturnType<typeof requireUser>>["supabase"], userId: string, first: string, last: string, extra: Record<string, unknown> = {}) {
  const res = await supabase.from("profiles").update({ first_name: first, last_name: last || null, ...extra }).eq("id", userId);
  if (res.error && isSchemaOutdated(res.error)) {
    return supabase.from("profiles").update({ display_name: [first, last].filter(Boolean).join(" "), ...extra }).eq("id", userId);
  }
  return res;
}

export async function updateProfileAction(input: { firstName: string; lastName: string; username: string }): Promise<AccountResult> {
  const { supabase, userId } = await requireUser();
  const first = cleanNamePart(input.firstName);
  const last = cleanNamePart(input.lastName);
  const nameProblem = hostNameProblem(first, last);
  if (nameProblem) return { ok: false, message: nameProblem };
  const username = normalizeUsername(input.username);
  if (username) {
    const problem = usernameProblem(username);
    if (problem) return { ok: false, message: problem };
  }
  const { error } = await writeName(supabase, userId, first, last, { username: username || null });
  if (error) {
    if (isSchemaOutdated(error)) return { ok: false, message: "We couldn't save your profile yet. Please try again later." };
    if (error.code === "23505") return { ok: false, message: "That username is taken. Please pick another." };
    return { ok: false, message: friendlyDbError(error, "We couldn't save your profile. Please try again.") };
  }
  revalidatePath("/", "layout");
  return { ok: true, message: "Saved" };
}

/** The inline "What should guests call you?" prompt (dashboard, card page). */
export async function saveHostNameAction(input: { firstName: string; lastName: string }): Promise<AccountResult> {
  const { supabase, userId } = await requireUser();
  const first = cleanNamePart(input.firstName);
  const last = cleanNamePart(input.lastName);
  const problem = hostNameProblem(first, last);
  if (problem) return { ok: false, message: problem };
  const { error } = await writeName(supabase, userId, first, last);
  if (error) return { ok: false, message: friendlyDbError(error, "We couldn't save your name. Please try again.") };
  revalidatePath("/", "layout");
  return { ok: true, message: `Thanks, ${first}. Guests will see your name on invitations.` };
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

/** v6.6: "Later" on the name prompt. Stored on the profile (no cookie). */
export async function nameLaterAction(): Promise<void> {
  const { supabase, userId } = await requireUser();
  const { error } = await supabase.from("profiles").update({ name_prompt_later_at: new Date().toISOString() }).eq("id", userId);
  if (error) console.error("nameLaterAction", error);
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
    if (isSchemaOutdated(error)) return { ok: false, message: "Account deletion needs the site's latest database update (see the update notes)." };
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

/** v6.7: "Got it" on a tip card. Stored on the profile (no cookie); never shown again. */
export async function dismissTipAction(id: string): Promise<void> {
  const allowed = ["gift", "virtual", "guests", "contacts"];
  if (!allowed.includes(id)) return;
  const { supabase, userId } = await requireUser();
  const { data, error } = await supabase.from("profiles").select("tips_seen").eq("id", userId).maybeSingle();
  if (error || !data) return;
  const seen = new Set(((data as { tips_seen?: string[] | null }).tips_seen ?? []).filter((t) => allowed.includes(t)));
  if (seen.has(id)) return;
  seen.add(id);
  const { error: saveError } = await supabase.from("profiles").update({ tips_seen: [...seen] }).eq("id", userId);
  if (saveError) console.error("dismissTipAction", saveError);
}

/**
 * v6.8: the host's own Amazon Associates tracking ID ("yourname-20"). Empty clears it.
 * A pasted Amazon link that contains "tag=yourname-20" works too.
 */
export async function saveAmazonTagAction(raw: string): Promise<AccountResult & { tag?: string | null }> {
  const { supabase } = await requireUser();
  let value = typeof raw === "string" ? raw.trim() : "";
  const fromLink = /[?&]tag=([A-Za-z0-9-]{3,40})/.exec(value);
  if (fromLink) value = fromLink[1];
  if (value && !/^[A-Za-z0-9][A-Za-z0-9-]{1,38}[A-Za-z0-9]$/.test(value)) {
    return { ok: false, message: "That doesn't look like an Amazon tracking ID. It usually looks like yourname-20." };
  }
  const { data, error } = await supabase.rpc("host_shop_save", { p_amazon_tag: value || null });
  if (error) {
    if (isSchemaOutdated(error)) return { ok: false, message: "This needs the site's latest database update (UPDATE-6.8.md)." };
    return { ok: false, message: friendlyDbError(error, "We couldn't save that. Please try again.") };
  }
  revalidatePath("/account");
  revalidatePath("/cards", "layout");
  const tag = (data as { amazon_tag: string | null } | null)?.amazon_tag ?? null;
  return { ok: true, message: tag ? "Saved. Your Amazon gift links now use " + tag + "." : "Removed. Amazon gift links no longer carry a tracking ID.", tag };
}
