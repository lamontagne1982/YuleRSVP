"use server";

import { revalidatePath } from "next/cache";
import { authErrorMessage } from "@/lib/auth-messages";
import { hashCohostToken, isCohostToken } from "@/lib/cohost-invite";
import { cleanNamePart, hostNameProblem } from "@/lib/name-input";
import { getSiteOrigin } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";
import { normalizeUsername, suggestUsername, usernameProblem } from "@/lib/username";

/**
 * v6.24: the co-host invite page. The email address always comes from the invitation on the server,
 * never from the form, so an account can only be made (or signed in) for the exact invited email.
 * Access to the party still needs that email to be confirmed (private.claim_cohost_invites).
 */
export type CohostResult = { ok: true; next?: string; kind?: "check_email" | "sent" } | { ok: false; error: string; code?: "exists" | "expired" };

type Preview = { ok: boolean; code?: string; email?: string; card_id?: string; has_account?: boolean };

async function preview(token: string): Promise<Preview | null> {
  if (!isCohostToken(token)) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("cohost_invite_preview", { p_token_hash: hashCohostToken(token) });
  if (error) return null;
  return data as Preview;
}

async function backHere(token: string) {
  const origin = await getSiteOrigin();
  return origin + "/auth/callback?next=" + encodeURIComponent("/cohost/" + token);
}

async function accept(token: string): Promise<string | null> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("cohost_invite_accept", { p_token_hash: hashCohostToken(token) });
  const r = data as { ok?: boolean; card_id?: string } | null;
  return r?.ok && r.card_id ? "/cards/" + r.card_id : null;
}

const MIN_PASSWORD = 8;

export async function cohostCreateAccount(token: string, firstName: string, lastName: string, password: string): Promise<CohostResult> {
  const p = await preview(token);
  if (!p?.ok || !p.email) return { ok: false, error: "This link isn't working. Ask your host to send it again." };
  if (p.code === "expired") return { ok: false, error: "This link has expired. Ask your host to send it again.", code: "expired" };
  if (p.has_account) return { ok: false, error: "There's already an account with this email. Sign in below.", code: "exists" };
  const first = cleanNamePart(firstName);
  const last = cleanNamePart(lastName);
  const nameProblem = hostNameProblem(first, last, { requireLast: false });
  if (nameProblem) return { ok: false, error: nameProblem };
  if (password.length < MIN_PASSWORD) return { ok: false, error: "Please choose a password of at least " + MIN_PASSWORD + " characters." };
  const supabase = await createClient();
  // A username is made for them (they can change it later in Account).
  let username = "";
  const base = (suggestUsername(first + " " + last) || "cohost").slice(0, 15).replace(/_+$/, "");
  for (let i = 0; i < 4 && !username; i++) {
    const tryName = normalizeUsername(base + "_" + Math.floor(1000 + Math.random() * 9000));
    if (usernameProblem(tryName)) continue;
    const { data, error } = await supabase.rpc("username_available", { p_username: tryName });
    if (error || data) username = tryName;
  }
  const display = last ? first + " " + last : first;
  const { data, error } = await supabase.auth.signUp({
    email: p.email,
    password,
    options: { emailRedirectTo: await backHere(token), data: { first_name: first, last_name: last, display_name: display, ...(username ? { username } : {}) } },
  });
  if (error) {
    const message = authErrorMessage(error);
    return { ok: false, error: message, code: /already an account/.test(message) ? "exists" : undefined };
  }
  if (data.user && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
    return { ok: false, error: "There's already an account with this email. Sign in below.", code: "exists" };
  }
  if (data.session) {
    revalidatePath("/", "layout");
    const next = await accept(token);
    return { ok: true, next: next ?? "/dashboard" };
  }
  return { ok: true, kind: "check_email" };
}

export async function cohostSignIn(token: string, password: string): Promise<CohostResult> {
  const p = await preview(token);
  if (!p?.ok || !p.email) return { ok: false, error: "This link isn't working. Ask your host to send it again." };
  if (!password) return { ok: false, error: "Enter your password." };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email: p.email, password });
  if (error) return { ok: false, error: authErrorMessage(error) };
  revalidatePath("/", "layout");
  const next = await accept(token);
  return { ok: true, next: next ?? "/dashboard" };
}

export async function cohostEmailLink(token: string): Promise<CohostResult> {
  const p = await preview(token);
  if (!p?.ok || !p.email) return { ok: false, error: "This link isn't working. Ask your host to send it again." };
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({ email: p.email, options: { emailRedirectTo: await backHere(token), shouldCreateUser: false } });
  if (error) return { ok: false, error: authErrorMessage(error) };
  return { ok: true, kind: "sent" };
}
