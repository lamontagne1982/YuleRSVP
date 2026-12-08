"use server";

import { revalidatePath } from "next/cache";
import { authErrorMessage } from "@/lib/auth-messages";
import { isSchemaOutdated } from "@/lib/db-error";
import { getSiteOrigin } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";
import { normalizeUsername, usernameProblem } from "@/lib/username";
import { cleanNamePart, hostNameProblem } from "@/lib/name-input";

export type AuthResult =
  | { ok: true; kind?: "signed_in" | "check_email" | "sent" }
  | { ok: false; error: string; code?: "unconfirmed" | "exists" | "username" | "name" };

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD = 8;

type Server = Awaited<ReturnType<typeof createClient>>;

/**
 * Email or username → email, on the server only. Usernames are resolved with
 * resolve_login_email, which requires the server secret (CRON_SECRET), so emails
 * never reach the browser.
 */
async function resolveEmail(supabase: Server, identifier: string): Promise<{ email: string | null; error?: string }> {
  const value = identifier.trim();
  // "@daniel" is a username; anything else with an @ is an email.
  if (value.includes("@") && !value.startsWith("@")) {
    return EMAIL_PATTERN.test(value) ? { email: value.toLowerCase() } : { email: null, error: "Please enter a valid email address." };
  }
  const username = normalizeUsername(value);
  if (!username) return { email: null, error: "Enter your email or username." };
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return { email: null, error: "Username sign-in isn't switched on for this site yet. Please use your email." };
  }
  const { data, error } = await supabase.rpc("resolve_login_email", { p_secret: secret, p_username: username });
  if (error) {
    if (isSchemaOutdated(error)) return { email: null, error: "Please use your email to sign in." };
    return { email: null, error: "Username sign-in isn't available right now. Please use your email." };
  }
  return { email: typeof data === "string" && data ? data : null };
}

async function confirmUrl(next: string) {
  const origin = await getSiteOrigin();
  // With the token-hash email templates this isn't used for the link itself, but
  // Supabase still checks it against the allowed redirect URLs.
  return `${origin}/auth/callback?next=${encodeURIComponent(next)}`;
}

function safeNext(next: unknown): string {
  return typeof next === "string" && /^\/(?![/\\])\S*$/.test(next) ? next : "/dashboard";
}

export async function signInAction(identifier: string, password: string): Promise<AuthResult> {
  if (!identifier.trim() || !password) return { ok: false, error: "Enter your email or username and your password." };
  const supabase = await createClient();
  const resolved = await resolveEmail(supabase, identifier);
  if (resolved.error) return { ok: false, error: resolved.error };
  if (!resolved.email) {
    return { ok: false, error: "That email or username and password don't match. Try again, or reset your password." };
  }
  const { error } = await supabase.auth.signInWithPassword({ email: resolved.email, password });
  if (error) {
    const message = authErrorMessage(error);
    const unconfirmed = /confirm your email/.test(message);
    return { ok: false, error: message, code: unconfirmed ? "unconfirmed" : undefined };
  }
  revalidatePath("/", "layout");
  return { ok: true, kind: "signed_in" };
}

export async function checkUsernameAction(username: string): Promise<{ available: boolean; message: string | null }> {
  const problem = usernameProblem(username);
  if (problem) return { available: false, message: problem };
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("username_available", { p_username: normalizeUsername(username) });
  if (error) return { available: true, message: null }; // older database: the trigger has the final say
  return data ? { available: true, message: null } : { available: false, message: "That username is taken. Please pick another." };
}

export async function signUpAction(input: {
  firstName: string;
  lastName: string;
  username: string;
  email: string;
  password: string;
}): Promise<AuthResult> {
  const first = cleanNamePart(input.firstName);
  const last = cleanNamePart(input.lastName);
  const nameProblem = hostNameProblem(first, last, { requireLast: true });
  if (nameProblem) return { ok: false, error: nameProblem, code: "name" };
  const email = input.email.trim().toLowerCase();
  const username = normalizeUsername(input.username);
  if (!EMAIL_PATTERN.test(email)) return { ok: false, error: "Please enter a valid email address." };
  if (input.password.length < MIN_PASSWORD) {
    return { ok: false, error: `Please choose a password of at least ${MIN_PASSWORD} characters.` };
  }
  const problem = usernameProblem(username);
  if (problem) return { ok: false, error: problem, code: "username" };

  const check = await checkUsernameAction(username);
  if (!check.available) return { ok: false, error: check.message ?? "That username is taken.", code: "username" };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password: input.password,
    options: {
      emailRedirectTo: await confirmUrl("/dashboard"),
      // Read by the profiles trigger (handle_new_user).
      data: { first_name: first, last_name: last, display_name: `${first} ${last}`, username },
    },
  });
  if (error) {
    const message = authErrorMessage(error);
    return { ok: false, error: message, code: /already an account/.test(message) ? "exists" : undefined };
  }
  // With "Confirm email" on, Supabase hides existing accounts by returning a user with no identities.
  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    return { ok: false, error: "There's already an account with this email. Sign in, or reset your password.", code: "exists" };
  }
  if (data.session) {
    revalidatePath("/", "layout");
    return { ok: true, kind: "signed_in" };
  }
  return { ok: true, kind: "check_email" };
}

export async function resendConfirmationAction(identifier: string): Promise<AuthResult> {
  const supabase = await createClient();
  const resolved = await resolveEmail(supabase, identifier);
  if (resolved.error) return { ok: false, error: resolved.error };
  if (resolved.email) {
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: resolved.email,
      options: { emailRedirectTo: await confirmUrl("/dashboard") },
    });
    if (error && /rate|429/i.test(`${error.code} ${error.status}`)) return { ok: false, error: authErrorMessage(error) };
  }
  // Same answer whether or not the account exists.
  return { ok: true, kind: "sent" };
}

export async function magicLinkAction(identifier: string, next?: string): Promise<AuthResult> {
  const supabase = await createClient();
  const resolved = await resolveEmail(supabase, identifier);
  if (resolved.error) return { ok: false, error: resolved.error };
  if (resolved.email) {
    const { error } = await supabase.auth.signInWithOtp({
      email: resolved.email,
      options: { emailRedirectTo: await confirmUrl(safeNext(next)), shouldCreateUser: false },
    });
    if (error && /rate|429/i.test(`${error.code} ${error.status}`)) return { ok: false, error: authErrorMessage(error) };
  }
  return { ok: true, kind: "sent" };
}

export async function requestPasswordResetAction(identifier: string): Promise<AuthResult> {
  if (!identifier.trim()) return { ok: false, error: "Enter your email or username." };
  const supabase = await createClient();
  const resolved = await resolveEmail(supabase, identifier);
  if (resolved.error) return { ok: false, error: resolved.error };
  if (resolved.email) {
    const { error } = await supabase.auth.resetPasswordForEmail(resolved.email, {
      redirectTo: await confirmUrl("/account/password?from=reset"),
    });
    if (error && /rate|429/i.test(`${error.code} ${error.status}`)) return { ok: false, error: authErrorMessage(error) };
  }
  return { ok: true, kind: "sent" };
}
