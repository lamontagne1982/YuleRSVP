"use client";

import { useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/avatar";
import { Icon, type IconName } from "@/components/icons";
import type { ScreenProps } from "@/components/tour/screens/screen-props";
import {
  invitationEmailHtml,
  invitationSentence,
  invitationSubject,
  type InvitationEmailInput,
} from "@/lib/email/invitation-email";
import { formatPartyWhen } from "@/lib/format";
import { browserZone, featuredGuest } from "@/lib/tour/helpers";
import type { TourData } from "@/lib/tour/types";

/** The real invitation email (lib/email/invitation-email.ts), filled with what the visitor typed. */
function emailFor(
  data: TourData,
  recipientName: string,
): { input: InvitationEmailInput; subject: string; snippet: string } {
  const origin =
    typeof window === "undefined"
      ? "https://yulersvp.com"
      : window.location.origin;
  const card = {
    title: data.title,
    design: data.design,
    greeting: data.greeting,
    party_address: data.inPerson ? data.address : null,
    party_date: data.date,
    party_time: data.time || null,
    party_end_time: data.endTime || null,
    timezone: data.timezone || browserZone(),
    special_instructions: data.instructions || null,
    in_person: data.inPerson,
    live_room_enabled: data.virtual,
    virtual_opens_minutes: 30,
    category: "christmas",
    honoree_name: null,
    honoree_age: null,
  } as unknown as InvitationEmailInput["card"];
  const input: InvitationEmailInput = {
    card,
    access: {
      in_person: data.inPerson,
      virtual: data.virtual,
      sees_address: data.inPerson,
      note: null,
    },
    recipientName,
    hostName: data.hostName,
    inviteUrl: `${origin}/invite/your-private-link`,
    siteUrl: origin,
    repliesGoToHost: true,
  };
  return {
    input,
    subject: invitationSubject(input),
    snippet: `${invitationSentence(input)}, ${formatPartyWhen(data.date, data.time || null)}. Tap to RSVP.`,
  };
}

const OTHER_MAIL = [
  {
    from: "Maplewood Library",
    subject: "Your holds are ready for pickup",
    snippet: "Two items are waiting for you at the front desk until Saturday.",
    when: "9:12 AM",
  },
  {
    from: "Sunrise Bakery",
    subject: "Your order is ready",
    snippet: "Thanks for ordering! Your cinnamon loaf is ready for pickup.",
    when: "Yesterday",
  },
  {
    from: "Neighborhood News",
    subject: "Winter newsletter",
    snippet:
      "Tree lighting on the green, the cookie swap, and snow day reminders.",
    when: "Mon",
  },
];

/**
 * The guest's own email inbox: a plain, everyday mail app (not any particular brand),
 * with the real YuleRSVP invitation email at the top. Opening it shows the real email;
 * its "Open your invitation" button takes the guest to the invitation.
 */
export function MailScreen({ data, act }: ScreenProps) {
  const guest = featuredGuest(data);
  const guestName = guest?.name ?? "Your guest";
  const { input, subject, snippet } = emailFor(data, guestName);
  const [open, setOpen] = useState(false);
  const fromName = `${data.hostName} via YuleRSVP`;

  function openMail() {
    setOpen(true);
    act({ on: "click", target: "mail-new" });
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  const folders: { icon: IconName; label: string; count?: number }[] = [
    { icon: "mail", label: "Inbox", count: open ? undefined : 1 },
    { icon: "star", label: "Starred" },
    { icon: "send", label: "Sent" },
    { icon: "edit", label: "Drafts" },
  ];

  const list = (
    <ul className="divide-y divide-line/50" aria-label="Messages">
      <li>
        <button
          type="button"
          onClick={openMail}
          className={`yt-drop flex w-full items-start gap-3 px-4 py-3.5 text-left transition hover:bg-white ${open ? "bg-white" : "bg-gold/10"}`}
          data-tour="mail-new"
        >
          <span className="relative">
            <Avatar name={data.hostName} className="h-9 w-9 text-sm" />
            {!open && (
              <span
                className="absolute -top-0.5 -left-0.5 h-2.5 w-2.5 rounded-full bg-berry ring-2 ring-cream-50"
                aria-label="Unread"
              />
            )}
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline justify-between gap-2">
              <span
                className={`truncate text-sm ${open ? "font-medium" : "font-bold"} text-pine`}
              >
                {fromName}
              </span>
              <span className="shrink-0 text-xs font-semibold text-berry">
                Now
              </span>
            </span>
            <span
              className={`block truncate text-sm ${open ? "" : "font-semibold"} text-pine`}
            >
              {subject}
            </span>
            <span className="block truncate text-xs text-muted">{snippet}</span>
          </span>
        </button>
      </li>
      {OTHER_MAIL.map((m) => (
        <li
          key={m.from}
          className="flex items-start gap-3 px-4 py-3.5 text-left"
        >
          <Avatar name={m.from} className="h-9 w-9 text-sm" />
          <span className="min-w-0 flex-1">
            <span className="flex items-baseline justify-between gap-2">
              <span className="truncate text-sm font-medium text-pine/85">
                {m.from}
              </span>
              <span className="shrink-0 text-xs text-muted">{m.when}</span>
            </span>
            <span className="block truncate text-sm text-pine/85">
              {m.subject}
            </span>
            <span className="block truncate text-xs text-muted">
              {m.snippet}
            </span>
          </span>
        </li>
      ))}
    </ul>
  );

  const reader = (
    <article className="min-w-0">
      <div className="border-b border-line/50 px-4 py-4 sm:px-6">
        <h2 className="text-lg leading-snug font-semibold text-pine sm:text-xl">
          {subject}
        </h2>
        <div className="mt-3 flex items-center gap-3">
          <Avatar name={data.hostName} className="h-9 w-9 text-sm" />
          <div className="min-w-0 flex-1 text-sm">
            <p className="truncate">
              <span className="font-semibold text-pine">{fromName}</span>
            </p>
            <p className="truncate text-xs text-muted">
              to {guest?.email ?? "me"} · reply goes to {data.email}
            </p>
          </div>
          <span className="shrink-0 text-xs text-muted">Now</span>
        </div>
      </div>
      <EmailFrame
        html={invitationEmailHtml(input)}
        onOpenInvitation={() => act({ on: "click", target: "open-invitation" })}
      />
    </article>
  );

  return (
    <div
      className="min-h-[calc(100dvh-var(--yt-top))] bg-[#f4f1ea] text-pine"
      data-testid="mail-app"
    >
      {/* App bar */}
      <div className="flex items-center gap-3 border-b border-line/60 bg-white px-4 py-2.5 sm:px-5">
        {open ? (
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="flex items-center gap-1 text-sm font-semibold text-frost lg:hidden"
          >
            <Icon name="chevronRight" className="h-4 w-4 rotate-180" />
            Inbox
          </button>
        ) : (
          <span className="flex items-center gap-2 font-semibold lg:hidden">
            <Icon name="mail" className="h-5 w-5 text-frost" />
            Inbox
          </span>
        )}
        <span className="hidden items-center gap-2 font-semibold lg:flex">
          <Icon name="mail" className="h-5 w-5 text-frost" />
          Mail
        </span>
        <span className="mx-auto hidden w-full max-w-md items-center gap-2 rounded-full bg-[#f4f1ea] px-4 py-1.5 text-sm text-muted md:flex">
          <svg
            viewBox="0 0 24 24"
            className="h-4 w-4"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" strokeLinecap="round" />
          </svg>
          Search mail
        </span>
        <span className="ml-auto flex items-center gap-2 text-xs text-muted md:ml-0">
          <span className="hidden sm:inline">{guest?.email}</span>
          <Avatar name={guestName} className="h-7 w-7 text-[11px]" />
        </span>
      </div>

      <div className="lg:grid lg:min-h-[calc(100dvh-var(--yt-top)-3.1rem)] lg:grid-cols-[13rem_22rem_minmax(0,1fr)]">
        <nav
          aria-label="Folders"
          className="hidden border-r border-line/50 px-3 py-4 lg:block"
        >
          <span className="mb-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-white px-4 py-2.5 text-sm font-semibold text-pine shadow-sm ring-1 ring-line/60">
            <Icon name="edit" className="h-4 w-4" />
            Compose
          </span>
          <ul className="space-y-0.5 text-sm">
            {folders.map((f, i) => (
              <li
                key={f.label}
                className={`flex items-center gap-3 rounded-full px-3 py-1.5 ${i === 0 ? "bg-frost/15 font-semibold text-pine" : "text-pine/75"}`}
              >
                <Icon name={f.icon} className="h-4 w-4" />
                {f.label}
                {f.count ? (
                  <span className="ml-auto text-xs font-bold">{f.count}</span>
                ) : null}
              </li>
            ))}
          </ul>
        </nav>
        <section
          className={`border-r border-line/50 bg-cream-50 ${open ? "hidden lg:block" : ""}`}
        >
          <p className="hidden px-4 pt-4 pb-2 text-xs font-semibold tracking-[0.18em] text-muted uppercase lg:block">
            Inbox
          </p>
          {list}
        </section>
        <section className={`bg-white ${open ? "" : "hidden lg:block"}`}>
          {open ? (
            reader
          ) : (
            <div className="flex h-full min-h-80 flex-col items-center justify-center gap-2 p-10 text-center text-sm text-muted">
              <Icon name="mail" className="h-8 w-8 text-line" />
              No message selected
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

/**
 * The email in an iframe (so its own styles stay inside), sized to its content so the
 * page scrolls as one. The HTML is our own email template (no scripts, every typed value
 * escaped by lib/email/invitation-email.ts). Its links don't go anywhere; "Open your invitation" moves the tour on.
 */
function EmailFrame({
  html,
  onOpenInvitation,
}: {
  html: string;
  onOpenInvitation: () => void;
}) {
  const ref = useRef<HTMLIFrameElement>(null);
  const [height, setHeight] = useState(900);
  const onOpen = useRef(onOpenInvitation);
  useEffect(() => {
    onOpen.current = onOpenInvitation;
  }, [onOpenInvitation]);

  function wire() {
    const frame = ref.current;
    const doc = frame?.contentDocument;
    if (!frame || !doc) return;
    const fit = () =>
      setHeight(Math.max(400, doc.documentElement.scrollHeight));
    fit();
    for (const a of Array.from(doc.querySelectorAll("a"))) {
      if (a.textContent?.trim() === "Open your invitation")
        a.setAttribute("data-tour", "open-invitation");
      if (a.getAttribute("href")?.includes("/invite/"))
        a.setAttribute("data-invite-link", "");
    }
    doc.addEventListener("click", (e) => {
      // The target comes from the iframe's own window, so `instanceof Element` would be false here.
      const node = e.target as Element | null;
      const a = typeof node?.closest === "function" ? node.closest("a") : null;
      if (!a) return;
      e.preventDefault();
      // The button, or the "Button not working? Open it here" link: both open the invitation.
      if (a.hasAttribute("data-invite-link")) onOpen.current();
    });
    for (const img of Array.from(doc.images)) img.addEventListener("load", fit);
    new ResizeObserver(fit).observe(doc.documentElement);
  }

  return (
    <iframe
      ref={ref}
      title="Invitation email"
      srcDoc={html}
      onLoad={wire}
      className="block w-full border-0"
      style={{ height }}
      data-tour="email-frame"
    />
  );
}
