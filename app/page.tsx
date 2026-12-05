import type { Metadata } from "next";
import Link from "next/link";
import { CardArt } from "@/components/card-art";
import { Icon, type IconName } from "@/components/icons";
import { InviteMockup } from "@/components/invite-mockup";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { Snowfall, Sparkles } from "@/components/snowfall";

export const metadata: Metadata = {
  title: "YuleRSVP · Holiday party invitations with private RSVP links",
};

const STEPS: { icon: IconName; title: string; body: string }[] = [
  {
    icon: "users",
    title: "Add your guests",
    body: "Save each guest once, with an email or phone. Reuse them for every party.",
  },
  {
    icon: "sparkle",
    title: "Design the card",
    body: "Choose the Snowman or the Christmas Tree, then write your greeting and party details.",
  },
  {
    icon: "send",
    title: "Share and relax",
    body: "Send each private link by email, text, or copy and paste. Replies come back to you.",
  },
];

const FEATURES: { icon: IconName; title: string; body: string }[] = [
  {
    icon: "envelope",
    title: "An envelope worth opening",
    body: "Guests tap a wax-sealed envelope addressed to them, and the card slides out.",
  },
  {
    icon: "lock",
    title: "A private link for each guest",
    body: "Every guest gets their own link. Nobody needs an account or an app.",
  },
  {
    icon: "check",
    title: "Replies in one tap",
    body: "Coming in person, joining virtually, or can't make it. Guests add a note and can change their answer any time.",
  },
  {
    icon: "chart",
    title: "Know who's coming",
    body: "See live counts and every note on your dashboard, with no spreadsheets to keep up.",
  },
  {
    icon: "message",
    title: "Email or text in a tap",
    body: "A friendly message is prefilled in your own Mail or Messages app, so it comes from you.",
  },
  {
    icon: "video",
    title: "Room for everyone",
    body: "Add a virtual gathering to any party, or host one online only. Faraway family joins by video from their invitation.",
  },
];

const FAQ = [
  {
    q: "What if some of the family can't travel?",
    a: "Add a virtual gathering when you create the card. Guests choose Coming in person or Joining virtually, and virtual guests get a Join button on their invitation when the room opens. No app or account needed.",
  },
  {
    q: "Do my guests need an account?",
    a: "No. Each guest opens their private link, reads the card, and replies. That's all.",
  },
  {
    q: "Does YuleRSVP send messages for me?",
    a: "No, and that's on purpose. You share links from your own email or Messages, so invitations come from someone guests know and never land in spam.",
  },
  {
    q: "Can guests change their reply?",
    a: "Yes. The same link always shows their current answer, and they can update it, and their note, whenever plans change.",
  },
  {
    q: "What does it cost?",
    a: "Hosting your party is free.",
  },
];

export default function LandingPage() {
  return (
    <div className="bg-cream">
      {/* Hero */}
      <section className="relative overflow-hidden bg-pine-950 text-cream">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(45,92,69,0.55),transparent_60%),radial-gradient(ellipse_at_bottom_right,rgba(122,31,31,0.35),transparent_55%)]" />
        <Snowfall count={44} />
        <Sparkles />
        <SiteHeader />

        <div className="relative mx-auto grid max-w-6xl items-center gap-14 px-4 pt-32 pb-24 sm:px-6 lg:grid-cols-[1.05fr_1fr] lg:pt-40 lg:pb-32">
          <div className="motion-safe:animate-rise-in">
            <p className="inline-flex items-center gap-2 rounded-full border border-gold/30 bg-white/5 px-3 py-1 text-xs font-semibold tracking-wide text-gold-300">
              <Icon name="sparkle" className="h-3.5 w-3.5" />
              Holiday party invitations
            </p>
            <h1 className="mt-6 font-display text-5xl leading-[1.04] font-semibold tracking-tight sm:text-6xl lg:text-7xl">
              Invitations as warm as{" "}
              <span className="text-gold-300 italic">the party itself.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-cream/75">
              Send each guest a beautiful card in a wax-sealed envelope that
              opens when they tap it. Family who can&apos;t travel can join a
              virtual gathering, so everyone you love is in the room, near and far.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Link href="/login?mode=signup" className="btn btn-lg btn-gold">
                Create your invitation
                <Icon name="arrowRight" className="h-4 w-4" />
              </Link>
              <a href="#how" className="btn btn-lg btn-outline-light">
                See how it works
              </a>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-cream/60">
              {["Free to host", "No app for guests", "Change replies any time"].map((item) => (
                <li key={item} className="flex items-center gap-2">
                  <Icon name="check" className="h-4 w-4 text-gold-300" strokeWidth={2.4} />
                  {item}
                </li>
              ))}
            </ul>
          </div>
          <div className="motion-safe:animate-rise-in [animation-delay:150ms]">
            <InviteMockup />
          </div>
        </div>
        {/* soft scalloped edge */}
        <svg
          aria-hidden="true"
          viewBox="0 0 1440 48"
          preserveAspectRatio="none"
          className="absolute inset-x-0 -bottom-px h-8 w-full text-cream"
        >
          <path
            fill="currentColor"
            d="M0 48V24c120 0 120-24 240-24s120 24 240 24 120-24 240-24 120 24 240 24 120-24 240-24 120 24 240 24v24Z"
          />
        </svg>
      </section>

      {/* How it works */}
      <section id="how" className="scroll-mt-10 py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <p className="eyebrow">How it works</p>
            <h2 className="mt-3 font-display text-4xl font-semibold tracking-tight sm:text-5xl">
              Three steps to a full house
            </h2>
            <p className="mt-4 text-lg text-muted">
              Most hosts send their first invitation in under five minutes.
            </p>
          </div>
          <ol className="mt-14 grid gap-6 md:grid-cols-3">
            {STEPS.map((step, index) => (
              <li key={step.title} className="surface relative p-7">
                <span className="absolute top-6 right-6 font-display text-5xl font-semibold text-parchment">
                  {index + 1}
                </span>
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-pine text-gold-300">
                  <Icon name={step.icon} className="h-5 w-5" />
                </span>
                <h3 className="mt-5 font-display text-2xl font-semibold">{step.title}</h3>
                <p className="mt-2 leading-relaxed text-muted">{step.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Designs */}
      <section className="bg-parchment/60 py-24">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-2">
          <div>
            <p className="eyebrow">Two classic designs</p>
            <h2 className="mt-3 font-display text-4xl font-semibold tracking-tight sm:text-5xl">
              Hand-drawn, cozy, and unmistakably merry
            </h2>
            <p className="mt-4 text-lg leading-relaxed text-muted">
              Choose a snowman in a red scarf or a tree with a gold star and
              presents. Add your greeting, date, address, and any notes, like a
              grab bag limit or what to bring.
            </p>
            <Link href="/login?mode=signup" className="btn btn-primary mt-8">
              Start designing
              <Icon name="arrowRight" className="h-4 w-4" />
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-5">
            {(["snowman", "christmas_tree"] as const).map((design, i) => (
              <figure
                key={design}
                className={`surface p-3 ${i === 1 ? "translate-y-8" : ""}`}
              >
                <CardArt design={design} className="w-full rounded-xl" />
                <figcaption className="px-1 pt-3 pb-1 text-center font-display text-lg font-semibold">
                  {design === "snowman" ? "The Snowman" : "The Christmas Tree"}
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="scroll-mt-10 py-24">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mx-auto max-w-2xl text-center">
            <p className="eyebrow">Features</p>
            <h2 className="mt-3 font-display text-4xl font-semibold tracking-tight sm:text-5xl">
              Everything a good host needs
            </h2>
          </div>
          <div className="mt-14 grid gap-x-10 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map((feature) => (
              <div key={feature.title} className="flex gap-4">
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-berry/10 text-berry">
                  <Icon name={feature.icon} className="h-5 w-5" />
                </span>
                <div>
                  <h3 className="font-display text-xl font-semibold">{feature.title}</h3>
                  <p className="mt-1.5 leading-relaxed text-muted">{feature.body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="scroll-mt-10 pb-24">
        <div className="mx-auto max-w-3xl px-4 sm:px-6">
          <h2 className="text-center font-display text-4xl font-semibold tracking-tight">
            Questions, answered
          </h2>
          <div className="surface mt-10 divide-y divide-line/50">
            {FAQ.map((item) => (
              <details key={item.q} className="group p-6 [&_summary::-webkit-details-marker]:hidden">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-display text-lg font-semibold">
                  {item.q}
                  <Icon
                    name="plus"
                    className="h-5 w-5 shrink-0 text-berry transition group-open:rotate-45"
                  />
                </summary>
                <p className="mt-3 leading-relaxed text-muted">{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="px-4 pb-24 sm:px-6">
        <div className="relative mx-auto max-w-6xl overflow-hidden rounded-[2rem] bg-pine px-6 py-16 text-center text-cream shadow-lift sm:px-12">
          <Snowfall count={22} />
          <div className="relative">
            <h2 className="font-display text-4xl font-semibold tracking-tight sm:text-5xl">
              Your guests are waiting for the envelope.
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-lg text-cream/75">
              Create your card tonight and have replies by breakfast.
            </p>
            <Link href="/login?mode=signup" className="btn btn-lg btn-gold mt-8">
              Create your free account
              <Icon name="arrowRight" className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      <SiteFooter />
    </div>
  );
}
