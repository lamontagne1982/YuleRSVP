import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type ServerClient = Awaited<ReturnType<typeof createClient>>;

/**
 * Verify the signed-in host with getClaims() (signature-checked), or send them to /login.
 * Use in host pages and server actions. `userId` is the auth.users id (JWT `sub`),
 * which is what contacts.owner_id and cards.owner_id must equal under RLS.
 */
export async function requireUser() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;

  if (!claims?.sub) {
    redirect("/login");
  }

  return {
    supabase,
    userId: claims.sub,
    email: typeof claims.email === "string" ? claims.email : null,
    /** Name typed at sign-up (auth metadata), a last-resort source for how guests see the host. */
    signupName: signupNameOf(claims.user_metadata),
  };
}

function signupNameOf(meta: unknown): string | null {
  if (!meta || typeof meta !== "object") return null;
  const m = meta as Record<string, unknown>;
  for (const key of ["display_name", "full_name", "name"]) {
    if (typeof m[key] === "string" && m[key].trim()) return m[key].trim();
  }
  return null;
}
