import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { Logo } from "@/components/logo";
import { Snowfall } from "@/components/snowfall";
import { DemoScene } from "@/lib/tour/og-art";
import { DEMOS, demoMinutes, previewOrigin } from "@/lib/tour/public-demos";

/**
 * v6.17: /tour, the public gallery of walkthroughs. No sign-in, no database: every card is
 * data from lib/tour/public-demos.ts. Each card opens its own shareable address.
 */
const OG_TITLE = "Take a little tour · YuleRSVP";
const OG_DESCRIPTION = "Tap along through a whole YuleRSVP party, or just the part you\u2019re curious about. Nothing is real and nothing gets sent.";

export const metadata: Metadata = {
  metadataBase: new URL(previewOrigin()),
  title: "Take a little tour",
  description: OG_DESCRIPTION,
  alternates: { canonical: "/tour" },
  openGraph: { title: OG_TITLE, description: OG_DESCRIPTION, siteName: "YuleRSVP", type: "website", url: "/tour", locale: "en_US" },
  twitter: { card: "summary_large_image", title: OG_TITLE, description: OG_DESCRIPTION },
};

const TINTS = ["#1f4a37", "#3a2a2a", "#27415a", "#4a3a1c", "#2d4a3a"];

export default function ToursPage() {
  const full = DEMOS.find((d) => d.slug === "full");
  const rest = DEMOS.filter((d) => d.slug !== "full");
  return (
    <div className="relative min-h-screen overflow-hidden bg-pine-950 text-cream">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(45,92,69,0.55),transparent_60%),radial-gradient(ellipse_at_bottom_right,rgba(122,31,31,0.3),transparent_55%)]" />
      <Snowfall count={30} />
      <header className="relative mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-5 sm:px-6">
        <Link href="/" aria-label="YuleRSVP home">
          <Logo tone="light" size="md" />
        </Link>
        <Link href="/login?mode=signup" className="btn btn-sm btn-gold">
          Make your free card
        </Link>
      </header>
      <main className="relative mx-auto max-w-6xl px-4 pt-8 pb-20 sm:px-6 sm:pt-14">
        <p className="eyebrow text-gold-300">Little walkthroughs</p>
        <h1 className="mt-3 max-w-2xl font-display text-4xl leading-[1.08] font-semibold tracking-tight sm:text-6xl">
          Take a little <span className="text-gold-300 italic">tour.</span>
        </h1>
        <p className="mt-4 max-w-xl text-lg leading-relaxed text-cream/75">
          Tap along through a whole YuleRSVP party, or just the part you&apos;re curious about. Nothing here is real, and nothing gets sent. No sign-in
          needed.
        </p>

        {full && (
          <Link
            href={"/tour/" + full.slug}
            className="group mt-10 grid overflow-hidden rounded-3xl bg-cream text-pine shadow-lift ring-1 ring-gold/40 transition hover:-translate-y-0.5 sm:grid-cols-[minmax(0,2fr)_3fr]"
            data-testid="demo-card"
            data-demo={full.slug}
          >
            <div className="flex items-center justify-center bg-pine px-6 py-6">
              <DemoScene art={full.art} size={220} />
            </div>
            <div className="flex flex-col justify-center gap-2 p-6 sm:p-9">
              <span className="text-xs font-semibold tracking-[0.18em] text-berry uppercase">The whole thing · {demoMinutes(full)}</span>
              <span className="font-display text-3xl leading-tight font-semibold sm:text-4xl">{full.title}</span>
              <span className="text-base leading-relaxed text-muted sm:text-lg">{full.line}</span>
              <span className="mt-3 inline-flex items-center gap-2 text-sm font-semibold text-berry">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-pine text-gold-300">
                  <Icon name="play" className="h-4 w-4" />
                </span>
                Start the full tour
                <Icon name="arrowRight" className="h-4 w-4 transition group-hover:translate-x-0.5" />
              </span>
            </div>
          </Link>
        )}

        <section id="refreshers" className="mt-14 scroll-mt-6" data-testid="refreshers">
          <h2 className="font-display text-2xl font-semibold sm:text-3xl">Or just show me how to…</h2>
          <p className="mt-1 text-sm text-cream/65">Short ones, about a minute each. Each starts right where that part begins.</p>
          <ul className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {rest.map((d, i) => (
              <li key={d.slug}>
                <Link
                  href={"/tour/" + d.slug}
                  className="group flex h-full flex-col overflow-hidden rounded-2xl bg-cream text-pine shadow-lift ring-1 ring-gold/30 transition hover:-translate-y-0.5 hover:ring-gold/70"
                  data-testid="demo-card"
                  data-demo={d.slug}
                >
                  <span className="relative flex h-44 items-center justify-center overflow-hidden" style={{ background: TINTS[i % TINTS.length] }}>
                    <span className="absolute h-40 w-40 rounded-full bg-white/[0.07]" />
                    <DemoScene art={d.art} size={168} />
                    <span className="absolute top-3 right-3 rounded-full bg-black/35 px-2.5 py-1 text-xs font-semibold text-cream">{demoMinutes(d)}</span>
                  </span>
                  <span className="flex flex-1 flex-col p-5">
                    <span className="font-display text-xl leading-snug font-semibold">{d.title}</span>
                    <span className="mt-1.5 text-sm leading-relaxed text-muted">{d.line}</span>
                    <span className="mt-auto inline-flex items-center gap-1.5 pt-4 text-sm font-semibold text-berry">
                      Watch this one
                      <Icon name="arrowRight" className="h-4 w-4 transition group-hover:translate-x-0.5" />
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-16 rounded-3xl bg-white/[0.06] p-7 text-center ring-1 ring-white/10 sm:p-10">
          <h2 className="font-display text-2xl font-semibold sm:text-3xl">Ready to make a real one?</h2>
          <p className="mx-auto mt-2 max-w-md text-cream/70">It&apos;s free to host, and your guests never need an account.</p>
          <Link href="/login?mode=signup" className="btn btn-lg btn-gold mt-6" data-testid="gallery-free-card">
            Make your free card
            <Icon name="arrowRight" className="h-4 w-4" />
          </Link>
        </section>
      </main>
    </div>
  );
}
