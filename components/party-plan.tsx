import { Icon, type IconName } from "@/components/icons";
import { timeZoneAbbreviation } from "@/lib/party-time";

/** The day-of logistics checklist for hosts: plain-English answers to "how does this work?". */
export function PartyPlan({
  inPerson,
  virtual,
  opensAt,
  endsAt,
  timeZoneLabel,
  timeZone,
}: {
  inPerson: boolean;
  virtual: boolean;
  opensAt: number | null;
  endsAt: number | null;
  timeZoneLabel: string;
  /** The party's IANA zone: room hours are shown in it, labeled. */
  timeZone: string;
}) {
  const fmt = (ms: number) =>
    `${new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone }).format(ms)} ${timeZoneAbbreviation(timeZone, ms)}`;
  const items: { icon: IconName; title: string; body: React.ReactNode }[] = [];
  if (virtual && opensAt && endsAt) {
    items.push({
      icon: "clock",
      title: "Room hours",
      body: (
        <>
          Opens {fmt(opensAt)}, closes when the party ends ({fmt(endsAt)}). You can open it earlier as the host.
        </>
      ),
    });
  }
  if (inPerson && virtual) {
    items.push({
      icon: "video",
      title: "Set up a party cam",
      body: "On a laptop or tablet at the party, open the drop-in room and choose “Party cam”: it shows big on everyone's screen. Point it at the table and turn the volume up. Join again from your phone as yourself to see chat and raised hands.",
    });
  }
  if (virtual) {
    items.push({
      icon: "book",
      title: "Sharing a recipe or slides",
      body: (
        <>
          Add a recipe, photos, slides or a link ahead of time from <a href="#virtual" className="font-semibold text-berry hover:underline">Share in the room</a>. In the room, tap Share and everyone sees it. A recipe opens as Cook together: one big step at a time, and everyone follows your step.
        </>
      ),
    });
  }
  items.push({
    icon: "globe",
    title: "Time zones",
    body: `Invitations show the party in ${timeZoneLabel} time and also in each guest's own time when it's different.`,
  });
  items.push({
    icon: "refresh",
    title: "When plans change",
    body: inPerson && virtual
      ? "Guests can change their reply from their link any time. In-person guests who can also drop in can switch to dropping in by video or phone, even on the day."
      : "Guests can change their reply from their link any time, and you'll see it here right away.",
  });
  return (
    <section className="surface p-6" aria-labelledby="plan-heading">
      <h2 id="plan-heading" className="flex items-center gap-2 font-display text-xl font-semibold">
        <Icon name="calendar" className="h-5 w-5 text-berry" />
        Party-day plan
      </h2>
      <ul className="mt-4 grid gap-4">
        {items.map((item) => (
          <li key={item.title} className="flex gap-3">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-parchment text-berry">
              <Icon name={item.icon} className="h-4 w-4" />
            </span>
            <div className="min-w-0 text-sm">
              <p className="font-semibold text-pine">{item.title}</p>
              <p className="mt-0.5 text-muted">{item.body}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
