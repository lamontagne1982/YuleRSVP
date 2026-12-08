import { Icon } from "@/components/icons";
import { formatBudget } from "@/lib/gift";
import { daysLeftLabel, giftName, longDay, todayIn } from "@/lib/gift-v2";
import type { InviteGiftV2, PublicGift } from "@/lib/types";

/** Above the reply buttons (spec 6.6 step 1): the join-by date, first. */
export function GiftCallout({ gift, v2, category }: { gift: PublicGift; v2: InviteGiftV2; category: string }) {
  if (!v2.join_by || gift.locked || v2.closed) return null;
  const name = giftName(category);
  const budget = formatBudget(gift.budget, gift.currency);
  const left = daysLeftLabel(v2.join_by, todayIn(null));
  const handoff =
    v2.handoff === "mail"
      ? `Gifts are mailed. You'll add an address only your ${name === "Secret Santa" ? "Secret Santa" : "gift giver"} can see.`
      : v2.handoff === "mixed"
        ? "Gifts are handed over at the party, or mailed to anyone joining online."
        : "Gifts are handed over at the party.";
  return (
    <aside data-testid="gift-callout" className="mb-5 rounded-2xl bg-gold/15 px-5 py-4 ring-1 ring-gold/50">
      <div className="flex items-start justify-between gap-3">
        <p className="flex items-center gap-2 font-semibold text-pine">
          <Icon name="star" className="h-4 w-4 shrink-0 text-gold" />
          {name}
          {budget ? ` · up to ${budget}` : ""}
        </p>
        {left && (
          <span className={`chip shrink-0 ${left.urgent ? "border-berry/30 bg-berry/10 text-berry" : "border-gold/40 bg-white/70 text-pine"}`}>{left.text}</span>
        )}
      </div>
      <p className="mt-1.5 text-sm text-pine">
        <strong className="font-semibold">Join by {longDay(v2.join_by)}.</strong> Names are drawn at random the next morning. You&apos;ll get a private email saying who
        you&apos;re shopping for{v2.wishlists ? ", with their wish list" : ""}.
      </p>
      <p className="mt-1 text-sm text-muted">{handoff}</p>
    </aside>
  );
}
