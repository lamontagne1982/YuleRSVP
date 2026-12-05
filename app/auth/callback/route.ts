import { NextResponse } from "next/server";
import { getSiteOrigin } from "@/lib/site";
import { createClient } from "@/lib/supabase/server";

const DEFAULT_NEXT = "/dashboard";

/**
 * Only same-site relative paths are allowed.
 * "//host" and "/\host" are protocol-relative / off-site redirects.
 */
function safeNextPath(value: string | null): string {
  if (value && /^\/(?![/\\])\S*$/.test(value)) {
    return value;
  }
  return DEFAULT_NEXT;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const origin = (await getSiteOrigin()) || new URL(request.url).origin;
  const code = searchParams.get("code");
  const next = safeNextPath(searchParams.get("next"));

  const loginError = (reason: string) => {
    const url = new URL("/login", origin);
    url.searchParams.set("error", reason);
    return NextResponse.redirect(url);
  };

  const providerError =
    searchParams.get("error_description") ?? searchParams.get("error");
  if (providerError && !code) {
    return loginError(/expired/i.test(providerError) ? "link_expired" : "link_invalid");
  }

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}${next}`);
    }
    // Opened in another browser/device than the one that asked for the email.
    // The email templates in supabase/email-templates use /auth/confirm, which avoids this.
    const pkce = /code challenge|code verifier|pkce|flow state/i.test(`${error.code ?? ""} ${error.message}`);
    return loginError(pkce ? "pkce_mismatch" : "link_expired");
  }

  return loginError("auth_callback_failed");
}
