import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { resolveHostName } from "@/lib/host-name";
import type { Profile } from "@/lib/types";

/** Header link to Account settings: the host's first name (v6.5: never a @handle or email). */
export async function AccountChip() {
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return null;
  const { data } = await supabase.from("profiles").select("*").maybeSingle<Profile>();
  const email = typeof claims.claims.email === "string" ? claims.claims.email : "";
  const host = resolveHostName({ firstName: data?.first_name, lastName: data?.last_name, displayName: data?.display_name, username: data?.username, email });
  const label = host.neutral ? "Account" : host.first;
  const initial = host.neutral ? "" : host.first.charAt(0).toUpperCase();
  return (
    <Link
      href="/account"
      className="flex items-center gap-2 rounded-full py-1 pr-3 pl-1 text-sm font-medium text-cream/85 transition hover:bg-white/10 hover:text-cream"
      title="Account settings"
    >
      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-gold/20 text-xs font-semibold text-gold-300">
        {initial || <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></svg>}
      </span>
      <span className="max-w-[9rem] truncate">{label}</span>
    </Link>
  );
}
