import type { Metadata } from "next";
import Link from "next/link";
import { CardArt } from "@/components/card-art";
import { Icon, type IconName } from "@/components/icons";
import { InviteMockup } from "@/components/invite-mockup";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { Snowfall, Sparkles } from "@/components/snowfall";
import { giftV2Enabled } from "@/lib/gift-v2";

export const metadata: Metadata = {
  title: "YuleRSVP · Invitations, a video room and a gift exchange for every gathering",
};

const STEPS: { icon: IconName; title: string; body: string }[] = [
  {
    icon: "users",
    title: "Add your guests (and groups)",
    body: "Save each guest once, with an email or phone. Put them in groups like Family or Work, so next time it's one tap.",
  },
  {
    icon: "sparkle",
    title: "Design the card",
    body: "Pick a hand-drawn design for the holidays, a reunion or any gathering, then write your greeting and details.",
  },
  {
    icon: "send",
    title: "Share, then host together",
    body: "Send each private link by email or text. Replies come back to you, and on the day everyone gathers, in person or online.",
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
    title: "A video room for family far away",
    body: "Add a video room to any party, or host one online only. Guests join from their invitation, with no app.",
  },
  {
    icon: "grid",
    title: "Breakout rooms",
    body: "Split a big gathering into smaller video rooms, like each branch of the family or a kids' room. One tap back to the main room.",
  },
  {
    icon: "book",
    title: "Cook together",
    body: "Share a recipe in the video room and cook it step by step. Everyone sees the same step and the same timer.",
  },
  {
    icon: "gift",
    title: "A gift exchange that runs itself",
    body: "Guests join by a date you pick, names are drawn for you, and everyone gets their match and wish list by email.",
  },
  {
    icon: "star",
    title: "Santa's sleigh on screen",
    body: "Watch Santa's tracker together in the video room, with a countdown the kids can see.",
  },
];

const FAQ = [
  {
    q: "What if some of the family can't travel?",
    a: "Add a video room when you create the card. Guests choose Coming in person or Joining online, and online guests get a Join button on their invitation when the room opens. No app or account needed.",
  },
  {
    q: "Do my guests need an app?",
    a: "No. Everything works in the web browser on a phone, tablet or computer, including the video room. No app and no sign-up for guests.",
  },
  {
    q: "Is the video room free?",
    a: "Yes. The video room comes with every party you host, at no cost.",
  },
  {
    q: "Do my guests need an account?",
    a: "No. Each guest opens their private link, reads the card, and replies. That's all.",
  },
  {
    q: "Does YuleRSVP send messages for me?",
    a: "Only when you ask. Invitations go out when you press Send invite, in your name, with replies coming to you. You can also share links from your own email or Messages.",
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
  const giftLive = giftV2Enabled();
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
              For holidays, reunions and every gathering
            </p>
            <h1 className="mt-6 font-display text-5xl leading-[1.04] font-semibold tracking-tight sm:text-6xl lg:text-7xl">
              Bring everyone{" "}
              <span className="text-gold-300 italic">to the table.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-relaxed text-cream/75">
              Beautiful invitations, a video room for family who live far away,
              and a gift exchange that draws names for you. For holidays, reunions
              and every gathering in between.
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
              {["Free to host", "No app. No sign-up for guests.", "Change replies any time"].map((item) => (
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

      {/* v6.7: the dreams (spec 15.3) */}
      <DreamSection
        id="cook"
        eyebrow="Cook the family recipe together"
        title="Grandma's recipe, in every kitchen."
        body="Share a recipe in the video room and cook along, step by step, whether you're in one kitchen or three. Everyone sees the same step and the same timer."
        soon={["Add a recipe from a web link"]}
        art={<CookMock />}
      />
      <DreamSection
        id="reunions"
        tint
        flip
        eyebrow="Reunions across distance"
        title="Every branch of the family, in one place or many."
        body="Invite by family group. People come in person or join online. Split into rooms for each branch, the kids or the cooks, and hop back to the main room with one tap."
        soon={["Assign people to rooms ahead of time"]}
        art={<RoomsMock />}
      />
      <DreamSection
        id="santa"
        eyebrow="Kids' holiday magic"
        title="Santa is on his way."
        body="Watch Santa's sleigh together, with a countdown for the kids' bedtime. Add a Santa watch room so the grown-ups can talk."
        soon={["“Santa is over your city” callouts"]}
        art={<SantaMock />}
      />
      <DreamSection
        id="gifts"
        tint
        flip
        eyebrow="A gift exchange that runs itself"
        title="Secret Santa, without the spreadsheet."
        body="Guests join by a date you pick. Names are drawn automatically. Everyone gets their match and wish list by email. Works at the office, online or in person."
        soon={giftLive ? [] : ["Join-by date and automatic draw"]}
        art={<GiftMock />}
      />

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
            <p className="eyebrow">The invitation</p>
            <h2 className="mt-3 font-display text-4xl font-semibold tracking-tight sm:text-5xl">
              Hand-drawn, warm, and unmistakably yours
            </h2>
            <p className="mt-4 text-lg leading-relaxed text-muted">
              Designs for the holidays and for reunions: a snowman in a red
              scarf, a tree with a gold star, or a family tree with everyone&apos;s
              leaves. Add your greeting, date, address and any notes, like what
              to bring.
            </p>
            <Link href="/login?mode=signup" className="btn btn-primary mt-8">
              Start designing
              <Icon name="arrowRight" className="h-4 w-4" />
            </Link>
          </div>
          <div className="grid grid-cols-3 gap-3 sm:gap-5">
            {(["snowman", "christmas_tree", "family_tree"] as const).map((design, i) => (
              <figure
                key={design}
                className={`surface p-2 sm:p-3 ${i === 1 ? "translate-y-6" : ""}`}
              >
                <CardArt design={design} className="w-full rounded-xl" />
                <figcaption className="px-1 pt-2 pb-1 text-center font-display text-sm font-semibold sm:text-lg">
                  {design === "snowman" ? "Snowman" : design === "christmas_tree" ? "Tree" : "Family tree"}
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
              Your family is waiting for the envelope.
            </h2>
            <p className="mx-auto mt-4 max-w-xl text-lg text-cream/75">
              Create your card tonight.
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

/* -------------------------------------------------------------------------- */
/* v6.7 dream sections and their small illustrations                          */
/* -------------------------------------------------------------------------- */

function DreamSection({
  id,
  eyebrow,
  title,
  body,
  soon,
  art,
  tint = false,
  flip = false,
}: {
  id: string;
  eyebrow: string;
  title: string;
  body: string;
  soon: string[];
  art: React.ReactNode;
  tint?: boolean;
  flip?: boolean;
}) {
  return (
    <section id={id} className={`scroll-mt-10 py-20 ${tint ? "bg-parchment/60" : ""}`}>
      <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-2 lg:gap-16">
        <div className={flip ? "lg:order-2" : ""}>
          <p className="eyebrow">{eyebrow}</p>
          <h2 className="mt-3 font-display text-4xl font-semibold tracking-tight sm:text-5xl">{title}</h2>
          <p className="mt-4 text-lg leading-relaxed text-muted">{body}</p>
          {soon.length > 0 && (
            <ul className="mt-5 flex flex-wrap gap-2">
              {soon.map((s) => (
                <li key={s} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-muted ring-1 ring-line/70">
                  <span className="rounded-full bg-gold/20 px-2 py-0.5 text-[10px] font-bold tracking-wide text-gold-900 uppercase">Coming soon</span>
                  {s}
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className={flip ? "lg:order-1" : ""} aria-hidden="true">
          {art}
        </div>
      </div>
    </section>
  );
}

function MockFrame({ children, dark = true }: { children: React.ReactNode; dark?: boolean }) {
  return (
    <div className={`mx-auto max-w-md rounded-[2rem] p-5 shadow-lift ring-1 ${dark ? "bg-pine-950 text-cream ring-white/10" : "bg-cream text-pine ring-line/60"}`}>{children}</div>
  );
}

function CookMock() {
  return (
    <MockFrame dark={false}>
      <p className="font-display text-lg font-semibold">🍲 Grandma&apos;s gingerbread</p>
      <span className="mt-3 inline-block rounded-full bg-gold px-3 py-1 text-xs font-bold text-pine-950">Step 3 of 8, following Mabel</span>
      <p className="mt-3 rounded-2xl bg-white p-4 font-display text-xl leading-snug ring-1 ring-line/60">Roll the dough to a quarter inch and cut out your shapes.</p>
      <div className="mt-3 flex items-center justify-between rounded-2xl bg-pine px-4 py-2.5 text-cream">
        <span className="font-display text-2xl font-semibold tabular-nums">11:42</span>
        <span className="text-xs">Everyone&apos;s timer</span>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 text-sm font-semibold">
        <span className="rounded-full py-2.5 text-center ring-1 ring-line">Back</span>
        <span className="rounded-full bg-pine py-2.5 text-center text-cream">Next</span>
      </div>
    </MockFrame>
  );
}

function RoomsMock() {
  const rows: [string, string, string][] = [
    ["🏠", "Main room", "12 people"],
    ["🌳", "The Smith branch", "5 people"],
    ["🧸", "Kids' room", "4 people · Grown-up recommended"],
    ["🍲", "Cooking room", "3 people"],
  ];
  return (
    <MockFrame>
      <p className="font-display text-lg font-semibold">Rooms</p>
      <ul className="mt-3 space-y-2">
        {rows.map(([e, n, d], i) => (
          <li key={n} className={`flex items-center gap-3 rounded-2xl p-3 ring-1 ${i === 0 ? "bg-gold/15 ring-gold/40" : "bg-white/[0.06] ring-white/10"}`}>
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10 text-lg">{e}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold">{n}</span>
              <span className="block truncate text-xs text-cream/60">{d}</span>
            </span>
            {i === 0 ? (
              <span className="rounded-full bg-gold px-2.5 py-1 text-[11px] font-bold text-pine-950">You&apos;re here</span>
            ) : (
              <span className="rounded-full bg-gold px-3 py-1 text-xs font-bold text-pine-950">Join</span>
            )}
          </li>
        ))}
      </ul>
    </MockFrame>
  );
}

function SantaMock() {
  return (
    <MockFrame>
      <div className="relative overflow-hidden rounded-2xl bg-[radial-gradient(ellipse_at_center,#1a5390,#0a2140)] p-6 text-center">
        <Snowfall count={14} />
        <p className="relative text-sm font-semibold text-gold-300">Santa leaves the North Pole in</p>
        <p className="relative mt-1 font-display text-5xl font-semibold tabular-nums">04:59</p>
        <p className="relative mt-3 text-4xl">🛷✨</p>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
        <div>
          <p className="text-[10px] font-semibold tracking-[0.16em] text-cream/55 uppercase">Next stop</p>
          <p className="font-semibold">Tokyo</p>
        </div>
        <div>
          <p className="text-[10px] font-semibold tracking-[0.16em] text-cream/55 uppercase">Gifts delivered</p>
          <p className="font-semibold tabular-nums">1,204,880</p>
        </div>
      </div>
    </MockFrame>
  );
}

function GiftMock() {
  return (
    <MockFrame dark={false}>
      <p className="font-display text-lg font-semibold">🎁 Secret Santa</p>
      <p className="mt-1 text-sm text-muted">14 people are in. Join by Dec 12.</p>
      <div className="mt-3 rounded-2xl bg-white p-4 ring-1 ring-line/60">
        <p className="text-[10px] font-semibold tracking-[0.3em] text-berry uppercase">You&apos;re shopping for</p>
        <p className="mt-1 font-display text-3xl font-semibold">Aunt Rosa</p>
        <p className="text-xs text-muted">Up to $30</p>
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {["Cozy socks", "Tea sampler", "Jigsaw puzzle", "Scented candle"].map((w) => (
          <span key={w} className="rounded-full bg-parchment px-3 py-1 text-xs font-semibold">
            ★ {w}
          </span>
        ))}
      </div>
    </MockFrame>
  );
}
