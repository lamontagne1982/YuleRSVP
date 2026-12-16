import Link from "next/link";
import { Icon } from "@/components/icons";
import { InviteMockup } from "@/components/invite-mockup";
import { Logo } from "@/components/logo";
import { Snowfall, Sparkles } from "@/components/snowfall";

/** Two-panel frame for sign-in, sign-up and password pages. */
/**
 * v6.17.1: a quiet "Not sure yet? Take a little tour" link to the public demos (/tour), so a visitor
 * who lands on sign-in can look around first. `tourLink={false}` hides it (the password page, where
 * the person is already signed in).
 */
function TourLink({ tone }: { tone: "dark" | "light" }) {
  return (
    <Link
      href="/tour"
      data-testid={tone === "dark" ? "login-tour-panel" : "login-tour-phone"}
      className={
        "inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold ring-1 ring-inset transition " +
        (tone === "dark"
          ? "text-cream/90 ring-cream/25 hover:bg-cream/10 hover:ring-cream/50"
          : "text-pine ring-line hover:bg-parchment")
      }
    >
      <span className={tone === "dark" ? "font-normal text-cream/60" : "font-normal text-muted"}>Not sure yet?</span>
      Take a little tour
      <Icon name="arrowRight" className="h-3.5 w-3.5" />
    </Link>
  );
}

export function AuthLayout({ children, footnote, tourLink = true }: { children: React.ReactNode; footnote?: React.ReactNode; tourLink?: boolean }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      <aside className="relative hidden overflow-hidden bg-pine-950 text-cream lg:flex lg:flex-col">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(45,92,69,0.6),transparent_60%),radial-gradient(ellipse_at_bottom,rgba(122,31,31,0.35),transparent_55%)]" />
        <Snowfall count={34} />
        <Sparkles />
        <div className="relative flex flex-1 flex-col px-12 py-10 xl:px-16">
          <Link href="/" aria-label="YuleRSVP home">
            <Logo tone="light" size="lg" />
          </Link>
          <div className="my-auto py-10">
            <h2 className="max-w-md font-display text-4xl leading-tight font-semibold tracking-tight xl:text-5xl">
              Bring the whole family together, near and far.
            </h2>
            <ul className="mt-6 space-y-3 text-cream/75">
              {[
                "A private reply link for every guest",
                "Come in person, or drop in by video from far away",
                "Every reply and note in one place",
              ].map((item) => (
                <li key={item} className="flex items-center gap-3">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-gold/20 text-gold-300">
                    <Icon name="check" className="h-3.5 w-3.5" strokeWidth={2.6} />
                  </span>
                  {item}
                </li>
              ))}
            </ul>
            {tourLink && (
              <div className="mt-8">
                <TourLink tone="dark" />
              </div>
            )}
            <div className="mt-12 max-w-[17rem] [@media(max-height:820px)]:hidden">
              <InviteMockup />
            </div>
          </div>
        </div>
      </aside>

      <main className="relative flex flex-col items-center justify-center bg-cream px-4 py-12 sm:px-8">
        <div className="mb-8 lg:hidden">
          <Link href="/" aria-label="YuleRSVP home">
            <Logo size="lg" />
          </Link>
        </div>
        {children}
        <p className="mt-8 text-center text-xs text-muted">
          {footnote ?? "Guests never need an account. This sign-in is for hosts only."}
        </p>
        {tourLink && (
          <div className="mt-4 lg:hidden">
            <TourLink tone="light" />
          </div>
        )}
      </main>
    </div>
  );
}
