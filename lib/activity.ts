import type { SupabaseClient } from "@supabase/supabase-js";
import { isSchemaOutdated } from "@/lib/db-error";

/**
 * v6.4: one activity feed for a card (or all of a host's cards) that puts
 * invite-link activity next to emails, texts and RSVPs. Every source is read
 * with the host's own session, so RLS limits it to their cards.
 */

export type ActivityKind = "email" | "email_failed" | "text" | "text_failed" | "rsvp" | "link_open" | "link_match" | "link_rsvp" | "link_request" | "gift";

export type ActivityItem = {
  id: string;
  at: string;
  kind: ActivityKind;
  text: string;
  cardId: string;
  cardTitle: string | null;
};

export type ShareRequestRow = {
  id: string;
  card_id: string;
  name: string;
  email: string | null;
  phone: string | null;
  status: "pending" | "approved" | "dismissed";
  created_at: string;
  cards?: { title: string } | null;
};

type Rel<T> = T | T[] | null | undefined;
const one = <T,>(v: Rel<T>): T | null => (Array.isArray(v) ? (v[0] ?? null) : (v ?? null));

const RSVP_WORD: Record<string, string> = { yes: "is coming", no: "can't make it", maybe: "might come" };
const TEXT_WORD: Record<string, string> = {
  invitation: "Invitation texted to",
  reminder: "Reminder texted to",
  opt_in_welcome: "Welcome text sent to",
  santa: "Secret Santa text sent to",
};

export type ActivityResult = { items: ActivityItem[]; requests: ShareRequestRow[]; linkReady: boolean };

export async function loadActivity(
  supabase: SupabaseClient,
  opts: { cardId?: string; limit?: number } = {},
): Promise<ActivityResult> {
  const limit = opts.limit ?? 25;
  // Query builders are loosely typed here: the rows are cast below, and PostgREST's deep generics overflow tsc.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  type Q = any;
  const scope = (q: Q, col = "card_id"): Q => (opts.cardId ? q.eq(col, opts.cardId) : q);
  const guest = "invitations(recipient_name)";
  const card = "cards(title)";

  const [emails, texts, events, rsvps, requests]: { data: unknown[] | null; error: { code?: string; message?: string } | null }[] = await Promise.all([
    scope(supabase.from("invitation_sends").select(`id, card_id, status, created_at, ${guest}, ${card}`))
      .order("created_at", { ascending: false })
      .limit(limit),
    scope(supabase.from("sms_sends").select(`id, card_id, kind, status, created_at, ${guest}, ${card}`))
      .neq("status", "pending")
      .order("created_at", { ascending: false })
      .limit(limit),
    scope(supabase.from("share_link_events").select(`id, card_id, kind, created_at, ${guest}, ${card}`))
      .neq("kind", "request")
      .order("created_at", { ascending: false })
      .limit(limit * 2),
    scope(
      supabase
        .from("responses")
        .select("id, status, responded_at, invitations!inner(recipient_name, card_id, cards(id, title))")
        .not("responded_at", "is", null),
      "invitations.card_id",
    )
      .order("responded_at", { ascending: false })
      .limit(limit),
    scope(supabase.from("share_requests").select(`id, card_id, name, email, phone, status, created_at, ${card}`))
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  const items: ActivityItem[] = [];
  type G = { recipient_name: string };
  type C = { title: string };
  const name = (g: Rel<G>) => one(g)?.recipient_name ?? "A guest";

  for (const r of (emails.data ?? []) as { id: string; card_id: string; status: string; created_at: string; invitations: Rel<G>; cards: Rel<C> }[]) {
    const ok = r.status === "sent";
    items.push({ id: `e:${r.id}`, at: r.created_at, kind: ok ? "email" : "email_failed", text: ok ? `Invitation emailed to ${name(r.invitations)}` : `Email to ${name(r.invitations)} didn't send`, cardId: r.card_id, cardTitle: one(r.cards)?.title ?? null });
  }
  for (const r of (texts.data ?? []) as { id: string; card_id: string; kind: string; status: string; created_at: string; invitations: Rel<G>; cards: Rel<C> }[]) {
    const ok = r.status === "sent";
    items.push({ id: `t:${r.id}`, at: r.created_at, kind: ok ? "text" : "text_failed", text: ok ? `${TEXT_WORD[r.kind] ?? "Text sent to"} ${name(r.invitations)}` : `Text to ${name(r.invitations)} didn't send`, cardId: r.card_id, cardTitle: one(r.cards)?.title ?? null });
  }
  for (const r of (events.data ?? []) as { id: string; card_id: string; kind: string; created_at: string; invitations: Rel<G>; cards: Rel<C> }[]) {
    const who = one(r.invitations)?.recipient_name;
    const text =
      r.kind === "open" ? "Someone opened your invite link" :
      r.kind === "match" ? `${who ?? "A guest"} opened their invitation from your invite link` :
      `${who ?? "A guest"} replied through your invite link`;
    items.push({ id: `l:${r.id}`, at: r.created_at, kind: r.kind === "open" ? "link_open" : r.kind === "match" ? "link_match" : "link_rsvp", text, cardId: r.card_id, cardTitle: one(r.cards)?.title ?? null });
  }
  for (const r of (rsvps.data ?? []) as { id: string; status: string; responded_at: string; invitations: Rel<G & { card_id: string; cards: Rel<C & { id: string }> }> }[]) {
    const inv = one(r.invitations);
    if (!inv || !RSVP_WORD[r.status]) continue;
    items.push({ id: `r:${r.id}`, at: r.responded_at, kind: "rsvp", text: `${inv.recipient_name} ${RSVP_WORD[r.status]}`, cardId: inv.card_id, cardTitle: one(inv.cards)?.title ?? null });
  }
  const reqRows = ((requests.data ?? []) as (ShareRequestRow & { cards: Rel<C> })[]).map((r) => ({ ...r, cards: one(r.cards) }));
  for (const r of reqRows) {
    items.push({ id: `q:${r.id}`, at: r.created_at, kind: "link_request", text: `${r.name} asked to be added from your invite link`, cardId: r.card_id, cardTitle: r.cards?.title ?? null });
  }

  items.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
  return {
    items: items.slice(0, limit),
    requests: reqRows.filter((r) => r.status === "pending"),
    linkReady: !isSchemaOutdated(events.error) && !isSchemaOutdated(requests.error),
  };
}
