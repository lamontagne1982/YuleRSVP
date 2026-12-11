import Link from "next/link";
import { Logo } from "@/components/logo";

export function SiteFooter() {
  return (
    <footer className="bg-pine-950 text-cream/70">
      <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr_1fr]">
        <div>
          <Link href="/" aria-label="YuleRSVP home" className="inline-block">
            <Logo tone="light" size="md" />
          </Link>
          <p className="mt-4 max-w-xs text-sm leading-relaxed">
            Holiday invitations with private RSVP links, a little magic, and
            every reply in one place.
          </p>
        </div>
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] text-gold-300 uppercase">
            Product
          </p>
          <ul className="mt-3 space-y-2 text-sm">
            <li>
              <a href="#how" className="hover:text-cream">
                How it works
              </a>
            </li>
            <li>
              <a href="#features" className="hover:text-cream">
                Features
              </a>
            </li>
            <li>
              <a href="#faq" className="hover:text-cream">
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
              <Link href="/login?mode=signup" className="hover:text-cream">
                Create an account
              </Link>
            </li>
            <li>
              <Link href="/login" className="hover:text-cream">
                Sign in
              </Link>
            </li>
            <li>
              <Link href="/dashboard" className="hover:text-cream">
                Dashboard
              </Link>
            </li>
          </ul>
        </div>
        <div>
          <p className="text-xs font-semibold tracking-[0.2em] text-gold-300 uppercase">Legal</p>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link href="/privacy" className="hover:text-cream">Privacy</Link></li>
            <li><Link href="/terms" className="hover:text-cream">Terms</Link></li>
            <li><Link href="/sms-terms" className="hover:text-cream">SMS terms</Link></li>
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
