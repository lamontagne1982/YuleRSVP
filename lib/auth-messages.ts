/** Supabase Auth errors and ?error= codes, in plain words. Never echoes raw provider text. */
export function authErrorMessage(error: { code?: string; message?: string; status?: number } | string | null | undefined): string {
  const code = typeof error === "string" ? error : (error?.code ?? "");
  const message = typeof error === "string" ? "" : (error?.message ?? "");
  const text = `${code} ${message}`.toLowerCase();

  if (text.includes("invalid_credentials") || text.includes("invalid login credentials")) {
    return "That email or username and password don't match. Try again, or reset your password.";
  }
  if (text.includes("email_not_confirmed") || text.includes("email not confirmed")) {
    return "Please confirm your email first. We can send the link again.";
  }
  if (text.includes("user_already_exists") || text.includes("already registered")) {
    return "There's already an account with this email. Sign in, or reset your password.";
  }
  if (text.includes("weak_password") || text.includes("password should") || text.includes("password is known")) {
    // v6.8 fix: Supabase also turns down passwords for missing character types or for
    // appearing in a known data leak; "at least 8 characters" was wrong for those.
    if (text.includes("known to be weak") || text.includes("easy to guess") || text.includes("pwned")) {
      return "That password has shown up in data leaks on other sites, so it isn't safe. Please choose a different one.";
    }
    if (text.includes("should contain") || text.includes("character of each")) {
      return "Please make your password stronger: mix lowercase and capital letters, numbers and a symbol.";
    }
    return "Please choose a stronger password (at least 8 characters).";
  }
  if (text.includes("same_password")) return "That's your current password. Choose a new one.";
  if (text.includes("rate_limit") || text.includes("over_email_send") || (typeof error !== "string" && error?.status === 429)) {
    return "Too many emails just now. Please wait a minute and try again.";
  }
  if (code === "link_invalid") return "That link isn't valid. Request a new one below.";
  if (code === "pkce_mismatch") {
    return "That link was opened in a different browser from the one you started in. If you were confirming your email, it may already be done: try signing in. Otherwise, request a new link.";
  }
  if (code === "auth_callback_failed") return "We couldn't finish signing you in. Please try again.";
  if (text.includes("otp_expired") || text.includes("link_expired") || text.includes("expired") || text.includes("invalid_token")) {
    return "That link has expired or was already used. Request a new one below.";
  }
  if (text.includes("code challenge") || text.includes("code verifier") || text.includes("pkce") || text.includes("bad_code_verifier")) {
    return "That link was opened in a different browser from the one you started in. If you were confirming your email, it may already be done: try signing in. Otherwise, request a new link.";
  }
  if (text.includes("email_address_invalid") || text.includes("invalid email")) return "Please enter a valid email address.";
  if (text.includes("signup_disabled")) return "New sign-ups are turned off right now.";
  if (text.includes("session") && text.includes("missing")) return "Your reset link has expired. Request a new one.";
  return "Something went wrong. Please try again.";
}
