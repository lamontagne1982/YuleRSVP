import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Icon } from "@/components/icons";
import { InviteMockup } from "@/components/invite-mockup";
import { Logo } from "@/components/logo";
import { Snowfall, Sparkles } from "@/components/snowfall";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <div className="grid min-h-screen lg:grid-cols-[1.05fr_1fr]">
      {/* Festive panel */}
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
              Host the coziest party of the season.
            </h2>
            <ul className="mt-6 space-y-3 text-cream/75">
              {[
                "A private RSVP link for every guest",
                "An envelope that opens when they tap it",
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
            <div className="mt-12 max-w-[17rem] [@media(max-height:820px)]:hidden">
              <InviteMockup />
            </div>
          </div>
        </div>
      </aside>

      {/* Form */}
      <main className="relative flex flex-col items-center justify-center bg-cream px-4 py-12 sm:px-8">
        <div className="mb-8 lg:hidden">
          <Link href="/" aria-label="YuleRSVP home">
            <Logo size="lg" />
          </Link>
        </div>
        <Suspense
          fallback={<div className="surface h-[30rem] w-full max-w-md animate-pulse" />}
        >
          <LoginForm />
        </Suspense>
        <p className="mt-8 text-center text-xs text-muted">
          Guests never need an account. This sign-in is for hosts only.
        </p>
      </main>
    </div>
  );
}
