import { NextResponse } from "next/server";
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
  const { searchParams, origin } = new URL(request.url);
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
    return loginError(providerError);
  }

  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      return NextResponse.redirect(`${origin}${next}`);
    }
    return loginError(error.message || "auth_callback_failed");
  }

  return loginError("auth_callback_failed");
}
