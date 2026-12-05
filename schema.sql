-- YuleRSVP schema (combined: 001 initial + 002 v4)
-- Paste into the Supabase SQL editor and run once on a FRESH project.
-- Existing projects: run migrations/002_v4.sql instead.
-- Public invite access goes through two narrow functions. Anonymous visitors
-- get no direct table access.

create extension if not exists pgcrypto with schema extensions;

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to postgres, service_role;

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------

do $$ begin
  create type public.card_design as enum ('snowman', 'christmas_tree');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.delivery_style as enum ('static_image', 'animated_envelope');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.rsvp_status as enum ('pending', 'accepted', 'declined', 'tentative');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.gift_mode as enum ('none', 'grab_bag', 'secret_santa');
exception when duplicate_object then null;
end $$;

do $$ begin
  create type public.gift_delivery as enum ('manual', 'automatic');
exception when duplicate_object then null;
end $$;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function private.generate_invite_token()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  raw text;
begin
  raw := encode(extensions.gen_random_bytes(18), 'base64');
  raw := translate(raw, '+/', '-_');
  return replace(raw, '=', '');
end;
$$;

-- ---------------------------------------------------------------------------
-- Profiles (one row per signed-in user)
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger profiles_set_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();

create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(
      new.raw_user_meta_data ->> 'display_name',
      split_part(new.email, '@', 1)
    )
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function private.handle_new_user();

-- Backfill profiles for users who signed up before this script ran.
insert into public.profiles (id, display_name)
select
  u.id,
  coalesce(u.raw_user_meta_data ->> 'display_name', split_part(u.email, '@', 1))
from auth.users u
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Contacts (address book, owned by one user)
-- ---------------------------------------------------------------------------

create table public.contacts (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (length(trim(name)) > 0),
  phone text,
  email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint contacts_email_format check (
    email is null or email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'
  )
);

create index contacts_owner_id_idx on public.contacts (owner_id);

-- One saved email per host. Phone numbers are not unique (families share them).
create unique index contacts_owner_email_unique
  on public.contacts (owner_id, lower(email))
  where email is not null;

create trigger contacts_set_updated_at
before update on public.contacts
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Cards (a host can create many)
-- ---------------------------------------------------------------------------

create table public.cards (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references auth.users (id) on delete cascade,
  title text not null default 'Christmas party',
  design public.card_design not null default 'snowman',
  delivery_style public.delivery_style not null default 'animated_envelope',
  greeting text not null default 'You''re invited to our Christmas party!',
  party_address text not null,
  party_date date not null,
  party_time time,
  special_instructions text,
  -- v4: countdown, live room, gift exchange
  timezone text not null default 'UTC',
  party_end_time time,
  live_room_enabled boolean not null default false,
  live_room_locked boolean not null default false,
  gift_mode public.gift_mode not null default 'none',
  gift_budget numeric(10, 2),
  gift_currency text not null default 'USD',
  gift_note text,
  ss_delivery public.gift_delivery not null default 'manual',
  ss_send_days_before smallint not null default 14,
  ss_drawn_at timestamptz,
  ss_locked_at timestamptz,
  ss_host_can_view boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint cards_timezone_length check (char_length(timezone) between 1 and 64),
  constraint cards_gift_budget_range check (gift_budget is null or (gift_budget > 0 and gift_budget <= 100000)),
  constraint cards_gift_currency_format check (gift_currency ~ '^[A-Z]{3}$'),
  constraint cards_gift_note_length check (gift_note is null or char_length(gift_note) <= 300),
  constraint cards_ss_send_days_range check (ss_send_days_before between 1 and 60)
);

create index cards_owner_id_created_at_idx
  on public.cards (owner_id, created_at desc);

create trigger cards_set_updated_at
before update on public.cards
for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Invitations (one contact on one card, with a private link token)
-- ---------------------------------------------------------------------------

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  card_id uuid not null references public.cards (id) on delete cascade,
  contact_id uuid not null references public.contacts (id) on delete restrict,
  token text not null unique,
  -- Name shown on the envelope. Copied from the contact when the invite is created.
  recipient_name text not null check (length(trim(recipient_name)) > 0),
  -- v4: Secret Santa opt-in (set by the guest through set_gift_opt_in)
  gift_opt_in boolean not null default false,
  gift_opted_in_at timestamptz,
  created_at timestamptz not null default now(),
  unique (card_id, contact_id)
);

create index invitations_card_id_idx on public.invitations (card_id);
create index invitations_contact_id_idx on public.invitations (contact_id);

-- Copy the contact name if the app does not send one, and block linking
-- a contact that belongs to a different host than the card.
create or replace function private.prepare_invitation()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  card_owner uuid;
  contact_owner uuid;
  contact_name text;
begin
  select c.owner_id into card_owner
  from public.cards c
  where c.id = new.card_id;

  select ct.owner_id, ct.name into contact_owner, contact_name
  from public.contacts ct
  where ct.id = new.contact_id;

  if card_owner is null or contact_owner is null or card_owner <> contact_owner then
    raise exception 'Contact and card must belong to the same host';
  end if;

  if new.recipient_name is null or length(trim(new.recipient_name)) = 0 then
    new.recipient_name := contact_name;
  end if;

  if new.token is null or length(new.token) < 16 then
    new.token := private.generate_invite_token();
  end if;

  return new;
end;
$$;

create trigger invitations_prepare
before insert on public.invitations
for each row execute function private.prepare_invitation();

-- Tokens are the secret in the public link. Do not let them be rewritten.
create or replace function private.prevent_token_change()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.token is distinct from old.token then
    raise exception 'Invite tokens cannot be changed';
  end if;
  if new.card_id is distinct from old.card_id or new.contact_id is distinct from old.contact_id then
    raise exception 'An invitation cannot be moved to another card or contact';
  end if;
  return new;
end;
$$;

create trigger invitations_lock_token
before update on public.invitations
for each row execute function private.prevent_token_change();

-- ---------------------------------------------------------------------------
-- Responses (current RSVP for one invitation; updated in place)
-- ---------------------------------------------------------------------------

create table public.responses (
  id uuid primary key default gen_random_uuid(),
  invitation_id uuid not null unique references public.invitations (id) on delete cascade,
  status public.rsvp_status not null default 'pending',
  note text,
  responded_at timestamptz,
  updated_at timestamptz not null default now(),
  constraint responses_note_length check (note is null or char_length(note) <= 1000)
);

create trigger responses_set_updated_at
before update on public.responses
for each row execute function public.set_updated_at();

create or replace function private.create_pending_response()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.responses (invitation_id, status)
  values (new.id, 'pending');
  return new;
end;
$$;

create trigger invitations_create_response
after insert on public.invitations
for each row execute function private.create_pending_response();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.contacts enable row level security;
alter table public.cards enable row level security;
alter table public.invitations enable row level security;
alter table public.responses enable row level security;

revoke all on table public.profiles from anon, authenticated;
revoke all on table public.contacts from anon, authenticated;
revoke all on table public.cards from anon, authenticated;
revoke all on table public.invitations from anon, authenticated;
revoke all on table public.responses from anon, authenticated;

grant select, update on table public.profiles to authenticated;
grant select, insert, update, delete on table public.contacts to authenticated;
grant select, insert, update, delete on table public.cards to authenticated;
grant select, insert, update, delete on table public.invitations to authenticated;
grant select on table public.responses to authenticated;

create policy "Users can read their own profile"
on public.profiles for select
to authenticated
using (id = (select auth.uid()));

create policy "Users can update their own profile"
on public.profiles for update
to authenticated
using (id = (select auth.uid()))
with check (id = (select auth.uid()));

create policy "Hosts manage their own contacts"
on public.contacts for all
to authenticated
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));

create policy "Hosts manage their own cards"
on public.cards for all
to authenticated
using (owner_id = (select auth.uid()))
with check (owner_id = (select auth.uid()));

create policy "Hosts manage invitations on their cards"
on public.invitations for all
to authenticated
using (
  exists (
    select 1
    from public.cards c
    where c.id = invitations.card_id
      and c.owner_id = (select auth.uid())
  )
)
with check (
  exists (
    select 1
    from public.cards c
    where c.id = invitations.card_id
      and c.owner_id = (select auth.uid())
  )
  and exists (
    select 1
    from public.contacts ct
    where ct.id = invitations.contact_id
      and ct.owner_id = (select auth.uid())
  )
);

create policy "Hosts can read responses on their cards"
on public.responses for select
to authenticated
using (
  exists (
    select 1
    from public.invitations i
    join public.cards c on c.id = i.card_id
    where i.id = responses.invitation_id
      and c.owner_id = (select auth.uid())
  )
);

-- ---------------------------------------------------------------------------
-- Public invite RPCs (no login). Callable by anon and by a signed-in host
-- who opens a guest link.
-- ---------------------------------------------------------------------------

-- get_public_invite is defined in the v4 section below.

create or replace function public.submit_public_rsvp(
  p_token text,
  p_status public.rsvp_status,
  p_note text default null
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  inv_id uuid;
  cleaned_note text;
  result jsonb;
begin
  if p_token is null or length(p_token) < 16 then
    raise exception 'Invite not found';
  end if;

  if p_status not in ('accepted', 'declined', 'tentative') then
    raise exception 'Choose accept, decline, or tentative';
  end if;

  cleaned_note := nullif(trim(p_note), '');
  if cleaned_note is not null and char_length(cleaned_note) > 1000 then
    raise exception 'Note is too long';
  end if;

  select i.id into inv_id
  from public.invitations i
  where i.token = p_token;

  if inv_id is null then
    raise exception 'Invite not found';
  end if;

  insert into public.responses (invitation_id, status, note, responded_at)
  values (inv_id, p_status, cleaned_note, now())
  on conflict (invitation_id) do update
    set status = excluded.status,
        note = excluded.note,
        responded_at = coalesce(public.responses.responded_at, now()),
        updated_at = now();

  select jsonb_build_object(
    'rsvp_status', r.status,
    'rsvp_note', r.note,
    'responded_at', r.responded_at
  )
  into result
  from public.responses r
  where r.invitation_id = inv_id;

  return result;
end;
$$;

revoke all on function public.submit_public_rsvp(text, public.rsvp_status, text) from public;
grant execute on function public.submit_public_rsvp(text, public.rsvp_status, text) to anon, authenticated;

-- ===========================================================================
-- v4: gift exchange, Secret Santa, live room, countdown helpers
-- (identical to migrations/002_v4.sql minus the column additions above)
-- ===========================================================================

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

-- ===========================================================================
-- Update 5 (same as migrations/003_v5.sql)
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- Usernames (stored lowercase: unique and case-insensitive by construction)
-- ---------------------------------------------------------------------------

alter table public.profiles
  add column if not exists username text,
  add column if not exists username_prompt_dismissed_at timestamptz;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_username_format') then
    alter table public.profiles
      add constraint profiles_username_format
      check (username is null or username ~ '^[a-z0-9][a-z0-9_]{1,18}[a-z0-9]$');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'profiles_display_name_length') then
    alter table public.profiles
      add constraint profiles_display_name_length
      check (display_name is null or char_length(display_name) <= 80) not valid;
  end if;
end;
$$;

create unique index if not exists profiles_username_key
  on public.profiles (username)
  where username is not null;

create or replace function private.is_reserved_username(p_username text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select lower(coalesce(p_username, '')) = any (array[
    'admin', 'administrator', 'root', 'support', 'help', 'yulersvp', 'yule', 'rsvp',
    'santa', 'host', 'hosts', 'guest', 'guests', 'invite', 'invites', 'login', 'signin',
    'signup', 'register', 'account', 'settings', 'dashboard', 'api', 'auth', 'null',
    'undefined', 'me', 'team', 'staff', 'moderator', 'system', 'official', 'noreply',
    'no_reply', 'mail', 'email', 'security', 'billing', 'owner', 'everyone'
  ])
$$;

-- Normalizes and validates usernames on every write, with friendly messages.
create or replace function private.guard_username()
returns trigger
language plpgsql
security definer -- must see every profile to check uniqueness (RLS hides them)
set search_path = ''
as $$
begin
  if new.username is not null then
    new.username := lower(trim(new.username));
    if new.username = '' then
      new.username := null;
      return new;
    end if;
    if new.username !~ '^[a-z0-9][a-z0-9_]{1,18}[a-z0-9]$' then
      raise exception 'Usernames are 3-20 letters, numbers or underscores, starting and ending with a letter or number.';
    end if;
    if private.is_reserved_username(new.username) then
      raise exception 'That username is reserved. Please pick another.';
    end if;
    if exists (select 1 from public.profiles p where p.username = new.username and p.id <> new.id) then
      raise exception 'That username is taken. Please pick another.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists profiles_guard_username on public.profiles;
create trigger profiles_guard_username
before insert or update of username on public.profiles
for each row execute function private.guard_username();

-- New accounts: display name and (optional) username from sign-up metadata.
-- Never blocks a sign-up: an invalid or taken username is simply left empty,
-- and the app asks for one later.
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text := nullif(trim(new.raw_user_meta_data ->> 'display_name'), '');
  v_username text := lower(nullif(trim(new.raw_user_meta_data ->> 'username'), ''));
begin
  v_name := left(coalesce(v_name, split_part(new.email, '@', 1)), 80);
  if v_username is not null and (
       v_username !~ '^[a-z0-9][a-z0-9_]{1,18}[a-z0-9]$'
       or private.is_reserved_username(v_username)
       or exists (select 1 from public.profiles p where p.username = v_username)
     ) then
    v_username := null;
  end if;

  begin
    insert into public.profiles (id, display_name, username)
    values (new.id, v_name, v_username)
    on conflict (id) do nothing;
  exception when others then
    insert into public.profiles (id, display_name)
    values (new.id, v_name)
    on conflict (id) do nothing;
  end;
  return new;
end;
$$;

-- Is a username free? (Anyone may ask; usernames are not secret. Your own
-- current username counts as available.)
create or replace function public.username_available(p_username text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p_username is null then false
    when lower(trim(p_username)) !~ '^[a-z0-9][a-z0-9_]{1,18}[a-z0-9]$' then false
    when private.is_reserved_username(lower(trim(p_username))) then false
    else not exists (
      select 1 from public.profiles p
      where p.username = lower(trim(p_username))
        and p.id is distinct from (select auth.uid())
    )
  end
$$;

-- Username -> email for "sign in with your username". Only the app's server
-- can call it: it must present the server secret (the same CRON_SECRET set
-- with private.set_job_secret('cron', ...)). The browser never sees emails.
create or replace function public.resolve_login_email(p_secret text, p_username text)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_email text;
begin
  if not private.check_job_secret('cron', p_secret) then
    raise exception 'Not allowed';
  end if;
  select u.email into v_email
  from public.profiles p
  join auth.users u on u.id = p.id
  where p.username = lower(trim(coalesce(p_username, '')));
  return v_email;
end;
$$;

-- ---------------------------------------------------------------------------
-- Cards: in person and/or a virtual gathering (host's choice)
-- ---------------------------------------------------------------------------

alter table public.cards
  add column if not exists in_person boolean not null default true,
  add column if not exists virtual_opens_minutes smallint not null default 30;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'cards_virtual_opens_range') then
    alter table public.cards
      add constraint cards_virtual_opens_range check (virtual_opens_minutes between 0 and 240);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'cards_has_a_format') then
    alter table public.cards
      add constraint cards_has_a_format check (in_person or live_room_enabled) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'cards_location_when_in_person') then
    alter table public.cards
      add constraint cards_location_when_in_person
      check (not in_person or length(trim(party_address)) > 0) not valid;
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Responses: how an "accepted" guest is coming
-- ---------------------------------------------------------------------------

alter table public.responses
  add column if not exists attend_mode text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'responses_attend_mode_values') then
    alter table public.responses
      add constraint responses_attend_mode_values
      check (attend_mode is null or (attend_mode in ('in_person', 'virtual') and status = 'accepted'));
  end if;
end;
$$;

-- Earlier "Accept" replies were in person.
update public.responses r
   set attend_mode = case when c.in_person then 'in_person' else 'virtual' end
  from public.invitations i
  join public.cards c on c.id = i.card_id
 where i.id = r.invitation_id
   and r.status = 'accepted'
   and r.attend_mode is null;

-- Clear the mode whenever a reply stops being "accepted".
create or replace function private.response_clear_mode()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status <> 'accepted' then
    new.attend_mode := null;
  end if;
  return new;
end;
$$;

drop trigger if exists responses_clear_mode on public.responses;
create trigger responses_clear_mode
before insert or update on public.responses
for each row execute function private.response_clear_mode();

-- Guest RSVP: 'in_person' | 'virtual' | 'declined' (and 'tentative' for older links).
create or replace function public.respond_to_invite(p_token text, p_choice text, p_note text default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_inv uuid;
  v_in_person boolean;
  v_virtual boolean;
  v_note text := nullif(trim(p_note), '');
  v_status public.rsvp_status;
  v_mode text;
  result jsonb;
begin
  if p_token is null or length(p_token) < 16 then
    raise exception 'Invite not found';
  end if;

  select i.id, c.in_person, c.live_room_enabled
    into v_inv, v_in_person, v_virtual
  from public.invitations i
  join public.cards c on c.id = i.card_id
  where i.token = p_token;

  if v_inv is null then
    raise exception 'Invite not found';
  end if;
  if v_note is not null and char_length(v_note) > 1000 then
    raise exception 'Note is too long';
  end if;

  case p_choice
    when 'in_person' then
      if not v_in_person then raise exception 'This gathering is online only. Choose Joining virtually.'; end if;
      v_status := 'accepted'; v_mode := 'in_person';
    when 'virtual' then
      if not v_virtual then raise exception 'This party doesn''t have a virtual gathering.'; end if;
      v_status := 'accepted'; v_mode := 'virtual';
    when 'declined' then
      v_status := 'declined'; v_mode := null;
    when 'tentative' then
      v_status := 'tentative'; v_mode := null;
    else
      raise exception 'Choose how you''re joining';
  end case;

  insert into public.responses (invitation_id, status, attend_mode, note, responded_at)
  values (v_inv, v_status, v_mode, v_note, now())
  on conflict (invitation_id) do update
    set status = excluded.status,
        attend_mode = excluded.attend_mode,
        note = excluded.note,
        responded_at = coalesce(public.responses.responded_at, now()),
        updated_at = now();

  select jsonb_build_object(
    'rsvp_status', r.status,
    'rsvp_mode', r.attend_mode,
    'rsvp_note', r.note,
    'responded_at', r.responded_at
  )
  into result
  from public.responses r
  where r.invitation_id = v_inv;

  return result;
end;
$$;

-- Public invite: adds in_person, virtual_opens_minutes and rsvp_mode.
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
    'rsvp_mode', r.attend_mode,
    'rsvp_note', r.note,
    'in_person', c.in_person,
    'live_room_enabled', c.live_room_enabled,
    'virtual_opens_minutes', c.virtual_opens_minutes,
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

-- Live access: adds the room's opening lead time and the guest's reply.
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
    'virtual_opens_minutes', c.virtual_opens_minutes,
    'rsvp_status', coalesce(r.status, 'pending'),
    'rsvp_mode', r.attend_mode,
    'starts_at', private.party_starts_at(c.party_date, c.party_time, c.timezone),
    'ends_at', private.party_ends_at(c.party_date, c.party_time, c.party_end_time, c.timezone)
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
-- Function privileges
-- ---------------------------------------------------------------------------

revoke all on function private.is_reserved_username(text) from public;
revoke all on function private.guard_username() from public;
revoke all on function public.username_available(text) from public, anon, authenticated;
revoke all on function public.resolve_login_email(text, text) from public, anon, authenticated;
revoke all on function public.respond_to_invite(text, text, text) from public, anon, authenticated;
revoke all on function public.get_public_invite(text) from public, anon, authenticated;
revoke all on function public.get_live_access(text) from public, anon, authenticated;

grant execute on function public.username_available(text) to anon, authenticated;
-- anon: the sign-in server action runs before there is a session. The secret check gates it.
grant execute on function public.resolve_login_email(text, text) to anon, authenticated;
grant execute on function public.respond_to_invite(text, text, text) to anon, authenticated;
grant execute on function public.get_public_invite(text) to anon, authenticated;
grant execute on function public.get_live_access(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- One-time setup for automatic Secret Santa delivery (run separately, with the
-- same value as the CRON_SECRET environment variable in Vercel):
--
--   select private.set_job_secret('cron', 'paste-your-CRON_SECRET-here');
--
-- The same secret also lets the server look up usernames for "sign in with
-- your username" (public.resolve_login_email).
-- ---------------------------------------------------------------------------
