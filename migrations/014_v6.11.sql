-- YuleRSVP v6.11
--   1. One "Reply by" date (cards.reply_by). It closes replies and joining the gift
--      exchange. Guests can't change their reply after it (the host still can).
--   2. The host is in their own party: a "self" contact and a host invitation
--      (public.ensure_host_invitation), so they RSVP, wish, reveal and shop like a guest.
--   3. Instant reveal: as soon as 3 people have joined (the host counts), everyone who
--      joined gets their person. Later joiners are slotted in, changing only a giver who
--      hasn't revealed yet (then one who hasn't bought); never someone who bought.
--      If nobody can be changed, the newcomer waits for one more person.
--      "Everyone who says yes is in" is turned off, matching is always automatic.
--   4. Guests confirm their own mailing address (name, street, apt, city, state, ZIP),
--      prefilled from an earlier party with the same host. Only their giver sees it.
--   5. Givers: "I bought the gift" (with an optional note), last year's wish list,
--      wish prices for the price filter.
--   6. Host check-in: gift_status_for_host (counts and who still needs to buy), and
--      "Remind people to shop" by text for guests who opted in (sms kind 'shop').
--   7. public.yulersvp_v611() so the site can tell this update ran.
--   8. get_invite_v611: the reply-by date on the invitation (replies closed after it).
--   9. Optional guest accounts: my_invitations() lists invitations sent to the signed-in
--      person's verified email, and nothing else.
-- Requires migrations/013_v6.10.sql. Safe to run more than once. Nothing is deleted.

do $$
begin
  if to_regprocedure('public.yulersvp_v610()') is null
     or to_regprocedure('private.gift_instant_add(uuid, uuid)') is null
     or to_regprocedure('public.gift_address_flags(uuid)') is null then
    raise exception 'YuleRSVP: run migrations/013_v6.10.sql first, then run this file again.';
  end if;
end;
$$;

-- ===========================================================================
-- 1. One "Reply by" date
-- ===========================================================================

alter table public.cards add column if not exists reply_by date;
update public.cards set reply_by = ss_join_by where reply_by is null and ss_join_by is not null;

-- With Secret Santa on, the gift exchange closes on the same day.
create or replace function private.cards_reply_by_sync()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.reply_by is not null and new.reply_by > new.party_date then
    raise exception 'The reply-by date can''t be after the party.';
  end if;
  if new.reply_by is not null and new.gift_mode = 'secret_santa' then
    new.ss_join_by := new.reply_by;
  end if;
  -- v6.11: matching is always automatic; "everyone who says yes is in" is gone.
  new.ss_everyone_in := false;
  new.ss_auto_draw := true;
  if new.ss_drawn_at is null then
    new.ss_hold_for_review := false;
  end if;
  return new;
end;
$$;
revoke all on function private.cards_reply_by_sync() from public;
drop trigger if exists cards_reply_by_sync on public.cards;
create trigger cards_reply_by_sync
before insert or update on public.cards
for each row execute function private.cards_reply_by_sync();

-- After the reply-by date a guest can't change their reply (the host still can).
create or replace function private.responses_reply_by_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  c record;
begin
  if tg_op = 'INSERT' and new.status = 'pending' then
    return new;
  end if;
  if tg_op = 'UPDATE'
     and new.status is not distinct from old.status
     and new.attend_mode is not distinct from old.attend_mode
     and new.note is not distinct from old.note then
    return new;
  end if;
  if coalesce(current_setting('yulersvp.host_rsvp', true), '') = 'on' then
    return new;
  end if;
  select cc.owner_id, cc.reply_by, cc.timezone into c
  from public.invitations i join public.cards cc on cc.id = i.card_id
  where i.id = new.invitation_id;
  if c.reply_by is null or c.owner_id = (select auth.uid()) then
    return new;
  end if;
  if private.card_today(c.timezone) > c.reply_by then
    raise exception 'Replies closed on %. Contact your host if you need to change yours.', to_char(c.reply_by, 'FMMonth FMDD');
  end if;
  return new;
end;
$$;
revoke all on function private.responses_reply_by_guard() from public;
drop trigger if exists responses_reply_by_guard on public.responses;
create trigger responses_reply_by_guard
before insert or update on public.responses
for each row execute function private.responses_reply_by_guard();

-- Matching is always automatic, and guests join themselves after they reply.
update public.cards set ss_everyone_in = false where ss_everyone_in;
update public.cards set ss_auto_draw = true where not ss_auto_draw;
update public.cards set ss_hold_for_review = false where ss_hold_for_review and ss_drawn_at is null;

-- ===========================================================================
-- 2. The host's own invitation
-- ===========================================================================

alter table public.contacts add column if not exists is_self boolean not null default false;
create unique index if not exists contacts_one_self on public.contacts (owner_id) where is_self;
alter table public.invitations add column if not exists is_host boolean not null default false;
create unique index if not exists invitations_one_host on public.invitations (card_id) where is_host;

-- ===========================================================================
-- 3. Instant reveal at 3 people
-- ===========================================================================

alter table public.gift_progress
  add column if not exists revealed_at timestamptz,
  add column if not exists bought_note text;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'gift_progress_bought_note_len') then
    alter table public.gift_progress add constraint gift_progress_bought_note_len
      check (bought_note is null or char_length(bought_note) <= 200);
  end if;
end;
$$;

-- Slot one person into a circle that already exists: A -> B becomes A -> new -> B.
-- A is a giver who hasn't revealed yet if possible, then one who revealed but hasn't
-- bought; never someone who bought. Returns matched=false when nobody fits.
create or replace function private.gift_instant_add(p_card uuid, p_inv uuid)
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
  if exists (select 1 from public.gift_assignments x where x.card_id = p_card and x.giver_invitation_id = p_inv) then
    return jsonb_build_object('ok', true, 'matched', true, 'already', true);
  end if;
  if not exists (select 1 from private.gift_v2_people(p_card) p where p.invitation_id = p_inv) then
    raise exception 'Reply Coming or Maybe to join the gift exchange';
  end if;
  select i.recipient_name into v_name from public.invitations i where i.id = p_inv;
  select g.giver_invitation_id as giver, g.recipient_invitation_id as rcp into a
  from public.gift_assignments g
  left join public.gift_progress p on p.giver_invitation_id = g.giver_invitation_id
  where g.card_id = p_card
    and p.sent_at is null
    and private.gift_hk(p_card, g.giver_invitation_id) <> v_hk
    and private.gift_hk(p_card, g.recipient_invitation_id) <> v_hk
  order by (p.revealed_at is not null), gen_random_uuid()
  limit 1;
  if a.giver is null then
    return jsonb_build_object('ok', true, 'matched', false);
  end if;
  update public.gift_assignments set recipient_invitation_id = p_inv where giver_invitation_id = a.giver;
  insert into public.gift_assignments (giver_invitation_id, card_id, recipient_invitation_id) values (p_inv, p_card, a.rcp);
  perform private.gift_reset_givers(p_card, array[a.giver]);
  insert into public.gift_fix_log (card_id, kind, guest_name, affected)
  values (p_card, 'added', left(coalesce(nullif(trim(v_name), ''), 'A guest'), 120), 2);
  return jsonb_build_object('ok', true, 'matched', true);
end;
$$;
revoke all on function private.gift_instant_add(uuid, uuid) from public;

-- The host's "Add to the exchange" uses the same rule (never a giver who bought).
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
    and p.sent_at is null
    and private.gift_hk(p_card, g.giver_invitation_id) <> v_hk
    and private.gift_hk(p_card, g.recipient_invitation_id) <> v_hk
  order by (p.revealed_at is not null), gen_random_uuid()
  limit 1;
  if a.giver is null then
    raise exception 'Couldn''t fit them in: everyone else has already bought their gift, or they''d be matched in their own household';
  end if;
  perform set_config('yulersvp.gift_fix', 'on', true);
  update public.invitations set gift_opt_in = true, gift_excluded = false, gift_added_by_host = true where id = p_inv;
  perform set_config('yulersvp.gift_fix', '', true);
  update public.gift_assignments set recipient_invitation_id = p_inv where giver_invitation_id = a.giver;
  insert into public.gift_assignments (giver_invitation_id, card_id, recipient_invitation_id) values (p_inv, p_card, a.rcp);
  perform private.gift_reset_givers(p_card, array[a.giver, p_inv]);
  update public.gift_assignments set changed_at = null where giver_invitation_id = p_inv;
  insert into public.gift_fix_log (card_id, kind, guest_name, affected) values (p_card, 'added', left(coalesce(nullif(trim(v_name), ''), 'A guest'), 120), 2);
  return jsonb_build_object('ok', true, 'affected', 2);
end;
$$;
revoke all on function private.gift_fix_add(uuid, uuid) from public;

-- People who joined but have no person yet, in a circle that already exists, can
-- form their own small circle once there are 3 of them (households kept apart).
create or replace function private.gift_ring_waiting(p_card uuid)
returns int
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_people uuid[];
  v_perm uuid[];
  n int;
  k int;
  tries int := 0;
  good boolean := false;
begin
  select array_agg(p.invitation_id) into v_people
  from private.gift_v2_people(p_card) p
  where not exists (select 1 from public.gift_assignments a where a.giver_invitation_id = p.invitation_id);
  n := coalesce(array_length(v_people, 1), 0);
  if n < 3 then
    return 0;
  end if;
  while tries < 100 and not good loop
    tries := tries + 1;
    select array_agg(x order by gen_random_uuid()) into v_perm from unnest(v_people) x;
    good := true;
    for k in 1..n loop
      if private.gift_hk(p_card, v_perm[k]) = private.gift_hk(p_card, v_perm[(k % n) + 1]) then
        good := false;
        exit;
      end if;
    end loop;
  end loop;
  if not good then
    return 0;
  end if;
  for k in 1..n loop
    insert into public.gift_assignments (giver_invitation_id, card_id, recipient_invitation_id)
    values (v_perm[k], p_card, v_perm[(k % n) + 1]);
  end loop;
  return n;
end;
$$;
revoke all on function private.gift_ring_waiting(uuid) from public;

-- After someone joins: start the circle at 3 people, or slot people in.
create or replace function private.gift_place(p_card uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  c record;
  n int;
  res jsonb;
  w record;
begin
  select * into c from public.cards where id = p_card for update;
  if c.id is null or c.gift_mode <> 'secret_santa' or c.ss_join_by is null then
    return jsonb_build_object('ok', false);
  end if;
  select count(*) into n from private.gift_v2_people(p_card);
  if c.ss_locked_at is null then
    if n < 3 then
      return jsonb_build_object('ok', true, 'started', false, 'need', 3 - n);
    end if;
    update public.cards set ss_hold_for_review = false where id = p_card and ss_hold_for_review;
    res := private.gift_draw_v2(p_card, true);
    return jsonb_build_object('ok', coalesce((res ->> 'ok')::boolean, false), 'started', coalesce((res ->> 'ok')::boolean, false), 'need', 0,
                              'reason', res ->> 'reason');
  end if;
  -- Already going: slot in everyone still waiting, oldest first.
  for w in
    select p.invitation_id from private.gift_v2_people(p_card) p
    join public.invitations i on i.id = p.invitation_id
    where not exists (select 1 from public.gift_assignments a where a.giver_invitation_id = p.invitation_id)
    order by i.gift_opted_in_at nulls last
  loop
    perform private.gift_instant_add(p_card, w.invitation_id);
  end loop;
  perform private.gift_ring_waiting(p_card);
  return jsonb_build_object('ok', true, 'started', true, 'need', 0);
end;
$$;
revoke all on function private.gift_place(uuid) from public;

-- Due for matching: 3 or more people joined and no circle yet (host-added people,
-- or a page load after a missed start). No longer waits for a date.
create or replace function private.gift_v2_due(p_card uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.cards c
    where c.id = p_card
      and c.gift_mode = 'secret_santa'
      and c.ss_join_by is not null
      and c.ss_drawn_at is null and c.ss_locked_at is null
      and private.card_today(c.timezone) <= c.party_date
      and (select count(*) from private.gift_v2_people(c.id)) >= 3
  )
$$;
revoke all on function private.gift_v2_due(uuid) from public;

-- Guest: join or step out. Joining after the reply-by date is closed. Stepping out
-- once you have your person goes through the host.
create or replace function public.set_gift_opt_in(p_token text, p_opt_in boolean)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  inv record;
  g record;
  v_join boolean := coalesce(p_opt_in, false);
  v_matched boolean;
  res jsonb;
begin
  if p_token is null or length(p_token) < 16 then
    raise exception 'Invite not found';
  end if;
  select i.id, i.card_id, i.gift_opt_in, i.gift_excluded, c.gift_mode, c.ss_locked_at, c.ss_drawn_at, c.ss_join_by,
         c.timezone, c.party_date, r.status
    into inv
  from public.invitations i
  join public.cards c on c.id = i.card_id
  left join public.responses r on r.invitation_id = i.id
  where i.token = p_token;
  if inv.id is null then
    raise exception 'Invite not found';
  end if;
  if inv.gift_mode <> 'secret_santa' then
    raise exception 'This party does not have a gift exchange';
  end if;
  select * into g from private.guest_caps(inv.id);
  if not g.secret_santa then
    raise exception 'The gift exchange isn''t part of your invitation';
  end if;
  v_matched := exists (select 1 from public.gift_assignments a where a.giver_invitation_id = inv.id);

  if not v_join then
    if not inv.gift_opt_in then
      return jsonb_build_object('opt_in', false, 'matched', false);
    end if;
    if v_matched then
      raise exception 'You already have your person, so please ask your host if you need to step out.';
    end if;
    perform set_config('yulersvp.gift_fix', 'on', true);
    update public.invitations set gift_opt_in = false, gift_added_by_host = false where id = inv.id;
    perform set_config('yulersvp.gift_fix', '', true);
    delete from public.gift_shipping_addresses where invitation_id = inv.id;
    return jsonb_build_object('opt_in', false, 'matched', false);
  end if;

  if inv.gift_excluded then
    raise exception 'Your host is running this gift exchange without you. Ask them if that''s a mistake.';
  end if;
  if coalesce(inv.status::text, 'pending') not in ('accepted', 'tentative') then
    raise exception 'Reply Coming or Maybe to join the gift exchange';
  end if;
  if not inv.gift_opt_in and inv.ss_join_by is not null and private.card_today(inv.timezone) > inv.ss_join_by then
    raise exception 'The gift exchange closed on %. Ask your host if you can still join.', to_char(inv.ss_join_by, 'FMMonth FMDD');
  end if;
  if not inv.gift_opt_in then
    perform set_config('yulersvp.gift_fix', 'on', true);
    update public.invitations set gift_opt_in = true where id = inv.id;
    perform set_config('yulersvp.gift_fix', '', true);
  end if;
  if inv.ss_join_by is null then
    -- Older cards: the host draws.
    return jsonb_build_object('opt_in', true, 'matched', v_matched);
  end if;
  res := private.gift_place(inv.card_id);
  v_matched := exists (select 1 from public.gift_assignments a where a.giver_invitation_id = inv.id)
               and exists (select 1 from public.cards c where c.id = inv.card_id and c.ss_locked_at is not null);
  return jsonb_build_object('opt_in', true, 'matched', v_matched,
                            'need', case when v_matched then 0 else greatest(coalesce((res ->> 'need')::int, 1), 1) end);
end;
$$;

-- ===========================================================================
-- 2b. Making the host's invitation (after section 3, it joins them in)
-- ===========================================================================

create or replace function public.ensure_host_invitation(p_card_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  c record;
  v_uid uuid := (select auth.uid());
  v_contact uuid;
  v_name text;
  v_inv record;
  v_created boolean := false;
begin
  select * into c from public.cards where id = p_card_id and owner_id = v_uid;
  if c.id is null then
    raise exception 'That card could not be found.';
  end if;
  select i.id, i.token into v_inv from public.invitations i where i.card_id = c.id and i.is_host;
  if v_inv.id is null then
    select nullif(trim(concat_ws(' ', nullif(trim(p.first_name), ''), nullif(trim(p.last_name), ''))), '')
      into v_name
    from public.profiles p where p.id = v_uid;
    if v_name is null then
      select coalesce(nullif(trim(p.display_name), ''), 'Me') into v_name from public.profiles p where p.id = v_uid;
    end if;
    select ct.id into v_contact from public.contacts ct where ct.owner_id = v_uid and ct.is_self;
    if v_contact is null then
      insert into public.contacts (owner_id, name, is_self) values (v_uid, left(coalesce(v_name, 'Me'), 120), true)
      returning id into v_contact;
    end if;
    -- The contact may already be on this card as a guest (unlikely): reuse that invitation.
    select i.id, i.token into v_inv from public.invitations i where i.card_id = c.id and i.contact_id = v_contact;
    if v_inv.id is null then
      insert into public.invitations (card_id, contact_id, recipient_name, is_host)
      values (c.id, v_contact, left(coalesce(v_name, 'Me'), 120), true)
      returning id, token into v_inv;
      v_created := true;
    else
      update public.invitations set is_host = true where id = v_inv.id;
    end if;
    insert into public.responses (invitation_id, status) values (v_inv.id, 'pending') on conflict (invitation_id) do nothing;
    update public.responses
       set status = 'accepted', attend_mode = case when c.in_person then 'in_person' else 'virtual' end, responded_at = now()
     where invitation_id = v_inv.id and status = 'pending';
    -- The host is in the gift exchange (they can step out on their invitation).
    if v_created and c.gift_mode = 'secret_santa' and coalesce(c.gift_secret_santa, true) then
      perform set_config('yulersvp.gift_fix', 'on', true);
      update public.invitations set gift_opt_in = true where id = v_inv.id;
      perform set_config('yulersvp.gift_fix', '', true);
      if c.ss_locked_at is null then
        perform private.gift_place(c.id);
      else
        perform private.gift_instant_add(c.id, v_inv.id);
      end if;
    end if;
  end if;
  return jsonb_build_object('invitation_id', v_inv.id, 'token', v_inv.token, 'created', v_created);
end;
$$;

-- ===========================================================================
-- 4. The guest's own mailing address, in parts
-- ===========================================================================

alter table public.gift_shipping_addresses
  add column if not exists full_name text,
  add column if not exists street text,
  add column if not exists unit text,
  add column if not exists city text,
  add column if not exists region text,
  add column if not exists postal text,
  add column if not exists confirmed_at timestamptz;
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'gift_shipping_parts_len') then
    alter table public.gift_shipping_addresses add constraint gift_shipping_parts_len check (
      coalesce(char_length(full_name), 0) <= 120 and coalesce(char_length(street), 0) <= 160
      and coalesce(char_length(unit), 0) <= 60 and coalesce(char_length(city), 0) <= 80
      and coalesce(char_length(region), 0) <= 60 and coalesce(char_length(postal), 0) <= 20);
  end if;
end;
$$;

create or replace function private.ship_parts_json(s public.gift_shipping_addresses)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select case when s.invitation_id is null then null else jsonb_build_object(
    'full_name', s.full_name, 'street', s.street, 'unit', s.unit, 'city', s.city,
    'region', s.region, 'postal', s.postal, 'address', s.address,
    'confirmed_at', s.confirmed_at, 'updated_at', s.updated_at) end
$$;
revoke all on function private.ship_parts_json(public.gift_shipping_addresses) from public;

-- Is this guest asked for a mailing address? (Same rule as save_gift_shipping.)
create or replace function private.ship_allowed(p_inv uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((
    select g.secret_santa and i.gift_opt_in
       and coalesce(r.status::text, 'pending') <> 'declined'
       and coalesce(c.ss_handoff, 'mixed') <> 'party'
       and not (r.attend_mode = 'in_person' and coalesce(c.ss_handoff, 'mixed') <> 'mail')
    from public.invitations i
    join public.cards c on c.id = i.card_id
    left join public.responses r on r.invitation_id = i.id
    cross join lateral private.guest_caps(i.id) g
    where i.id = p_inv), false)
$$;
revoke all on function private.ship_allowed(uuid) from public;

-- Guest: their saved address, or one from an earlier party with the same host
-- (matched through the host's contact record), to confirm or change.
create or replace function public.get_my_gift_address(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  i record;
  s public.gift_shipping_addresses;
begin
  if p_token is null or length(p_token) < 16 then
    return null;
  end if;
  select x.id, x.contact_id, c.owner_id, c.party_date into i
  from public.invitations x join public.cards c on c.id = x.card_id
  where x.token = p_token and x.guest_erased_at is null;
  if i.id is null then
    return null;
  end if;
  select * into s from public.gift_shipping_addresses a where a.invitation_id = i.id;
  if s.invitation_id is not null then
    return private.ship_parts_json(s) || jsonb_build_object('source', 'saved', 'asked', private.ship_allowed(i.id));
  end if;
  select a.* into s
  from public.gift_shipping_addresses a
  join public.invitations o on o.id = a.invitation_id
  join public.cards oc on oc.id = o.card_id
  where o.contact_id = i.contact_id and oc.owner_id = i.owner_id and o.id <> i.id and a.street is not null
  order by a.updated_at desc
  limit 1;
  if s.invitation_id is not null then
    return (private.ship_parts_json(s) - 'confirmed_at' - 'updated_at')
           || jsonb_build_object('confirmed_at', null, 'source', 'earlier', 'asked', private.ship_allowed(i.id));
  end if;
  return jsonb_build_object('source', null, 'asked', private.ship_allowed(i.id));
end;
$$;

-- Guest: save (and confirm) the address in parts. p_parts: {full_name, street, unit, city, region, postal}.
-- Null or {} removes it.
create or replace function public.save_gift_address(p_token text, p_parts jsonb)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_inv uuid;
  v_name text := nullif(left(trim(regexp_replace(coalesce(p_parts ->> 'full_name', ''), '[[:cntrl:]<>]', '', 'g')), 120), '');
  v_street text := nullif(left(trim(regexp_replace(coalesce(p_parts ->> 'street', ''), '[[:cntrl:]<>]', '', 'g')), 160), '');
  v_unit text := nullif(left(trim(regexp_replace(coalesce(p_parts ->> 'unit', ''), '[[:cntrl:]<>]', '', 'g')), 60), '');
  v_city text := nullif(left(trim(regexp_replace(coalesce(p_parts ->> 'city', ''), '[[:cntrl:]<>]', '', 'g')), 80), '');
  v_region text := nullif(left(trim(regexp_replace(coalesce(p_parts ->> 'region', ''), '[[:cntrl:]<>]', '', 'g')), 60), '');
  v_postal text := nullif(left(trim(regexp_replace(coalesce(p_parts ->> 'postal', ''), '[[:cntrl:]<>]', '', 'g')), 20), '');
  v_text text;
  s public.gift_shipping_addresses;
begin
  if p_token is null or length(p_token) < 16 then
    raise exception 'Invite not found';
  end if;
  select x.id into v_inv from public.invitations x where x.token = p_token and x.guest_erased_at is null;
  if v_inv is null then
    raise exception 'Invite not found';
  end if;
  if p_parts is null or (v_name is null and v_street is null and v_city is null and v_postal is null) then
    delete from public.gift_shipping_addresses where invitation_id = v_inv;
    return jsonb_build_object('source', null, 'asked', private.ship_allowed(v_inv));
  end if;
  if not private.ship_allowed(v_inv) then
    raise exception 'Mailing addresses are for gifts sent by mail. You''ll swap gifts at the party.';
  end if;
  if v_name is null or v_street is null or v_city is null or v_postal is null then
    raise exception 'Please fill in your name, street, city and ZIP code.';
  end if;
  v_text := v_name || chr(10) || v_street || coalesce(', ' || v_unit, '') || chr(10)
            || v_city || coalesce(', ' || v_region, '') || ' ' || v_postal;
  insert into public.gift_shipping_addresses (invitation_id, address, full_name, street, unit, city, region, postal, confirmed_at)
  values (v_inv, v_text, v_name, v_street, v_unit, v_city, v_region, v_postal, now())
  on conflict (invitation_id) do update
    set address = excluded.address, full_name = excluded.full_name, street = excluded.street, unit = excluded.unit,
        city = excluded.city, region = excluded.region, postal = excluded.postal, confirmed_at = now(), updated_at = now();
  select * into s from public.gift_shipping_addresses a where a.invitation_id = v_inv;
  return private.ship_parts_json(s) || jsonb_build_object('source', 'saved', 'asked', true);
end;
$$;

-- ===========================================================================
-- 5. The giver's view, "I bought the gift"
-- ===========================================================================

-- The giver's match. Opening it marks "revealed" (so later joiners change someone
-- who hasn't looked yet). Adds the address in parts, prices, last year's list and
-- the bought flag.
create or replace function public.get_my_secret_santa(p_token text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  result jsonb;
  v_giver uuid;
  v_card uuid;
begin
  if p_token is null or length(p_token) < 16 then
    return null;
  end if;
  select giver.id, c.id into v_giver, v_card
  from public.invitations giver
  join public.cards c on c.id = giver.card_id
  join public.gift_assignments a on a.giver_invitation_id = giver.id
  where giver.token = p_token and c.gift_mode = 'secret_santa' and c.ss_locked_at is not null;
  if v_giver is null then
    return null;
  end if;
  insert into public.gift_progress (giver_invitation_id, card_id, revealed_at) values (v_giver, v_card, now())
  on conflict (giver_invitation_id) do update set revealed_at = coalesce(public.gift_progress.revealed_at, now());

  select jsonb_build_object(
    'recipient_name', rcp.recipient_name,
    'budget', c.gift_budget,
    'currency', c.gift_currency,
    'note', c.gift_note,
    'handoff', c.ss_handoff,
    'party_date', c.party_date,
    'ship_to', s.address,
    'ship', case when s.invitation_id is null then null else jsonb_build_object(
      'full_name', s.full_name, 'street', s.street, 'unit', s.unit, 'city', s.city, 'region', s.region,
      'postal', s.postal, 'updated_at', s.updated_at) end,
    'bought', p.sent_at is not null,
    'bought_at', p.sent_at,
    'bought_note', p.bought_note,
    'wishlist', coalesce((
      select jsonb_agg(jsonb_build_object('label', w.label, 'url', w.url, 'kind', w.kind, 'idea_id', w.idea_id, 'note', w.note,
                                          'price', w.price_text) order by w.position)
      from public.wishlist_items w where w.invitation_id = rcp.id
    ), '[]'::jsonb),
    'last_year', (
      select jsonb_build_object('title', oc.title, 'party_date', oc.party_date, 'items', jsonb_agg(
               jsonb_build_object('label', w.label, 'url', w.url, 'kind', w.kind, 'idea_id', w.idea_id, 'note', w.note, 'price', w.price_text)
               order by w.position))
      from public.invitations o
      join public.cards oc on oc.id = o.card_id
      join public.wishlist_items w on w.invitation_id = o.id
      where o.contact_id = rcp.contact_id and oc.owner_id = c.owner_id and oc.id <> c.id and oc.party_date < c.party_date
        and o.id = (
          select o2.id from public.invitations o2 join public.cards c2 on c2.id = o2.card_id
          where o2.contact_id = rcp.contact_id and c2.owner_id = c.owner_id and c2.id <> c.id and c2.party_date < c.party_date
            and exists (select 1 from public.wishlist_items w2 where w2.invitation_id = o2.id)
          order by c2.party_date desc limit 1)
      group by oc.title, oc.party_date
    )
  )
  into result
  from public.invitations giver
  join public.cards c on c.id = giver.card_id
  join public.gift_assignments a on a.giver_invitation_id = giver.id
  join public.invitations rcp on rcp.id = a.recipient_invitation_id
  left join public.gift_shipping_addresses s on s.invitation_id = rcp.id
  left join public.gift_progress p on p.giver_invitation_id = giver.id
  where giver.id = v_giver;
  return result;
end;
$$;

-- Guest: "I bought the gift" (or undo), with an optional note for themselves.
create or replace function public.gift_mark_bought(p_token text, p_on boolean, p_note text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_inv uuid;
  v_card uuid;
  v_note text := nullif(left(trim(regexp_replace(coalesce(p_note, ''), '[[:cntrl:]<>]', '', 'g')), 200), '');
  p record;
begin
  if p_token is null or length(p_token) < 16 then
    raise exception 'Invite not found';
  end if;
  select i.id, i.card_id into v_inv, v_card
  from public.invitations i join public.cards c on c.id = i.card_id
  join public.gift_assignments a on a.giver_invitation_id = i.id
  where i.token = p_token and c.ss_locked_at is not null;
  if v_inv is null then
    raise exception 'You don''t have a person to shop for yet';
  end if;
  insert into public.gift_progress (giver_invitation_id, card_id) values (v_inv, v_card) on conflict (giver_invitation_id) do nothing;
  update public.gift_progress
     set sent_at = case when coalesce(p_on, false) then coalesce(sent_at, now()) end,
         bought_note = case when coalesce(p_on, false) then v_note end,
         updated_at = now()
   where giver_invitation_id = v_inv
  returning sent_at, bought_note into p;
  return jsonb_build_object('bought', p.sent_at is not null, 'bought_at', p.sent_at, 'bought_note', p.bought_note);
end;
$$;

-- Guest page extras: v6.11 adds how many more people are needed, whether you have
-- your person, the bought flag, the address status and the reply-by date.
create or replace function public.get_invite_gift_v2(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  result jsonb;
begin
  if p_token is null or length(p_token) < 16 then
    return null;
  end if;
  select jsonb_build_object(
    'join_by', c.ss_join_by,
    'reply_by', c.reply_by,
    'closed', c.ss_join_by is not null and private.card_today(c.timezone) > c.ss_join_by,
    'instant', true,
    'v611', true,
    'handoff', c.ss_handoff,
    'auto_draw', true,
    'wishlists', c.ss_wishlists,
    'excluded', i.gift_excluded,
    'added_by_host', i.gift_added_by_host,
    'is_host', i.is_host,
    'people', (select count(*) from private.gift_v2_people(c.id)),
    'need', case when c.ss_locked_at is not null then 0 else greatest(0, 3 - (select count(*) from private.gift_v2_people(c.id))::int) end,
    'matched', c.ss_locked_at is not null and exists (select 1 from public.gift_assignments a where a.giver_invitation_id = i.id),
    'revealed', exists (select 1 from public.gift_progress p where p.giver_invitation_id = i.id and p.revealed_at is not null),
    'i_have_gift', exists (select 1 from public.gift_progress p where p.giver_invitation_id = i.id and p.sent_at is not null),
    'bought_note', (select p.bought_note from public.gift_progress p where p.giver_invitation_id = i.id),
    'has_santa', c.ss_locked_at is not null and exists (select 1 from public.gift_assignments a where a.recipient_invitation_id = i.id),
    'my_gift_arrived', exists (
      select 1 from public.gift_assignments a join public.gift_progress p on p.giver_invitation_id = a.giver_invitation_id
      where a.recipient_invitation_id = i.id and p.received_at is not null),
    'with_giftee', coalesce((
      select jsonb_agg(jsonb_build_object('id', q.id, 'mine', q.from_role = 'santa', 'body', q.body, 'answer', q.answer) order by q.created_at)
      from public.gift_questions q where q.giver_invitation_id = i.id
    ), '[]'::jsonb),
    'with_santa', coalesce((
      select jsonb_agg(jsonb_build_object('id', q.id, 'mine', q.from_role = 'giftee', 'body', q.body, 'answer', q.answer) order by q.created_at)
      from public.gift_questions q join public.gift_assignments a on a.giver_invitation_id = q.giver_invitation_id
      where a.recipient_invitation_id = i.id
    ), '[]'::jsonb)
  )
  into result
  from public.invitations i
  join public.cards c on c.id = i.card_id
  where i.token = p_token and c.gift_mode = 'secret_santa' and i.guest_erased_at is null;
  return result;
end;
$$;

-- ===========================================================================
-- 6. Host check-in
-- ===========================================================================

-- Counts for "7 days to go. 4 of 9 still need to buy a gift." Names on request
-- (who still needs to buy, who said yes but hasn't joined), never who buys for whom.
create or replace function public.gift_status_for_host(p_card_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  c record;
begin
  select * into c from public.cards where id = p_card_id and owner_id = (select auth.uid());
  if c.id is null then
    raise exception 'That card could not be found.';
  end if;
  return jsonb_build_object(
    'days_to_go', c.party_date - private.card_today(c.timezone),
    'joined', (select count(*) from private.gift_v2_people(c.id)),
    'matched', (select count(*) from public.gift_assignments a where a.card_id = c.id and c.ss_locked_at is not null),
    'bought', (select count(*) from public.gift_assignments a join public.gift_progress p on p.giver_invitation_id = a.giver_invitation_id
               where a.card_id = c.id and p.sent_at is not null),
    'need_buy', coalesce((
      select jsonb_agg(i.recipient_name order by i.recipient_name)
      from public.gift_assignments a join public.invitations i on i.id = a.giver_invitation_id
      where a.card_id = c.id and c.ss_locked_at is not null
        and not exists (select 1 from public.gift_progress p where p.giver_invitation_id = a.giver_invitation_id and p.sent_at is not null)
    ), '[]'::jsonb),
    'waiting', coalesce((
      select jsonb_agg(i.recipient_name order by i.recipient_name)
      from private.gift_v2_people(c.id) gp join public.invitations i on i.id = gp.invitation_id
      where not exists (select 1 from public.gift_assignments a where a.giver_invitation_id = gp.invitation_id)
    ), '[]'::jsonb),
    'not_joined', coalesce((
      select jsonb_agg(i.recipient_name order by i.recipient_name)
      from public.invitations i
      left join public.responses r on r.invitation_id = i.id
      cross join lateral private.guest_caps(i.id) g
      where i.card_id = c.id and not i.gift_opt_in and not i.gift_excluded and i.guest_erased_at is null
        and g.secret_santa and coalesce(r.status::text, 'pending') in ('accepted', 'tentative')
    ), '[]'::jsonb),
    'shop_reminded_at', c.gift_nudged_at,
    'join_reminded_at', c.ss_join_reminded_at
  );
end;
$$;

-- "Remind people to join" keeps working after the circle has started.
create or replace function public.gift_queue_join_reminders(p_card_id uuid)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  c record;
  n int;
begin
  select * into c from public.cards where id = p_card_id and owner_id = (select auth.uid());
  if c.id is null then
    raise exception 'Card not found';
  end if;
  if c.ss_join_reminded_at > now() - interval '20 hours' then
    raise exception 'Reminders already went out today. You can send more tomorrow.';
  end if;
  if c.ss_join_by is null or private.card_today(c.timezone) > c.ss_join_by then
    raise exception 'Joining has closed';
  end if;
  select count(*) into n
  from public.invitations i
  join public.contacts ct on ct.id = i.contact_id
  left join public.responses r on r.invitation_id = i.id
  where i.card_id = p_card_id and not i.gift_opt_in and not i.gift_excluded and i.guest_erased_at is null
    and ct.email is not null
    and coalesce(r.status::text, 'pending') in ('accepted', 'tentative')
    and not exists (select 1 from public.gift_sends s where s.invitation_id = i.id and s.kind = 'join_reminder' and s.channel = 'email');
  update public.cards set ss_join_reminded_at = now() where id = p_card_id;
  return n;
end;
$$;



-- ===========================================================================
-- 6b. "Remind people to shop" by text (to guests who opted in to texts)
-- ===========================================================================

alter table public.sms_sends drop constraint if exists sms_sends_kind_check;
alter table public.sms_sends add constraint sms_sends_kind_check
  check (kind in ('opt_in_welcome', 'invitation', 'reminder', 'santa', 'shop'));

create or replace function public.sms_host_claim(p_invitation_id uuid, p_kind text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  inv record;
  v_phone text;
  v_today date;
  n int;
  v_last timestamptz;
  v_send uuid;
begin
  if v_uid is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;

  select i.id, i.card_id, i.token, i.sms_phone, i.guest_erased_at, ct.phone as contact_phone,
         c.party_date, c.party_time, c.timezone, c.ss_locked_at
    into inv
  from public.invitations i
  join public.cards c on c.id = i.card_id
  join public.contacts ct on ct.id = i.contact_id
  where i.id = p_invitation_id and c.owner_id = v_uid
  for update of i;

  if inv.id is null then
    raise exception 'That guest could not be found.';
  end if;
  if inv.guest_erased_at is not null then
    raise exception 'This guest erased their details, so they can''t be texted.';
  end if;
  v_phone := coalesce(inv.sms_phone, private.us_e164(inv.contact_phone));
  if v_phone is null or v_phone !~ '^\+1[0-9]{10}$' or not private.sms_subscribed(v_phone) then
    raise exception 'This guest hasn''t opted in to YuleRSVP texts. Email the invitation; they can join texts on their invitation page.';
  end if;
  v_today := (now() at time zone inv.timezone)::date;

  if p_kind = 'invitation' then
    if inv.party_date < v_today then
      raise exception 'This party has already happened.';
    end if;
    select count(*), max(s.created_at) into n, v_last
    from public.sms_sends s
    where s.invitation_id = inv.id and s.kind = 'invitation' and s.status in ('sent', 'pending');
    if n >= 3 then
      raise exception 'You''ve texted this invitation 3 times, the most allowed.';
    end if;
    if v_last is not null and v_last > now() - interval '24 hours' then
      raise exception 'You can resend the invitation text once every 24 hours.';
    end if;
  elsif p_kind = 'reminder' then
    if inv.party_time is null then
      raise exception 'Add a start time to the card first. The reminder text includes it.';
    end if;
    if inv.party_date <> v_today then
      raise exception 'The reminder says "today", so it can be sent only on the day of the party.';
    end if;
  elsif p_kind = 'santa' then
    if inv.ss_locked_at is null or not exists (
      select 1 from public.gift_assignments a where a.giver_invitation_id = inv.id) then
      raise exception 'This guest doesn''t have a Secret Santa match yet.';
    end if;
    if inv.party_date < v_today then
      raise exception 'This party has already happened.';
    end if;
  elsif p_kind = 'shop' then
    -- v6.11 "Remind people to shop": only someone who still needs to buy.
    if inv.party_date < v_today then
      raise exception 'This party has already happened.';
    end if;
    if not (
      (inv.ss_locked_at is not null
        and exists (select 1 from public.gift_assignments a where a.giver_invitation_id = inv.id)
        and not exists (select 1 from public.gift_progress p where p.giver_invitation_id = inv.id and p.sent_at is not null))
      or (exists (select 1 from private.grab_bag_players(inv.card_id) gp where gp.invitation_id = inv.id)
        and not exists (select 1 from public.grab_bag_ready b where b.invitation_id = inv.id))) then
      raise exception 'This guest doesn''t need a shopping reminder.';
    end if;
    select count(*), max(s.created_at) into n, v_last
    from public.sms_sends s
    where s.invitation_id = inv.id and s.kind = 'shop' and s.status in ('sent', 'pending');
    if n >= 3 then
      raise exception 'You''ve sent this guest 3 shopping reminders, the most allowed.';
    end if;
    if v_last is not null and v_last > now() - interval '20 hours' then
      raise exception 'You already reminded this guest today.';
    end if;
  else
    raise exception 'Unknown text';
  end if;

  if p_kind in ('reminder', 'santa') and exists (
    select 1 from public.sms_sends s where s.invitation_id = inv.id and s.kind = p_kind
      and (s.status = 'sent' or (s.status = 'pending' and s.created_at > now() - interval '10 minutes'))) then
    raise exception 'You already sent this text to this guest.';
  end if;

  insert into public.sms_sends (card_id, invitation_id, phone, kind)
  values (inv.card_id, inv.id, v_phone, p_kind)
  returning id into v_send;

  return jsonb_build_object(
    'send_id', v_send,
    'to_phone', v_phone,
    'token', inv.token,
    'party_time', to_char(inv.party_time, 'HH24:MI')
  );
end;
$$;

-- The daily email job: same as v6.7, except join reminders no longer stop once the
-- circle has started (people can still join until the reply-by date).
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
-- 8. Invitation page extras: the reply-by date and whether replies are closed
-- ===========================================================================

create or replace function public.get_invite_v611(p_token text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'reply_by', c.reply_by,
    'replies_closed', c.reply_by is not null and private.card_today(c.timezone) > c.reply_by,
    'is_host', i.is_host,
    'party_today', private.card_today(c.timezone) = c.party_date
  )
  from public.invitations i
  join public.cards c on c.id = i.card_id
  where p_token is not null and length(p_token) >= 16 and i.token = p_token and i.guest_erased_at is null
$$;

-- ===========================================================================
-- 9. Optional guest accounts: "Your invitations"
-- ===========================================================================
-- A signed-in person sees the invitations sent to their own VERIFIED email address
-- (matched on the host's contact record), and nothing else: no other guests, no host
-- data beyond what their invitation already shows. Their links work as before.

create or replace function private.my_verified_email()
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select lower(trim(u.email))
  from auth.users u
  where u.id = (select auth.uid()) and u.email_confirmed_at is not null and u.email is not null
$$;
revoke all on function private.my_verified_email() from public;

create or replace function public.my_invitations()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_email text := private.my_verified_email();
begin
  if (select auth.uid()) is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;
  if v_email is null then
    return jsonb_build_object('verified', false, 'items', '[]'::jsonb);
  end if;
  return jsonb_build_object('verified', true, 'items', coalesce((
    select jsonb_agg(jsonb_build_object(
      'token', i.token,
      'title', c.title,
      'category', c.category,
      'party_date', c.party_date,
      'party_time', to_char(c.party_time, 'HH24:MI'),
      'timezone', c.timezone,
      'host_name', coalesce(nullif(trim(concat_ws(' ', nullif(trim(p.first_name), ''), left(nullif(trim(p.last_name), ''), 1) || '.')), ''), nullif(trim(p.display_name), '')),
      'status', coalesce(r.status::text, 'pending'),
      'attend_mode', r.attend_mode,
      'online', c.live_room_enabled,
      'today', private.card_today(c.timezone) = c.party_date,
      'past', private.card_today(c.timezone) > c.party_date
    ) order by (private.card_today(c.timezone) = c.party_date) desc, (private.card_today(c.timezone) > c.party_date), c.party_date)
    from public.invitations i
    join public.contacts ct on ct.id = i.contact_id
    join public.cards c on c.id = i.card_id
    left join public.profiles p on p.id = c.owner_id
    left join public.responses r on r.invitation_id = i.id
    where lower(trim(ct.email)) = v_email
      and i.guest_erased_at is null
      and not i.is_host
      and c.owner_id <> (select auth.uid())
      and c.party_date >= private.card_today(c.timezone) - 60
  ), '[]'::jsonb));
end;
$$;

revoke all on function public.get_invite_v611(text) from public, anon, authenticated;
revoke all on function public.my_invitations() from public, anon, authenticated;
grant execute on function public.get_invite_v611(text) to anon, authenticated;
grant execute on function public.my_invitations() to authenticated;

-- ===========================================================================
-- 7. Version check for the site
-- ===========================================================================

create or replace function public.yulersvp_v611()
returns boolean
language sql
immutable
set search_path = ''
as $$ select true $$;

-- ===========================================================================
-- Function privileges
-- ===========================================================================
revoke all on function public.set_gift_opt_in(text, boolean) from public, anon, authenticated;
revoke all on function public.ensure_host_invitation(uuid) from public, anon, authenticated;
revoke all on function public.get_my_gift_address(text) from public, anon, authenticated;
revoke all on function public.save_gift_address(text, jsonb) from public, anon, authenticated;
revoke all on function public.get_my_secret_santa(text) from public, anon, authenticated;
revoke all on function public.gift_mark_bought(text, boolean, text) from public, anon, authenticated;
revoke all on function public.get_invite_gift_v2(text) from public, anon, authenticated;
revoke all on function public.gift_status_for_host(uuid) from public, anon, authenticated;
revoke all on function public.gift_queue_join_reminders(uuid) from public, anon, authenticated;
revoke all on function public.gift_claim_due_sends(text, text[]) from public, anon, authenticated;
revoke all on function public.yulersvp_v611() from public, anon, authenticated;

grant execute on function public.set_gift_opt_in(text, boolean) to anon, authenticated;
grant execute on function public.ensure_host_invitation(uuid) to authenticated;
grant execute on function public.get_my_gift_address(text) to anon, authenticated;
grant execute on function public.save_gift_address(text, jsonb) to anon, authenticated;
grant execute on function public.get_my_secret_santa(text) to anon, authenticated;
grant execute on function public.gift_mark_bought(text, boolean, text) to anon, authenticated;
grant execute on function public.get_invite_gift_v2(text) to anon, authenticated;
grant execute on function public.gift_status_for_host(uuid) to authenticated;
grant execute on function public.gift_queue_join_reminders(uuid) to authenticated;
grant execute on function public.gift_claim_due_sends(text, text[]) to anon;
grant execute on function public.yulersvp_v611() to anon, authenticated;
