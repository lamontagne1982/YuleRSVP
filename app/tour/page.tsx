import type { Metadata } from "next";
import Link from "next/link";
import { CardArt } from "@/components/card-art";
import { Icon } from "@/components/icons";
import { Logo } from "@/components/logo";
import { Snowfall } from "@/components/snowfall";
import { TOURS } from "@/lib/tour/tours";

export const metadata: Metadata = {
  title: "Guided tours",
  description: "Try YuleRSVP in your browser: make a card, send it, and see exactly what your guests see. Nothing is sent or saved.",
  alternates: { canonical: "/tour" },
};

/** /tour: every guided tour (from lib/tour/tours/index.ts). */
export default function ToursPage() {
  return (
    <div className="relative min-h-screen overflow-hidden bg-pine-950 text-cream">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(45,92,69,0.55),transparent_60%),radial-gradient(ellipse_at_bottom_right,rgba(122,31,31,0.3),transparent_55%)]" />
      <Snowfall count={30} />
      <header className="relative mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-5 sm:px-6">
        <Link href="/" aria-label="YuleRSVP home">
          <Logo tone="light" size="md" />
        </Link>
        <Link href="/login" className="btn btn-sm btn-gold">
          Start free
        </Link>
      </header>
      <main className="relative mx-auto max-w-5xl px-4 pt-10 pb-20 sm:px-6 sm:pt-16">
        <p className="eyebrow text-gold-300">Guided tours</p>
        <h1 className="mt-3 max-w-2xl font-display text-4xl leading-tight font-semibold tracking-tight sm:text-5xl">
          See it work before you send a thing.
        </h1>
        <p className="mt-4 max-w-xl text-lg leading-relaxed text-cream/75">
          Each tour walks you through the real steps, with your own details. You see what you do and what your guests see. Nothing is sent
          or saved.
        </p>
        <ul className="mt-10 grid gap-5 sm:grid-cols-2">
          {TOURS.map((t) => (
            <li key={t.slug}>
              <Link
                href={`/tour/${t.slug}`}
                className="group flex h-full gap-4 rounded-2xl bg-cream p-4 text-pine shadow-lift ring-1 ring-gold/30 transition hover:-translate-y-0.5 sm:p-5"
              >
                <CardArt design={t.art} className="h-20 w-20 shrink-0 rounded-xl ring-2 ring-white sm:h-24 sm:w-24" />
                <span className="flex min-w-0 flex-col">
                  <span className="text-xs font-semibold tracking-wide text-muted">{t.length}</span>
                  <span className="mt-0.5 font-display text-xl font-semibold">{t.title}</span>
                  <span className="mt-1 text-sm text-muted">{t.summary}</span>
                  <span className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-berry">
                    Start the tour
                    <Icon name="arrowRight" className="h-4 w-4 transition group-hover:translate-x-0.5" />
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        {TOURS.filter((t) => t.parts?.length).map((t) => (
          <section key={t.slug} id="refreshers" className="mt-12 scroll-mt-6" data-testid="refreshers">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <h2 className="font-display text-2xl font-semibold">Just show me how to…</h2>
              <Link href={`/tour/${t.slug}`} className="btn btn-sm btn-gold" data-testid="watch-whole-thing">
                Watch the whole thing
                <Icon name="arrowRight" className="h-3.5 w-3.5" />
              </Link>
            </div>
            <p className="mt-1 text-sm text-cream/65">Short refreshers, about a minute each. Each one starts where that part begins.</p>
            <ul className="mt-4 grid gap-2 sm:grid-cols-2">
              {t.parts!.map((p) => (
                <li key={p.id}>
                  <Link
                    href={`/tour/${t.slug}?part=${p.id}`}
                    className="flex items-center justify-between gap-3 rounded-2xl bg-white/[0.06] px-4 py-3 ring-1 ring-white/10 transition hover:bg-white/[0.1] hover:ring-gold/40"
                    data-testid="refresher-link"
                  >
                    <span className="min-w-0">
                      <span className="block font-semibold text-cream">{p.title}</span>
                      <span className="block truncate text-xs text-cream/55">{p.kind}</span>
                    </span>
                    <Icon name="play" className="h-4 w-4 shrink-0 text-gold-300" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </main>
    </div>
  );
}
