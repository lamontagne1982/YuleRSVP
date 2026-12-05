import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { AccountChip } from "@/components/account-chip";
import { signOut } from "@/app/dashboard/actions";
import { Logo } from "@/components/logo";
import { NavLinks } from "@/components/nav-links";

/** Frame for signed-in host pages: header with nav, page heading, footer. */
export function HostShell({
  title,
  eyebrow,
  subtitle,
  actions,
  children,
  bare = false,
}: {
  title: ReactNode;
  eyebrow?: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  /** Loading skeletons: no nav (keeps the static shell free of request data). */
  bare?: boolean;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-cream">
      <header className="sticky top-0 z-40 border-b border-white/10 bg-pine-950 text-cream shadow-[0_8px_24px_-16px_rgb(0_0_0/0.6)]">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3 sm:px-6">
          <Link href="/dashboard" aria-label="YuleRSVP dashboard" className="shrink-0">
            <Logo tone="light" />
          </Link>
          {!bare && (
            <>
              <div className="order-last -mx-1 w-full sm:order-none sm:mx-0 sm:w-auto">
                <NavLinks />
              </div>
              <div className="flex items-center gap-1">
                <Suspense fallback={<span className="h-9 w-24" />}>
                  <AccountChip />
                </Suspense>
                <form action={signOut}>
                  <button type="submit" className="btn btn-sm btn-ghost-light">
                    Sign out
                  </button>
                </form>
              </div>
            </>
          )}
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
            <h1 className="font-display text-3xl font-semibold tracking-tight text-pine sm:text-4xl">
              {title}
            </h1>
            {subtitle && (
              <div className="mt-2 text-base text-muted">{subtitle}</div>
            )}
          </div>
          {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
        </div>
        <div className="mt-8">{children}</div>
      </main>

      <footer className="border-t border-line/50 bg-cream-50">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-5 text-xs text-muted sm:px-6">
          <Logo size="sm" />
          <p>Private links for every guest. Invites go out only when you send them.</p>
        </div>
      </footer>
    </div>
  );
}
