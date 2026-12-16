import { Icon, type IconName } from "@/components/icons";
import { JOIN_SENTENCE } from "@/lib/joining";
import type { PublicInvite } from "@/lib/types";
import { giftName } from "@/lib/gift-v2";

/** "What you're invited to": the guest's invite type in plain words, computed by the server. */
export function InviteSummary({ invite, gathering = false }: { invite: PublicInvite; /** v6.21: a Gathering says "drop in" instead of "online". */ gathering?: boolean }) {
  const t = invite.invite_type;
  const partyHybrid = invite.party_in_person;
  // v6.6: the same plain sentences as the host's In person / Online / Either choice.
  let headline: string;
  if (t.in_person && t.virtual) headline = gathering ? "You're invited to come in person, and you can drop in by video or phone if plans change." : JOIN_SENTENCE.either;
  else if (t.in_person) headline = invite.live_room_enabled || !partyHybrid ? JOIN_SENTENCE.in_person : "You're invited in person.";
  else if (partyHybrid && !t.grab_bag && !t.secret_santa && /^drop in/i.test(t.name ?? "")) headline = JOIN_SENTENCE.drop_in;
  else if (partyHybrid) headline = gathering ? JOIN_SENTENCE.drop_in : JOIN_SENTENCE.online;
  else headline = "This is an online gathering.";

  const items: { icon: IconName; label: string; on: boolean; detail?: string }[] = [
    ...(partyHybrid
      ? [{ icon: "pin" as const, label: "In person", on: t.in_person, detail: t.in_person ? undefined : "Not part of your invitation" }]
      : []),
    ...(invite.live_room_enabled || !partyHybrid
      ? [{ icon: "video" as const, label: gathering ? "Drop in by video or phone" : t.in_person ? "Online backup" : "Online", on: t.virtual }]
      : []),
    ...(t.grab_bag ? [{ icon: "gift" as const, label: "Grab bag", on: true }] : []),
    ...(t.secret_santa ? [{ icon: "shuffle" as const, label: giftName(invite.category), on: true, detail: t.in_person ? undefined : "Join from afar" }] : []),
  ];

  return (
    <section aria-labelledby="invite-summary" className="rounded-2xl border border-gold/40 bg-white/70 px-5 py-4">
      <p id="invite-summary" className="text-[11px] font-semibold tracking-[0.24em] text-muted uppercase">
        Your invitation
      </p>
      <p className="mt-1 font-display text-lg leading-snug text-pine">{headline}</p>
      {!t.in_person && partyHybrid && (
        <p className="mt-1 text-sm text-muted">
          The host is also gathering in person; your invitation is for the video room, so the address isn&apos;t shown here.
        </p>
      )}
      <ul className="mt-3 flex flex-wrap gap-2">
        {items.map((item) => (
          <li
            key={item.label}
            className={`invite-chip ring-1 ${item.on ? "bg-pine/10 text-pine ring-pine/20" : "bg-line/20 text-muted ring-line/50"}`}
          >
            <Icon name={item.on ? item.icon : "x"} className="h-3.5 w-3.5" />
            {item.label}
            {item.detail && <span className="font-normal opacity-80">· {item.detail}</span>}
          </li>
        ))}
      </ul>
      {t.note && (
        <p className="mt-3 flex gap-2 rounded-xl bg-parchment/70 px-3 py-2.5 text-sm whitespace-pre-wrap text-pine">
          <Icon name="star" className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
          {t.note}
        </p>
      )}
    </section>
  );
}

/** Short guest tips: how the link works, changing plans, privacy. */
export function GuestTips({ invite, token }: { invite: PublicInvite; token: string }) {
  const tips: string[] = [
    "This link is just for you. Bookmark it: it's how you reply, change your answer, and come back later.",
    invite.in_person && invite.live_room_enabled
      ? "Plans change? Switch to “Joining online” any time, even on the day."
      : "Plans change? Update your reply any time and your host sees it right away.",
  ];
  if (invite.live_room_enabled) tips.push("Joining by video? Test your camera and mic before the day. No app or account needed.");
  if (invite.invite_type.secret_santa) tips.push(giftName(invite.category) + " is optional. Your match stays secret, even from the host.");
  return (
    <details className="group rounded-2xl border border-line/60 bg-white/60 px-5 py-3 [&_summary::-webkit-details-marker]:hidden">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-sm font-semibold text-pine">
        <span className="flex items-center gap-2">
          <Icon name="help" className="h-4 w-4 text-berry" />
          How this works
        </span>
        <Icon name="chevronRight" className="h-4 w-4 transition group-open:rotate-90" />
      </summary>
      <ul className="mt-3 space-y-2 pb-1 text-sm text-muted">
        {tips.map((tip) => (
          <li key={tip} className="flex gap-2">
            <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-pine" />
            {tip}
          </li>
        ))}
        <li className="flex gap-2">
          <Icon name="shield" className="mt-0.5 h-4 w-4 shrink-0 text-pine" />
          <span>
            Your details are shared only with your host.{" "}
            <a href={`/optout/${token}`} className="font-semibold text-berry hover:underline">
              Email preferences &amp; your data
            </a>
          </span>
        </li>
      </ul>
    </details>
  );
}
