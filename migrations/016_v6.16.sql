-- YuleRSVP v6.16
--   1. Times for the parts of a party ("moments"): card_moments.is_approx says whether a
--      time is "about 4:00 PM" (true, the default) or exactly "at 4:00 PM". Times already
--      saved before this update become "about", which is how they were always described.
--      card_moments_json and card_moments_save now carry it, so the existing
--      card_extras_v69 (host) and get_invite_extras (guest) return it with no other change.
--   2. The room can open relative to a moment: cards.virtual_opens_lead (minutes before the
--      anchor) and cards.virtual_opens_anchor (a moment key; null means the party start).
--      cards.virtual_opens_minutes stays "minutes before the START" and is now kept up to date
--      by a trigger (negative = the room opens that many minutes AFTER the start, e.g. 30 minutes
--      before a gift exchange that is two hours in), so every place that already reads it (lobby, token route, phone line,
--      emails, dashboard) follows the anchor with no other change. If the anchor moment
--      loses its time or is removed, it falls back to the start.
--   3. "Drop in, no pressure": a fourth joining choice (system key drop_in: video or phone, no address,
--      no gifts), usable as a contact group's default; an optional welcome line on the card
--      (cards.welcome_on / welcome_text); the shared-link preview learns whether the card offers
--      video (never an address). Existing cards with the joining choices get the new choice as an unused
--      type; no guest moves.
--   4. public.yulersvp_v616() so the site can tell this update ran.
-- Requires migrations/015_v6.12.sql. Safe to run more than once. Nothing is deleted or rewritten
-- for existing parties: the new columns are empty until a host uses them.

do $$
begin
  if to_regprocedure('public.yulersvp_v612()') is null
     or to_regprocedure('public.card_moments_save(uuid, jsonb)') is null then
    raise exception 'YuleRSVP: run migrations/015_v6.12.sql first, then run this file again.';
  end if;
end;
$$;

-- ===========================================================================
-- 1. At / about
-- ===========================================================================

alter table public.card_moments add column if not exists is_approx boolean not null default true;

create or replace function private.card_moments_json(p_card uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('key', m.key, 'label', m.label, 'at', to_char(m.at_time, 'HH24:MI'), 'approx', m.is_approx, 'hidden', m.hidden)
                            order by m.position, m.key), '[]'::jsonb)
  from public.card_moments m where m.card_id = p_card
$$;
revoke all on function private.card_moments_json(uuid) from public;

-- ===========================================================================
-- 2. The room opens relative to the start or to a moment
-- ===========================================================================

alter table public.cards add column if not exists virtual_opens_lead smallint;
alter table public.cards add column if not exists virtual_opens_anchor text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'cards_virtual_opens_lead_range') then
    alter table public.cards add constraint cards_virtual_opens_lead_range
      check (virtual_opens_lead is null or virtual_opens_lead between 0 and 240);
  end if;
  -- The room may now open AFTER the party starts (30 minutes before a gift exchange that is two hours in).
  if exists (select 1 from pg_constraint where conname = 'cards_virtual_opens_range') then
    alter table public.cards drop constraint cards_virtual_opens_range;
  end if;
  alter table public.cards add constraint cards_virtual_opens_range check (virtual_opens_minutes between -720 and 240);
  if not exists (select 1 from pg_constraint where conname = 'cards_virtual_opens_anchor_key') then
    alter table public.cards add constraint cards_virtual_opens_anchor_key
      check (virtual_opens_anchor is null or virtual_opens_anchor ~ '^(toast|gifts|kids|hi|c[1-9])$');
  end if;
end;
$$;

-- Minutes before the START that the room opens: lead minutes before the anchor moment when that
-- moment is visible and has a time, otherwise the lead (or the old value) before the start.
create or replace function private.card_opens_effective(p_card uuid, p_start time, p_lead int, p_anchor text, p_minutes int)
returns int
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_at time;
  v_lead int := coalesce(p_lead, p_minutes);
begin
  if p_anchor is not null and p_start is not null then
    select m.at_time into v_at from public.card_moments m
    where m.card_id = p_card and m.key = p_anchor and not m.hidden and m.at_time is not null;
    if v_at is not null then
      return least(240, greatest(-720, round(v_lead + extract(epoch from (p_start - v_at)) / 60)::int));
    end if;
  end if;
  return v_lead;
end;
$$;
revoke all on function private.card_opens_effective(uuid, time, int, text, int) from public;

create or replace function private.cards_opens_sync()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.virtual_opens_lead is null and new.virtual_opens_anchor is not null then
    new.virtual_opens_lead := new.virtual_opens_minutes;
  end if;
  if new.virtual_opens_lead is not null or new.virtual_opens_anchor is not null then
    new.virtual_opens_minutes := private.card_opens_effective(new.id, new.party_time, new.virtual_opens_lead, new.virtual_opens_anchor, new.virtual_opens_minutes);
  end if;
  return new;
end;
$$;
revoke all on function private.cards_opens_sync() from public;

drop trigger if exists cards_opens_sync on public.cards;
create trigger cards_opens_sync
  before insert or update on public.cards
  for each row execute function private.cards_opens_sync();

-- Host: save the card's moments ([{key, label, at, approx, hidden}]).
create or replace function public.card_moments_save(p_card_id uuid, p_items jsonb)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  item jsonb;
  pos int := 0;
  v_key text;
  v_label text;
  v_at text;
  v_approx boolean;
begin
  if not exists (select 1 from public.cards c where c.id = p_card_id and c.owner_id = (select auth.uid())) then
    raise exception 'That card could not be found.';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) > 13 then
    raise exception 'Moments must be a short list.';
  end if;
  delete from public.card_moments where card_id = p_card_id;
  for item in select value from jsonb_array_elements(p_items)
  loop
    v_key := item ->> 'key';
    v_label := nullif(left(trim(regexp_replace(coalesce(item ->> 'label', ''), '[[:cntrl:]<>]', '', 'g')), 60), '');
    v_at := nullif(trim(coalesce(item ->> 'at', '')), '');
    v_approx := coalesce((item ->> 'approx')::boolean, true);
    if v_key is null or v_key !~ '^(toast|gifts|kids|hi|c[1-9])$' then
      continue;
    end if;
    if v_key ~ '^c' and v_label is null then
      continue;
    end if;
    if v_at is not null and v_at !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then
      raise exception 'Times look like 7:30 PM.';
    end if;
    insert into public.card_moments (card_id, key, label, at_time, is_approx, hidden, position)
    values (p_card_id, v_key, case when v_key ~ '^c' then v_label end, v_at::time, v_approx, coalesce((item ->> 'hidden')::boolean, false), pos)
    on conflict (card_id, key) do nothing;
    pos := pos + 1;
  end loop;
  -- Picks for a moment that no longer exists go away.
  delete from public.moment_picks p
  where p.card_id = p_card_id
    and (p.moment_key ~ '^c' and not exists (select 1 from public.card_moments m where m.card_id = p_card_id and m.key = p.moment_key and not m.hidden)
         or exists (select 1 from public.card_moments m where m.card_id = p_card_id and m.key = p.moment_key and m.hidden));
  -- The room's opening time follows the anchor moment (or falls back to the start).
  update public.cards set virtual_opens_anchor = virtual_opens_anchor where id = p_card_id and virtual_opens_anchor is not null;
  return private.card_moments_json(p_card_id);
end;
$$;

-- The phone line's webhook also learns the anchor, to say "half an hour before the gift exchange".
create or replace function public.dialin_lookup(p_secret text, p_code text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  c record;
  v_label text;
begin
  if not private.check_job_secret('cron', p_secret) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if p_code is null or p_code !~ '^[0-9]{7}$' then
    return null;
  end if;
  select * into c from public.cards where dialin_code = p_code;
  if c.id is null then
    return null;
  end if;
  if c.virtual_opens_anchor is not null and c.party_time is not null then
    select coalesce(m.label, case m.key when 'toast' then 'The toast' when 'gifts' then 'Gift exchange' when 'kids' then 'Time with the kids' when 'hi' then 'Just to say hi' end)
      into v_label
    from public.card_moments m
    where m.card_id = c.id and m.key = c.virtual_opens_anchor and not m.hidden and m.at_time is not null;
  end if;
  return jsonb_build_object(
    'card_id', c.id,
    'title', c.title,
    'party_date', c.party_date,
    'party_time', c.party_time,
    'party_end_time', c.party_end_time,
    'timezone', c.timezone,
    'live_room_enabled', c.live_room_enabled,
    'live_room_locked', c.live_room_locked,
    'virtual_opens_minutes', c.virtual_opens_minutes,
    'opens_lead', case when v_label is not null then coalesce(c.virtual_opens_lead, c.virtual_opens_minutes) end,
    'opens_anchor_label', v_label
  );
end;
$$;

-- The invitation's extras also carry the party's time zone and start time, so the room's schedule
-- can say what time it is at the party ("Now", "Up next") for guests who join from anywhere.
create or replace function public.get_invite_extras(p_token text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_inv uuid;
  v_card uuid;
  g record;
  c record;
begin
  if p_token is null or length(p_token) < 16 then
    return null;
  end if;
  select i.id, i.card_id into v_inv, v_card from public.invitations i where i.token = p_token and i.guest_erased_at is null;
  if v_inv is null then
    return null;
  end if;
  select * into g from private.guest_caps(v_inv);
  select cc.timezone, cc.party_time, cc.welcome_on, cc.welcome_text into c from public.cards cc where cc.id = v_card;
  return jsonb_build_object(
    'moments', private.card_moments_json(v_card),
    'my_moments', coalesce((select jsonb_agg(p.moment_key order by p.created_at) from public.moment_picks p where p.invitation_id = v_inv), '[]'::jsonb),
    'grab_player', exists (select 1 from private.grab_bag_players(v_card) gp where gp.invitation_id = v_inv),
    'grab_ready', exists (select 1 from public.grab_bag_ready b where b.invitation_id = v_inv),
    'santa_ready', exists (select 1 from public.gift_progress p where p.giver_invitation_id = v_inv and p.sent_at is not null),
    'dialin_code', case when coalesce(g.virtual, false) then private.card_dialin_code(v_card) end,
    'timezone', c.timezone,
    'party_time', to_char(c.party_time, 'HH24:MI'),
    'welcome_on', c.welcome_on,
    'welcome_text', c.welcome_text
  );
end;
$$;

-- ===========================================================================
-- 2b. Who joins what: a fourth joining choice, "Drop in, no pressure", plus a welcome line
-- ===========================================================================

-- "drop_in": joins by video or phone, never sees the address, no gifts. The default note is the
-- warm line guests read on their invitation (the host can still edit it on the card).
alter table public.invite_types drop constraint if exists invite_types_system_key_check;
alter table public.invite_types add constraint invite_types_system_key_check
  check (system_key is null or system_key in ('in_person', 'online', 'either', 'drop_in'));

create or replace function private.invite_type_system_flags()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.system_key is not null then
    new.can_attend_in_person := new.system_key in ('in_person', 'either');
    new.can_join_virtually := new.system_key in ('online', 'either', 'drop_in');
    new.sees_address := new.system_key in ('in_person', 'either');
    new.gift_grab_bag := new.system_key in ('in_person', 'either');
    new.gift_secret_santa := new.system_key <> 'drop_in';
  end if;
  return new;
end;
$$;

-- A group's default way to join can be "drop_in" too.
do $$
declare
  v_name text;
begin
  for v_name in
    select con.conname from pg_constraint con
    where con.conrelid = 'public.contact_groups'::regclass and con.contype = 'c'
      and pg_get_constraintdef(con.oid) ilike '%default_joining%'
  loop
    execute format('alter table public.contact_groups drop constraint %I', v_name);
  end loop;
  alter table public.contact_groups add constraint contact_groups_default_joining_check
    check (default_joining is null or default_joining in ('in_person', 'online', 'either', 'drop_in'));
end;
$$;

-- Every card with the joining choices gets the fourth one (an unused type until a host picks it:
-- no guest is moved). New cards get it with the other three.
create or replace function private.ensure_joining_types(p_card uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  r record;
begin
  if not exists (select 1 from public.cards c where c.id = p_card) then
    return;
  end if;
  for r in select * from (values ('in_person', 'In person', 1), ('online', 'Online', 2), ('either', 'Either', 0), ('drop_in', 'Drop in', 3)) v(k, nm, pos) loop
    if not exists (select 1 from public.invite_types t where t.card_id = p_card and t.system_key = r.k) then
      insert into public.invite_types (card_id, name, position, is_default, system_key, guest_note)
      values (p_card, private.unique_type_name(p_card, r.nm), r.pos, false, r.k,
              case when r.k = 'drop_in' then 'We''d love to see you, even for a few minutes. Just use your link when it''s time. No gift needed, no pressure.' else null end);
    end if;
  end loop;
  if not exists (select 1 from public.invite_types t where t.card_id = p_card and t.is_default) then
    update public.invite_types set is_default = true where card_id = p_card and system_key = 'either';
  end if;
end;
$$;
revoke all on function private.ensure_joining_types(uuid) from public;

do $$
declare
  r record;
begin
  for r in
    select distinct t.card_id from public.invite_types t
    where t.system_key is not null and t.retired_at is null
      and not exists (select 1 from public.invite_types d where d.card_id = t.card_id and d.system_key = 'drop_in')
  loop
    perform private.ensure_joining_types(r.card_id);
  end loop;
end;
$$;

-- An optional welcome line on the invitation (off by default; text null = the standard wording).
alter table public.cards add column if not exists welcome_on boolean not null default false;
alter table public.cards add column if not exists welcome_text text;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'cards_welcome_text_length') then
    alter table public.cards add constraint cards_welcome_text_length
      check (welcome_text is null or char_length(welcome_text) between 1 and 300);
  end if;
end;
$$;

-- The shared-link preview learns what the card offers (never an address): in person, video.
create or replace function public.get_share_preview(p_code text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select case when c.share_enabled then jsonb_build_object(
      'enabled', true,
      'host_short', private.share_host_name(p.display_name, p.username),
      'title', c.title,
      'category', c.category,
      'design', c.design,
      'party_date', c.party_date,
      'party_time', c.party_time,
      'timezone', c.timezone,
      'in_person', c.in_person,
      'virtual', c.live_room_enabled)
    else jsonb_build_object('enabled', false) end
  from public.cards c
  left join public.profiles p on p.id = c.owner_id
  where p_code ~ '^[A-Za-z0-9]{8,16}$' and c.share_code = p_code
$$;

-- ===========================================================================
-- 3. Version check
-- ===========================================================================

create or replace function public.yulersvp_v616()
returns boolean
language sql
immutable
set search_path = ''
as $$ select true $$;

-- ===========================================================================
-- Function privileges (same as before; create or replace keeps them, restated for safety)
-- ===========================================================================
revoke all on function public.card_moments_save(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.dialin_lookup(text, text) from public, anon, authenticated;
revoke all on function public.get_invite_extras(text) from public, anon, authenticated;
revoke all on function public.get_share_preview(text) from public, anon, authenticated;
revoke all on function public.yulersvp_v616() from public, anon, authenticated;

grant execute on function public.card_moments_save(uuid, jsonb) to authenticated;
grant execute on function public.dialin_lookup(text, text) to anon;
grant execute on function public.get_invite_extras(text) to anon, authenticated;
grant execute on function public.get_share_preview(text) to anon, authenticated;
grant execute on function public.yulersvp_v616() to anon, authenticated;
