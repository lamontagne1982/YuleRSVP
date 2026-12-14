import Link from "next/link";
import { Suspense } from "react";
import { Logo } from "@/components/logo";
import { SiteMenu } from "@/components/site-menu";
import { createClient } from "@/lib/supabase/server";

function GuestActions() {
  return (
    <>
      <Link href="/tour" className="btn btn-sm btn-ghost-light hidden sm:inline-flex" data-testid="nav-tour">
        Take the tour
      </Link>
      <Link href="/login" className="btn btn-sm btn-ghost-light hidden sm:inline-flex" data-testid="nav-signin">
        Sign in
      </Link>
      <Link href="/login?mode=signup" className="btn btn-sm btn-gold shadow-[0_0_0_3px_rgba(227,201,118,0.35)]" data-testid="nav-get-started">
        Get started free
      </Link>
      <SiteMenu />
    </>
  );
}

async function AuthActions() {
  let signedIn = false;
  try {
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    signedIn = Boolean(data?.claims?.sub);
  } catch {
    signedIn = false;
  }
  if (!signedIn) return <GuestActions />;
  return (
    <Link href="/dashboard" className="btn btn-sm btn-gold">
      Open dashboard
    </Link>
  );
}

/** Marketing header for the landing page. */
export function SiteHeader() {
  return (
    <header className="absolute inset-x-0 top-0 z-40">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-5 sm:px-6">
        <Link href="/" aria-label="YuleRSVP home">
          <Logo tone="light" size="md" />
        </Link>
        <nav aria-label="Sections" className="hidden items-center gap-1 text-sm md:flex">
          <a href="#how" className="btn btn-sm btn-ghost-light">
            How it works
          </a>
          <a href="#features" className="btn btn-sm btn-ghost-light">
            Features
          </a>
          <a href="#faq" className="btn btn-sm btn-ghost-light">
            FAQ
          </a>
        </nav>
        <div className="flex items-center gap-2">
          <Suspense fallback={<GuestActions />}>
            <AuthActions />
          </Suspense>
        </div>
      </div>
    </header>
  );
}
