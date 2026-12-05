import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";

/** Header link to Account settings: "@username" (or the display name). */
export async function AccountChip() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return null;
  const { data } = await supabase.from("profiles").select("*").maybeSingle<Profile>();
  const email = typeof claims.claims.email === "string" ? claims.claims.email : "";
  const label = data?.username ? `@${data.username}` : data?.display_name || email.split("@")[0] || "Account";
  const initial = (data?.display_name || data?.username || email || "?").trim().charAt(0).toUpperCase();
  return (
    <Link
      href="/account"
      className="flex items-center gap-2 rounded-full py-1 pr-3 pl-1 text-sm font-medium text-cream/85 transition hover:bg-white/10 hover:text-cream"
      title="Account settings"
    >
      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gold/20 text-xs font-semibold text-gold-300">
        {initial}
      </span>
      <span className="max-w-[9rem] truncate">{label}</span>
    </Link>
  );
}
