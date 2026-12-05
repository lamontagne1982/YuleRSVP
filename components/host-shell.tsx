import Link from "next/link";
import type { ReactNode } from "react";
import { signOut } from "@/app/dashboard/actions";

const NAV = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/cards", label: "Cards" },
  { href: "/contacts", label: "Contacts" },
];

/** Shared frame for signed-in host pages: nav, sign-out, and a page heading. */
export function HostShell({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#f7f1e3] text-[#1a3a2a]">
      <header className="bg-[#1a3a2a] text-[#f7f1e3]">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          <Link href="/dashboard" className="font-serif text-lg tracking-wide">
            YuleRSVP
          </Link>
          <nav className="flex flex-wrap items-center gap-1 text-sm">
            {NAV.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-md px-3 py-1.5 hover:bg-white/10"
              >
                {item.label}
              </Link>
            ))}
            <form action={signOut}>
              <button
                type="submit"
                className="rounded-md px-3 py-1.5 text-[#f7f1e3]/80 hover:bg-white/10 hover:text-[#f7f1e3]"
              >
                Sign out
              </button>
            </form>
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 py-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-serif text-3xl">{title}</h1>
            {subtitle && (
              <p className="mt-1 text-sm text-[#4a5748]">{subtitle}</p>
            )}
          </div>
          {actions && <div className="flex flex-wrap gap-3">{actions}</div>}
        </div>
        <div className="mt-6">{children}</div>
      </main>
    </div>
  );
}
