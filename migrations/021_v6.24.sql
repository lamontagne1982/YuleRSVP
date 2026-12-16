-- YuleRSVP v6.24
--   1. Teams for Online Parties: public.live_team_splits. The host (or a co-host) splits everyone into
--      teams for any activity. Each team gets its own video space while the teams are apart, and one
--      host tap brings everyone back together. Guests never choose or switch teams themselves.
--      Yule Know It uses the same teams.
--   2. Co-host invitation emails: new columns on public.card_cohosts (a hashed one-time invite token,
--      when it was emailed, the last error, how many sends) and functions to record a send and to show
--      the invite page. Access still comes only from private.claim_cohost_invites (verified email).
--   3. Gift tracking: new columns on public.gift_progress (tracking link, carrier, number, when added).
--      The giver adds it from their private link. The host sees counts (names only when the host already
--      chose to see the matches). The person receiving the gift never sees anything about it.
--   4. Formatted invitation message: cards.message_format ('plain' or 'basic').
--   5. public.yulersvp_v624() marker.
--   Everything is ADDITIVE: new tables, new columns with defaults and new functions only. Nothing v6.23
--   uses is dropped or renamed, so v6.23 keeps working against this database.
-- Requires migrations/020_v6.23.sql. Safe to run more than once.

do $$
begin
  if to_regprocedure('public.yulersvp_v623()') is null then
    raise exception 'YuleRSVP: run migrations/020_v6.23.sql first, then run this file again.';
  end if;
end;
$$;

-- ===========================================================================
-- 1. Teams
-- ===========================================================================
create table if not exists public.live_team_splits (
  card_id uuid primary key references public.cards (id) on delete cascade,
  id uuid not null default gen_random_uuid(),
  team_names text[] not null,
  assignments jsonb not null default '{}'::jsonb,
  status text not null default 'together',
  activity text,
  apart_since timestamptz,
  updated_at timestamptz not null default now(),
  constraint live_team_splits_status_values check (status in ('together', 'apart')),
  constraint live_team_splits_names_size check (cardinality(team_names) between 2 and 6),
  constraint live_team_splits_activity_len check (activity is null or char_length(activity) <= 60),
  constraint live_team_splits_assignments_object check (jsonb_typeof(assignments) = 'object')
);
alter table public.live_team_splits enable row level security;
revoke all on table public.live_team_splits from anon, authenticated;
grant select on table public.live_team_splits to authenticated;
drop policy if exists "Hosts read their team split" on public.live_team_splits;
create policy "Hosts read their team split" on public.live_team_splits for select to authenticated
using (private.manages_card(card_id));

-- Host or co-host: save the teams (names, who is on which team, the activity). Keeps the status.
create or replace function public.team_save(p_card uuid, p_names text[], p_assignments jsonb, p_activity text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_names text[];
  v_clean jsonb := '{}'::jsonb;
  k text;
  v jsonb;
  r public.live_team_splits;
begin
  if p_card is null or not private.manages_card(p_card) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if not exists (select 1 from public.cards c where c.id = p_card and coalesce(c.party_kind, 'gathering') = 'online') then
    raise exception 'online_only';
  end if;
  select coalesce(array_agg(left(trim(regexp_replace(n, '[<>"[:cntrl:]]', '', 'g')), 30)), '{}') into v_names
  from unnest(coalesce(p_names, '{}')) n where trim(coalesce(n, '')) <> '';
  if cardinality(v_names) < 2 or cardinality(v_names) > 6 then
    raise exception 'bad_teams';
  end if;
  if p_assignments is not null and jsonb_typeof(p_assignments) = 'object' then
    for k, v in select * from jsonb_each(p_assignments) loop
      if length(k) between 1 and 128 and jsonb_typeof(v) = 'number' and (v::text)::int between 0 and cardinality(v_names) - 1 then
        v_clean := v_clean || jsonb_build_object(k, (v::text)::int);
      end if;
    end loop;
  end if;
  insert into public.live_team_splits (card_id, team_names, assignments, activity, updated_at)
  values (p_card, v_names, v_clean, nullif(left(trim(coalesce(p_activity, '')), 60), ''), now())
  on conflict (card_id) do update
    set team_names = excluded.team_names, assignments = excluded.assignments, activity = excluded.activity,
        updated_at = now(),
        id = case when public.live_team_splits.team_names = excluded.team_names then public.live_team_splits.id else gen_random_uuid() end
  returning * into r;
  return jsonb_build_object('id', r.id, 'names', to_jsonb(r.team_names), 'assignments', r.assignments, 'status', r.status, 'activity', r.activity);
end;
$$;
revoke all on function public.team_save(uuid, text[], jsonb, text) from public, anon;
grant execute on function public.team_save(uuid, text[], jsonb, text) to authenticated;

-- Host or co-host: send the teams to their own video spaces, or bring everyone back together.
create or replace function public.team_set_status(p_card uuid, p_status text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  r public.live_team_splits;
begin
  if p_card is null or not private.manages_card(p_card) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  if p_status not in ('together', 'apart') then
    raise exception 'bad_status';
  end if;
  update public.live_team_splits
     set status = p_status, apart_since = case when p_status = 'apart' then now() end, updated_at = now()
   where card_id = p_card
  returning * into r;
  if r.card_id is null then
    raise exception 'no_teams';
  end if;
  return jsonb_build_object('id', r.id, 'names', to_jsonb(r.team_names), 'assignments', r.assignments, 'status', r.status, 'activity', r.activity);
end;
$$;
revoke all on function public.team_set_status(uuid, text) from public, anon;
grant execute on function public.team_set_status(uuid, text) to authenticated;

-- Host (p_token null, signed in) or guest (private link): the current teams.
-- Guests get the team names, the status, the activity and their own team only.
create or replace function public.team_state(p_card uuid, p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  r public.live_team_splits;
  v_inv uuid;
begin
  if p_token is null then
    if p_card is null or not private.manages_card(p_card) then
      raise exception 'not_allowed' using errcode = '42501';
    end if;
    select * into r from public.live_team_splits s where s.card_id = p_card;
    if r.card_id is null then
      return jsonb_build_object('teams', null);
    end if;
    return jsonb_build_object('teams', jsonb_build_object('id', r.id, 'names', to_jsonb(r.team_names), 'assignments', r.assignments,
      'status', r.status, 'activity', r.activity));
  end if;
  if length(p_token) < 16 or length(p_token) > 200 then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  select i.id into v_inv
  from public.invitations i cross join lateral private.guest_caps(i.id) g
  where i.token = p_token and i.card_id = p_card and i.guest_erased_at is null and g.virtual;
  if v_inv is null then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  select * into r from public.live_team_splits s where s.card_id = p_card;
  if r.card_id is null then
    return jsonb_build_object('teams', null);
  end if;
  return jsonb_build_object('teams', jsonb_build_object('id', r.id, 'names', to_jsonb(r.team_names), 'status', r.status, 'activity', r.activity,
    'mine', case when r.assignments ? v_inv::text then (r.assignments ->> v_inv::text)::int end));
end;
$$;
revoke all on function public.team_state(uuid, text) from public;
grant execute on function public.team_state(uuid, text) to anon, authenticated;

-- ===========================================================================
-- 2. Co-host invitation emails
-- ===========================================================================
alter table public.card_cohosts add column if not exists invite_token_hash text;
alter table public.card_cohosts add column if not exists invite_expires_at timestamptz;
alter table public.card_cohosts add column if not exists invite_used_at timestamptz;
alter table public.card_cohosts add column if not exists invite_emailed_at timestamptz;
alter table public.card_cohosts add column if not exists invite_email_error text;
alter table public.card_cohosts add column if not exists invite_send_count integer not null default 0;
alter table public.card_cohosts add column if not exists invite_sends_day date;
alter table public.card_cohosts add column if not exists invite_sends_today integer not null default 0;
create unique index if not exists card_cohosts_invite_token_uq on public.card_cohosts (invite_token_hash) where invite_token_hash is not null;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'card_cohosts_invite_error_len') then
    alter table public.card_cohosts add constraint card_cohosts_invite_error_len check (invite_email_error is null or char_length(invite_email_error) <= 200);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'card_cohosts_invite_hash_format') then
    alter table public.card_cohosts add constraint card_cohosts_invite_hash_format check (invite_token_hash is null or invite_token_hash ~ '^[0-9a-f]{64}$');
  end if;
end;
$$;

-- Creator only: get ready to email one co-host. Stores the hash of a new one-time token (the token itself
-- is never stored) and checks the send limit: once every 10 minutes, 5 a day. Returns what the email needs.
create or replace function public.cohost_invite_prepare(p_card_id uuid, p_cohost_id uuid, p_token_hash text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  h public.card_cohosts;
  c public.cards;
  v_host text;
  v_host_email text;
begin
  if not private.owns_card(p_card_id) then
    return jsonb_build_object('ok', false, 'error', 'Only the person who created this party can send a co-host invitation.');
  end if;
  if p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$' then
    return jsonb_build_object('ok', false, 'error', 'Bad request');
  end if;
  select * into h from public.card_cohosts x where x.id = p_cohost_id and x.card_id = p_card_id;
  if h.id is null then
    return jsonb_build_object('ok', false, 'error', 'That co-host could not be found.');
  end if;
  if h.user_id is not null then
    return jsonb_build_object('ok', false, 'error', 'They have already joined as a co-host.', 'code', 'accepted');
  end if;
  if h.invite_emailed_at is not null and h.invite_emailed_at > now() - interval '10 minutes' then
    return jsonb_build_object('ok', false, 'error', 'We just sent it. You can send it again in a few minutes.', 'code', 'too_soon');
  end if;
  if h.invite_sends_day = current_date and h.invite_sends_today >= 5 then
    return jsonb_build_object('ok', false, 'error', 'That''s five emails today. You can send it again tomorrow.', 'code', 'too_many');
  end if;
  update public.card_cohosts
     set invite_token_hash = p_token_hash, invite_expires_at = now() + interval '14 days', invite_used_at = null,
         invite_sends_today = case when invite_sends_day = current_date then invite_sends_today + 1 else 1 end,
         invite_sends_day = current_date
   where id = h.id;
  select * into c from public.cards x where x.id = p_card_id;
  select private.host_full_name(p.first_name, p.last_name, p.display_name), lower(u.email) into v_host, v_host_email
  from auth.users u left join public.profiles p on p.id = u.id where u.id = c.owner_id;
  return jsonb_build_object('ok', true, 'email', h.email, 'title', c.title, 'party_date', c.party_date, 'party_time', c.party_time,
    'design', c.design, 'party_kind', coalesce(c.party_kind, 'gathering'), 'host_name', coalesce(nullif(v_host, ''), 'Your host'),
    'host_email', v_host_email);
end;
$$;
revoke all on function public.cohost_invite_prepare(uuid, uuid, text) from public, anon;
grant execute on function public.cohost_invite_prepare(uuid, uuid, text) to authenticated;

-- Creator only: record how the email went.
create or replace function public.cohost_invite_record(p_card_id uuid, p_cohost_id uuid, p_ok boolean, p_error text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not private.owns_card(p_card_id) then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  update public.card_cohosts
     set invite_emailed_at = case when p_ok then now() else invite_emailed_at end,
         invite_email_error = case when p_ok then null else left(coalesce(p_error, 'Could not send'), 200) end,
         invite_send_count = invite_send_count + case when p_ok then 1 else 0 end
   where id = p_cohost_id and card_id = p_card_id;
end;
$$;
revoke all on function public.cohost_invite_record(uuid, uuid, boolean, text) from public, anon;
grant execute on function public.cohost_invite_record(uuid, uuid, boolean, text) to authenticated;

-- Anyone with the link: what the co-host invite page shows. Only the invited email, the party's title
-- and date, and the host's name. Never the party's guests or anything else. The token alone gives no access.
create or replace function public.cohost_invite_preview(p_token_hash text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  h public.card_cohosts;
  c public.cards;
  v_host text;
  v_has_account boolean;
begin
  if p_token_hash is null or p_token_hash !~ '^[0-9a-f]{64}$' then
    return jsonb_build_object('ok', false, 'code', 'not_found');
  end if;
  select * into h from public.card_cohosts x where x.invite_token_hash = p_token_hash;
  if h.id is null then
    return jsonb_build_object('ok', false, 'code', 'not_found');
  end if;
  select * into c from public.cards x where x.id = h.card_id;
  select private.host_full_name(p.first_name, p.last_name, p.display_name) into v_host
  from public.profiles p where p.id = c.owner_id;
  select exists (select 1 from auth.users u where lower(u.email) = h.email) into v_has_account;
  return jsonb_build_object('ok', true,
    'code', case when h.user_id is not null then 'accepted' when h.invite_expires_at < now() then 'expired' else 'open' end,
    'email', h.email, 'card_id', h.card_id, 'title', c.title, 'party_date', c.party_date, 'party_time', c.party_time,
    'design', c.design, 'host_name', coalesce(nullif(v_host, ''), 'Your host'), 'has_account', v_has_account);
end;
$$;
revoke all on function public.cohost_invite_preview(text) from public;
grant execute on function public.cohost_invite_preview(text) to anon, authenticated;

-- Signed in with a verified email: claim co-host invites (the same rule as v6.21) and say which party
-- this invite was for, so the page can open it. The invite token is then used up.
create or replace function public.cohost_invite_accept(p_token_hash text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  h public.card_cohosts;
  v_email text := private.my_verified_email();
begin
  perform private.claim_cohost_invites();
  select * into h from public.card_cohosts x where x.invite_token_hash = p_token_hash;
  if h.id is null then
    return jsonb_build_object('ok', false, 'code', 'not_found');
  end if;
  if v_email is null or v_email <> h.email then
    return jsonb_build_object('ok', false, 'code', 'wrong_email', 'email', h.email);
  end if;
  update public.card_cohosts set invite_used_at = coalesce(invite_used_at, now()) where id = h.id;
  return jsonb_build_object('ok', true, 'card_id', h.card_id);
end;
$$;
revoke all on function public.cohost_invite_accept(text) from public, anon;
grant execute on function public.cohost_invite_accept(text) to authenticated;

-- Right after a new co-host confirms their email (the confirm link lands on the dashboard), open the party they
-- were invited to, once. Returns that party's id, or null.
create or replace function public.cohost_fresh_landing()
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_card uuid;
begin
  if (select auth.uid()) is null then
    return null;
  end if;
  perform private.claim_cohost_invites();
  update public.card_cohosts h set invite_used_at = now()
   where h.id = (
     select x.id from public.card_cohosts x
     where x.user_id = (select auth.uid()) and x.invite_token_hash is not null and x.invite_used_at is null
       and x.accepted_at > now() - interval '1 day'
     order by x.accepted_at desc limit 1)
  returning h.card_id into v_card;
  return v_card;
end;
$$;
revoke all on function public.cohost_fresh_landing() from public, anon;
grant execute on function public.cohost_fresh_landing() to authenticated;

-- The co-host list on the card page, now with the email status (creator and co-hosts).
create or replace function public.cohosts_for_card_v624(p_card_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform private.claim_cohost_invites();
  if not private.manages_card(p_card_id) then
    return null;
  end if;
  return jsonb_build_object(
    'is_owner', private.owns_card(p_card_id),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object('id', h.id, 'email', h.email, 'accepted', h.user_id is not null,
        'emailed_at', h.invite_emailed_at, 'email_error', h.invite_email_error, 'sends', h.invite_send_count) order by h.created_at)
      from public.card_cohosts h where h.card_id = p_card_id
    ), '[]'::jsonb)
  );
end;
$$;
revoke all on function public.cohosts_for_card_v624(uuid) from public, anon;
grant execute on function public.cohosts_for_card_v624(uuid) to authenticated;

-- ===========================================================================
-- 3. Gift tracking
-- ===========================================================================
alter table public.gift_progress add column if not exists tracking_url text;
alter table public.gift_progress add column if not exists tracking_carrier text;
alter table public.gift_progress add column if not exists tracking_number text;
alter table public.gift_progress add column if not exists tracking_added_at timestamptz;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'gift_progress_tracking_url_ok') then
    alter table public.gift_progress add constraint gift_progress_tracking_url_ok
      check (tracking_url is null or (char_length(tracking_url) <= 500 and tracking_url ~ '^https://'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'gift_progress_tracking_carrier_ok') then
    alter table public.gift_progress add constraint gift_progress_tracking_carrier_ok
      check (tracking_carrier is null or tracking_carrier in ('amazon', 'ups', 'usps', 'fedex', 'dhl', 'other'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'gift_progress_tracking_number_ok') then
    alter table public.gift_progress add constraint gift_progress_tracking_number_ok
      check (tracking_number is null or tracking_number ~ '^[A-Za-z0-9]{6,40}$');
  end if;
end;
$$;

-- The giver, by private link: add or clear tracking for the gift they're sending. Only someone who has
-- a person to shop for. The server works out the carrier and the link; this checks them again.
create or replace function public.gift_tracking_set(p_token text, p_url text, p_carrier text, p_number text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_inv uuid;
  v_card uuid;
  v_url text := nullif(trim(coalesce(p_url, '')), '');
  v_num text := nullif(regexp_replace(coalesce(p_number, ''), '[^A-Za-z0-9]', '', 'g'), '');
  p record;
begin
  if p_token is null or length(p_token) < 16 then
    raise exception 'Invite not found';
  end if;
  select i.id, i.card_id into v_inv, v_card
  from public.invitations i join public.cards c on c.id = i.card_id
  join public.gift_assignments a on a.giver_invitation_id = i.id
  where i.token = p_token and c.ss_locked_at is not null and i.guest_erased_at is null;
  if v_inv is null then
    raise exception 'You don''t have a person to shop for yet';
  end if;
  if v_url is not null and (char_length(v_url) > 500 or v_url !~ '^https://') then
    raise exception 'That link doesn''t look right';
  end if;
  if p_carrier is not null and p_carrier not in ('amazon', 'ups', 'usps', 'fedex', 'dhl', 'other') then
    raise exception 'That link doesn''t look right';
  end if;
  insert into public.gift_progress (giver_invitation_id, card_id) values (v_inv, v_card) on conflict (giver_invitation_id) do nothing;
  update public.gift_progress
     set tracking_url = v_url, tracking_carrier = case when v_url is null then null else p_carrier end,
         tracking_number = case when v_url is null then null else v_num end,
         tracking_added_at = case when v_url is null then null else now() end,
         sent_at = case when v_url is null then sent_at else coalesce(sent_at, now()) end,
         updated_at = now()
   where giver_invitation_id = v_inv
  returning tracking_url, tracking_carrier, tracking_number, tracking_added_at, sent_at into p;
  return jsonb_build_object('url', p.tracking_url, 'carrier', p.tracking_carrier, 'number', p.tracking_number,
    'added_at', p.tracking_added_at, 'bought', p.sent_at is not null);
end;
$$;
revoke all on function public.gift_tracking_set(text, text, text, text) from public;
grant execute on function public.gift_tracking_set(text, text, text, text) to anon, authenticated;

-- The giver, by private link: their own tracking (nobody else's).
create or replace function public.gift_tracking_mine(p_token text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select jsonb_build_object('url', p.tracking_url, 'carrier', p.tracking_carrier, 'number', p.tracking_number, 'added_at', p.tracking_added_at)
    from public.invitations i join public.gift_progress p on p.giver_invitation_id = i.id
    where p_token is not null and length(p_token) >= 16 and i.token = p_token and i.guest_erased_at is null and p.tracking_url is not null
  ), 'null'::jsonb)
$$;
revoke all on function public.gift_tracking_mine(text) from public;
grant execute on function public.gift_tracking_mine(text) to anon, authenticated;

-- Host or co-host: how many gifts are bought and on their way. Givers' names and their links only when the
-- host already chose to see the matches (cards.ss_host_can_view). Never who a gift is for.
create or replace function public.gift_tracking_summary(p_card_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_can boolean;
begin
  if not private.manages_card(p_card_id) then
    return null;
  end if;
  select c.ss_host_can_view into v_can from public.cards c where c.id = p_card_id;
  return jsonb_build_object(
    'givers', (select count(*) from public.gift_assignments a where a.card_id = p_card_id),
    'bought', (select count(*) from public.gift_progress p where p.card_id = p_card_id and p.sent_at is not null),
    'tracking', (select count(*) from public.gift_progress p where p.card_id = p_card_id and p.tracking_url is not null),
    'can_see_names', coalesce(v_can, false),
    'items', case when coalesce(v_can, false) then coalesce((
      select jsonb_agg(jsonb_build_object('giver', coalesce(nullif(trim(i.recipient_name), ''), 'Guest'), 'carrier', p.tracking_carrier,
        'url', p.tracking_url, 'added_at', p.tracking_added_at) order by p.tracking_added_at)
      from public.gift_progress p join public.invitations i on i.id = p.giver_invitation_id
      where p.card_id = p_card_id and p.tracking_url is not null), '[]'::jsonb) else '[]'::jsonb end);
end;
$$;
revoke all on function public.gift_tracking_summary(uuid) from public, anon;
grant execute on function public.gift_tracking_summary(uuid) to authenticated;

-- ===========================================================================
-- 3b. Who's bringing what: the host asks a guest to bring something
-- ===========================================================================
-- Host or co-host: give an item on the list to one guest of this party (null = still needed).
create or replace function public.bring_item_assign(p_card_id uuid, p_item_id uuid, p_invitation_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not private.manages_card(p_card_id) then raise exception 'That card could not be found.'; end if;
  if p_invitation_id is not null and not exists (
    select 1 from public.invitations i where i.id = p_invitation_id and i.card_id = p_card_id and i.guest_erased_at is null) then
    raise exception 'That guest could not be found.';
  end if;
  update public.bring_items set invitation_id = p_invitation_id, created_by_host = true
   where id = p_item_id and card_id = p_card_id;
  return public.bring_list_for_host(p_card_id);
end;
$$;
revoke all on function public.bring_item_assign(uuid, uuid, uuid) from public, anon;
grant execute on function public.bring_item_assign(uuid, uuid, uuid) to authenticated;

-- Guest: take back one of their own items. Something the host asked for goes back on the list as still needed.
create or replace function public.bring_item_remove(p_token text, p_item_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_inv uuid;
begin
  select i.id into v_inv from public.invitations i where i.token = p_token and i.guest_erased_at is null;
  if v_inv is null then raise exception 'Invite not found'; end if;
  update public.bring_items b set invitation_id = null where b.id = p_item_id and b.invitation_id = v_inv and b.created_by_host;
  delete from public.bring_items b where b.id = p_item_id and b.invitation_id = v_inv and not b.created_by_host;
  return public.bring_list_for_guest(p_token);
end;
$$;
revoke all on function public.bring_item_remove(text, uuid) from public;
grant execute on function public.bring_item_remove(text, uuid) to anon, authenticated;

-- The guest's list now also says which items the host asked for (by_host). Same fields as before, plus one.
create or replace function public.bring_list_for_guest(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_inv uuid;
  v_card uuid;
  v_on boolean;
begin
  select i.id, i.card_id into v_inv, v_card from public.invitations i where i.token = p_token and i.guest_erased_at is null;
  if v_inv is null then return null; end if;
  select c.bring_list_enabled into v_on from public.cards c where c.id = v_card;
  if not coalesce(v_on, false) then return jsonb_build_object('enabled', false, 'items', '[]'::jsonb); end if;
  return jsonb_build_object('enabled', true, 'items', coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', b.id, 'label', b.label, 'mine', b.invitation_id = v_inv, 'by_host', b.created_by_host,
      'name', case when b.invitation_id is null then null when b.invitation_id = v_inv then 'You' else i.recipient_name end
    ) order by b.created_at)
    from public.bring_items b left join public.invitations i on i.id = b.invitation_id
    where b.card_id = v_card
  ), '[]'::jsonb));
end;
$$;
revoke all on function public.bring_list_for_guest(text) from public;
grant execute on function public.bring_list_for_guest(text) to anon, authenticated;

-- ===========================================================================
-- 4. Formatted invitation message
-- ===========================================================================
alter table public.cards add column if not exists message_format text not null default 'plain';
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'cards_message_format_values') then
    alter table public.cards add constraint cards_message_format_values check (message_format in ('plain', 'basic'));
  end if;
end;
$$;

-- A guest's invitation: how the note for guests is shown ('plain' or 'basic').
create or replace function public.invite_message_format(p_token text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select c.message_format from public.invitations i join public.cards c on c.id = i.card_id
                   where p_token is not null and length(p_token) >= 16 and i.token = p_token and i.guest_erased_at is null), 'plain')
$$;
revoke all on function public.invite_message_format(text) from public;
grant execute on function public.invite_message_format(text) to anon, authenticated;

-- ===========================================================================
-- 5. Marker
-- ===========================================================================
create or replace function public.yulersvp_v624()
returns boolean
language sql
immutable
set search_path = ''
as $$ select true $$;
grant execute on function public.yulersvp_v624() to anon, authenticated;
