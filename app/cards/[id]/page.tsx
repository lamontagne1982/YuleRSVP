import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ActionSwitch } from "@/components/action-form";
import { AddGuestsForm } from "@/components/add-guests-form";
import { Avatar } from "@/components/avatar";
import { CardArt } from "@/components/card-art";
import { ConfirmButton } from "@/components/confirm-button";
import { FlashToast } from "@/components/flash-toast";
import { GiftHostPanel, type GiftPairing, type GiftSendRow } from "@/components/gift-host-panel";
import { GiftHostPanelV2, type GiftV2Group, type GiftV2Progress } from "@/components/gift-host-panel-v2";
import { GiftExcludeButton } from "@/components/gift-exclude-button";
import { AmazonPicksPanel, type HostPick } from "@/components/amazon-picks-panel";
import { amazonImagesOn, amazonWishlistOn, siteAmazonTag } from "@/lib/amazon-server";
import { momentLabel, momentsFor, type CardExtras } from "@/lib/moments";
import { HostReplyMenu } from "@/components/host-reply-menu";
import { GiftStatusPanel } from "@/components/gift-status-panel";
import { MomentsHostPanel } from "@/components/moments-host-panel";
import { MomentsToday } from "@/components/moments-today";
import { dialinFor } from "@/lib/dialin";
import type { HostReplyChoice } from "./v69-actions";
import { JoiningPanel, JoiningSwitchOffer } from "@/components/joining-panel";
import { NextStepBar } from "@/components/next-step-bar";
import { HostTodayCard } from "@/components/today-card";
import { giftName, giftV2Enabled, isGiftV2, longDay } from "@/lib/gift-v2";
import { JOIN_HINT, JOIN_KEYS, JOIN_LABEL, joinChoicesFor, joinHintFor, joinLabelFor, usesJoiningChoice } from "@/lib/joining";
import { nextStep } from "@/lib/next-step";
import { runGiftSends } from "@/lib/messaging/gift-sends";
import { after } from "next/server";
import { GuestShareLinks } from "@/components/guest-share-links";
import { GuestTextsPanel, TextStatusChip, type GuestTextRow, type TextStatus } from "@/components/guest-texts-panel";
import { GuestTypeSelect } from "@/components/guest-type-select";
import { GuestFilter } from "@/components/guest-filter";
import { GuestContact } from "@/components/guest-contact";
import { GuestSearch } from "@/components/guest-search";
import { ReplySentence } from "@/components/reply-sentence";
import { CohostsPanel } from "@/components/cohosts-panel";
import { BringListHost } from "@/components/bring-list-host";
import { PartyKindSwitch } from "@/components/party-kind-switch";
import { CopyButton } from "@/components/copy-button";
import { matchesShowV621 } from "@/lib/guest-filter";
import { filterCounts, matchesShow, parseShow } from "@/lib/guest-filter";
import { GroupGiftsBar } from "@/components/group-gifts-bar";
import { giftCounts, giftSummaryLine, giftsFor } from "@/lib/gift-caps";
import { InviteGroupsPanel } from "@/components/invite-groups-panel";
import { PartyPlan } from "@/components/party-plan";
import { HostShell } from "@/components/host-shell";
import { BulkInviteEmailButton, EmailedStamp, InviteEmailButton } from "@/components/invite-email";
import { Icon } from "@/components/icons";
import { LocalTime } from "@/components/local-time";
import { ActivityFeed } from "@/components/activity-feed";
import { TeamsInfoRow } from "@/components/teams-info";
import { RichText } from "@/lib/rich-text";
import { GiftTrackingSummary, type TrackingSummary } from "@/components/gift-tracking-summary";
import { ShareInRoomRow } from "@/components/share-in-room";
import { TipCard } from "@/components/tip-card";
import { loadTipsSeen } from "@/lib/tips";
import {
  countHouseholdGroups,
  giftActivityItems,
  loadBreakouts,
  loadContactGroups,
  loadGiftEvents,
  loadGiftJoinRequests,
  loadLastPartyGuests,
  quickGroupsFrom,
} from "@/lib/v67-server";
import { ShareLinkPanel } from "@/components/share-link-panel";
import { ShowMeHow } from "@/components/show-me-how";
import { HostNameForm } from "@/components/host-name-form";
import { ShareRequests } from "@/components/share-requests";
import { loadActivity } from "@/lib/activity";
import { listSharedItems } from "@/lib/shared-items-server";
import { SharedList } from "@/components/shared-items/shared-list";
import { shareOrigin } from "@/lib/share-link-server";
import { PageFallback } from "@/components/page-fallback";
import { PartyCountdown } from "@/components/party-countdown";
import { RsvpBar, RsvpLegend } from "@/components/rsvp-bar";
import { SchemaNotice } from "@/components/schema-notice";
import { StatusBadge } from "@/components/status-badge";
import { TrackSantaCompactLink } from "@/components/track-santa-compact";
import { WhenText } from "@/components/when-text";
import { requireUser } from "@/lib/auth";
import { emailConfigured, formatFrom } from "@/lib/email/resend";
import { hostFirstName, resolveHostName, viaDisplayName } from "@/lib/host-name";
import { groupTextReminder } from "@/lib/messaging/gift-v2-messages";
import { formatPartyWhen } from "@/lib/format";
import { isSchemaOutdated } from "@/lib/db-error";
import { isLiveConfigured } from "@/lib/live-config";
import { smsConfigured } from "@/lib/messaging/providers";
import { partyClock, smsTime } from "@/lib/messaging/sms-copy";
import { formatZonedTime, opensMinutes, partyWindow, timeZoneCity } from "@/lib/party-time";
import { listContacts } from "@/lib/queries";
import { effective, typeBadges, type CardOffers } from "@/lib/invite-types";
import { loadInviteTypes, loadJoiningUndo } from "@/lib/invite-types-server";
import { categoryOf, exchangeAllowed, honoreeLine } from "@/lib/occasions";
import {
  first,
  statusOf,
  tallies,
  type ResponseEmbed,
} from "@/lib/rsvp";
import { getSiteOrigin, inviteUrl } from "@/lib/site";
import type { Card } from "@/lib/types";
import { isUuid } from "@/lib/validation";
import { deleteCard, removeInvitation, setLiveRoomLocked } from "./actions";
import { PlanGameRow } from "@/components/game-plan";
import type { GamePlan, OwnQuestion } from "@/lib/game/types";

export const metadata: Metadata = { title: "Card" };

type GuestRow = {
  id: string;
  token: string;
  recipient_name: string;
  contact_id: string;
  created_at: string;
  gift_opt_in: boolean;
  last_emailed_at: string | null;
  email_send_count: number;
  invite_type_id: string | null;
  sms_opt_in_at: string | null;
  sms_opt_out_at: string | null;
  guest_erased_at: string | null;
  contacts:
    | { email: string | null; phone: string | null }
    | { email: string | null; phone: string | null }[]
    | null;
  responses: ResponseEmbed | ResponseEmbed[] | null;
};

const NOTICES: Record<string, { text: string; tone: "success" | "error" }> = {
  created: { text: "Card created. Now share each guest's link.", tone: "success" },
  cohost_welcome: { text: "Welcome! You're now helping host this party.", tone: "success" },
  saved: { text: "Changes saved", tone: "success" },
  own_invite_failed: { text: "Your own invitation needs the site's latest update (migration 014).", tone: "error" },
  removed: { text: "Guest removed", tone: "success" },
  types_failed: {
    text: "Card created, but the invite types couldn't be saved. Open Edit to set them up.",
    tone: "error",
  },
  invites_failed: {
    text: "Card created, but some guests couldn't be added. Try adding them below.",
    tone: "error",
  },
  remove_failed: { text: "We couldn't remove that guest. Please try again.", tone: "error" },
  delete_failed: { text: "We couldn't delete this card. Please try again.", tone: "error" },
};

type SmsOverview = {
  invitation_id: string;
  phone: string | null;
  phone_source: "guest" | "contacts" | null;
  status: "not_opted_in" | "opted_in" | "unsubscribed" | "erased";
  invitation_count: number;
  last_invitation_at: string | null;
  reminder_sent_at: string | null;
  santa_sent_at: string | null;
  has_match: boolean;
  last_error: string | null;
};

type PageProps = {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ notice?: string | string[]; show?: string | string[] }>;
};

export default function CardDetailPage({ params, searchParams }: PageProps) {
  return (
    <Suspense fallback={<PageFallback label="Loading card…" />}>
      <CardDetail params={params} searchParams={searchParams} />
    </Suspense>
  );
}

function DetailRow({
  icon,
  label,
  children,
}: {
  icon: "calendar" | "pin" | "gift" | "envelope" | "video";
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="flex gap-3">
      <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-parchment text-berry">
        <Icon name={icon} className="h-4 w-4" />
      </span>
      <div className="min-w-0">
        <dt className="text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">{label}</dt>
        <dd className="mt-0.5">{children}</dd>
      </div>
    </div>
  );
}

async function CardDetail({ params, searchParams }: PageProps) {
  const { id } = await params;
  if (!isUuid(id)) notFound();

  const { notice, show: showParam } = await searchParams;
  const show = parseShow(showParam);
  const flash = typeof notice === "string" ? NOTICES[notice] : undefined;

  const { supabase, userId, email: hostEmail, signupName } = await requireUser();

  const [cardRes, guestsRes, contactsRes, origin, pairingsRes, sendsRes, inviteTypes, optOutsRes, profileRes, smsRes, activity, sharedRes] = await Promise.all([
    supabase.from("cards").select("*").eq("id", id).maybeSingle<Card>(),
    supabase
      .from("invitations")
      .select(
        "id, token, recipient_name, contact_id, created_at, gift_opt_in, last_emailed_at, email_send_count, invite_type_id, sms_opt_in_at, sms_opt_out_at, guest_erased_at, contacts(email, phone), responses(status, attend_mode, note, responded_at)",
      )
      .eq("card_id", id)
      .order("created_at", { ascending: true })
      .returns<GuestRow[]>(),
    listContacts(supabase),
    getSiteOrigin(),
    // RLS only returns pairings when the host has turned on "Show me the pairings".
    supabase
      .from("gift_assignments")
      .select("giver_invitation_id, recipient_invitation_id")
      .eq("card_id", id)
      .returns<{ giver_invitation_id: string; recipient_invitation_id: string }[]>(),
    supabase
      .from("gift_sends")
      .select("id, invitation_id, kind, channel, status, error, updated_at")
      .eq("card_id", id)
      .order("updated_at", { ascending: false })
      .limit(50)
      .returns<(Omit<GiftSendRow, "guest"> & { invitation_id: string })[]>(),
    loadInviteTypes(supabase, id),
    supabase.rpc("card_email_opt_outs", { p_card_id: id }),
    supabase.from("profiles").select("*").eq("id", userId).maybeSingle<{ display_name: string | null; username: string | null; first_name?: string | null; last_name?: string | null }>(),
    supabase.rpc("card_sms_overview", { p_card_id: id }),
    loadActivity(supabase, { cardId: id, limit: 30 }),
    listSharedItems(supabase, { token: null, cardId: id }),
  ]);

  if (isSchemaOutdated(cardRes.error) || isSchemaOutdated(guestsRes.error)) {
    return (
      <HostShell title="Card">
        <SchemaNotice />
      </HostShell>
    );
  }
  let card = cardRes.data;
  if (!card) notFound();

  // v6.6 gift exchange: draw names on page load once the join-by date has passed
  // (the daily cron does the same; whichever comes first wins, safely).
  const giftV2 = isGiftV2(card);
  if (giftV2 && card.ss_auto_draw && !card.ss_drawn_at && card.ss_join_by && partyClock(card.timezone).today > card.ss_join_by) {
    const drew = await supabase.rpc("gift_auto_draw_for_card", { p_card_id: card.id });
    const result = drew.data as { ok?: boolean } | null;
    if (result?.ok) {
      after(() => runGiftSends().catch((e) => console.error("gift sends", e)));
      const again = await supabase.from("cards").select("*").eq("id", id).maybeSingle<Card>();
      if (again.data) card = again.data;
    }
  }
  const [giftFlagsRes, groupsRes, progressRes, joiningUndo] = await Promise.all([
    // Separate so an older database (before migration 009) still loads the page.
    giftV2Enabled()
      ? supabase.from("invitations").select("id, gift_excluded").eq("card_id", id).returns<{ id: string; gift_excluded: boolean }[]>()
      : Promise.resolve({ data: [] as { id: string; gift_excluded: boolean }[], error: null }),
    giftV2
      ? supabase.from("gift_groups").select("id, name, gift_group_members(invitation_id)").eq("card_id", id).order("created_at")
      : Promise.resolve({ data: [], error: null }),
    giftV2 && card.ss_locked_at ? supabase.rpc("gift_progress_for_host", { p_card_id: id }) : Promise.resolve({ data: null, error: null }),
    loadJoiningUndo(supabase, id),
  ]);
  // v6.10 (migration 013): who added a mailing address (ids only) and "matched on the spot".
  // An error means the database hasn't had the update yet: both stay off.
  const addressRes = giftV2 ? await supabase.rpc("gift_address_flags", { p_card_id: id }) : { data: null, error: null };
  const instantMatch = Boolean(giftV2 && !addressRes.error && addressRes.data);
  const addressIds = instantMatch ? ((addressRes.data as string[] | null) ?? []) : null;
  // v6.7 (migration 010): each read ignores errors so an older database still loads the page.
  // v6.8 (migration 011): Amazon gift ideas show when the card has a gift exchange.
  const amazonOn = amazonWishlistOn() && Boolean(card.gift_grab_bag || card.gift_secret_santa || card.gift_mode === "grab_bag" || card.gift_mode === "secret_santa");
  const [joinRequests, householdCount, tipsSeen, giftEvents, contactGroups, lastParty, , morningRes, picksRes, shopRes] = await Promise.all([
    giftV2 ? loadGiftJoinRequests(supabase, id) : Promise.resolve([]),
    giftV2 ? countHouseholdGroups(supabase) : Promise.resolve(0),
    loadTipsSeen(supabase, userId),
    giftV2 ? loadGiftEvents(supabase, id) : Promise.resolve([]),
    loadContactGroups(supabase),
    loadLastPartyGuests(supabase, id),
    card.live_room_enabled ? loadBreakouts(supabase, id) : Promise.resolve({ rooms: [], ready: false }),
    card.live_room_enabled
      ? supabase.from("gift_sends").select("id", { count: "exact", head: true }).eq("card_id", id).eq("kind", "party_morning").eq("status", "sent")
      : Promise.resolve({ count: 0, error: null }),
    amazonOn ? supabase.rpc("card_gift_picks_for_host", { p_card_id: id }) : Promise.resolve({ data: null, error: { message: "off" } }),
    supabase.rpc("card_extras_v69", { p_card_id: id }),
  ]);
  const amazonReady = amazonOn && !picksRes.error;
  // v6.9 (migration 012): moments, manual replies, gift status, reminder, dial-in code. Null before 012.
  const extras = shopRes.error ? null : ((shopRes.data ?? null) as CardExtras | null);
  const hostPicks = (amazonReady ? ((picksRes.data ?? []) as HostPick[]) : []);
  const hostAmazonTag = amazonReady ? siteAmazonTag() : null;
  const excludedIds = new Set((giftFlagsRes.data ?? []).filter((r) => r.gift_excluded).map((r) => r.id));
  const giftGroups: GiftV2Group[] = ((groupsRes.data ?? []) as { id: string; name: string | null; gift_group_members: { invitation_id: string }[] | null }[]).map(
    (g) => ({ id: g.id, name: g.name, members: (g.gift_group_members ?? []).map((m) => m.invitation_id) }),
  );
  const giftProgress = (progressRes.data ?? null) as GiftV2Progress | null;
  // v6.24 (021): gift tracking counts. Ignored on an older database.
  const trackRes = await supabase.rpc("gift_tracking_summary", { p_card_id: id });
  const trackSummary = (trackRes.error ? null : trackRes.data) as TrackingSummary | null;
  // v6.12 (015): who already had their one reminder email. Ignored on an older database.
  const remindRes = await supabase.rpc("gift_remind_status", { p_card_id: id });
  const emailedIds = remindRes.error ? [] : (((remindRes.data as { emailed_ids?: string[] } | null)?.emailed_ids ?? []) as string[]);
  // v6.11 (migration 014): the host's own invitation, if made. Ignored on an older database.
  const ownRes = await supabase.from("invitations").select("id, gift_opt_in").eq("card_id", id).eq("is_host", true).maybeSingle<{ id: string; gift_opt_in: boolean }>();
  const ownInvite = ownRes.error ? undefined : (ownRes.data ?? undefined);
  const inPerson = card.in_person ?? true;
  const opens = opensMinutes(card.virtual_opens_minutes);
  const videoReady = isLiveConfigured();
  const mailReady = emailConfigured();
  // v6.21: kind of party, co-hosts, who's bringing what. Each read ignores errors before migration 018.
  const v621 = card as Card & { party_kind?: string | null; bring_list_enabled?: boolean | null; animated_background?: string | null };
  const [cohosts624, bringRes] = await Promise.all([
    supabase.rpc("cohosts_for_card_v624", { p_card_id: id }),
    supabase.rpc("bring_list_for_host", { p_card_id: id }),
  ]);
  // v6.24 (021) adds the email status; before 021 runs, the v6.21 list is used.
  const cohostsRes = cohosts624.error ? await supabase.rpc("cohosts_for_card", { p_card_id: id }) : cohosts624;
  const cohostMail = !cohosts624.error;
  const v621Ready = !cohostsRes.error && "party_kind" in card;
  const cohosts = (cohostsRes.data ?? null) as { is_owner: boolean; items: { id: string; email: string; accepted: boolean; emailed_at?: string | null; email_error?: string | null; sends?: number }[] } | null;
  const isOwner = card.owner_id === userId;
  const bring = (bringRes.data ?? null) as { enabled: boolean; items: { id: string; label: string; invitation_id: string | null; name: string | null; by_host: boolean }[] } | null;
  const partyKind: "gathering" | "online" = v621.party_kind === "online" ? "online" : "gathering";
  const online = partyKind === "online";
  // v6.23 (migration 020): Plan the game, for Online Parties only. Before 020 runs the row stays hidden.
  const gamePlanRes = online ? await supabase.from("card_game_plans").select("settings, own_questions").eq("card_id", id).maybeSingle() : null;
  const gamePlan =
    gamePlanRes && !gamePlanRes.error
      ? {
          plan: ((gamePlanRes.data as { settings?: GamePlan } | null)?.settings ?? {}) as GamePlan,
          own: ((gamePlanRes.data as { own_questions?: OwnQuestion[] } | null)?.own_questions ?? []) as OwnQuestion[],
        }
      : null;
  const bringIds = new Set((bring?.items ?? []).map((b) => b.invitation_id).filter(Boolean) as string[]);
  const grabReady = new Set((extras?.grab ?? []).filter((g) => g.ready).map((g) => g.invitation_id));
  // Profile of the creator, for the name guests see, even when a co-host is looking.
  const creatorRes = !isOwner ? await supabase.rpc("card_creator_identity", { p_card_id: id }) : { data: null, error: null };
  const creator = (creatorRes.data ?? null) as { first_name: string | null; last_name: string | null; display_name: string | null; username: string | null; email: string | null } | null;
  const hostInfo = creator
    ? resolveHostName({ firstName: creator.first_name, lastName: creator.last_name, displayName: creator.display_name, username: creator.username, signupName: null, email: creator.email })
    : resolveHostName({ firstName: profileRes.data?.first_name, lastName: profileRes.data?.last_name, displayName: profileRes.data?.display_name, username: profileRes.data?.username, signupName, email: hostEmail });

  // Short links use the public site URL (NEXT_PUBLIC_SITE_URL) so copied links never point at a preview host.
  const shareBase = (await shareOrigin()).replace(/\/$/, "");
  // v6.11: the host's own invitation reads "Daniel (you)" in the guest list.
  const guests = (guestsRes.data ?? []).map((g) => (ownInvite && g.id === ownInvite.id ? { ...g, recipient_name: g.recipient_name + " (you)" } : g));
  const invitedContactIds = new Set(guests.map((g) => g.contact_id));
  // v6.21: a co-host adds guests from the creator's contacts (their own contacts belong to them, not this party).
  const creatorContactIds = !isOwner ? new Set(((await supabase.from("contacts").select("id").eq("owner_id", card.owner_id).returns<{ id: string }[]>()).data ?? []).map((c) => c.id)) : null;
  const availableContacts = contactsRes.contacts.filter(
    (contact) => !invitedContactIds.has(contact.id) && (!creatorContactIds || creatorContactIds.has(contact.id)),
  );
  const counts = tallies(guests);
  // v6.17: the chips above the guest list (?show=). Only this card's own guests are ever in `guests`.
  const replied = counts.total - counts.pending;
  const whenLabel = formatPartyWhen(card.party_date, card.party_time);
  const previewUrl = guests[0] ? inviteUrl(origin, guests[0].token) : null;
  const partyWin = partyWindow(card);
  const nameOf = new Map(guests.map((g) => [g.id, g.recipient_name]));
  const pairings: GiftPairing[] = (pairingsRes.data ?? [])
    .map((p) => ({ giver: nameOf.get(p.giver_invitation_id) ?? "Guest", recipient: nameOf.get(p.recipient_invitation_id) ?? "Guest" }))
    .sort((a, b) => a.giver.localeCompare(b.giver));
  const sends: GiftSendRow[] = (sendsRes.data ?? []).map((s) => ({ ...s, guest: nameOf.get(s.invitation_id) ?? "Guest" }));
  const liveHref = `/cards/${card.id}/live`;
  const optedOut = new Set(((optOutsRes.data ?? []) as (string | { card_email_opt_outs: string })[]).map((r) => (typeof r === "string" ? r : r.card_email_opt_outs)));
  const offers: CardOffers = {
    in_person: inPerson,
    virtual: card.live_room_enabled,
    grab_bag: card.gift_grab_bag ?? card.gift_mode === "grab_bag",
    secret_santa: card.gift_secret_santa ?? card.gift_mode === "secret_santa",
  };
  // Texts (v6.3): site-wide opt-in status per guest from card_sms_overview (migration 006).
  const smsSchemaReady = !smsRes.error;
  const smsById = new Map(((smsRes.data ?? []) as SmsOverview[]).map((o) => [o.invitation_id, o]));
  const textStatusOf = (g: GuestRow): TextStatus => {
    if (g.guest_erased_at) return "erased";
    return smsById.get(g.id)?.status ?? "not_opted_in";
  };
  const { now: nowMs, today: todayInZone } = partyClock(card.timezone);
  // v6.8: the guest-row Text button sends from YuleRSVP for opted-in guests.
  const textingReady = smsSchemaReady && smsConfigured() && todayInZone <= card.party_date;
  const textRows: GuestTextRow[] = guests.map((g) => {
    const o = smsById.get(g.id);
    return {
      invitationId: g.id,
      name: g.recipient_name,
      phone: o?.phone ?? null,
      phoneSource: o?.phone_source ?? null,
      status: textStatusOf(g),
      invitationCount: o?.invitation_count ?? 0,
      lastInvitationAt: o?.last_invitation_at ?? null,
      reminderSentAt: o?.reminder_sent_at ?? null,
      santaSentAt: o?.santa_sent_at ?? null,
      hasMatch: o?.has_match ?? false,
      lastError: o?.last_error ?? null,
    };
  });
  const typeById = new Map(inviteTypes.map((t) => [t.id, t]));
  const defaultTypeId = inviteTypes.find((t) => t.is_default)?.id ?? inviteTypes[0]?.id ?? null;
  const typeOf = (g: GuestRow) => typeById.get(g.invite_type_id ?? defaultTypeId ?? "") ?? null;
  const flagsOf = (g: GuestRow) => {
    const gx = giftsFor(typeOf(g), offers);
    return {
      grab: offers.grab_bag && (grabReady.has(g.id) || (gx.grab_bag && statusOf(g) === "accepted")),
      santa: offers.secret_santa && gx.secret_santa && g.gift_opt_in,
      texts: textStatusOf(g) === "opted_in",
      bringing: bringIds.has(g.id),
    };
  };
  const shownGuests = guests.filter((g) => matchesShowV621(g, show, flagsOf(g)));
  const chipCounts = (() => {
    const c = { ...filterCounts(guests) };
    for (const g of guests) {
      const f = flagsOf(g);
      if (f.grab) c.grab += 1;
      if (f.santa) c.santa += 1;
      if (f.texts) c.texts += 1;
      else if (textStatusOf(g) !== "erased") c.notexts += 1;
      if (f.bringing) c.bringing += 1;
    }
    return c;
  })();
  // v6.9: replies the host marked, and who's dropping in for which moment.
  const hostSet = new Set(extras?.host_set ?? []);
  const cardMoments = momentsFor(extras?.moments, card.category);
  const picksBy = new Map<string, string[]>();
  const pickersByKey: Record<string, string[]> = {};
  for (const p of extras?.picks ?? []) (pickersByKey[p.key] ??= []).push(guests.find((g) => g.id === p.invitation_id)?.recipient_name ?? "Guest");
  for (const p of extras?.picks ?? []) picksBy.set(p.invitation_id, [...(picksBy.get(p.invitation_id) ?? []), momentLabel(cardMoments, p.key)]);
  const cat = categoryOf(card.category);
  const honoree = honoreeLine(cat.id, card.honoree_name, card.honoree_age);
  const joining = usesJoiningChoice(inviteTypes) && joinChoicesFor(inPerson, card.live_room_enabled).length > 0;
  const joiningTypes = joining
    ? JOIN_KEYS.flatMap((k) => {
        const t = inviteTypes.find((x) => x.system_key === k);
        return t ? [{ ...t, name: joinLabelFor(k, !online) }] : [];
      })
    : inviteTypes;
  const giftWord = giftName(card.category, true);
  // v6.21: a stored invite type name like "Far away + Secret Santa" reads "gift exchange" when the occasion is not Christmas.
  const occasionName = (n: string) => (giftWord === "Secret Santa" ? n : n.replace(/Secret Santa/g, "gift exchange"));
  const unsentWithEmail = guests.filter((g) => !g.last_emailed_at && first(g.contacts)?.email && !optedOut.has(g.id)).length;
  const step = nextStep({
    cardId: card.id,
    today: todayInZone,
    partyDate: card.party_date,
    category: card.category,
    hasRoom: card.live_room_enabled,
    guests: guests.length,
    replied,
    unsentWithEmail,
    neverInvited: guests.filter((g) => !g.last_emailed_at).length,
    hostNameMissing: hostInfo.neutral,
    gift: {
      on: offers.secret_santa,
      v2: giftV2,
      joinBy: card.ss_join_by ?? null,
      drawn: Boolean(card.ss_drawn_at),
      locked: Boolean(card.ss_locked_at),
      note: card.ss_draw_note ?? null,
    },
  });
  const sharedItems = sharedRes.ok ? sharedRes.items : [];
  const activityItems = [...activity.items, ...giftActivityItems(giftEvents, card.id, card.title, giftName(card.category, false))]
    .sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0))
    .slice(0, 30);
  const morningPeople = guests.filter((g) => {
    const r = first(g.responses);
    if (!first(g.contacts)?.email || optedOut.has(g.id) || g.guest_erased_at) return false;
    return !r || r.status === "pending" || ((r.status === "accepted" || r.status === "tentative") && (r.attend_mode === "virtual" || (!r.attend_mode && !inPerson)));
  }).length;
  const morningEmail = card.live_room_enabled && "party_morning_email" in card
    ? { on: card.party_morning_email !== false, sent: morningRes.count ?? 0, people: morningPeople }
    : null;
  const guestContactIds = new Set(guests.map((g) => g.contact_id).filter(Boolean));
  const quickGroups = quickGroupsFrom(contactGroups.groups, lastParty)
    .map((q) => ({ ...q, memberIds: q.memberIds.filter((m) => !guestContactIds.has(m)) }))
    .filter((q) => q.memberIds.length > 0);
  const virtualOnlyGuests = guests.filter((g) => {
    const t = typeOf(g);
    return t ? !effective(t, offers).sees_address : false;
  }).length;

  return (
    <HostShell
      eyebrow={
        <Link href="/cards" className="inline-flex items-center gap-1 hover:text-berry">
          <Icon name="chevronRight" className="h-3 w-3 rotate-180" />
          All cards
        </Link>
      }
      title={card.title}
      subtitle={<WhenText date={card.party_date} time={card.party_time} />}
      actions={
        <>
          <Link href={`/cards/${card.id}/edit`} className="btn btn-outline">
            <Icon name="edit" className="h-4 w-4" />
            Edit the invitation
          </Link>
          {card.live_room_enabled && (
            <Link href={liveHref} className="btn btn-pine">
              <Icon name="video" className="h-4 w-4" />
              {online ? "Open the party room" : "Open the drop-in room"}
            </Link>
          )}
        </>
      }
    >
      {flash && <FlashToast message={flash.text} tone={flash.tone} />}

      {/* v6.21: what hosts reach for most, always at the top. */}
      <section className="mb-4 flex flex-col gap-3 rounded-2xl bg-white p-4 shadow-card ring-1 ring-line/60 sm:flex-row sm:items-center" data-testid="top-actions" aria-label="Invite link">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-pine/10 text-pine">
            <Icon name="link" className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-pine">
              Invite link
              <span className="rounded-full bg-parchment px-2 py-0.5 text-[11px] font-semibold text-berry" data-testid="party-kind-badge">
                {online ? "Online Party" : "Gathering"}
              </span>
              {!isOwner && <span className="rounded-full bg-frost/10 px-2 py-0.5 text-[11px] font-semibold text-frost" data-testid="cohost-badge">You&apos;re a co-host</span>}
            </p>
            {card.share_code ? (
              <p className="truncate text-sm text-muted" data-testid="top-share-url">{shareBase.replace(/^https?:\/\//, "") + "/i/" + card.share_code}</p>
            ) : (
              <p className="text-sm text-muted">The invite link is almost ready.</p>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {card.share_code && card.share_enabled !== false && !hostInfo.neutral && (
            <CopyButton text={shareBase + "/i/" + card.share_code} label="Copy invite link" toastMessage="Invite link copied" className="btn btn-pine" iconClassName="h-4 w-4" />
          )}
          {card.share_code && card.share_enabled === false && (
            <a href="#settings" className="btn btn-outline">The invite link is off. Turn it on</a>
          )}
          {hostInfo.neutral && (
            <a href="#your-name" className="btn btn-outline">Add your name to copy the link</a>
          )}
          {previewUrl && (
            <a href={previewUrl} target="_blank" rel="noopener noreferrer" className="btn btn-outline" data-testid="see-what-guests-see">
              <Icon name="eye" className="h-4 w-4" />
              See what guests see
            </a>
          )}
        </div>
      </section>

      {/* On party day the Today card is the next step, so the bar steps aside. */}
      {!(todayInZone === card.party_date && partyWin) && <NextStepBar step={step} />}


      {/* v6.21: one sentence instead of the Replies dashboard and the texts section. */}
      <section className="surface mt-2 p-5 sm:p-6" aria-label="Replies" data-testid="replies-summary">
        <ReplySentence
          total={counts.total}
          replied={replied}
          basePath={"/cards/" + card.id}
          parts={[
            ...(inPerson ? [{ show: "in_person" as const, count: counts.in_person, words: "coming in person" }] : []),
            ...(card.live_room_enabled ? [{ show: "virtual" as const, count: counts.virtual, words: online ? "joining" : "dropping in" }] : []),
            ...(chipCounts.maybe > 0 ? [{ show: "maybe" as const, count: chipCounts.maybe, words: "said maybe" }] : []),
            { show: "declined" as const, count: counts.declined, words: "can't make it" },
            { show: "pending" as const, count: counts.pending, words: "haven't answered" },
          ]}
        />
      </section>
      {/* Guests */}
      <section className="mt-6 scroll-mt-24" id="guests" data-testid="guest-section">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl font-semibold">Guests</h2>
            <p className="mt-1 max-w-2xl text-sm text-muted">
              Each guest has a private link. <strong className="font-semibold text-pine">Send invite</strong> emails a
              polished invitation from {viaDisplayName(hostInfo)} with replies coming to you. <strong className="font-semibold text-pine">Copy</strong>{" "}
              and <strong className="font-semibold text-pine">Text</strong> let you share a link yourself (Text opens Messages on your phone). Guests marked{" "}
              <strong className="font-semibold text-pine">Gets texts</strong> means they chose YuleRSVP texts, so for them Text sends the invitation from YuleRSVP instead of emailing. More text options are in{" "}
              <a href="#texts" className="font-semibold text-berry hover:underline">Texts</a> below. Everyone else gets it by email, with an optional text sign-up on their invitation page. Nothing goes out until you click.
            </p>
          </div>
        </div>

        {!tipsSeen.has("guests") && (
          <div className="mt-4 max-w-2xl">
            <TipCard id="guests" title="Adding guests">
              Pick people from your contacts. Save them in groups, like Family or Work, and next time the whole group is one tap. Nothing is sent until you press Send invite.
            </TipCard>
          </div>
        )}
        <section id="add-guests" className="surface mt-4 scroll-mt-24 p-6">
          <h2 className="font-display text-xl font-semibold">Add guests</h2>
          {contactsRes.contacts.length === 0 ? (
            <p className="mt-2 text-sm text-muted">
              You have no contacts yet.{" "}
              <Link href="/contacts" className="font-semibold text-berry hover:underline">
                Add contacts
              </Link>{" "}
              first.
            </p>
          ) : availableContacts.length === 0 ? (
            <p className="mt-2 text-sm text-muted">
              Every contact is already on this card.{" "}
              <Link href="/contacts" className="font-semibold text-berry hover:underline">
                Add another contact
              </Link>
              .
            </p>
          ) : (
            <div className="mt-4">
              <AddGuestsForm
                cardId={card.id}
                contacts={availableContacts}
                types={
                  joining
                    ? joiningTypes.map((t) => ({ id: t.id, name: t.name, is_default: t.is_default, summary: "" }))
                    : usesJoiningChoice(inviteTypes)
                      ? []
                      : inviteTypes.map((t) => ({ id: t.id, name: occasionName(t.name), is_default: t.is_default, summary: typeBadges(t, offers, giftName(card.category)).join(", ") }))
                }
                joining={joining}
                groups={quickGroups}
                invitedCount={guests.length}
              />
            </div>
          )}
        </section>

        {guests.length > 0 && (
          <GroupGiftsBar
            cardId={card.id}
            summary={giftSummaryLine(giftCounts(guests, inviteTypes, offers), offers, giftName(card.category)) || "No gifts on this card"}
            groups={contactGroups.groups
              .map((gr) => ({ id: gr.id, name: gr.name, count: guests.filter((g) => g.contact_id && gr.memberIds.includes(g.contact_id)).length }))
              .filter((gr) => gr.count > 0)}
            types={(joining ? joiningTypes : inviteTypes.filter((it) => !it.retired_at)).map((it) => ({
              id: it.id,
              name: occasionName(it.name),
              hint: joining && it.system_key ? joinHintFor(it.system_key, !online, { giftWord: giftName(card.category), noExchange: !exchangeAllowed(card.category) }) : typeBadges(it, offers, giftName(card.category)).join(", "),
            }))}
          />
        )}

        {guests.length > 0 && (
          <div className="surface mt-4 flex flex-wrap items-center justify-between gap-4 p-5">
            <div className="min-w-0">
              <p className="font-display text-lg font-semibold">Ready to send?</p>
              <p className="text-sm text-muted">
                Emails come from <span className="font-medium text-pine">{viaDisplayName(hostInfo)}</span>
                {hostEmail ? <> and replies go to you.</> : "."}
              </p>
            </div>
            <BulkInviteEmailButton
              cardId={card.id}
              configured={mailReady}
              from={formatFrom(viaDisplayName(hostInfo))}
              replyTo={hostEmail}
              hostNameMissing={hostInfo.neutral}
              recipients={guests.flatMap((g) => {
                const address = first(g.contacts)?.email;
                return !g.last_emailed_at && address && !optedOut.has(g.id) ? [{ name: g.recipient_name, email: address }] : [];
              })}
            />
          </div>
        )}

        {guests.length === 0 ? (
          <div className="surface mt-4 flex flex-col items-center px-6 py-12 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-parchment text-berry">
              <Icon name="users" className="h-6 w-6" />
            </span>
            <h3 className="mt-4 font-display text-xl font-semibold">Who&apos;s on the list?</h3>
            <p className="mt-1 max-w-sm text-sm text-muted">
              Add guests above. Each one gets a private link you can email, text, or copy.
            </p>
          </div>
        ) : (
          <>
          {guests.length > 1 && <GuestSearch listId="guest-list-box" />}
          {guests.length > 1 && (
                    <GuestFilter
            counts={chipCounts}
            active={show}
            shown={shownGuests.length}
            chips={{ grab: offers.grab_bag && !online, santa: offers.secret_santa, texts: smsSchemaReady, bringing: Boolean(bring?.enabled) && !online, online: card.live_room_enabled, inPerson }} santaLabel={giftWord === "Secret Santa" ? undefined : "In the gift exchange"}
            virtualLabel={online ? undefined : "Dropping in"}
          />
          )}
          <div className="surface mt-3 max-h-[42rem] overflow-y-auto overscroll-contain" id="guest-list-box" data-testid="guest-list-box">
            {shownGuests.length === 0 && (
              <p className="px-5 py-8 text-center text-sm text-muted" data-testid="guest-filter-empty">
                No one is in this group right now. Tap <strong className="font-semibold text-pine">Everyone</strong> to see the whole list.
              </p>
            )}
            <ul className="divide-y divide-line/40" data-testid="guest-rows">
              {shownGuests.map((guest) => {
                const response = first(guest.responses);
                const contact = first(guest.contacts);
                const url = inviteUrl(origin, guest.token);
                const status = statusOf(guest);
                const mode = response?.attend_mode ?? null;
                const setByHost = hostSet.has(guest.id);
                const t = typeOf(guest);
                const e = t ? effective(t, offers) : null;
                const current: HostReplyChoice =
                  status === "accepted" ? (mode === "virtual" ? "virtual" : "in_person") : status === "tentative" ? "tentative" : status === "declined" ? "declined" : "pending";
                const dropping = picksBy.get(guest.id) ?? [];
                const typeSelect = joining ? (
                  <GuestTypeSelect
                    cardId={card.id}
                    invitationId={guest.id}
                    name={guest.recipient_name}
                    value={guest.invite_type_id ?? defaultTypeId}
                    types={joiningTypes.map((jt) => ({ id: jt.id, name: occasionName(jt.name) }))}
                    label="Can join:"
                  />
                ) : inviteTypes.length > 1 && !usesJoiningChoice(inviteTypes) ? (
                  <GuestTypeSelect
                    cardId={card.id}
                    invitationId={guest.id}
                    name={guest.recipient_name}
                    value={guest.invite_type_id ?? defaultTypeId}
                    types={inviteTypes.map((it) => ({ id: it.id, name: occasionName(it.name) }))}
                  />
                ) : null;
                return (
                  <li key={guest.id} className="relative px-4 py-4 transition hover:bg-cream-50/70 sm:px-5" data-testid="guest-row" data-guest-search={[guest.recipient_name, contact?.email ?? "", contact?.phone ?? "", smsById.get(guest.id)?.phone ?? ""].join(" ")}>
                    <div className="grid gap-3 pr-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-6">
                      {/* Who, and their reply */}
                      <div className="flex min-w-0 items-start gap-3">
                        <Avatar name={guest.recipient_name} />
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold leading-snug break-words text-pine">
                            {guest.recipient_name}
                            {card.gift_mode === "secret_santa" && guest.gift_opt_in && (
                              <span title={"In the " + giftWord} className="ml-1.5 inline-block align-[-2px] text-berry">
                                <Icon name="gift" className="h-3.5 w-3.5" />
                                <span className="sr-only">{"(in the " + giftWord + ")"}</span>
                              </span>
                            )}
                          </p>
                          <GuestContact email={contact?.email} phone={contact?.phone} textPhone={smsById.get(guest.id)?.phone_source === "guest" ? smsById.get(guest.id)?.phone : null} />
                          <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1">
                            <StatusBadge status={status} mode={mode} virtualLabel={online ? undefined : "Dropping in"} />
                            <span className="text-[11px] text-muted">
                              {response?.responded_at ? <LocalTime iso={response.responded_at} /> : "No reply yet"}
                              {setByHost && <span data-testid="set-by-host"> · set by you</span>}
                            </span>
                          </div>
                          {dropping.length > 0 && (
                            <p className="mt-1 text-xs text-frost" data-testid="row-moments">
                              <Icon name="video" className="mr-1 inline h-3 w-3 align-[-1px]" />
                              Dropping in for {dropping.join(" and ").toLowerCase()}
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Their note, how they're invited, and texts/email status */}
                      <div className="min-w-0 pl-[3.25rem] lg:pl-0">
                        {response?.note ? (
                          <p className="line-clamp-3 text-sm text-pine/80 italic">&ldquo;{response.note}&rdquo;</p>
                        ) : null}
                        <div className="mt-1 flex flex-wrap items-center gap-2 first:mt-0">
                          {typeSelect}
                          {(offers.grab_bag || offers.secret_santa) && (
                            <span className="text-[11px] text-muted" data-testid="guest-gifts">
                              {(() => {
                                const gx = giftsFor(t, offers);
                                const parts = [gx.grab_bag ? "Grab bag" : null, gx.secret_santa ? (guest.gift_opt_in && giftWord === "Secret Santa" ? "In Secret Santa" : giftWord === "Secret Santa" ? "Secret Santa" : guest.gift_opt_in ? "In the gift exchange" : "Gift exchange") : null].filter(Boolean);
                                return parts.length ? parts.join(" · ") : "No gifts";
                              })()}
                            </span>
                          )}
                          {textStatusOf(guest) !== "erased" && (
                            <a href="#texts" className="hover:opacity-80" title={textStatusOf(guest) === "opted_in" ? "Gets texts: you can text the invitation instead of emailing it" : "Not texting: email the invitation"}>
                              <TextStatusChip status={textStatusOf(guest)} />
                            </a>
                          )}
                          {optedOut.has(guest.id) && <span className="invite-chip bg-berry/10 py-0.5 text-[10px] text-berry">No emails</span>}
                          {guest.guest_erased_at && <span className="invite-chip bg-line/30 py-0.5 text-[10px] text-muted">Erased their details</span>}
                          {giftV2 && !card.ss_drawn_at && (
                            <GiftExcludeButton cardId={card.id} invitationId={guest.id} name={guest.recipient_name} excluded={excludedIds.has(guest.id)} giftWord={giftWord} />
                          )}
                        </div>
                        <EmailedStamp at={guest.last_emailed_at} count={guest.email_send_count} />
                      </div>
                    </div>

                    {/* One tidy row of actions that wraps on a phone */}
                    <div className="mt-3 flex flex-wrap items-center gap-2 sm:pl-[3.25rem]" data-testid="guest-actions">
                      <InviteEmailButton
                        cardId={card.id}
                        invitationId={guest.id}
                        name={guest.recipient_name}
                        email={contact?.email ?? null}
                        emailed={Boolean(guest.last_emailed_at)}
                        configured={mailReady}
                        optedOut={optedOut.has(guest.id)}
                        needsName={hostInfo.neutral}
                      />
                      <div className="flex min-w-0 basis-full sm:basis-auto sm:flex-none">
                        <GuestShareLinks
                          url={url}
                          recipientName={guest.recipient_name}
                          cardTitle={card.title}
                          when={whenLabel}
                          phone={contact?.phone ?? null}
                          locked={hostInfo.neutral}
                          twilio={textingReady && textStatusOf(guest) === "opted_in" ? { cardId: card.id, invitationId: guest.id } : null}
                        />
                      </div>
                      {extras && !guest.guest_erased_at && (
                        <HostReplyMenu
                          cardId={card.id}
                          invitationId={guest.id}
                          name={guest.recipient_name}
                          inPerson={e ? e.in_person : inPerson}
                          virtual={e ? e.virtual : card.live_room_enabled}
                          current={current}
                          gifts={v621Ready ? { grab: offers.grab_bag && !online && (e ? e.in_person : inPerson), grabOn: grabReady.has(guest.id), santa: offers.secret_santa, santaOn: guest.gift_opt_in, santaWord: giftName(card.category) } : null}
                          dropIn={!online}
                        />
                      )}
                      <form action={removeInvitation} className="absolute top-3 right-3 sm:right-4">
                        <input type="hidden" name="card_id" value={card.id} />
                        <input type="hidden" name="invitation_id" value={guest.id} />
                        <ConfirmButton
                          message={`Remove ${guest.recipient_name} from this card? Their invite link will stop working and any reply will be deleted.`}
                          className="icon-btn text-muted hover:bg-berry/10 hover:text-berry"
                        >
                          <Icon name="trash" className="h-4 w-4" />
                          <span className="sr-only">Remove {guest.recipient_name}</span>
                        </ConfirmButton>
                      </form>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
          </>
        )}
      </section>


      {/* v6.11: the host is a guest at their own party too. */}
      <section className="mt-6 mb-6 flex flex-wrap items-center gap-3 rounded-2xl bg-parchment/60 px-4 py-3 ring-1 ring-gold/30" data-testid="own-invitation" aria-label="Your own invitation">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-berry text-cream">
          <Icon name="envelope" className="h-4 w-4" />
        </span>
        <p className="min-w-0 flex-1 text-sm">
          <span className="block font-semibold text-pine">Your own invitation</span>
          <span className="text-muted">
            {ownInvite
              ? (ownInvite.gift_opt_in ? `You're in the ${giftWord}. ` : "") + "Reply, make a wish and see who you're shopping for, like your guests."
              : offers.secret_santa
                ? `You're part of the party and the ${giftWord}. Make a wish and see your person, like your guests.`
                : "See your party exactly as your guests do, and reply for yourself."}
          </span>
        </p>
        <a href={`/cards/${card.id}/me`} className="btn btn-sm btn-outline" data-testid="open-own-invitation">
          Open my invitation
        </a>
      </section>

      {todayInZone === card.party_date && partyWin && (
        <div className="mb-6">
          <HostTodayCard
            cardId={card.id}
            startsAt={partyWin.startsAt}
            endsAt={partyWin.endsAt}
            opensMinutes={opens}
            timeZone={card.timezone}
            hasRoom={card.live_room_enabled}
            inPerson={inPerson}
            comingInPerson={counts.in_person}
            joiningOnline={counts.virtual}
            giftWord={giftWord}
            giftDrawn={offers.secret_santa ? Boolean(card.ss_locked_at || card.ss_drawn_at) : null}
            remindersSent={textRows.some((r) => Boolean(r.reminderSentAt))}
            textableGuests={textRows.filter((r) => r.status === "opted_in").length}
            sharedCount={sharedItems.length}
            morningEmail={morningEmail}
            santaMoment={cat.santaTracker === true && (card.party_date ?? "").endsWith("-12-24")}
            moments={card.live_room_enabled && inPerson ? cardMoments : []}
            startTime={card.party_time}
          />
          {extras && card.live_room_enabled && inPerson && <MomentsToday moments={cardMoments} pickers={pickersByKey} />}
        </div>
      )}

      {/* v6.21: the tools each kind of party uses. */}
      {!online && (
        <div className="mt-6 grid gap-6" data-testid="gathering-tools">
          <BringListHost
            cardId={card.id}
            enabled={Boolean(bring?.enabled)}
            items={bring?.items ?? []}
            ready={v621Ready && !bringRes.error}
            guests={guests.filter((g) => !g.guest_erased_at && statusOf(g) !== "declined").map((g) => ({ id: g.id, name: g.recipient_name }))}
          />
          {!offers.grab_bag && (
            <p className="rounded-2xl bg-parchment/50 px-5 py-3 text-sm text-muted" data-testid="no-grab-bag">
              No grab bag for this party.{" "}
              <Link href={`/cards/${card.id}/edit`} className="font-semibold text-berry hover:underline">
                Edit
              </Link>
            </p>
          )}
      {/* v6.9: drop-in moments (migration 012). v6.11: for an in-person party with a call only. */}
      {!online && extras && card.live_room_enabled && inPerson && (
        <div className="mt-6">
          <MomentsHostPanel
            cardId={card.id}
            rows={extras.moments}
            category={card.category}
            pickers={pickersByKey}
            phone={dialinFor(extras.dialin_code)}
            party={{ startTime: card.party_time?.slice(0, 5) ?? null, endTime: card.party_end_time?.slice(0, 5) ?? null, timezone: card.timezone }}
            opens={"virtual_opens_lead" in card ? { lead: card.virtual_opens_lead ?? card.virtual_opens_minutes ?? 30, anchor: card.virtual_opens_anchor ?? null } : null}
          />
        </div>
      )}

        </div>
      )}
      {online && (
        <section className="surface mt-6 p-5 sm:p-6" data-testid="online-tools">
          <h2 className="flex items-center gap-2 font-display text-2xl font-semibold">
            <Icon name="video" className="h-5 w-5 text-frost" />
            Getting ready for the Online Party
          </h2>
          <dl className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl bg-parchment/50 px-4 py-3 sm:col-span-2">
              <dt className="text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">Join link for guests</dt>
              <dd className="mt-0.5 break-all font-display text-lg text-pine" data-testid="online-join-link">
                {card.share_code ? shareBase + "/i/" + card.share_code : "Add your name so the invite link turns on."}
              </dd>
              <dd className="mt-1 text-sm text-muted">Guests open this link and tap Join when it&apos;s time.</dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">Start time</dt>
              <dd className="mt-0.5 font-display text-lg text-pine"><WhenText date={card.party_date} time={card.party_time} /></dd>
            </div>
            <div>
              <dt className="text-[11px] font-semibold tracking-[0.18em] text-muted uppercase">Who&apos;s joining</dt>
              <dd className="mt-0.5 font-display text-lg text-pine">{counts.accepted} joining{counts.pending ? ", " + counts.pending + " haven't answered" : ""}</dd>
            </div>
          </dl>
          {card.live_room_enabled && (
            <div className="mt-4 flex flex-wrap gap-2">
              <Link href={liveHref} className="btn btn-pine">
                <Icon name="video" className="h-4 w-4" />
                Open the party room
              </Link>
              <Link href={`/check?from=${encodeURIComponent(`/cards/${card.id}`)}`} className="btn btn-outline" data-testid="online-test-camera">
                Test your camera and sound
              </Link>
            </div>
          )}

          <div className="mt-6 border-t border-line/50 pt-5" data-testid="online-prep">
            <h3 className="font-display text-lg font-semibold text-pine">What to prepare ahead</h3>
            <div className="mt-2 grid gap-2">
              {card.live_room_enabled && <ShareInRoomRow cardId={card.id} items={sharedItems} />}
              {!card.live_room_enabled && (
                <p className="rounded-2xl bg-parchment/50 px-4 py-3 text-sm text-muted">
                  The party room is off, so recipes can&apos;t be shared yet.{" "}
                  <Link href={`/cards/${card.id}/edit`} className="font-semibold text-berry hover:underline">Turn it on</Link>
                </p>
              )}
              <p className="rounded-2xl bg-parchment/50 px-4 py-3 text-sm text-ink/80" data-testid="online-gift-shopping">
                {offers.secret_santa ? (
                  <>
                    {giftWord} shopping: once names are drawn, each guest sees gift ideas for their person, sorted by your price limit and what that person likes.{" "}
                    <a href="#gift" className="font-semibold text-berry hover:underline">See the {giftWord}</a>
                  </>
                ) : (
                  <>
                    No {giftWord.toLowerCase()} for this party.{" "}
                    <Link href={`/cards/${card.id}/edit`} className="font-semibold text-berry hover:underline">Edit</Link>
                  </>
                )}
              </p>
              {card.live_room_enabled && (card as { party_kind?: string | null }).party_kind === "online" && <TeamsInfoRow />}
              {gamePlan && card.live_room_enabled && (
                <PlanGameRow cardId={card.id} category={card.category ?? ""} honoreeName={card.honoree_name ?? null} plan={gamePlan.plan} own={gamePlan.own} />
              )}
              <p className="rounded-2xl bg-parchment/50 px-4 py-3 text-sm text-ink/80" data-testid="online-guest-test-note">
                Guests can test their camera and sound from their invitation before the party starts, so everyone is ready on time.
              </p>
            </div>
          </div>
        </section>
      )}

      {/* Gift exchange */}
      <div className="mt-6">
        {giftV2 ? (
          <GiftHostPanelV2
            card={card}
            guests={guests.map((g) => ({
              id: g.id,
              name: g.recipient_name,
              status: statusOf(g),
              optedIn: g.gift_opt_in,
              excluded: excludedIds.has(g.id),
              hasEmail: Boolean(first(g.contacts)?.email),
            }))}
            groups={giftGroups}
            progress={giftProgress}
            pairings={pairings}
            sends={sends}
            requests={joinRequests}
            householdGroups={householdCount}
            showTip={!tipsSeen.has("gift")}
            hideProgress={Boolean(extras && extras.santa.length > 0)}
            instant={instantMatch}
            addressIds={addressIds}
          />
        ) : null}
        {giftV2 && trackSummary && trackSummary.givers > 0 && <GiftTrackingSummary s={trackSummary} />}
        {giftV2 ? null : (
          <div id="gift" className="scroll-mt-24">
            <GiftHostPanel
              card={card}
              guests={guests.map((g) => ({ id: g.id, name: g.recipient_name, status: statusOf(g), optedIn: g.gift_opt_in }))}
              pairings={pairings}
              sends={sends}
              offerJoinBy={giftV2Enabled() && card.gift_mode === "secret_santa" && !card.ss_join_by}
            />
          </div>
        )}
      </div>

      {extras && (extras.santa.length > 0 || extras.grab.length > 0) && (
        <div className="mt-6">
          <GiftStatusPanel
            cardId={card.id}
            santa={extras.santa.map((s) => ({ id: s.invitation_id, name: nameOf.get(s.invitation_id) ?? "Guest", ready: s.ready }))}
            grab={extras.grab.map((s) => ({ id: s.invitation_id, name: nameOf.get(s.invitation_id) ?? "Guest", ready: s.ready }))}
            nudgedAt={extras.nudged_at}
            timeZone={card.timezone || "America/New_York"}
            emailReady={mailReady}
            santaWord={giftWord}
            today={todayInZone}
            partyDate={card.party_date}
            emailedIds={emailedIds}
            groupText={groupTextReminder({
              title: card.title,
              partyDate: card.party_date,
              today: todayInZone,
              hostFirst: hostInfo.neutral ? null : hostFirstName(hostInfo.name),
              link: card.share_code ? shareBase + "/i/" + card.share_code : "",
              santaWord: giftWord,
            })}
          />
        </div>
      )}

      {amazonReady && (
        <div className="mt-6">
          <AmazonPicksPanel cardId={card.id} picks={hostPicks} tag={hostAmazonTag} images={amazonImagesOn()} secretSanta={offers.secret_santa} santaWord={giftName(card.category)} />
        </div>
      )}

      <details className="group mt-8 rounded-2xl bg-white/60 ring-1 ring-line/60 [&_summary::-webkit-details-marker]:hidden" data-testid="more-details">
        <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4 font-display text-lg font-semibold text-pine sm:px-6">
          Invitation details, countdown and settings
          <Icon name="chevronRight" className="h-4 w-4 transition group-open:rotate-90" />
        </summary>
        <div className="px-3 pb-5 sm:px-5">
          <div className="surface mb-4 p-5">
            <PartyKindSwitch cardId={card.id} kind={partyKind} />
          </div>
      <div className="grid gap-6">
        {/* Card summary */}
        <section className="surface overflow-hidden">
          <div className="grid gap-0 sm:grid-cols-[13rem_minmax(0,1fr)]">
            <div className="flex items-center justify-center bg-parchment/70 p-6">
              <CardArt
                design={card.design}
                className="h-40 w-40 rounded-2xl shadow-card ring-4 ring-white sm:h-44 sm:w-44"
              />
            </div>
            <div className="p-6">
              <blockquote className="font-display text-2xl leading-snug text-pine">
                &ldquo;{card.greeting}&rdquo;
              </blockquote>
              <dl className="mt-6 grid gap-5 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <DetailRow icon="calendar" label="When">
                    <span className="font-display text-xl leading-snug">
                      <WhenText date={card.party_date} time={card.party_time} />
                    </span>
                  </DetailRow>
                </div>
                {inPerson && (
                  <DetailRow icon="pin" label="Where">
                    <span className="whitespace-pre-wrap">{card.party_address}</span>
                    {virtualOnlyGuests > 0 && (
                      <span className="mt-1 flex items-center gap-1.5 text-xs text-muted">
                        <Icon name="lock" className="h-3 w-3" />
                        {online ? <>Hidden from {virtualOnlyGuests} {virtualOnlyGuests === 1 ? "guest" : "guests"}</> : <>Hidden from {virtualOnlyGuests} {virtualOnlyGuests === 1 ? "guest who drops" : "guests who drop"} in by video or phone</>}
                      </span>
                    )}
                  </DetailRow>
                )}
                {card.live_room_enabled && (
                  <DetailRow icon="video" label={online ? "Where" : "Drop in"}>
                    <span>{online ? "Online, everyone together on screen" : "Family who can't be there can drop in by video or phone to say hi"}</span>
                  </DetailRow>
                )}
                {giftV2 && card.ss_join_by && !card.ss_drawn_at && (
                  <DetailRow icon="gift" label="Gift exchange">
                    <span>Join by {longDay(card.ss_join_by)}</span>
                  </DetailRow>
                )}
                {card.special_instructions && (
                  <DetailRow icon="gift" label="Good to know">
                    <RichText text={card.special_instructions} format={card.message_format === "basic" ? "basic" : "plain"} className="text-muted" />
                  </DetailRow>
                )}
              </dl>
              {/* v6.5: the occasion / design / delivery chips were internal labels; only the honoree stays. */}
              {honoree && (
                <div className="mt-6 flex flex-wrap gap-2">
                  <span className="chip border-berry/20 bg-berry/5 text-berry">{honoree}</span>
                </div>
              )}
            </div>
          </div>
        </section>

      </div>

      {/* Countdown, live room, Santa */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <section className="surface flex flex-col p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-display text-xl font-semibold">Countdown</h2>
            <p className="flex items-center gap-1.5 text-xs text-muted">
              <Icon name="globe" className="h-3.5 w-3.5" />
              {timeZoneCity(card.timezone)} time
              {card.party_end_time ? "" : card.party_time ? " · about 4 hours" : " · all day"}
            </p>
          </div>
          <div className="mt-4">
            {partyWin ? (
              <PartyCountdown
                startsAt={partyWin.startsAt}
                endsAt={partyWin.endsAt}
                liveHref={card.live_room_enabled ? liveHref : null}
                opensMinutes={opens}
                tone="light"
                roomWord={partyKind === "online" ? undefined : "The drop-in room opens"}
              />
            ) : (
              <p className="text-sm text-muted">Set a valid date and time zone to start the countdown.</p>
            )}
          </div>
          {partyWin && (
            <dl className="mt-auto grid grid-cols-3 gap-3 border-t border-line/50 pt-5">
              {[
                card.live_room_enabled
                  ? { label: "Room opens", value: formatZonedTime(partyWin.startsAt - opens * 60_000, card.timezone), icon: "video" as const }
                  : { label: "Day", value: new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone: card.timezone }).format(partyWin.startsAt), icon: "calendar" as const },
                { label: "Starts", value: card.party_time ? formatZonedTime(partyWin.startsAt, card.timezone) : "All day", icon: "clock" as const },
                {
                  label: card.party_end_time ? "Ends" : "Ends about",
                  value: card.party_time ? formatZonedTime(partyWin.endsAt, card.timezone, partyWin.startsAt) : "Midnight",
                  icon: "star" as const,
                },
              ].map((item) => (
                <div key={item.label} className="min-w-0">
                  <dt className="flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.16em] text-muted uppercase">
                    <Icon name={item.icon} className="h-3.5 w-3.5 text-berry" />
                    {item.label}
                  </dt>
                  <dd className="mt-1 truncate font-display text-lg text-pine">{item.value}</dd>
                </div>
              ))}
            </dl>
          )}
        </section>

        <div className="flex flex-col gap-6">
          <section id="virtual" className="surface scroll-mt-24 p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 font-display text-xl font-semibold">
                <Icon name="video" className="h-5 w-5 text-frost" />
                {online ? "Party room" : "Drop in by video or phone"}
              </h2>
              <span className={`chip ${card.live_room_enabled ? "border-pine/15 bg-pine/10 text-pine" : ""}`}>
                {card.live_room_enabled ? (card.live_room_locked ? "Locked" : "On") : "Off"}
              </span>
            </div>
            {card.live_room_enabled ? (
              <>
                <p className="mt-2 text-sm text-muted">
                  Virtual guests can join {opens === 0 ? "at the start time" : `${opens} minutes before the start`}
                  {partyWin ? (
                    <>
                      {" "}(<LocalTime iso={new Date(partyWin.startsAt - opens * 60_000).toISOString()} />)
                    </>
                  ) : null}{" "}
                  until the end. You can open it any time.
                </p>
                <p
                  className={`mt-3 flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-semibold ${
                    videoReady ? "bg-pine/10 text-pine" : "bg-gold/15 text-gold-900"
                  }`}
                >
                  <span className={`h-2 w-2 rounded-full ${videoReady ? "bg-pine" : "bg-gold"}`} aria-hidden="true" />
                  {videoReady ? "Video is set up" : "Video calls aren't turned on for this site yet"}
                </p>
                <Link href={liveHref} className="btn btn-pine mt-4 w-full">
                  Open the room
                </Link>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  <Link href={`${`/check?from=${encodeURIComponent(`/cards/${card.id}`)}`}#connection`} className="btn btn-sm btn-outline">
                    Start test room
                  </Link>
                  <Link href={`/check?from=${encodeURIComponent(`/cards/${card.id}`)}`} className="btn btn-sm btn-outline">
                    Test camera &amp; mic
                  </Link>
                </div>
                <div className="mt-4 border-t border-line/50 pt-4">
                  <ActionSwitch
                    action={setLiveRoomLocked}
                    cardId={card.id}
                    checked={card.live_room_locked}
                    label="Lock the room"
                    hint="Nobody new can join. People already inside stay."
                  />
                </div>
                <ShareInRoomRow cardId={card.id} items={sharedItems} />
                {!tipsSeen.has("virtual") && (
                  <div className="mt-4">
                    <TipCard id="virtual" title="How the video room works">
                      Guests joining online open their invitation and tap Join the room. No app and no account. You can share a recipe, photos or slides, and split a big group into rooms.
                    </TipCard>
                  </div>
                )}
              </>
            ) : (
              <p className="mt-2 text-sm text-muted">
                Let family who can&apos;t be there drop in by video or phone to say hi.{" "}
                <Link href={`/cards/${card.id}/edit`} className="font-semibold text-berry hover:underline">
                  Set up drop-in by video or phone
                </Link>
              </p>
            )}
          </section>
          {cat.santaTracker && <TrackSantaCompactLink from={`/cards/${card.id}`} />}
        </div>
      </div>

      {/* Invite types + day-of plan */}
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        {joining ? (
          <JoiningPanel
            gathering={!online}
            kind={{ giftWord: giftName(card.category), noExchange: !exchangeAllowed(card.category) }}
            cardId={card.id}
            types={inviteTypes}
            guests={guests.map((g) => ({ invite_type_id: g.invite_type_id, status: statusOf(g) }))}
            undoSince={joiningUndo}
          />
        ) : (
        <div className="min-w-0">
        <InviteGroupsPanel
          santaWord={giftName(card.category)}
          cardId={card.id}
          types={inviteTypes}
          offers={offers}
          guests={guests.map((g) => {
            const t = typeOf(g);
            const r = first(g.responses);
            const e = t ? effective(t, offers) : null;
            const mismatch = !!e && r?.status === "accepted" && ((r.attend_mode === "in_person" && !e.in_person) || (r.attend_mode === "virtual" && !e.virtual));
            return { invite_type_id: g.invite_type_id, status: statusOf(g), mode: r?.attend_mode ?? null, mismatch };
          })}
        />
        {giftV2Enabled() && inviteTypes.length > 0 && inPerson && card.live_room_enabled && !usesJoiningChoice(inviteTypes) && inviteTypes.some((t) => "system_key" in t) && (
          <JoiningSwitchOffer cardId={card.id} />
        )}
        </div>
        )}
        <div id="plan" className="min-w-0 scroll-mt-24">
        <PartyPlan
          inPerson={inPerson}
          virtual={card.live_room_enabled}
          opensAt={partyWin ? partyWin.startsAt - opens * 60_000 : null}
          endsAt={partyWin?.endsAt ?? null}
          timeZoneLabel={timeZoneCity(card.timezone)}
          timeZone={card.timezone}
        />
        </div>
      </div>

      {/* v6.5: guests always see who's inviting them, so sharing waits for the host's name */}
      {hostInfo.neutral && (
        <div id="your-name" className="mt-8 scroll-mt-24">
          <HostNameForm body="Add it once and it goes on every invitation, email and link preview, like “Daniel Lamontagne invited you”. Sending and copying links turn on right after." />
        </div>
      )}

      {/* v6.4: one shareable invite link + "add me" requests */}
      <p className="-mb-3 text-right">
        <ShowMeHow part="invite" />
      </p>
      <ShareLinkPanel
        needsName={hostInfo.neutral}
        cardId={card.id}
        url={card.share_code ? `${shareBase}/i/${card.share_code}` : null}
        enabled={card.share_enabled !== false}
        ready={activity.linkReady && Boolean(card.share_code)}
      />
      {activity.requests.length > 0 && (
        <div className="mt-4">
          <ShareRequests requests={activity.requests} />
        </div>
      )}


      {sharedRes.ok && sharedRes.items.length > 0 && (
        <section id="shared" className="surface mt-8 scroll-mt-24 p-5 sm:p-6" data-testid="host-shared">
          <h2 className="font-display text-2xl font-semibold">Shared during the party</h2>
          <p className="mt-1 mb-4 text-sm text-muted">Guests see these on their invitation. Remove anything that shouldn&apos;t stay.</p>
          <SharedList items={sharedRes.items} isHost />
        </section>
      )}

      <section id="activity" className="surface mt-8 scroll-mt-24 p-5 sm:p-6">
        <h2 className="font-display text-2xl font-semibold">Activity</h2>
        <p className="mt-1 text-sm text-muted">Emails, texts, RSVPs and invite-link visits, newest first.</p>
        <div className="mt-3">
          <ActivityFeed items={activityItems} />
        </div>
      </section>

          <div className="surface mt-6 p-5 sm:p-6">
            <CohostsPanel cardId={card.id} items={cohosts?.items ?? []} isOwner={isOwner} ready={!cohostsRes.error} canEmail={cohostMail && mailReady} />
          </div>
        </div>
      </details>

      {/* Danger zone */}
      {isOwner && <details className="group mt-8 rounded-2xl border border-berry/25 bg-berry/[0.03] [&_summary::-webkit-details-marker]:hidden">
        <summary className="flex cursor-pointer list-none items-center justify-between px-6 py-4 text-sm font-semibold text-berry">
          Delete this card
          <Icon name="chevronRight" className="h-4 w-4 transition group-open:rotate-90" />
        </summary>
        <div className="px-6 pb-5">
          <p className="text-sm text-muted">
            This removes the card, all of its invite links, and every reply. Your contacts are not deleted.
          </p>
          <form action={deleteCard} className="mt-3">
            <input type="hidden" name="card_id" value={card.id} />
            <ConfirmButton
              message={`Delete "${card.title}" and all of its invitations and replies? This cannot be undone.`}
              className="btn btn-primary btn-sm"
            >
              <Icon name="trash" className="h-3.5 w-3.5" />
              Delete card
            </ConfirmButton>
          </form>
        </div>
      </details>}
    </HostShell>
  );
}
