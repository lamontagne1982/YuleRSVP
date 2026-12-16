import Link from "next/link";
import { Logo } from "@/components/logo";

export function SiteFooter() {
  return (
    <footer className="bg-pine-950 text-cream/70">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Link href="/" aria-label="YuleRSVP home" className="inline-flex min-h-11 items-center sm:min-h-0">
            <Logo tone="light" size="md" />
          </Link>
          <p className="mt-4 max-w-xs text-sm leading-relaxed">
            Holiday invitations with private reply links, a little magic, and
            every reply in one place.
          </p>
        </div>
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] text-gold-300 uppercase">
            Product
          </p>
          <ul className="mt-3 space-y-2 text-sm">
            <li>
              <a href="#how" className="inline-flex min-h-11 items-center hover:text-cream sm:min-h-0">
                How it works
              </a>
            </li>
            <li>
              <a href="#features" className="inline-flex min-h-11 items-center hover:text-cream sm:min-h-0">
                Features
              </a>
            </li>
            <li>
              <a href="#faq" className="inline-flex min-h-11 items-center hover:text-cream sm:min-h-0">
                FAQ
              </a>
            </li>
          </ul>
        </div>
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] text-gold-300 uppercase">
            Hosts
          </p>
          <ul className="mt-3 space-y-2 text-sm">
            <li>
              <Link href="/login?mode=signup" className="inline-flex min-h-11 items-center hover:text-cream sm:min-h-0">
                Create an account
              </Link>
            </li>
            <li>
              <Link href="/login" className="inline-flex min-h-11 items-center hover:text-cream sm:min-h-0">
                Sign in
              </Link>
            </li>
            <li>
              <Link href="/dashboard" className="inline-flex min-h-11 items-center hover:text-cream sm:min-h-0">
                Dashboard
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] text-gold-300 uppercase">Legal</p>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link href="/privacy" className="inline-flex min-h-11 items-center hover:text-cream sm:min-h-0">Privacy</Link></li>
            <li><Link href="/terms" className="inline-flex min-h-11 items-center hover:text-cream sm:min-h-0">Terms</Link></li>
            <li><Link href="/sms-terms" className="inline-flex min-h-11 items-center hover:text-cream sm:min-h-0">Text message terms</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <p className="mx-auto max-w-6xl px-4 py-5 text-xs text-cream/50 sm:px-6">
          Made for merry gatherings. Guests never need an account.
        </p>
      </div>
    </footer>
  );
}
