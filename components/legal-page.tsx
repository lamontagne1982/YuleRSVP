import Link from "next/link";
import { Logo } from "@/components/logo";

/** Shared layout for /privacy, /terms and /sms-terms. */
export function LegalPage({
  title,
  updated,
  children,
}: {
  title: string;
  updated: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-cream text-pine">
      <header className="border-b border-line/60 bg-white/60">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-5 py-4">
          <Link href="/" aria-label="YuleRSVP home">
            <Logo size="sm" />
          </Link>
          <nav aria-label="Legal" className="flex flex-wrap justify-end gap-x-4 text-sm text-muted [&>a]:inline-flex [&>a]:min-h-11 [&>a]:items-center">
            <Link href="/privacy" className="hover:text-berry">Privacy</Link>
            <Link href="/terms" className="hover:text-berry">Terms</Link>
            <Link href="/sms-terms" className="hover:text-berry">Text message terms</Link>
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-5 py-10">
        {/* LEGAL REVIEW: placeholder text written for review by counsel before relying on it. */}
        <p role="note" className="mb-6 rounded-xl bg-gold/20 px-4 py-3 text-xs text-pine">
          Draft for legal review. This page is a plain-language placeholder and may change.
        </p>
        <h1 className="font-display text-4xl font-semibold">{title}</h1>
        <p className="mt-2 text-sm text-muted">Last updated {updated}</p>
        <div className="legal mt-8 space-y-6 text-[15px] leading-relaxed">{children}</div>
      </main>
    </div>
  );
}

export function LegalSection({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 className="font-display text-xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}
