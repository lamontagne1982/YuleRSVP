-- YuleRSVP v6.9
--   1. The host can mark a reply for a guest (answered in person, by phone or by text).
--      responses.set_by_host shows it on the card page; the guest's own reply clears it.
--   2. Drop-in moments: guests who can't stay for the whole party pick one or two short
--      moments to join online (toast, gift opening, time with the kids, just to say hi,
--      or the host's own moments, each with an optional time).
--   3. Gift status: grab-bag players can mark "I've got my gift" (Secret Santa already can).
--      The host sees who still needs to buy and can send one friendly email reminder a day.
--   4. Phone dial-in: each card gets a 7-digit code (used only when the site owner turns
--      dial-in on; see UPDATE-6.9.md).
--   5. The Secret Santa draw (cards without a join-by date) now uses the same "who's
--      playing" rule as the automatic draw: joined, not left out, invited to the exchange,
--      replied Coming or Maybe (or added by the host), never someone who said no.
-- Requires migrations/011_v6.8.sql. Safe to run more than once. Nothing is deleted.

do $$
begin
  if to_regclass('public.card_gift_picks') is null
     or to_regprocedure('public.get_invite_shop(text)') is null
     or to_regprocedure('private.gift_v2_people(uuid)') is null
     or not exists (select 1 from information_schema.columns
                    where table_schema = 'public' and table_name = 'wishlist_items' and column_name = 'price_text') then
    raise exception 'YuleRSVP: run migrations/011_v6.8.sql first, then run this file again.';
  end if;
end;
$$;

-- ===========================================================================
-- 1. Replies marked by the host
-- ===========================================================================

alter table public.responses add column if not exists set_by_host boolean not null default false;

-- A reply is "set by host" only while host_set_rsvp is writing it. Any other change
-- to the reply itself (the guest answering) clears the mark.
create or replace function private.responses_set_by()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE'
     and new.status is not distinct from old.status
     and new.attend_mode is not distinct from old.attend_mode
     and new.note is not distinct from old.note then
    return new;
  end if;
  new.set_by_host := coalesce(current_setting('yulersvp.host_rsvp', true), '') = 'on';
  return new;
end;
$$;

drop trigger if exists responses_set_by on public.responses;
create trigger responses_set_by
before insert or update on public.responses
for each row execute function private.responses_set_by();

create or replace function public.host_set_rsvp(p_invitation_id uuid, p_choice text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_card uuid;
  g record;
  v_status public.rsvp_status;
  v_mode text;
begin
  select i.card_id into v_card
  from public.invitations i join public.cards c on c.id = i.card_id
  where i.id = p_invitation_id and c.owner_id = (select auth.uid());
  if v_card is null then
    raise exception 'That guest could not be found.';
  end if;
  select * into g from private.guest_caps(p_invitation_id);
  case p_choice
    when 'in_person' then
      if not coalesce(g.in_person, false) then raise exception 'This guest''s invitation is for joining online. Choose Joining online.'; end if;
      v_status := 'accepted'; v_mode := 'in_person';
    when 'virtual' then
      if not coalesce(g.virtual, false) then raise exception 'This party doesn''t have a video room for this guest. Choose Coming.'; end if;
      v_status := 'accepted'; v_mode := 'virtual';
    when 'declined' then v_status := 'declined'; v_mode := null;
    when 'tentative' then v_status := 'tentative'; v_mode := null;
    when 'pending' then v_status := 'pending'; v_mode := null;
    else raise exception 'Choose a reply.';
  end case;

  perform set_config('yulersvp.host_rsvp', case when p_choice = 'pending' then '' else 'on' end, true);
  insert into public.responses (invitation_id, status, attend_mode, responded_at)
  values (p_invitation_id, v_status, v_mode, case when p_choice = 'pending' then null else now() end)
  on conflict (invitation_id) do update
    set status = excluded.status,
        attend_mode = excluded.attend_mode,
        responded_at = case when p_choice = 'pending' then null else coalesce(public.responses.responded_at, now()) end,
        updated_at = now();
  perform set_config('yulersvp.host_rsvp', '', true);

  if v_status = 'declined' or v_mode = 'in_person' then
    delete from public.gift_shipping_addresses where invitation_id = p_invitation_id;
  end if;
  return jsonb_build_object('status', v_status, 'mode', v_mode, 'set_by_host', p_choice <> 'pending');
end;
$$;

-- ===========================================================================
-- 2. Drop-in moments
-- ===========================================================================

-- The four everyday moments (toast, gifts, kids, hi) need no row; a row only adds a
-- time or hides one. Custom moments use keys c1..c9.
create table if not exists public.card_moments (
  card_id uuid not null references public.cards (id) on delete cascade,
  key text not null,
  label text,
  at_time time,
  hidden boolean not null default false,
  position int not null default 0,
  primary key (card_id, key)
);

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'card_moments_values') then
    alter table public.card_moments add constraint card_moments_values
      check (key ~ '^(toast|gifts|kids|hi|c[1-9])$'
             and (label is null or char_length(trim(label)) between 1 and 60)
             and (key !~ '^c' or label is not null));
  end if;
end;
$$;
alter table public.card_moments enable row level security;
revoke all on table public.card_moments from anon, authenticated;

create table if not exists public.moment_picks (
  invitation_id uuid not null references public.invitations (id) on delete cascade,
  card_id uuid not null references public.cards (id) on delete cascade,
  moment_key text not null check (moment_key ~ '^(toast|gifts|kids|hi|c[1-9])$'),
  created_at timestamptz not null default now(),
  primary key (invitation_id, moment_key)
);
create index if not exists moment_picks_card_idx on public.moment_picks (card_id);
alter table public.moment_picks enable row level security;
revoke all on table public.moment_picks from anon, authenticated;

create or replace function private.card_moments_json(p_card uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object('key', m.key, 'label', m.label, 'at', to_char(m.at_time, 'HH24:MI'), 'hidden', m.hidden)
                            order by m.position, m.key), '[]'::jsonb)
  from public.card_moments m where m.card_id = p_card
$$;
revoke all on function private.card_moments_json(uuid) from public;

-- Host: save the card's moments ([{key, label, at, hidden}]).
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
    if v_key is null or v_key !~ '^(toast|gifts|kids|hi|c[1-9])$' then
      continue;
    end if;
    if v_key ~ '^c' and v_label is null then
      continue;
    end if;
    if v_at is not null and v_at !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then
      raise exception 'Times look like 7:30 PM.';
    end if;
    insert into public.card_moments (card_id, key, label, at_time, hidden, position)
    values (p_card_id, v_key, case when v_key ~ '^c' then v_label end, v_at::time, coalesce((item ->> 'hidden')::boolean, false), pos)
    on conflict (card_id, key) do nothing;
    pos := pos + 1;
  end loop;
  -- Picks for a moment that no longer exists go away.
  delete from public.moment_picks p
  where p.card_id = p_card_id
    and (p.moment_key ~ '^c' and not exists (select 1 from public.card_moments m where m.card_id = p_card_id and m.key = p.moment_key and not m.hidden)
         or exists (select 1 from public.card_moments m where m.card_id = p_card_id and m.key = p.moment_key and m.hidden));
  return private.card_moments_json(p_card_id);
end;
$$;

-- Guest: pick up to two moments (an empty list clears them).
create or replace function public.save_moment_picks(p_token text, p_keys text[])
returns text[]
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_inv uuid;
  v_card uuid;
  k text;
begin
  if p_token is null or length(p_token) < 16 then
    raise exception 'Invite not found';
  end if;
  select i.id, i.card_id into v_inv, v_card from public.invitations i where i.token = p_token and i.guest_erased_at is null;
  if v_inv is null then
    raise exception 'Invite not found';
  end if;
  if not coalesce((select g.virtual from private.guest_caps(v_inv) g), false) then
    raise exception 'Joining online isn''t part of your invitation.';
  end if;
  if coalesce(array_length(p_keys, 1), 0) > 2 then
    raise exception 'Pick one or two moments.';
  end if;
  delete from public.moment_picks where invitation_id = v_inv;
  foreach k in array coalesce(p_keys, '{}'::text[])
  loop
    if k !~ '^(toast|gifts|kids|hi|c[1-9])$' then
      raise exception 'That moment isn''t on this invitation.';
    end if;
    if exists (select 1 from public.card_moments m where m.card_id = v_card and m.key = k and m.hidden)
       or (k ~ '^c' and not exists (select 1 from public.card_moments m where m.card_id = v_card and m.key = k)) then
      raise exception 'That moment isn''t on this invitation.';
    end if;
    insert into public.moment_picks (invitation_id, card_id, moment_key) values (v_inv, v_card, k)
    on conflict do nothing;
  end loop;
  return coalesce((select array_agg(p.moment_key order by p.created_at) from public.moment_picks p where p.invitation_id = v_inv), '{}'::text[]);
end;
$$;

-- ===========================================================================
-- 3. Gift status and the friendly reminder
-- ===========================================================================

create table if not exists public.grab_bag_ready (
  invitation_id uuid primary key references public.invitations (id) on delete cascade,
  card_id uuid not null references public.cards (id) on delete cascade,
  ready_at timestamptz not null default now()
);
alter table public.grab_bag_ready enable row level security;
revoke all on table public.grab_bag_ready from anon, authenticated;

alter table public.cards add column if not exists gift_nudged_at timestamptz;

-- Who plays in the grab bag: coming in person, invited to it, not erased.
create or replace function private.grab_bag_players(p_card uuid)
returns table (invitation_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select i.id
  from public.invitations i
  join public.cards c on c.id = i.card_id
  join public.responses r on r.invitation_id = i.id
  cross join lateral private.guest_caps(i.id) g
  where i.card_id = p_card
    and coalesce(c.gift_grab_bag, c.gift_mode = 'grab_bag')
    and i.guest_erased_at is null
    and g.grab_bag
    and r.status = 'accepted'
    and coalesce(r.attend_mode, 'in_person') = 'in_person'
$$;
revoke all on function private.grab_bag_players(uuid) from public;

-- Guest: "I've got my gift" for the grab bag.
create or replace function public.grab_bag_mark(p_token text, p_on boolean)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_inv uuid;
  v_card uuid;
begin
  if p_token is null or length(p_token) < 16 then
    raise exception 'Invite not found';
  end if;
  select i.id, i.card_id into v_inv, v_card from public.invitations i where i.token = p_token and i.guest_erased_at is null;
  if v_inv is null then
    raise exception 'Invite not found';
  end if;
  if not coalesce((select g.grab_bag from private.guest_caps(v_inv) g), false) then
    raise exception 'The grab bag isn''t part of your invitation.';
  end if;
  if p_on then
    insert into public.grab_bag_ready (invitation_id, card_id) values (v_inv, v_card) on conflict (invitation_id) do nothing;
  else
    delete from public.grab_bag_ready where invitation_id = v_inv;
  end if;
  return p_on;
end;
$$;

-- Host: who still needs to buy, with an email address to remind (never who drew whom).
create or replace function public.gift_nudge_list(p_card_id uuid)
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
    'last', c.gift_nudged_at,
    'people', coalesce((
      select jsonb_agg(jsonb_build_object('invitation_id', x.id, 'name', x.recipient_name, 'email', x.email, 'token', x.token, 'kind', x.kind) order by x.recipient_name)
      from (
        select i.id, i.recipient_name, ct.email, i.token, 'santa' as kind
        from public.gift_assignments a
        join public.invitations i on i.id = a.giver_invitation_id
        left join public.contacts ct on ct.id = i.contact_id
        where a.card_id = p_card_id and c.ss_locked_at is not null and i.guest_erased_at is null
          and not exists (select 1 from public.gift_progress p where p.giver_invitation_id = a.giver_invitation_id and p.sent_at is not null)
        union
        select i.id, i.recipient_name, ct.email, i.token, 'grab' as kind
        from private.grab_bag_players(p_card_id) gp
        join public.invitations i on i.id = gp.invitation_id
        left join public.contacts ct on ct.id = i.contact_id
        where not exists (select 1 from public.grab_bag_ready b where b.invitation_id = i.id)
      ) x
    ), '[]'::jsonb)
  );
end;
$$;

-- Host: record a reminder (once a day per card, in the party's time zone).
create or replace function public.gift_nudge_mark(p_card_id uuid)
returns timestamptz
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  c record;
begin
  select * into c from public.cards where id = p_card_id and owner_id = (select auth.uid()) for update;
  if c.id is null then
    raise exception 'That card could not be found.';
  end if;
  if c.gift_nudged_at is not null
     and (c.gift_nudged_at at time zone coalesce(c.timezone, 'America/New_York'))::date = (now() at time zone coalesce(c.timezone, 'America/New_York'))::date then
    raise exception 'You already sent a reminder today. You can send another tomorrow.';
  end if;
  update public.cards set gift_nudged_at = now() where id = p_card_id;
  return now();
end;
$$;

-- ===========================================================================
-- 4. Phone dial-in codes
-- ===========================================================================

alter table public.cards add column if not exists dialin_code text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'cards_dialin_code_format') then
    alter table public.cards add constraint cards_dialin_code_format check (dialin_code is null or dialin_code ~ '^[1-9][0-9]{6}$');
  end if;
end;
$$;
create unique index if not exists cards_dialin_code_key on public.cards (dialin_code) where dialin_code is not null;

-- A card's code, made the first time anyone needs it.
create or replace function private.card_dialin_code(p_card uuid)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_code text;
  tries int := 0;
begin
  select dialin_code into v_code from public.cards where id = p_card;
  if v_code is not null then
    return v_code;
  end if;
  loop
    tries := tries + 1;
    v_code := (1000000 + floor(random() * 9000000))::int::text;
    begin
      update public.cards set dialin_code = v_code where id = p_card and dialin_code is null;
      exit;
    exception when unique_violation then
      if tries > 20 then raise; end if;
    end;
  end loop;
  return (select dialin_code from public.cards where id = p_card);
end;
$$;
revoke all on function private.card_dialin_code(uuid) from public;

-- The phone webhook (cron secret): which party a code opens. Never returns guest data.
create or replace function public.dialin_lookup(p_secret text, p_code text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  c record;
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
  return jsonb_build_object(
    'card_id', c.id,
    'title', c.title,
    'party_date', c.party_date,
    'party_time', c.party_time,
    'party_end_time', c.party_end_time,
    'timezone', c.timezone,
    'live_room_enabled', c.live_room_enabled,
    'live_room_locked', c.live_room_locked,
    'virtual_opens_minutes', c.virtual_opens_minutes
  );
end;
$$;

-- ===========================================================================
-- 5. What the card page and the invitation need
-- ===========================================================================

create or replace function public.card_extras_v69(p_card_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  c record;
begin
  select * into c from public.cards where id = p_card_id and owner_id = (select auth.uid());
  if c.id is null then
    return null;
  end if;
  return jsonb_build_object(
    'host_set', coalesce((select jsonb_agg(r.invitation_id) from public.responses r join public.invitations i on i.id = r.invitation_id
                          where i.card_id = p_card_id and r.set_by_host), '[]'::jsonb),
    'moments', private.card_moments_json(p_card_id),
    'picks', coalesce((select jsonb_agg(jsonb_build_object('invitation_id', p.invitation_id, 'key', p.moment_key) order by p.created_at)
                       from public.moment_picks p where p.card_id = p_card_id), '[]'::jsonb),
    'santa', case when c.ss_locked_at is null then '[]'::jsonb else coalesce((
               select jsonb_agg(jsonb_build_object('invitation_id', a.giver_invitation_id, 'ready', p.sent_at is not null))
               from public.gift_assignments a left join public.gift_progress p on p.giver_invitation_id = a.giver_invitation_id
               where a.card_id = p_card_id), '[]'::jsonb) end,
    'grab', coalesce((select jsonb_agg(jsonb_build_object('invitation_id', gp.invitation_id,
                       'ready', exists (select 1 from public.grab_bag_ready b where b.invitation_id = gp.invitation_id)))
                      from private.grab_bag_players(p_card_id) gp), '[]'::jsonb),
    'nudged_at', c.gift_nudged_at,
    'dialin_code', case when c.live_room_enabled then private.card_dialin_code(p_card_id) end
  );
end;
$$;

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
begin
  if p_token is null or length(p_token) < 16 then
    return null;
  end if;
  select i.id, i.card_id into v_inv, v_card from public.invitations i where i.token = p_token and i.guest_erased_at is null;
  if v_inv is null then
    return null;
  end if;
  select * into g from private.guest_caps(v_inv);
  return jsonb_build_object(
    'moments', private.card_moments_json(v_card),
    'my_moments', coalesce((select jsonb_agg(p.moment_key order by p.created_at) from public.moment_picks p where p.invitation_id = v_inv), '[]'::jsonb),
    'grab_player', exists (select 1 from private.grab_bag_players(v_card) gp where gp.invitation_id = v_inv),
    'grab_ready', exists (select 1 from public.grab_bag_ready b where b.invitation_id = v_inv),
    'santa_ready', exists (select 1 from public.gift_progress p where p.giver_invitation_id = v_inv and p.sent_at is not null),
    'dialin_code', case when coalesce(g.virtual, false) then private.card_dialin_code(v_card) end
  );
end;
$$;

-- ===========================================================================
-- 6. The Secret Santa draw only includes people who are playing
-- ===========================================================================

create or replace function public.draw_secret_santa(p_card_id uuid)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  card record;
  people uuid[];
  n int;
  k int;
begin
  select c.id, c.owner_id, c.gift_mode, c.ss_locked_at into card
  from public.cards c where c.id = p_card_id;

  if card.id is null or card.owner_id is distinct from (select auth.uid()) then
    raise exception 'Card not found';
  end if;
  if card.gift_mode <> 'secret_santa' then
    raise exception 'Turn on Secret Santa for this card first';
  end if;
  if card.ss_locked_at is not null then
    raise exception 'The draw is locked';
  end if;

  select array_agg(p.invitation_id order by random()) into people from private.gift_v2_people(p_card_id) p;

  n := coalesce(array_length(people, 1), 0);
  if n < 3 then
    raise exception 'At least 3 guests need to join the Secret Santa (now %)', n;
  end if;

  delete from public.gift_assignments where card_id = p_card_id;
  for k in 1..n loop
    insert into public.gift_assignments (giver_invitation_id, card_id, recipient_invitation_id)
    values (people[k], p_card_id, people[(k % n) + 1]);
  end loop;

  update public.cards set ss_drawn_at = now() where id = p_card_id;
  return n;
end;
$$;

-- ===========================================================================
-- Function privileges
-- ===========================================================================
revoke all on function private.responses_set_by() from public;
revoke all on function public.host_set_rsvp(uuid, text) from public, anon, authenticated;
revoke all on function public.card_moments_save(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.save_moment_picks(text, text[]) from public, anon, authenticated;
revoke all on function public.grab_bag_mark(text, boolean) from public, anon, authenticated;
revoke all on function public.gift_nudge_list(uuid) from public, anon, authenticated;
revoke all on function public.gift_nudge_mark(uuid) from public, anon, authenticated;
revoke all on function public.dialin_lookup(text, text) from public, anon, authenticated;
revoke all on function public.card_extras_v69(uuid) from public, anon, authenticated;
revoke all on function public.get_invite_extras(text) from public, anon, authenticated;
revoke all on function public.draw_secret_santa(uuid) from public, anon, authenticated;

-- Hosts (signed in).
grant execute on function public.host_set_rsvp(uuid, text) to authenticated;
grant execute on function public.card_moments_save(uuid, jsonb) to authenticated;
grant execute on function public.gift_nudge_list(uuid) to authenticated;
grant execute on function public.gift_nudge_mark(uuid) to authenticated;
grant execute on function public.card_extras_v69(uuid) to authenticated;
grant execute on function public.draw_secret_santa(uuid) to authenticated;
-- Guests (by their private link token).
grant execute on function public.save_moment_picks(text, text[]) to anon, authenticated;
grant execute on function public.grab_bag_mark(text, boolean) to anon, authenticated;
grant execute on function public.get_invite_extras(text) to anon, authenticated;
-- The phone webhook (checks the cron secret itself, like the other job functions).
grant execute on function public.dialin_lookup(text, text) to anon;
