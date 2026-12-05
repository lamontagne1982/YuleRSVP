-- YuleRSVP migration 002 (v4): countdown time zones, live party room,
-- gift exchange (grab bag / Secret Santa), automatic match delivery log.
--
-- Run once in the Supabase SQL editor after schema.sql (001). Safe to re-run:
-- every statement is idempotent. No data is deleted.
--
-- Security model
--   * Guests never touch tables. Everything they do goes through token-checked
--     SECURITY DEFINER functions (get_public_invite, set_gift_opt_in,
--     save_wishlist, get_my_secret_santa, get_live_access).
--   * Hosts use RLS on their own cards. Pairings are hidden from hosts unless
--     they flip "Show me the pairings" (cards.ss_host_can_view).
--   * Wishlists have RLS on and no policies: only the guest (by token) and the
--     guest's own Secret Santa (after the draw is locked) can read them.
--   * The daily cron does NOT use a service-role/secret key. It calls two
--     functions that check a job secret whose SHA-256 hash is stored in
--     private.app_secrets. Set it once (see the end of this file).

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------

do $$ begin
  create type public.gift_mode as enum ('none', 'grab_bag', 'secret_santa');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.gift_delivery as enum ('manual', 'automatic');
exception when duplicate_object then null;
end $$;

-- ---------------------------------------------------------------------------
-- Cards: time zone, end time, live room, gift exchange
-- ---------------------------------------------------------------------------

do $$
declare
  had_timezone boolean;
begin
  select exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'cards' and column_name = 'timezone'
  ) into had_timezone;

  alter table public.cards add column if not exists timezone text not null default 'UTC';

  if not had_timezone then
    -- Existing cards were created before cards had a time zone. YuleRSVP's first
    -- host is in New York; change this zone if your existing parties are elsewhere.
    update public.cards set timezone = 'America/New_York';
  end if;
end $$;

alter table public.cards
  add column if not exists party_end_time time,
  add column if not exists live_room_enabled boolean not null default false,
  add column if not exists live_room_locked boolean not null default false,
  add column if not exists gift_mode public.gift_mode not null default 'none',
  add column if not exists gift_budget numeric(10, 2),
  add column if not exists gift_currency text not null default 'USD',
  add column if not exists gift_note text,
  add column if not exists ss_delivery public.gift_delivery not null default 'manual',
  add column if not exists ss_send_days_before smallint not null default 14,
  add column if not exists ss_drawn_at timestamptz,
  add column if not exists ss_locked_at timestamptz,
  add column if not exists ss_host_can_view boolean not null default false;

do $$ begin
  alter table public.cards add constraint cards_timezone_length
    check (char_length(timezone) between 1 and 64);
exception when duplicate_object then null;
end $$;

do $$ begin
  alter table public.cards add constraint cards_gift_budget_range
    check (gift_budget is null or (gift_budget > 0 and gift_budget <= 100000));
exception when duplicate_object then null;
end $$;

do $$ begin
  alter table public.cards add constraint cards_gift_currency_format
    check (gift_currency ~ '^[A-Z]{3}$');
exception when duplicate_object then null;
end $$;

do $$ begin
  alter table public.cards add constraint cards_gift_note_length
    check (gift_note is null or char_length(gift_note) <= 300);
exception when duplicate_object then null;
end $$;

do $$ begin
  alter table public.cards add constraint cards_ss_send_days_range
    check (ss_send_days_before between 1 and 60);
exception when duplicate_object then null;
end $$;

-- ---------------------------------------------------------------------------
-- Invitations: Secret Santa opt-in
-- ---------------------------------------------------------------------------

alter table public.invitations
  add column if not exists gift_opt_in boolean not null default false,
  add column if not exists gift_opted_in_at timestamptz;

-- ---------------------------------------------------------------------------
-- New tables
-- ---------------------------------------------------------------------------

-- A guest's own wishlist (a few items, text + optional link).
create table if not exists public.wishlist_items (
  id uuid primary key default gen_random_uuid(),
  invitation_id uuid not null references public.invitations (id) on delete cascade,
  position smallint not null check (position between 0 and 9),
  label text not null check (char_length(trim(label)) between 1 and 200),
  url text check (url is null or (char_length(url) <= 500 and url ~* '^https?://[^[:space:]]+$')),
  created_at timestamptz not null default now(),
  unique (invitation_id, position)
);

-- Who shops for whom. One row per participant (the giver).
create table if not exists public.gift_assignments (
  giver_invitation_id uuid primary key references public.invitations (id) on delete cascade,
  card_id uuid not null references public.cards (id) on delete cascade,
  recipient_invitation_id uuid not null references public.invitations (id) on delete cascade,
  created_at timestamptz not null default now(),
  constraint gift_assignments_not_self check (giver_invitation_id <> recipient_invitation_id),
  unique (card_id, recipient_invitation_id)
);

create index if not exists gift_assignments_card_id_idx on public.gift_assignments (card_id);

-- Automatic delivery log. The unique key makes every message go out at most once.
create table if not exists public.gift_sends (
  id uuid primary key default gen_random_uuid(),
  card_id uuid not null references public.cards (id) on delete cascade,
  invitation_id uuid not null references public.invitations (id) on delete cascade,
  kind text not null check (kind in ('match', 'reminder')),
  channel text not null check (channel in ('email', 'sms')),
  status text not null default 'pending' check (status in ('pending', 'sent', 'failed')),
  attempts smallint not null default 1,
  provider_id text,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (invitation_id, kind, channel)
);

create index if not exists gift_sends_card_id_idx on public.gift_sends (card_id);

-- Hashed job secrets (the cron secret). Never readable by API roles.
create table if not exists private.app_secrets (
  name text primary key,
  secret_hash bytea not null,
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

-- Party start in the card's time zone. No time = start of that day.
create or replace function private.party_starts_at(p_date date, p_time time, p_tz text)
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select (p_date + coalesce(p_time, time '00:00')) at time zone p_tz
$$;

-- Party end: the end time if set (next day if it is not after the start),
-- otherwise 4 hours after the start, or the end of the day when there is no time.
create or replace function private.party_ends_at(p_date date, p_time time, p_end time, p_tz text)
returns timestamptz
language sql
stable
set search_path = ''
as $$
  select case
    when p_end is not null then
      (p_date + p_end
        + case when p_time is not null and p_end <= p_time then interval '1 day' else interval '0' end
      ) at time zone p_tz
    when p_time is not null then ((p_date + p_time) at time zone p_tz) + interval '4 hours'
    else ((p_date + 1)::timestamp) at time zone p_tz
  end
$$;

create or replace function private.check_job_secret(p_name text, p_secret text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(
    (select s.secret_hash = sha256(convert_to(coalesce(p_secret, ''), 'UTF8'))
     from private.app_secrets s
     where s.name = p_name and length(coalesce(p_secret, '')) >= 24),
    false
  )
$$;

-- Run once in the SQL editor: select private.set_job_secret('cron', '<your CRON_SECRET>');
create or replace function private.set_job_secret(p_name text, p_secret text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if p_secret is null or length(p_secret) < 24 then
    raise exception 'Use a random secret of at least 24 characters';
  end if;
  insert into private.app_secrets (name, secret_hash, updated_at)
  values (p_name, sha256(convert_to(p_secret, 'UTF8')), now())
  on conflict (name) do update
    set secret_hash = excluded.secret_hash, updated_at = now();
end;
$$;

revoke all on function private.check_job_secret(text, text) from public;
revoke all on function private.set_job_secret(text, text) from public;

-- Clears a draw (keeps opt-ins and wishlists).
create or replace function private.clear_secret_santa_draw(p_card_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.gift_assignments where card_id = p_card_id;
  update public.cards
     set ss_drawn_at = null, ss_locked_at = null
   where id = p_card_id
     and (ss_drawn_at is not null or ss_locked_at is not null);
end;
$$;

revoke all on function private.clear_secret_santa_draw(uuid) from public;

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

-- Validates the time zone and keeps the draw columns under RPC control.
-- Runs as the caller, so current_user is 'authenticated' for direct API writes
-- and the function owner inside the SECURITY DEFINER RPCs below.
create or replace function private.guard_card()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  begin
    perform now() at time zone new.timezone;
  exception when others then
    raise exception 'Unknown time zone: %', new.timezone using errcode = '22023';
  end;

  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      new.ss_drawn_at := null;
      new.ss_locked_at := null;
    elsif new.ss_drawn_at is distinct from old.ss_drawn_at
       or new.ss_locked_at is distinct from old.ss_locked_at then
      raise exception 'Use Draw names, Lock, or Reset to change the Secret Santa draw'
        using errcode = '42501';
    end if;
  end if;

  if tg_op = 'UPDATE' and new.gift_mode is distinct from old.gift_mode then
    if old.ss_locked_at is not null then
      raise exception 'The Secret Santa draw is locked. Reset it before changing the gift exchange.';
    end if;
    -- Leaving Secret Santa drops an unlocked draw (assignments removed by card_gift_mode_changed).
    new.ss_drawn_at := null;
  end if;

  return new;
end;
$$;

drop trigger if exists cards_guard on public.cards;
create trigger cards_guard
before insert or update on public.cards
for each row execute function private.guard_card();

create or replace function private.card_gift_mode_changed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.gift_assignments where card_id = new.id;
  return null;
end;
$$;

drop trigger if exists cards_gift_mode_changed on public.cards;
create trigger cards_gift_mode_changed
after update of gift_mode on public.cards
for each row
when (old.gift_mode is distinct from new.gift_mode)
execute function private.card_gift_mode_changed();

-- Opt-in changes: blocked once the draw is locked; invalidate an unlocked draw.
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

  select c.ss_locked_at, c.ss_drawn_at into locked_at, drawn_at
  from public.cards c where c.id = new.card_id;

  if locked_at is not null then
    raise exception 'The Secret Santa draw is locked';
  end if;

  new.gift_opted_in_at := case when new.gift_opt_in then now() else null end;

  if drawn_at is not null then
    perform private.clear_secret_santa_draw(new.card_id);
  end if;

  return new;
end;
$$;

drop trigger if exists invitations_guard_gift_opt_in on public.invitations;
create trigger invitations_guard_gift_opt_in
before update of gift_opt_in on public.invitations
for each row execute function private.guard_gift_opt_in();

-- Removing a guest: blocked if they are in a locked draw; clears an unlocked draw.
create or replace function private.guard_invitation_delete()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  locked_at timestamptz;
  drawn_at timestamptz;
  card_found boolean;
begin
  select true, c.ss_locked_at, c.ss_drawn_at into card_found, locked_at, drawn_at
  from public.cards c where c.id = old.card_id;

  -- The card itself is being deleted (cascade): nothing to protect.
  if card_found is null then
    return old;
  end if;

  if exists (
    select 1 from public.gift_assignments a
    where a.giver_invitation_id = old.id or a.recipient_invitation_id = old.id
  ) then
    if locked_at is not null then
      raise exception 'This guest is in the locked Secret Santa draw. Reset the draw before removing them.';
    end if;
    perform private.clear_secret_santa_draw(old.card_id);
  end if;

  return old;
end;
$$;

drop trigger if exists invitations_guard_delete on public.invitations;
create trigger invitations_guard_delete
before delete on public.invitations
for each row execute function private.guard_invitation_delete();

-- Declining drops a Secret Santa opt-in (unless the draw is already locked).
create or replace function private.response_declined()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.invitations i
     set gift_opt_in = false
   where i.id = new.invitation_id
     and i.gift_opt_in
     and not exists (
       select 1 from public.cards c
       where c.id = i.card_id and c.ss_locked_at is not null
     );
  return null;
end;
$$;

drop trigger if exists responses_declined on public.responses;
create trigger responses_declined
after update of status on public.responses
for each row
when (new.status = 'declined' and old.status is distinct from new.status)
execute function private.response_declined();

drop trigger if exists gift_sends_set_updated_at on public.gift_sends;
create trigger gift_sends_set_updated_at
before update on public.gift_sends
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Row Level Security for the new tables
-- ---------------------------------------------------------------------------

alter table public.wishlist_items enable row level security;
alter table public.gift_assignments enable row level security;
alter table public.gift_sends enable row level security;
alter table private.app_secrets enable row level security;

revoke all on table public.wishlist_items from anon, authenticated;
revoke all on table public.gift_assignments from anon, authenticated;
revoke all on table public.gift_sends from anon, authenticated;
revoke all on table private.app_secrets from public;

grant select on table public.gift_assignments to authenticated;
grant select on table public.gift_sends to authenticated;
-- wishlist_items: no grants and no policies. Access only through the RPCs below.

drop policy if exists "Hosts see pairings only when they choose to" on public.gift_assignments;
create policy "Hosts see pairings only when they choose to"
on public.gift_assignments for select
to authenticated
using (
  exists (
    select 1 from public.cards c
    where c.id = gift_assignments.card_id
      and c.owner_id = (select auth.uid())
      and c.ss_host_can_view
  )
);

drop policy if exists "Hosts read the delivery log for their cards" on public.gift_sends;
create policy "Hosts read the delivery log for their cards"
on public.gift_sends for select
to authenticated
using (
  exists (
    select 1 from public.cards c
    where c.id = gift_sends.card_id
      and c.owner_id = (select auth.uid())
  )
);

-- ---------------------------------------------------------------------------
-- Public invite RPC (extended; same signature as 001)
-- ---------------------------------------------------------------------------

create or replace function public.get_public_invite(p_token text)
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
    'recipient_name', i.recipient_name,
    'design', c.design,
    'delivery_style', c.delivery_style,
    'greeting', c.greeting,
    'party_address', c.party_address,
    'party_date', c.party_date,
    'party_time', c.party_time,
    'party_end_time', c.party_end_time,
    'timezone', c.timezone,
    'special_instructions', c.special_instructions,
    'host_name', p.display_name,
    'rsvp_status', r.status,
    'rsvp_note', r.note,
    'live_room_enabled', c.live_room_enabled,
    'gift', jsonb_build_object(
      'mode', c.gift_mode,
      'budget', c.gift_budget,
      'currency', c.gift_currency,
      'note', c.gift_note,
      'delivery', c.ss_delivery,
      'send_days_before', c.ss_send_days_before,
      'drawn', c.ss_drawn_at is not null,
      'locked', c.ss_locked_at is not null,
      'opt_in', i.gift_opt_in,
      'participants', (
        select count(*)
        from public.invitations i2
        join public.responses r2 on r2.invitation_id = i2.id
        where i2.card_id = c.id and i2.gift_opt_in and r2.status in ('accepted', 'tentative')
      ),
      'has_match', c.ss_locked_at is not null and exists (
        select 1 from public.gift_assignments a where a.giver_invitation_id = i.id
      ),
      'wishlist', coalesce((
        select jsonb_agg(jsonb_build_object('label', w.label, 'url', w.url) order by w.position)
        from public.wishlist_items w
        where w.invitation_id = i.id
      ), '[]'::jsonb)
    )
  )
  into result
  from public.invitations i
  join public.cards c on c.id = i.card_id
  left join public.profiles p on p.id = c.owner_id
  left join public.responses r on r.invitation_id = i.id
  where i.token = p_token;

  return result;
end;
$$;

-- ---------------------------------------------------------------------------
-- Guest gift RPCs (token-checked)
-- ---------------------------------------------------------------------------

create or replace function public.set_gift_opt_in(p_token text, p_opt_in boolean)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  inv record;
begin
  if p_token is null or length(p_token) < 16 then
    raise exception 'Invite not found';
  end if;

  select i.id, i.gift_opt_in, c.gift_mode, c.ss_locked_at, r.status
    into inv
  from public.invitations i
  join public.cards c on c.id = i.card_id
  left join public.responses r on r.invitation_id = i.id
  where i.token = p_token;

  if inv.id is null then
    raise exception 'Invite not found';
  end if;
  if inv.gift_mode <> 'secret_santa' then
    raise exception 'This party does not have a Secret Santa';
  end if;
  if coalesce(p_opt_in, false) and coalesce(inv.status::text, 'pending') not in ('accepted', 'tentative') then
    raise exception 'Reply Accept or Maybe to join the Secret Santa';
  end if;
  if inv.ss_locked_at is not null and inv.gift_opt_in is distinct from coalesce(p_opt_in, false) then
    raise exception 'Names have already been drawn';
  end if;

  update public.invitations
     set gift_opt_in = coalesce(p_opt_in, false)
   where id = inv.id;

  return jsonb_build_object('opt_in', coalesce(p_opt_in, false));
end;
$$;

-- Replaces the guest's wishlist. p_items: [{"label": "...", "url": "https://..."}], max 10.
create or replace function public.save_wishlist(p_token text, p_items jsonb)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  inv_id uuid;
  mode public.gift_mode;
  item jsonb;
  pos int := 0;
  clean_label text;
  clean_url text;
begin
  if p_token is null or length(p_token) < 16 then
    raise exception 'Invite not found';
  end if;

  select i.id, c.gift_mode into inv_id, mode
  from public.invitations i
  join public.cards c on c.id = i.card_id
  where i.token = p_token;

  if inv_id is null then
    raise exception 'Invite not found';
  end if;
  if mode <> 'secret_santa' then
    raise exception 'This party does not have a Secret Santa';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception 'Wishlist must be a list';
  end if;
  if jsonb_array_length(p_items) > 10 then
    raise exception 'Keep your wishlist to 10 items';
  end if;

  delete from public.wishlist_items where invitation_id = inv_id;

  for item in select value from jsonb_array_elements(p_items)
  loop
    clean_label := nullif(trim(coalesce(item ->> 'label', '')), '');
    clean_url := nullif(trim(coalesce(item ->> 'url', '')), '');
    continue when clean_label is null;
    if char_length(clean_label) > 200 then
      raise exception 'Each wish can be up to 200 characters';
    end if;
    if clean_url is not null and (char_length(clean_url) > 500 or clean_url !~* '^https?://[^[:space:]]+$') then
      raise exception 'Links must start with http:// or https://';
    end if;
    insert into public.wishlist_items (invitation_id, position, label, url)
    values (inv_id, pos, clean_label, clean_url);
    pos := pos + 1;
  end loop;

  return coalesce((
    select jsonb_agg(jsonb_build_object('label', w.label, 'url', w.url) order by w.position)
    from public.wishlist_items w where w.invitation_id = inv_id
  ), '[]'::jsonb);
end;
$$;

-- The giver's own match. Null until the host locks the draw. Never returns anyone else's pairing.
create or replace function public.get_my_secret_santa(p_token text)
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
    'recipient_name', rcp.recipient_name,
    'budget', c.gift_budget,
    'currency', c.gift_currency,
    'note', c.gift_note,
    'wishlist', coalesce((
      select jsonb_agg(jsonb_build_object('label', w.label, 'url', w.url) order by w.position)
      from public.wishlist_items w
      where w.invitation_id = rcp.id
    ), '[]'::jsonb)
  )
  into result
  from public.invitations giver
  join public.cards c on c.id = giver.card_id
  join public.gift_assignments a on a.giver_invitation_id = giver.id
  join public.invitations rcp on rcp.id = a.recipient_invitation_id
  where giver.token = p_token
    and c.gift_mode = 'secret_santa'
    and c.ss_locked_at is not null;

  return result;
end;
$$;

-- What the live-room token route needs to admit a guest.
create or replace function public.get_live_access(p_token text)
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
    'invitation_id', i.id,
    'card_id', c.id,
    'recipient_name', i.recipient_name,
    'host_name', p.display_name,
    'live_room_enabled', c.live_room_enabled,
    'live_room_locked', c.live_room_locked,
    'starts_at', private.party_starts_at(c.party_date, c.party_time, c.timezone),
    'ends_at', private.party_ends_at(c.party_date, c.party_time, c.party_end_time, c.timezone)
  )
  into result
  from public.invitations i
  join public.cards c on c.id = i.card_id
  left join public.profiles p on p.id = c.owner_id
  where i.token = p_token;

  return result;
end;
$$;

-- ---------------------------------------------------------------------------
-- Host Secret Santa RPCs (signed-in owner only)
-- ---------------------------------------------------------------------------

-- Draws names as one random cycle (a derangement: nobody draws themselves,
-- and with 3+ people nobody simply swaps with the person who drew them).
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

  select array_agg(i.id order by random()) into people
  from public.invitations i
  join public.responses r on r.invitation_id = i.id
  where i.card_id = p_card_id
    and i.gift_opt_in
    and r.status in ('accepted', 'tentative');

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

create or replace function public.lock_secret_santa(p_card_id uuid)
returns timestamptz
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  card record;
  locked timestamptz;
begin
  select c.id, c.owner_id, c.ss_drawn_at, c.ss_locked_at into card
  from public.cards c where c.id = p_card_id;

  if card.id is null or card.owner_id is distinct from (select auth.uid()) then
    raise exception 'Card not found';
  end if;
  if card.ss_locked_at is not null then
    return card.ss_locked_at;
  end if;
  if card.ss_drawn_at is null
     or not exists (select 1 from public.gift_assignments a where a.card_id = p_card_id) then
    raise exception 'Draw names before locking';
  end if;

  update public.cards set ss_locked_at = now() where id = p_card_id
  returning ss_locked_at into locked;
  return locked;
end;
$$;

-- Starts over: removes the draw (and the lock). Opt-ins and wishlists stay.
create or replace function public.reset_secret_santa(p_card_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not exists (
    select 1 from public.cards c
    where c.id = p_card_id and c.owner_id = (select auth.uid())
  ) then
    raise exception 'Card not found';
  end if;
  perform private.clear_secret_santa_draw(p_card_id);
end;
$$;

-- ---------------------------------------------------------------------------
-- Cron RPCs (job secret required; no service-role key involved)
-- ---------------------------------------------------------------------------

-- Claims the messages that are due today (in each card's time zone) and returns
-- everything needed to send them. A message is claimed at most once; failures
-- are retried on later runs, up to 3 attempts.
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
    select c.id as card_id, a.giver_invitation_id as invitation_id, k.kind
    from public.cards c
    join public.gift_assignments a on a.card_id = c.id
    cross join lateral (values ('match'), ('reminder')) as k(kind)
    where c.gift_mode = 'secret_santa'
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
  ),
  targets as (
    select d.card_id, d.invitation_id, d.kind, ch.channel
    from due d
    join public.invitations i on i.id = d.invitation_id
    join public.contacts ct on ct.id = i.contact_id
    cross join lateral (values ('email'), ('sms')) as ch(channel)
    where ch.channel = any (coalesce(p_channels, '{}'))
      and not exists (
        select 1 from public.gift_sends s
        where s.invitation_id = d.invitation_id and s.kind = d.kind and s.channel = ch.channel
          and (s.status = 'sent'
               or (s.status = 'pending' and s.updated_at > now() - interval '1 hour')
               or s.attempts >= 3)
      )
      and (
        (ch.channel = 'email' and ct.email is not null)
        or (ch.channel = 'sms' and nullif(trim(ct.phone), '') is not null)
      )
    limit 200
  ),
  claimed as (
    insert into public.gift_sends (card_id, invitation_id, kind, channel)
    select card_id, invitation_id, kind, channel from targets
    on conflict (invitation_id, kind, channel) do update
      set status = 'pending',
          attempts = public.gift_sends.attempts + 1,
          error = null
      -- Retry failures, and claims a crashed run left pending for over an hour.
      where public.gift_sends.attempts < 3
        and (public.gift_sends.status = 'failed'
             or (public.gift_sends.status = 'pending' and public.gift_sends.updated_at < now() - interval '1 hour'))
    returning id, card_id, invitation_id, kind, channel
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'send_id', cl.id,
    'kind', cl.kind,
    'channel', cl.channel,
    'to_email', ct.email,
    'to_phone', ct.phone,
    'guest_name', i.recipient_name,
    'token', i.token,
    'host_name', p.display_name,
    'greeting', c.greeting,
    'party_date', c.party_date,
    'party_time', c.party_time,
    'timezone', c.timezone,
    'gift_budget', c.gift_budget,
    'gift_currency', c.gift_currency,
    'gift_note', c.gift_note,
    'match_name', rcp.recipient_name,
    'match_wishlist', coalesce((
      select jsonb_agg(jsonb_build_object('label', w.label, 'url', w.url) order by w.position)
      from public.wishlist_items w where w.invitation_id = rcp.id
    ), '[]'::jsonb)
  )), '[]'::jsonb)
  into result
  from claimed cl
  join public.invitations i on i.id = cl.invitation_id
  join public.contacts ct on ct.id = i.contact_id
  join public.cards c on c.id = cl.card_id
  left join public.profiles p on p.id = c.owner_id
  join public.gift_assignments a on a.giver_invitation_id = cl.invitation_id
  join public.invitations rcp on rcp.id = a.recipient_invitation_id;

  return result;
end;
$$;

create or replace function public.gift_finish_send(
  p_secret text,
  p_send_id uuid,
  p_ok boolean,
  p_provider_id text default null,
  p_error text default null
)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not private.check_job_secret('cron', p_secret) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;

  update public.gift_sends
     set status = case when p_ok then 'sent' else 'failed' end,
         provider_id = left(p_provider_id, 200),
         error = case when p_ok then null else left(coalesce(p_error, 'Unknown error'), 500) end
   where id = p_send_id and status = 'pending';
end;
$$;

-- ---------------------------------------------------------------------------
-- Function privileges (Supabase grants new functions to anon by default; be explicit)
-- ---------------------------------------------------------------------------

revoke all on function private.party_starts_at(date, time, text) from public;
revoke all on function private.party_ends_at(date, time, time, text) from public;

revoke all on function public.get_public_invite(text) from public, anon, authenticated;
revoke all on function public.set_gift_opt_in(text, boolean) from public, anon, authenticated;
revoke all on function public.save_wishlist(text, jsonb) from public, anon, authenticated;
revoke all on function public.get_my_secret_santa(text) from public, anon, authenticated;
revoke all on function public.get_live_access(text) from public, anon, authenticated;
revoke all on function public.draw_secret_santa(uuid) from public, anon, authenticated;
revoke all on function public.lock_secret_santa(uuid) from public, anon, authenticated;
revoke all on function public.reset_secret_santa(uuid) from public, anon, authenticated;
revoke all on function public.gift_claim_due_sends(text, text[]) from public, anon, authenticated;
revoke all on function public.gift_finish_send(text, uuid, boolean, text, text) from public, anon, authenticated;

grant execute on function public.get_public_invite(text) to anon, authenticated;
grant execute on function public.set_gift_opt_in(text, boolean) to anon, authenticated;
grant execute on function public.save_wishlist(text, jsonb) to anon, authenticated;
grant execute on function public.get_my_secret_santa(text) to anon, authenticated;
grant execute on function public.get_live_access(text) to anon, authenticated;
grant execute on function public.draw_secret_santa(uuid) to authenticated;
grant execute on function public.lock_secret_santa(uuid) to authenticated;
grant execute on function public.reset_secret_santa(uuid) to authenticated;
grant execute on function public.gift_claim_due_sends(text, text[]) to anon;
grant execute on function public.gift_finish_send(text, uuid, boolean, text, text) to anon;

-- ---------------------------------------------------------------------------
-- Invitation emails (sent from the host's card page through Resend)
-- ---------------------------------------------------------------------------

alter table public.invitations
  add column if not exists last_emailed_at timestamptz,
  add column if not exists email_send_count integer not null default 0;

-- Append-only log of invitation emails. Hosts insert their own rows from a
-- server action (RLS checks ownership); a trigger keeps the counters above.
create table if not exists public.invitation_sends (
  id uuid primary key default gen_random_uuid(),
  invitation_id uuid not null references public.invitations (id) on delete cascade,
  card_id uuid not null references public.cards (id) on delete cascade,
  sent_by uuid not null default auth.uid() references auth.users (id) on delete cascade,
  channel text not null default 'email' check (channel in ('email')),
  to_address text not null check (char_length(to_address) between 3 and 320),
  status text not null check (status in ('sent', 'failed')),
  provider_id text check (provider_id is null or char_length(provider_id) <= 200),
  error text check (error is null or char_length(error) <= 500),
  created_at timestamptz not null default now()
);

create index if not exists invitation_sends_invitation_idx
  on public.invitation_sends (invitation_id, created_at desc);
create index if not exists invitation_sends_card_idx
  on public.invitation_sends (card_id, created_at desc);

create or replace function private.invitation_sends_bump()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'sent' then
    update public.invitations
       set last_emailed_at = new.created_at,
           email_send_count = email_send_count + 1
     where id = new.invitation_id;
  end if;
  return new;
end;
$$;

revoke all on function private.invitation_sends_bump() from public;

drop trigger if exists invitation_sends_bump on public.invitation_sends;
create trigger invitation_sends_bump
after insert on public.invitation_sends
for each row execute function private.invitation_sends_bump();

alter table public.invitation_sends enable row level security;

revoke all on table public.invitation_sends from anon, authenticated;
grant select, insert on table public.invitation_sends to authenticated;

drop policy if exists "Hosts read invitation emails for their cards" on public.invitation_sends;
create policy "Hosts read invitation emails for their cards"
on public.invitation_sends for select
to authenticated
using (
  exists (
    select 1 from public.cards c
    where c.id = invitation_sends.card_id
      and c.owner_id = (select auth.uid())
  )
);

drop policy if exists "Hosts log invitation emails for their own guests" on public.invitation_sends;
create policy "Hosts log invitation emails for their own guests"
on public.invitation_sends for insert
to authenticated
with check (
  sent_by = (select auth.uid())
  and exists (
    select 1
    from public.invitations i
    join public.cards c on c.id = i.card_id
    where i.id = invitation_sends.invitation_id
      and i.card_id = invitation_sends.card_id
      and c.owner_id = (select auth.uid())
  )
);
-- No update or delete policies: the log is append-only for API roles.

-- ---------------------------------------------------------------------------
-- One-time setup for automatic Secret Santa delivery (run separately, with the
-- same value as the CRON_SECRET environment variable in Vercel):
--
--   select private.set_job_secret('cron', 'paste-your-CRON_SECRET-here');
-- ---------------------------------------------------------------------------
