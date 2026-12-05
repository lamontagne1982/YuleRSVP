import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { getSiteOrigin } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";

const TYPES: EmailOtpType[] = ["signup", "email", "magiclink", "recovery", "invite", "email_change"];

function safeNextPath(value: string | null, fallback: string): string {
  return value && /^\/(?![/\\])\S*$/.test(value) ? value : fallback;
}

/**
 * Email links land here: /auth/confirm?token_hash=…&type=…&next=…
 * verifyOtp works in any browser or device (no PKCE code verifier needed), which is
 * what fixes "code challenge does not match previously saved code verifier".
 */
export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  // The browser-facing origin (Host / x-forwarded-host), so session cookies and the redirect match.
  const origin = (await getSiteOrigin()) || new URL(request.url).origin;
  const tokenHash = searchParams.get("token_hash");
  const rawType = searchParams.get("type");
  const type = TYPES.includes(rawType as EmailOtpType) ? (rawType as EmailOtpType) : null;

  const fallback =
    type === "recovery" ? "/account/password?from=reset" : type === "email_change" ? "/account?notice=email_changed" : "/dashboard?notice=welcome";
  const next = type === "recovery" ? "/account/password?from=reset" : safeNextPath(searchParams.get("next"), fallback);

  const fail = (reason: string) => {
    const url = new URL(type === "recovery" ? "/forgot-password" : "/login", origin);
    url.searchParams.set("error", reason);
    return NextResponse.redirect(url);
  };

  if (!tokenHash || !type) return fail("link_invalid");

  const supabase = await createClient();
  const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
  if (error) {
    return fail(error.code === "otp_expired" || /expired|invalid/i.test(error.message) ? "link_expired" : "link_invalid");
  }
  return NextResponse.redirect(new URL(next, origin));
}
