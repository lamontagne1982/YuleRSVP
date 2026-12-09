import type { ReactNode } from "react";
import { Avatar } from "@/components/avatar";
import { CardArt } from "@/components/card-art";
import { Icon } from "@/components/icons";
import { Logo } from "@/components/logo";
import { WhenText } from "@/components/when-text";
import { categoryOf } from "@/lib/occasions";
import { hostFirstName } from "@/lib/tour/helpers";
import type { TourData } from "@/lib/tour/types";

/** The signed-in header from components/host-shell.tsx, as a mock (links don't go anywhere). */
export function MockHostHeader({ email, active = "Dashboard" }: { email: string; active?: "Dashboard" | "Cards" | "Contacts" }) {
  const name = hostFirstName(email);
  return (
    <header className="border-b border-white/10 bg-pine-950 text-cream">
      <div className="flex items-center justify-between gap-3 px-4 py-3 @2xl:px-6">
        <Logo tone="light" size="sm" />
        <nav aria-label="Main (example)" className="hidden items-center gap-1 text-sm @2xl:flex">
          {(["Dashboard", "Cards", "Contacts"] as const).map((item) => (
            <span
              key={item}
              className={`rounded-full px-3.5 py-1.5 font-medium ${item === active ? "bg-white/12 text-cream ring-1 ring-white/15" : "text-cream/70"}`}
            >
              {item}
            </span>
          ))}
        </nav>
        <span className="flex items-center gap-2 text-sm text-cream/80">
          <Avatar name={name} className="h-7 w-7 text-xs" />
          <span className="hidden @md:inline">{name}</span>
        </span>
      </div>
    </header>
  );
}

/** Page heading as on host pages: eyebrow, title, subtitle, actions. */
export function MockPageHead({
  eyebrow,
  title,
  subtitle,
  actions,
}: {
  eyebrow?: string;
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && <p className="eyebrow mb-2">{eyebrow}</p>}
        <h2 className="font-display text-2xl font-semibold tracking-tight text-pine @2xl:text-3xl">{title}</h2>
        {subtitle && <div className="mt-1.5 text-sm text-muted @2xl:text-base">{subtitle}</div>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

const CARD_STEPS = ["Design", "Details", "Guests", "Preview"] as const;

/** "1 Design · 2 Details · 3 Guests · 4 Preview" across the top of the new-card screens. */
export function CardSteps({ current }: { current: 1 | 2 | 3 | 4 }) {
  return (
    <ol aria-label="New card steps" className="flex items-center gap-1.5 text-xs font-semibold @lg:gap-2">
      {CARD_STEPS.map((label, i) => {
        const n = i + 1;
        const done = n < current;
        const on = n === current;
        return (
          <li key={label} className="flex items-center gap-1.5 @lg:gap-2" aria-current={on ? "step" : undefined}>
            <span
              className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] ${
                on ? "bg-pine text-gold-300" : done ? "bg-pine-600 text-cream" : "border border-line text-muted"
              }`}
            >
              {done ? <Icon name="check" className="h-3 w-3" strokeWidth={2.8} /> : n}
            </span>
            <span className={`${on ? "text-pine" : "text-muted"} ${on ? "" : "hidden @xl:inline"}`}>{label}</span>
            {n < CARD_STEPS.length && <span className="h-px w-3 bg-line @lg:w-6" aria-hidden="true" />}
          </li>
        );
      })}
    </ol>
  );
}

/** The host-page body wrapper (cream background, padding). */
export function MockPage({ children }: { children: ReactNode }) {
  return <div className="min-h-full bg-cream px-4 py-6 @2xl:px-8 @2xl:py-8">{children}</div>;
}

/**
 * The invitation card face, modeled on app/invite/[token]/invite-card.tsx, filled with
 * what the visitor typed. `footer` is where the reply buttons go on the guest view.
 */
export function TourInviteCard({
  data,
  guestName,
  footer,
  compact = false,
}: {
  data: TourData;
  guestName: string;
  footer?: ReactNode;
  compact?: boolean;
}) {
  const cat = categoryOf("christmas");
  const theme = cat.theme;
  const host = hostFirstName(data.email);
  return (
    <article className="w-full overflow-hidden rounded-[1.75rem] bg-cream p-1.5 text-pine shadow-[0_30px_60px_-30px_rgb(0_0_0/0.5)] ring-1 ring-gold/50">
      <div className="overflow-hidden rounded-[1.4rem] border border-gold/45">
        <header className="relative bg-parchment px-5 pt-7 pb-6 text-center">
          <div className="pointer-events-none absolute inset-x-5 top-3 flex justify-between text-gold/70" aria-hidden="true">
            <Icon name="sparkle" className="h-4 w-4" />
            <Icon name="sparkle" className="h-4 w-4" />
          </div>
          <p className="text-[11px] font-semibold tracking-[0.34em] uppercase" style={{ color: theme.accent }}>
            {cat.eyebrow}
          </p>
          {data.title && <p className="mt-1.5 font-display text-lg text-pine/80">{data.title}</p>}
          <CardArt
            design={data.design}
            className={`mx-auto mt-4 rounded-2xl shadow-card ring-4 ring-white ${compact ? "h-24 w-24" : "h-40 w-40"}`}
          />
          <p className="mt-4 text-sm text-muted">
            For <span className="font-semibold text-pine">{guestName}</span> · from <span className="font-semibold text-pine">{host}</span>
          </p>
        </header>
        <div className="px-4 pt-6 pb-7 @md:px-6">
          <h3 className={`text-center font-display leading-snug font-semibold text-pine ${compact ? "text-lg" : "text-2xl"}`}>
            {data.greeting || "You're invited!"}
          </h3>
          <div className="mx-auto my-5 flex items-center justify-center gap-3 text-gold" aria-hidden="true">
            <span className="h-px w-12 bg-gold/60" />
            <Icon name="sparkle" className="h-3.5 w-3.5" />
            <span className="h-px w-12 bg-gold/60" />
          </div>
          <dl className="grid gap-3">
            <div className="rounded-2xl px-4 py-4 text-center" style={{ background: theme.panel, color: theme.panelText }}>
              <dt className="text-[11px] font-semibold tracking-[0.24em] uppercase" style={{ color: theme.panelLabel }}>
                When
              </dt>
              <dd className="mt-1 font-display text-lg leading-snug @md:text-xl">
                {data.date ? <WhenText date={data.date} time={data.time || null} /> : "Date to come"}
              </dd>
            </div>
            {data.place.trim() && (
              <div className="flex gap-3 rounded-2xl bg-parchment/70 px-4 py-3.5">
                <Icon name="pin" className="mt-0.5 h-5 w-5 shrink-0 text-berry" />
                <div className="min-w-0">
                  <dt className="text-[11px] font-semibold tracking-[0.24em] text-muted uppercase">Where</dt>
                  <dd className="mt-0.5 font-medium break-words whitespace-pre-wrap">{data.place}</dd>
                </div>
              </div>
            )}
            {data.notes.trim() && (
              <div className="flex gap-3 rounded-2xl bg-parchment/70 px-4 py-3.5">
                <Icon name="star" className="mt-0.5 h-5 w-5 shrink-0 text-berry" />
                <div className="min-w-0">
                  <dt className="text-[11px] font-semibold tracking-[0.24em] text-muted uppercase">Good to know</dt>
                  <dd className="mt-0.5 break-words whitespace-pre-wrap">{data.notes}</dd>
                </div>
              </div>
            )}
          </dl>
          {footer}
        </div>
      </div>
    </article>
  );
}
