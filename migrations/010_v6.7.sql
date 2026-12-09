-- YuleRSVP v6.7
--   1. Contact groups: Family, Work, Reunion crew... (owner only). A group can have a
--      default way to join and can be marked a household (used by the gift exchange).
--   2. Party-morning email to guests joining online (host can turn it off).
--   3. Gift exchange: "Fix a match" (add someone late / take someone out; only the
--      people affected get a new match), "Ask to join" requests after the join-by
--      date, and gift events for the Activity feed.
--   4. Breakout rooms for the video room (host-made rooms; guests move themselves).
--   5. Tip cards remembered on the profile (profiles.tips_seen).
--   6. Shopping link click counts (no personal data; only used when the site owner
--      turns shopping links on, which is off by default).
-- Requires migrations/009_v6.6.sql. Safe to run more than once.

do $$
begin
  if to_regclass('public.gift_progress') is null
     or to_regclass('public.joining_conversions') is null
     or to_regprocedure('private.gift_draw_v2(uuid, boolean)') is null
     or not exists (select 1 from information_schema.columns
                    where table_schema = 'public' and table_name = 'invite_types' and column_name = 'system_key') then
    raise exception 'YuleRSVP: run migrations/009_v6.6.sql first, then run this file again.';
  end if;
end;
$$;

-- ===========================================================================
-- 1. Contact groups
-- ===========================================================================
create table if not exists public.contact_groups (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 40),
  default_joining text check (default_joining in ('in_person', 'online', 'either')),
  is_household boolean not null default false,
  created_at timestamptz not null default now()
);
create unique index if not exists contact_groups_owner_name_uq on public.contact_groups (owner_id, lower(trim(name)));
create table if not exists public.contact_group_members (
  group_id uuid not null references public.contact_groups (id) on delete cascade,
  contact_id uuid not null references public.contacts (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (group_id, contact_id)
);
create index if not exists contact_group_members_contact_idx on public.contact_group_members (contact_id);
alter table public.contact_groups enable row level security;
alter table public.contact_group_members enable row level security;
revoke all on table public.contact_groups from anon, authenticated;
revoke all on table public.contact_group_members from anon, authenticated;
grant select, insert, update, delete on table public.contact_groups to authenticated;
grant select, insert, delete on table public.contact_group_members to authenticated;
drop policy if exists "Hosts manage their contact groups" on public.contact_groups;
create policy "Hosts manage their contact groups" on public.contact_groups for all to authenticated
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));
drop policy if exists "Hosts manage their contact group members" on public.contact_group_members;
create policy "Hosts manage their contact group members" on public.contact_group_members for all to authenticated
using (exists (select 1 from public.contact_groups g where g.id = group_id and g.owner_id = (select auth.uid())))
with check (
  exists (select 1 from public.contact_groups g where g.id = group_id and g.owner_id = (select auth.uid()))
  and exists (select 1 from public.contacts c where c.id = contact_id and c.owner_id = (select auth.uid()))
);

-- At most 30 groups per host (keeps the chips row usable).
create or replace function private.contact_groups_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.contact_groups g where g.owner_id = new.owner_id) >= 30 then
    raise exception 'You can have up to 30 groups';
  end if;
  new.name := left(trim(regexp_replace(new.name, '[<>"\\[:cntrl:]]', '', 'g')), 40);
  return new;
end;
$$;
revoke all on function private.contact_groups_limit() from public;
drop trigger if exists contact_groups_limit on public.contact_groups;
create trigger contact_groups_limit before insert on public.contact_groups
for each row execute function private.contact_groups_limit();

-- Host: turn household groups into gift exchange households for one card
-- (only guests on the card; two or more per household; people already in a
-- household on this card are left where they are).
create or replace function public.gift_groups_from_contacts(p_card_id uuid)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  g record;
  v_ids uuid[];
  v_new uuid;
  n int := 0;
begin
  if not exists (select 1 from public.cards c where c.id = p_card_id and c.owner_id = (select auth.uid())) then
    raise exception 'Card not found';
  end if;
  for g in
    select cg.id, cg.name from public.contact_groups cg
    where cg.owner_id = (select auth.uid()) and cg.is_household
    order by cg.name
  loop
    select array_agg(i.id) into v_ids
    from public.contact_group_members m
    join public.invitations i on i.contact_id = m.contact_id and i.card_id = p_card_id
    where m.group_id = g.id
      and not exists (select 1 from public.gift_group_members gm where gm.card_id = p_card_id and gm.invitation_id = i.id);
    if coalesce(array_length(v_ids, 1), 0) >= 2 then
      insert into public.gift_groups (card_id, name) values (p_card_id, left(g.name, 60)) returning id into v_new;
      insert into public.gift_group_members (group_id, invitation_id, card_id)
      select v_new, x, p_card_id from unnest(v_ids) x on conflict do nothing;
      n := n + 1;
    end if;
  end loop;
  if n > 0 and exists (select 1 from public.cards c where c.id = p_card_id and c.ss_drawn_at is not null and c.ss_locked_at is null) then
    perform private.clear_secret_santa_draw(p_card_id);
  end if;
  if n > 0 then
    update public.cards set ss_draw_note = null where id = p_card_id and ss_draw_note = 'households';
  end if;
  return n;
end;
$$;

-- ===========================================================================
-- 2. Party-morning email, tips
-- ===========================================================================
alter table public.cards add column if not exists party_morning_email boolean not null default true;
alter table public.profiles add column if not exists tips_seen text[] not null default '{}';
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_tips_seen_small') then
    alter table public.profiles add constraint profiles_tips_seen_small check (cardinality(tips_seen) <= 40);
  end if;
end;
$$;

alter table public.gift_sends drop constraint if exists gift_sends_kind_check;
alter table public.gift_sends add constraint gift_sends_kind_check
  check (kind in ('match', 'reminder', 'party_day', 'sms_confirm', 'join_reminder', 'shop_nudge', 'party_morning'));

-- ===========================================================================
-- 3. Gift exchange: fix a match, ask to join, activity
-- ===========================================================================
alter table public.gift_assignments add column if not exists changed_at timestamptz;

create table if not exists public.gift_fix_log (
  id uuid primary key default gen_random_uuid(),
  card_id uuid not null references public.cards (id) on delete cascade,
  kind text not null check (kind in ('added', 'removed')),
  guest_name text not null check (char_length(guest_name) between 1 and 120),
  affected integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists gift_fix_log_card_idx on public.gift_fix_log (card_id, created_at desc);
alter table public.gift_fix_log enable row level security;
revoke all on table public.gift_fix_log from anon, authenticated;

create table if not exists public.gift_join_requests (
  id uuid primary key default gen_random_uuid(),
  card_id uuid not null references public.cards (id) on delete cascade,
  invitation_id uuid not null unique references public.invitations (id) on delete cascade,
  status text not null default 'pending' check (status in ('pending', 'approved', 'dismissed')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz
);
create index if not exists gift_join_requests_card_idx on public.gift_join_requests (card_id, created_at desc);
alter table public.gift_join_requests enable row level security;
revoke all on table public.gift_join_requests from anon, authenticated;

-- The opt-in guard blocks changes once names are out (and clears a held draw).
-- A targeted fix (below) is the one exception: it sets a transaction-local flag.
create or replace function private.guard_gift_opt_in()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  locked_at timestamptz;
  drawn_at timestamptz;
begin
  if new.gift_opt_in is not distinct from old.gift_opt_in then
    return new;
  end if;
  new.gift_opted_in_at := case when new.gift_opt_in then now() else null end;
  if coalesce(current_setting('yulersvp.gift_fix', true), '') = 'on' then
    return new;
  end if;

  select c.ss_locked_at, c.ss_drawn_at into locked_at, drawn_at
  from public.cards c where c.id = new.card_id;

  if locked_at is not null then
    raise exception 'The Secret Santa draw is locked';
  end if;

  if drawn_at is not null then
    perform private.clear_secret_santa_draw(new.card_id);
  end if;

  return new;
end;
$$;

-- Household key for the draw: the gift household, or the person's own id.
create or replace function private.gift_hk(p_card uuid, p_inv uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select m.group_id::text from public.gift_group_members m
                   where m.card_id = p_card and m.invitation_id = p_inv), p_inv::text)
$$;
revoke all on function private.gift_hk(uuid, uuid) from public;

-- After a fix: the affected givers get their match email again (it says the match
-- changed), and their old progress and questions are cleared.
create or replace function private.gift_reset_givers(p_card uuid, p_givers uuid[])
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  update public.gift_assignments set changed_at = now()
   where card_id = p_card and giver_invitation_id = any (p_givers);
  delete from public.gift_progress where card_id = p_card and giver_invitation_id = any (p_givers);
  delete from public.gift_questions where card_id = p_card and giver_invitation_id = any (p_givers);
  delete from public.gift_sends
   where card_id = p_card and invitation_id = any (p_givers) and kind in ('match', 'reminder', 'shop_nudge');
end;
$$;
revoke all on function private.gift_reset_givers(uuid, uuid[]) from public;

-- Add one person to a draw that already happened: pick one pair A→B (a giver who
-- hasn't bought yet if possible) and make it A→new→B. Only A and the new person
-- get a new match.
create or replace function private.gift_fix_add(p_card uuid, p_inv uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_name text;
  v_hk text := private.gift_hk(p_card, p_inv);
  a record;
begin
  select i.recipient_name into v_name from public.invitations i
  where i.id = p_inv and i.card_id = p_card and i.guest_erased_at is null
    and not exists (select 1 from public.responses r where r.invitation_id = i.id and r.status = 'declined');
  if not found then
    raise exception 'That guest can''t be added';
  end if;
  if exists (select 1 from public.gift_assignments x where x.card_id = p_card and x.giver_invitation_id = p_inv) then
    return jsonb_build_object('ok', true, 'affected', 0, 'already', true);
  end if;
  select g.giver_invitation_id as giver, g.recipient_invitation_id as rcp into a
  from public.gift_assignments g
  left join public.gift_progress p on p.giver_invitation_id = g.giver_invitation_id
  where g.card_id = p_card
    and private.gift_hk(p_card, g.giver_invitation_id) <> v_hk
    and private.gift_hk(p_card, g.recipient_invitation_id) <> v_hk
  order by (p.sent_at is not null), gen_random_uuid()
  limit 1;
  if a.giver is null then
    raise exception 'Couldn''t fit them in without matching people from the same household';
  end if;
  perform set_config('yulersvp.gift_fix', 'on', true);
  update public.invitations set gift_opt_in = true, gift_excluded = false, gift_added_by_host = true where id = p_inv;
  perform set_config('yulersvp.gift_fix', '', true);
  update public.gift_assignments set recipient_invitation_id = p_inv where giver_invitation_id = a.giver;
  insert into public.gift_assignments (giver_invitation_id, card_id, recipient_invitation_id) values (p_inv, p_card, a.rcp);
  perform private.gift_reset_givers(p_card, array[a.giver, p_inv]);
  -- The new person's match is their first one, not a change.
  update public.gift_assignments set changed_at = null where giver_invitation_id = p_inv;
  insert into public.gift_fix_log (card_id, kind, guest_name, affected) values (p_card, 'added', left(coalesce(nullif(trim(v_name), ''), 'A guest'), 120), 2);
  return jsonb_build_object('ok', true, 'affected', 2);
end;
$$;
revoke all on function private.gift_fix_add(uuid, uuid) from public;

create or replace function public.gift_fix_add(p_card_id uuid, p_invitation_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.cards c where c.id = p_card_id and c.owner_id = (select auth.uid()) and c.gift_mode = 'secret_santa') then
    raise exception 'Card not found';
  end if;
  if not exists (select 1 from public.gift_assignments g where g.card_id = p_card_id) then
    raise exception 'Names haven''t been drawn yet';
  end if;
  perform 1 from public.cards where id = p_card_id for update;
  return private.gift_fix_add(p_card_id, p_invitation_id);
end;
$$;

-- Take one person out: A→X→B becomes A→B. If A and B share a household (or are
-- the same person), swap with another pair C→D so it's A→D and C→B. Only A (and C)
-- get a new match. Needs at least 3 people left.
create or replace function public.gift_fix_remove(p_card_id uuid, p_invitation_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_name text;
  v_giver uuid;
  v_rcp uuid;
  o record;
  n int;
begin
  if not exists (select 1 from public.cards c where c.id = p_card_id and c.owner_id = (select auth.uid()) and c.gift_mode = 'secret_santa') then
    raise exception 'Card not found';
  end if;
  perform 1 from public.cards where id = p_card_id for update;
  select i.recipient_name into v_name from public.invitations i where i.id = p_invitation_id and i.card_id = p_card_id;
  if not found then
    raise exception 'Guest not found';
  end if;
  select g.recipient_invitation_id into v_rcp from public.gift_assignments g where g.card_id = p_card_id and g.giver_invitation_id = p_invitation_id;
  select g.giver_invitation_id into v_giver from public.gift_assignments g where g.card_id = p_card_id and g.recipient_invitation_id = p_invitation_id;
  if v_rcp is null or v_giver is null then
    perform set_config('yulersvp.gift_fix', 'on', true);
    update public.invitations set gift_opt_in = false, gift_added_by_host = false, gift_excluded = true where id = p_invitation_id;
    perform set_config('yulersvp.gift_fix', '', true);
    return jsonb_build_object('ok', true, 'affected', 0, 'already', true);
  end if;
  select count(*) into n from public.gift_assignments where card_id = p_card_id;
  if n <= 3 then
    raise exception 'A gift exchange needs at least 3 people. Start over instead.';
  end if;

  delete from public.gift_assignments where giver_invitation_id = p_invitation_id;
  delete from public.gift_progress where giver_invitation_id = p_invitation_id;
  delete from public.gift_questions where card_id = p_card_id and giver_invitation_id = p_invitation_id;
  perform set_config('yulersvp.gift_fix', 'on', true);
  update public.invitations set gift_opt_in = false, gift_added_by_host = false, gift_excluded = true where id = p_invitation_id;
  perform set_config('yulersvp.gift_fix', '', true);

  if v_giver <> v_rcp and private.gift_hk(p_card_id, v_giver) <> private.gift_hk(p_card_id, v_rcp) then
    update public.gift_assignments set recipient_invitation_id = v_rcp where giver_invitation_id = v_giver;
    perform private.gift_reset_givers(p_card_id, array[v_giver]);
    insert into public.gift_fix_log (card_id, kind, guest_name, affected) values (p_card_id, 'removed', left(coalesce(nullif(trim(v_name), ''), 'A guest'), 120), 1);
    return jsonb_build_object('ok', true, 'affected', 1);
  end if;

  select g.giver_invitation_id as giver, g.recipient_invitation_id as rcp into o
  from public.gift_assignments g
  left join public.gift_progress p on p.giver_invitation_id = g.giver_invitation_id
  where g.card_id = p_card_id
    and g.giver_invitation_id <> v_giver
    and g.recipient_invitation_id <> v_giver
    and g.giver_invitation_id <> v_rcp
    and private.gift_hk(p_card_id, v_giver) <> private.gift_hk(p_card_id, g.recipient_invitation_id)
    and private.gift_hk(p_card_id, g.giver_invitation_id) <> private.gift_hk(p_card_id, v_rcp)
  order by (p.sent_at is not null), gen_random_uuid()
  limit 1;
  if o.giver is null then
    raise exception 'Couldn''t fix the matches without pairing people from the same household. Start over instead.';
  end if;
  -- v_rcp is free now (its giver left); move C onto it, then A onto C's old match.
  update public.gift_assignments set recipient_invitation_id = v_rcp where giver_invitation_id = o.giver;
  update public.gift_assignments set recipient_invitation_id = o.rcp where giver_invitation_id = v_giver;
  perform private.gift_reset_givers(p_card_id, array[v_giver, o.giver]);
  insert into public.gift_fix_log (card_id, kind, guest_name, affected) values (p_card_id, 'removed', left(coalesce(nullif(trim(v_name), ''), 'A guest'), 120), 2);
  return jsonb_build_object('ok', true, 'affected', 2);
end;
$$;

-- Guest (after the join-by date, not in): "Ask the host if you can still join".
create or replace function public.gift_ask_to_join(p_token text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v record;
  v_id uuid;
begin
  if p_token is null or length(p_token) < 16 then
    raise exception 'Invitation not found';
  end if;
  select i.id, i.card_id, i.gift_opt_in, c.gift_mode, c.ss_join_by, c.timezone, c.party_date, g.secret_santa
    into v
  from public.invitations i
  join public.cards c on c.id = i.card_id
  cross join lateral private.guest_caps(i.id) g
  where i.token = p_token and i.guest_erased_at is null;
  if v.id is null then
    raise exception 'Invitation not found';
  end if;
  if v.gift_mode <> 'secret_santa' or not v.secret_santa or v.gift_opt_in then
    return jsonb_build_object('status', 'none');
  end if;
  if exists (select 1 from public.responses r where r.invitation_id = v.id and r.status = 'declined') then
    raise exception 'Reply Coming first, then ask to join';
  end if;
  if private.card_today(v.timezone) > v.party_date then
    raise exception 'The party is over';
  end if;
  insert into public.gift_join_requests (card_id, invitation_id) values (v.card_id, v.id)
  on conflict (invitation_id) do update set status = 'pending', created_at = now(), resolved_at = null
    where public.gift_join_requests.status = 'dismissed' and public.gift_join_requests.resolved_at < now() - interval '1 day'
  returning id into v_id;
  return jsonb_build_object('status', (select status from public.gift_join_requests where invitation_id = v.id), 'request_id', v_id);
end;
$$;

create or replace function public.gift_my_join_request(p_token text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select q.status from public.gift_join_requests q join public.invitations i on i.id = q.invitation_id
  where i.token = p_token and length(p_token) >= 16
$$;

-- Host: pending "Ask to join" requests on one card.
create or replace function public.gift_join_requests_for_host(p_card_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', q.id, 'invitation_id', q.invitation_id, 'name', i.recipient_name, 'created_at', q.created_at
  ) order by q.created_at), '[]'::jsonb)
  from public.gift_join_requests q
  join public.invitations i on i.id = q.invitation_id
  join public.cards c on c.id = q.card_id
  where q.card_id = p_card_id and c.owner_id = (select auth.uid()) and q.status = 'pending'
$$;

-- Host: approve (adds them: straight in before the draw, or with a targeted fix
-- after it) or dismiss.
create or replace function public.gift_resolve_join_request(p_request_id uuid, p_approve boolean)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  r record;
  v_fix jsonb;
begin
  select q.*, c.owner_id, c.ss_drawn_at, c.ss_locked_at into r
  from public.gift_join_requests q join public.cards c on c.id = q.card_id
  where q.id = p_request_id
  for update of q;
  if r.id is null or r.owner_id is distinct from (select auth.uid()) then
    raise exception 'Request not found';
  end if;
  if r.status <> 'pending' then
    return jsonb_build_object('status', r.status);
  end if;
  if not coalesce(p_approve, false) then
    update public.gift_join_requests set status = 'dismissed', resolved_at = now() where id = r.id;
    return jsonb_build_object('status', 'dismissed');
  end if;
  if exists (select 1 from public.gift_assignments g where g.card_id = r.card_id) then
    perform 1 from public.cards where id = r.card_id for update;
    v_fix := private.gift_fix_add(r.card_id, r.invitation_id);
  else
    update public.invitations set gift_opt_in = true, gift_excluded = false, gift_added_by_host = true where id = r.invitation_id;
  end if;
  update public.gift_join_requests set status = 'approved', resolved_at = now() where id = r.id;
  return jsonb_build_object('status', 'approved', 'fix', v_fix);
end;
$$;

-- Server (job secret): who to tell about a new "Ask to join" request.
create or replace function public.gift_join_request_notice(p_secret text, p_request_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case when private.check_job_secret('cron', p_secret) then (
    select jsonb_build_object('to_email', u.email, 'host_first', coalesce(p.first_name, ''), 'card_id', c.id,
                              'title', c.title, 'category', c.category, 'guest_name', i.recipient_name)
    from public.gift_join_requests q
    join public.invitations i on i.id = q.invitation_id
    join public.cards c on c.id = q.card_id
    join auth.users u on u.id = c.owner_id
    left join public.profiles p on p.id = c.owner_id
    where q.id = p_request_id and q.status = 'pending' and u.email is not null
  ) end
$$;

-- Host: gift exchange events for the Activity feed (never who drew whom).
create or replace function public.gift_activity_for_host(p_card_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  c record;
  ev jsonb := '[]'::jsonb;
  v_total int;
  v_ready int;
  v_last timestamptz;
begin
  select * into c from public.cards where id = p_card_id and owner_id = (select auth.uid());
  if c.id is null then
    return '[]'::jsonb;
  end if;
  if c.ss_drawn_at is not null then
    ev := ev || jsonb_build_array(jsonb_build_object('kind', 'drawn', 'at', c.ss_drawn_at,
      'count', (select count(*) from public.gift_assignments a where a.card_id = p_card_id)));
  end if;
  if c.ss_locked_at is not null then
    ev := ev || jsonb_build_array(jsonb_build_object('kind', 'sent', 'at', c.ss_locked_at));
  end if;
  select count(*), count(p.sent_at), max(p.sent_at) into v_total, v_ready, v_last
  from public.gift_assignments a
  left join public.gift_progress p on p.giver_invitation_id = a.giver_invitation_id
  where a.card_id = p_card_id;
  if v_total >= 3 and v_ready = v_total and v_last is not null then
    ev := ev || jsonb_build_array(jsonb_build_object('kind', 'all_ready', 'at', v_last));
  end if;
  ev := ev || coalesce((
    select jsonb_agg(jsonb_build_object('kind', l.kind, 'at', l.created_at, 'name', l.guest_name, 'affected', l.affected))
    from (select * from public.gift_fix_log where card_id = p_card_id order by created_at desc limit 20) l
  ), '[]'::jsonb);
  ev := ev || coalesce((
    select jsonb_agg(jsonb_build_object('kind', 'ask', 'at', q.created_at, 'name', i.recipient_name, 'status', q.status))
    from (select * from public.gift_join_requests where card_id = p_card_id order by created_at desc limit 20) q
    join public.invitations i on i.id = q.invitation_id
  ), '[]'::jsonb);
  return ev;
end;
$$;

-- ===========================================================================
-- 4. Breakout rooms (video room)
-- ===========================================================================
create table if not exists public.live_breakouts (
  id uuid primary key default gen_random_uuid(),
  card_id uuid not null references public.cards (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 40),
  emoji text check (emoji is null or char_length(emoji) <= 8),
  grown_up_recommended boolean not null default false,
  only_invitations uuid[],
  is_open boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists live_breakouts_card_idx on public.live_breakouts (card_id, sort_order);
alter table public.live_breakouts enable row level security;
revoke all on table public.live_breakouts from anon, authenticated;
grant select, insert, update, delete on table public.live_breakouts to authenticated;
drop policy if exists "Hosts manage their breakout rooms" on public.live_breakouts;
create policy "Hosts manage their breakout rooms" on public.live_breakouts for all to authenticated
using (exists (select 1 from public.cards c where c.id = card_id and c.owner_id = (select auth.uid())))
with check (exists (select 1 from public.cards c where c.id = card_id and c.owner_id = (select auth.uid())));

create or replace function private.live_breakouts_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' and (select count(*) from public.live_breakouts b where b.card_id = new.card_id) >= 12 then
    raise exception 'You can have up to 12 rooms';
  end if;
  new.name := left(trim(regexp_replace(new.name, '[<>"\\[:cntrl:]]', '', 'g')), 40);
  if new.only_invitations is not null then
    if cardinality(new.only_invitations) = 0 then
      new.only_invitations := null;
    elsif exists (select 1 from unnest(new.only_invitations) x
                  where not exists (select 1 from public.invitations i where i.id = x and i.card_id = new.card_id)) then
      raise exception 'Those guests aren''t on this card';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function private.live_breakouts_guard() from public;
drop trigger if exists live_breakouts_guard on public.live_breakouts;
create trigger live_breakouts_guard before insert or update on public.live_breakouts
for each row execute function private.live_breakouts_guard();

-- Guest (by private link): the open rooms they may join. Same access as the main
-- room (checked again by the token route with get_live_access).
create or replace function public.live_breakouts_for_token(p_token text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', b.id, 'name', b.name, 'emoji', b.emoji, 'grown_up', b.grown_up_recommended
  ) order by b.sort_order, b.created_at), '[]'::jsonb)
  from public.invitations i
  join public.live_breakouts b on b.card_id = i.card_id
  where p_token is not null and length(p_token) >= 16
    and i.token = p_token and i.guest_erased_at is null
    and b.is_open
    and (b.only_invitations is null or i.id = any (b.only_invitations))
$$;

-- ===========================================================================
-- 5. Shopping link click counts (no personal data)
-- ===========================================================================
create table if not exists public.affiliate_clicks (
  id bigint generated always as identity primary key,
  partner text not null check (partner in ('amazon', 'goldbelly', 'uncommon_goods', 'etsy', 'target', 'bookshop')),
  idea_id text check (idea_id is null or idea_id ~ '^[a-z0-9_-]{1,40}$'),
  clicked_on date not null default current_date
);
alter table public.affiliate_clicks enable row level security;
revoke all on table public.affiliate_clicks from anon, authenticated;

create or replace function public.affiliate_count_click(p_partner text, p_idea text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if p_partner not in ('amazon', 'goldbelly', 'uncommon_goods', 'etsy', 'target', 'bookshop') then
    return;
  end if;
  insert into public.affiliate_clicks (partner, idea_id)
  values (p_partner, case when p_idea ~ '^[a-z0-9_-]{1,40}$' then p_idea end);
end;
$$;

-- ===========================================================================
-- 6. Sends: party-morning email, "your match changed"
-- ===========================================================================
create or replace function public.gift_claim_due_sends(p_secret text, p_channels text[])
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  result jsonb;
begin
  if not private.check_job_secret('cron', p_secret) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;

  with due as (
    -- Older cards (no join-by date): unchanged schedule.
    select c.id as card_id, a.giver_invitation_id as invitation_id, k.kind
    from public.cards c
    join public.gift_assignments a on a.card_id = c.id
    cross join lateral (values ('match'), ('reminder')) as k(kind)
    where c.gift_mode = 'secret_santa'
      and c.ss_join_by is null
      and c.ss_delivery = 'automatic'
      and c.ss_locked_at is not null
      and (now() at time zone c.timezone)::date <= c.party_date
      and (
        (k.kind = 'match'
          and (now() at time zone c.timezone)::date >= c.party_date - c.ss_send_days_before)
        or
        (k.kind = 'reminder'
          and c.ss_send_days_before > 3
          and (now() at time zone c.timezone)::date >= c.party_date - 3
          and exists (
            select 1 from public.gift_sends s
            where s.invitation_id = a.giver_invitation_id
              and s.kind = 'match' and s.status = 'sent'
              and s.updated_at < now() - interval '20 hours'
          ))
      )
    union all
    -- v2: match emails as soon as names go out.
    select c.id, a.giver_invitation_id, 'match'
    from public.cards c
    join public.gift_assignments a on a.card_id = c.id
    where c.gift_mode = 'secret_santa' and c.ss_join_by is not null
      and c.ss_locked_at is not null
      and (now() at time zone c.timezone)::date <= c.party_date
    union all
    -- v2: a week out (or 3 days after names went out, if later, until 3 days out), nudge givers
    -- who haven't marked "I've got my gift".
    select c.id, a.giver_invitation_id, 'shop_nudge'
    from public.cards c
    join public.gift_assignments a on a.card_id = c.id
    where c.gift_mode = 'secret_santa' and c.ss_join_by is not null
      and c.ss_locked_at is not null
      and c.ss_locked_at < now() - interval '3 days'
      and (now() at time zone c.timezone)::date between c.party_date - 7 and c.party_date - 3
      and not exists (select 1 from public.gift_progress p where p.giver_invitation_id = a.giver_invitation_id and p.sent_at is not null)
    union all
    -- v2: 2 days before the party, a second nudge (same rule).
    select c.id, a.giver_invitation_id, 'reminder'
    from public.cards c
    join public.gift_assignments a on a.card_id = c.id
    where c.gift_mode = 'secret_santa' and c.ss_join_by is not null
      and c.ss_locked_at is not null
      and c.ss_locked_at < now() - interval '20 hours'
      and (now() at time zone c.timezone)::date between c.party_date - 2 and c.party_date - 1
      and not exists (select 1 from public.gift_progress p where p.giver_invitation_id = a.giver_invitation_id and p.sent_at is not null)
    union all
    -- v2: three days before the join-by date, remind guests who replied but haven't joined.
    select c.id, i.id, 'join_reminder'
    from public.cards c
    join public.invitations i on i.card_id = c.id
    left join public.responses r on r.invitation_id = i.id
    cross join lateral private.guest_caps(i.id) g
    where c.gift_mode = 'secret_santa' and c.ss_join_by is not null
      and c.ss_drawn_at is null
      and ((now() at time zone c.timezone)::date between c.ss_join_by - 3 and c.ss_join_by
           or (c.ss_join_reminded_at > now() - interval '1 hour'
               and (now() at time zone c.timezone)::date <= c.ss_join_by))
      and g.secret_santa and not i.gift_opt_in and not i.gift_excluded and i.guest_erased_at is null
      and coalesce(r.status::text, 'pending') in ('accepted', 'tentative')
    union all
    -- Party-day text: accepted guests who opted in to texts themselves.
    select c.id, i.id, 'party_day'
    from public.cards c
    join public.invitations i on i.card_id = c.id
    join public.responses r on r.invitation_id = i.id
    where 'sms' = any (coalesce(p_channels, '{}'))
      and r.status = 'accepted'
      and i.sms_opt_in_at is not null
      and (now() at time zone c.timezone)::date = c.party_date
      and now() < private.party_starts_at(c.party_date, c.party_time, c.timezone)
    union all
    -- v6.7: party-morning email (email only) to guests joining online and guests who
    -- haven't replied yet (if they can join online). Never to people who said no.
    select c.id, i.id, 'party_morning'
    from public.cards c
    join public.invitations i on i.card_id = c.id
    left join public.responses r on r.invitation_id = i.id
    cross join lateral private.guest_caps(i.id) g
    where c.party_morning_email
      and c.live_room_enabled
      and g.virtual
      and i.guest_erased_at is null
      and (now() at time zone c.timezone)::date = c.party_date
      and extract(hour from (now() at time zone c.timezone)) >= 6
      and now() < private.party_ends_at(c.party_date, c.party_time, c.party_end_time, c.timezone)
      and (
        r.invitation_id is null
        or r.status::text = 'pending'
        or (r.status::text in ('accepted', 'tentative')
            and (r.attend_mode = 'virtual' or (r.attend_mode is null and not g.in_person)))
      )
  ),
  targets as (
    select d.card_id, d.invitation_id, d.kind, ch.channel
    from due d
    join public.invitations i on i.id = d.invitation_id
    join public.contacts ct on ct.id = i.contact_id
    cross join lateral (values ('email'), ('sms')) as ch(channel)
    where ch.channel = any (coalesce(p_channels, '{}'))
      and (d.kind <> 'party_day' or ch.channel = 'sms')
      and (d.kind not in ('join_reminder', 'shop_nudge', 'party_morning') or ch.channel = 'email')
      and not exists (
        select 1 from public.gift_sends s
        where s.invitation_id = d.invitation_id and s.kind = d.kind and s.channel = ch.channel
          and (s.status = 'sent'
               or (s.status = 'pending' and s.updated_at > now() - interval '1 hour')
               or s.attempts >= 3)
      )
      and (
        (ch.channel = 'email' and ct.email is not null
          and not exists (select 1 from public.email_opt_outs eo where eo.email = lower(ct.email)))
        or (ch.channel = 'sms'
          and i.sms_phone is not null
          and i.sms_opt_in_at is not null
          and i.sms_opt_out_at is null
          and private.sms_ok(i.sms_phone))
      )
    limit 300
  ),
  claimed as (
    insert into public.gift_sends (card_id, invitation_id, kind, channel)
    select card_id, invitation_id, kind, channel from targets
    on conflict (invitation_id, kind, channel) do update
      set status = 'pending',
          attempts = public.gift_sends.attempts + 1,
          error = null
      where public.gift_sends.attempts < 3
        and (public.gift_sends.status = 'failed'
             or (public.gift_sends.status = 'pending' and public.gift_sends.updated_at < now() - interval '1 hour'))
    returning id, card_id, invitation_id, kind, channel
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'send_id', cl.id,
    'kind', cl.kind,
    'channel', cl.channel,
    'to_email', case when cl.channel = 'email' then ct.email end,
    'to_phone', case when cl.channel = 'sms' then i.sms_phone end,
    'guest_name', i.recipient_name,
    'token', i.token,
    'host_name', p.display_name,
    'title', c.title,
    'category', c.category,
    'greeting', c.greeting,
    'party_date', c.party_date,
    'party_time', c.party_time,
    'timezone', c.timezone,
    'attend_mode', r.attend_mode,
    'virtual_opens_minutes', c.virtual_opens_minutes,
    'gift_budget', c.gift_budget,
    'gift_currency', c.gift_currency,
    'gift_note', c.gift_note,
    'join_by', c.ss_join_by,
    'handoff', c.ss_handoff,
    'party_end_time', c.party_end_time,
    'match_changed', a.changed_at is not null,
    'match_name', rcp.recipient_name,
    'match_has_shipping', rcp.id is not null and exists (
      select 1 from public.gift_shipping_addresses s where s.invitation_id = rcp.id),
    'match_wishlist', case when rcp.id is null then '[]'::jsonb else coalesce((
      select jsonb_agg(jsonb_build_object('label', w.label, 'url', w.url) order by w.position)
      from public.wishlist_items w where w.invitation_id = rcp.id
    ), '[]'::jsonb) end
  )), '[]'::jsonb)
  into result
  from claimed cl
  join public.invitations i on i.id = cl.invitation_id
  join public.contacts ct on ct.id = i.contact_id
  join public.cards c on c.id = cl.card_id
  left join public.profiles p on p.id = c.owner_id
  left join public.responses r on r.invitation_id = i.id
  left join public.gift_assignments a on a.giver_invitation_id = cl.invitation_id and cl.kind in ('match', 'reminder', 'shop_nudge')
  left join public.invitations rcp on rcp.id = a.recipient_invitation_id;

  return result;
end;
$$;


-- ===========================================================================
-- Function privileges
-- ===========================================================================
revoke all on function public.gift_groups_from_contacts(uuid) from public, anon, authenticated;
revoke all on function public.gift_fix_add(uuid, uuid) from public, anon, authenticated;
revoke all on function public.gift_fix_remove(uuid, uuid) from public, anon, authenticated;
revoke all on function public.gift_ask_to_join(text) from public, anon, authenticated;
revoke all on function public.gift_my_join_request(text) from public, anon, authenticated;
revoke all on function public.gift_join_requests_for_host(uuid) from public, anon, authenticated;
revoke all on function public.gift_resolve_join_request(uuid, boolean) from public, anon, authenticated;
revoke all on function public.gift_join_request_notice(text, uuid) from public, anon, authenticated;
revoke all on function public.gift_activity_for_host(uuid) from public, anon, authenticated;
revoke all on function public.live_breakouts_for_token(text) from public, anon, authenticated;
revoke all on function public.affiliate_count_click(text, text) from public, anon, authenticated;
revoke all on function public.gift_claim_due_sends(text, text[]) from public, anon, authenticated;

-- Hosts (signed in).
grant execute on function public.gift_groups_from_contacts(uuid) to authenticated;
grant execute on function public.gift_fix_add(uuid, uuid) to authenticated;
grant execute on function public.gift_fix_remove(uuid, uuid) to authenticated;
grant execute on function public.gift_join_requests_for_host(uuid) to authenticated;
grant execute on function public.gift_resolve_join_request(uuid, boolean) to authenticated;
grant execute on function public.gift_activity_for_host(uuid) to authenticated;
-- Guests (by their private link token).
grant execute on function public.gift_ask_to_join(text) to anon, authenticated;
grant execute on function public.gift_my_join_request(text) to anon, authenticated;
grant execute on function public.live_breakouts_for_token(text) to anon, authenticated;
grant execute on function public.affiliate_count_click(text, text) to anon, authenticated;
-- Server jobs (job secret checked inside).
grant execute on function public.gift_join_request_notice(text, uuid) to anon;
grant execute on function public.gift_claim_due_sends(text, text[]) to anon;
