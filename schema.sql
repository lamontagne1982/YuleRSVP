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

-- ===========================================================================
-- Update 6 (same as migrations/004_v6.sql): invite types, categories and
-- opening effects, SMS consent, opt-outs, data deletion, shipping addresses
-- ===========================================================================

-- ---------------------------------------------------------------------------
-- Cards: category, open-ended design ids, opening effect, birthday fields,
-- and gift exchanges that can be offered side by side
-- ---------------------------------------------------------------------------

-- Designs become plain text ids (validated by the app's design registry), so
-- new designs never need a migration. The old enum type is left in place.
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'cards' and column_name = 'design' and data_type = 'USER-DEFINED'
  ) then
    alter table public.cards alter column design drop default;
    alter table public.cards alter column design type text using design::text;
    alter table public.cards alter column design set default 'snowman';
  end if;
end;
$$;

alter table public.cards
  add column if not exists category text not null default 'christmas',
  add column if not exists effect text not null default 'snow',
  add column if not exists effect_intensity text not null default 'medium',
  add column if not exists effect_sound boolean not null default false,
  add column if not exists honoree_name text,
  add column if not exists honoree_age smallint,
  add column if not exists gift_grab_bag boolean not null default false,
  add column if not exists gift_secret_santa boolean not null default false;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'cards_design_format') then
    alter table public.cards add constraint cards_design_format check (design ~ '^[a-z][a-z0-9_]{1,40}$');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'cards_category_format') then
    alter table public.cards add constraint cards_category_format check (category ~ '^[a-z][a-z0-9_]{1,30}$');
  end if;
  if not exists (select 1 from pg_constraint where conname = 'cards_effect_values') then
    alter table public.cards add constraint cards_effect_values
      check (effect in ('none', 'snow', 'sparkles', 'confetti', 'gold_dust', 'petals', 'balloons'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'cards_effect_intensity_values') then
    alter table public.cards add constraint cards_effect_intensity_values
      check (effect_intensity in ('soft', 'medium', 'full'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'cards_honoree') then
    alter table public.cards add constraint cards_honoree check (
      (honoree_name is null or char_length(honoree_name) <= 60)
      and (honoree_age is null or honoree_age between 0 and 130)
    );
  end if;
end;
$$;

-- Backfill the gift flags from the single gift_mode (only the first time).
update public.cards
   set gift_grab_bag = (gift_mode = 'grab_bag'),
       gift_secret_santa = (gift_mode = 'secret_santa')
 where gift_mode <> 'none'
   and not gift_grab_bag
   and not gift_secret_santa;

-- gift_mode stays the Secret Santa switch for all the existing logic:
-- it is 'secret_santa' whenever Secret Santa is on, else 'grab_bag' or 'none'.
-- Older app code that only writes gift_mode still works (flags follow it).
create or replace function private.sync_gift_flags()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE'
     and new.gift_mode is distinct from old.gift_mode
     and new.gift_grab_bag is not distinct from old.gift_grab_bag
     and new.gift_secret_santa is not distinct from old.gift_secret_santa then
    new.gift_grab_bag := new.gift_mode = 'grab_bag';
    new.gift_secret_santa := new.gift_mode = 'secret_santa';
  elsif tg_op = 'INSERT' and not new.gift_grab_bag and not new.gift_secret_santa and new.gift_mode <> 'none' then
    new.gift_grab_bag := new.gift_mode = 'grab_bag';
    new.gift_secret_santa := new.gift_mode = 'secret_santa';
  else
    new.gift_mode := case
      when new.gift_secret_santa then 'secret_santa'::public.gift_mode
      when new.gift_grab_bag then 'grab_bag'::public.gift_mode
      else 'none'::public.gift_mode
    end;
  end if;
  return new;
end;
$$;

-- Named to sort before cards_guard, so the guard sees the synced gift_mode.
drop trigger if exists cards_gift_flags on public.cards;
create trigger cards_gift_flags
before insert or update on public.cards
for each row execute function private.sync_gift_flags();

-- ---------------------------------------------------------------------------
-- Invite types: per-card groups that decide what each guest is invited to
-- ---------------------------------------------------------------------------

create table if not exists public.invite_types (
  id uuid primary key default gen_random_uuid(),
  card_id uuid not null references public.cards (id) on delete cascade,
  name text not null,
  position smallint not null default 0,
  is_default boolean not null default false,
  can_attend_in_person boolean not null default true,
  can_join_virtually boolean not null default true,
  sees_address boolean not null default true,
  gift_grab_bag boolean not null default true,
  gift_secret_santa boolean not null default true,
  -- Shown only to guests of this type ("Mail gifts to … by Dec 15").
  guest_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint invite_types_name_length check (char_length(trim(name)) between 1 and 60),
  constraint invite_types_note_length check (guest_note is null or char_length(guest_note) <= 500),
  constraint invite_types_can_do_something check (can_attend_in_person or can_join_virtually),
  constraint invite_types_in_person_sees_address check (not can_attend_in_person or sees_address)
);

create index if not exists invite_types_card_idx on public.invite_types (card_id, position);
create unique index if not exists invite_types_one_default on public.invite_types (card_id) where is_default;
create unique index if not exists invite_types_name_unique on public.invite_types (card_id, lower(trim(name)));

drop trigger if exists invite_types_set_updated_at on public.invite_types;
create trigger invite_types_set_updated_at
before update on public.invite_types
for each row execute function public.set_updated_at();

alter table public.invite_types enable row level security;
revoke all on table public.invite_types from anon, authenticated;
grant select, insert, update, delete on table public.invite_types to authenticated;

drop policy if exists "Hosts manage invite types on their cards" on public.invite_types;
create policy "Hosts manage invite types on their cards"
on public.invite_types for all to authenticated
using (exists (select 1 from public.cards c where c.id = card_id and c.owner_id = (select auth.uid())))
with check (exists (select 1 from public.cards c where c.id = card_id and c.owner_id = (select auth.uid())));

alter table public.invitations
  add column if not exists invite_type_id uuid references public.invite_types (id) on delete set null;
create index if not exists invitations_invite_type_idx on public.invitations (invite_type_id);

-- The default type for a card: matches what the card offers.
create or replace function private.ensure_default_invite_type(p_card_id uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_card record;
begin
  select t.id into v_id from public.invite_types t where t.card_id = p_card_id and t.is_default;
  if v_id is not null then
    return v_id;
  end if;
  select c.id, c.in_person, c.live_room_enabled into v_card from public.cards c where c.id = p_card_id;
  if v_card.id is null then
    return null;
  end if;
  insert into public.invite_types (card_id, name, position, is_default, can_attend_in_person, can_join_virtually, sees_address)
  values (
    p_card_id,
    case
      when v_card.in_person and v_card.live_room_enabled then 'In person + virtual backup'
      when v_card.in_person then 'In person'
      else 'Virtual'
    end,
    0, true,
    v_card.in_person or not v_card.live_room_enabled,
    v_card.live_room_enabled or not v_card.in_person,
    v_card.in_person or not v_card.live_room_enabled
  )
  on conflict do nothing
  returning id into v_id;
  if v_id is null then
    select t.id into v_id from public.invite_types t where t.card_id = p_card_id and t.is_default;
  end if;
  return v_id;
end;
$$;
revoke all on function private.ensure_default_invite_type(uuid) from public;

create or replace function private.card_created_default_type()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.ensure_default_invite_type(new.id);
  return null;
end;
$$;

drop trigger if exists cards_default_invite_type on public.cards;
create trigger cards_default_invite_type
after insert on public.cards
for each row execute function private.card_created_default_type();

-- Backfill: every card gets a default type, every guest gets their card's default.
do $$
declare
  r record;
begin
  for r in select c.id from public.cards c
           where not exists (select 1 from public.invite_types t where t.card_id = c.id and t.is_default)
  loop
    perform private.ensure_default_invite_type(r.id);
  end loop;
end;
$$;

update public.invitations i
   set invite_type_id = t.id
  from public.invite_types t
 where t.card_id = i.card_id and t.is_default and i.invite_type_id is null;

-- What a guest can actually do: their type's settings, limited by the card.
create or replace function private.guest_caps(p_invitation_id uuid)
returns table (
  type_id uuid,
  type_name text,
  type_note text,
  in_person boolean,
  virtual boolean,
  sees_address boolean,
  grab_bag boolean,
  secret_santa boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    t.id,
    t.name,
    t.guest_note,
    coalesce(t.can_attend_in_person, true) and c.in_person,
    coalesce(t.can_join_virtually, true) and c.live_room_enabled,
    coalesce(t.sees_address, true) and c.in_person and char_length(trim(c.party_address)) > 0,
    coalesce(t.gift_grab_bag, true) and c.gift_grab_bag,
    coalesce(t.gift_secret_santa, true) and c.gift_secret_santa
  from public.invitations i
  join public.cards c on c.id = i.card_id
  left join public.invite_types t
    on t.id = coalesce(i.invite_type_id, (select d.id from public.invite_types d where d.card_id = c.id and d.is_default))
  where i.id = p_invitation_id
$$;
revoke all on function private.guest_caps(uuid) from public;

-- New guests without a type get the card's default; a type must belong to the same card.
-- Changing type drops a Secret Santa opt-in the new type doesn't allow.
create or replace function private.invitation_type_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_card uuid;
  v_ss boolean;
  v_locked timestamptz;
  v_drawn timestamptz;
begin
  if new.invite_type_id is null then
    new.invite_type_id := private.ensure_default_invite_type(new.card_id);
  end if;

  select t.card_id, t.gift_secret_santa into v_card, v_ss
  from public.invite_types t where t.id = new.invite_type_id;
  if v_card is distinct from new.card_id then
    raise exception 'That invite type belongs to a different card';
  end if;

  if tg_op = 'UPDATE' and new.invite_type_id is distinct from old.invite_type_id
     and old.gift_opt_in and not coalesce(v_ss, true) then
    select c.ss_locked_at, c.ss_drawn_at into v_locked, v_drawn from public.cards c where c.id = new.card_id;
    if v_locked is not null then
      raise exception 'This guest is in the locked Secret Santa draw. Reset the draw before moving them to a type without Secret Santa.';
    end if;
    new.gift_opt_in := false;
    new.gift_opted_in_at := null;
    delete from public.gift_shipping_addresses s where s.invitation_id = new.id;
    if v_drawn is not null then
      perform private.clear_secret_santa_draw(new.card_id);
    end if;
  end if;
  return new;
end;
$$;

-- Private shipping addresses for Secret Santa guests who join virtually.
-- Readable only through get_my_secret_santa, and only by the guest's own
-- Santa after the host locks the draw. Hosts never see them (no policies).
create table if not exists public.gift_shipping_addresses (
  invitation_id uuid primary key references public.invitations (id) on delete cascade,
  address text not null,
  updated_at timestamptz not null default now(),
  constraint gift_shipping_address_length check (char_length(trim(address)) between 5 and 500)
);
alter table public.gift_shipping_addresses enable row level security;
revoke all on table public.gift_shipping_addresses from anon, authenticated;

drop trigger if exists invitations_type_guard on public.invitations;
create trigger invitations_type_guard
before insert or update of invite_type_id on public.invitations
for each row execute function private.invitation_type_guard();

-- Removing a type moves its guests to the card's default type.
create or replace function private.invite_type_delete_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_default uuid;
begin
  -- The card itself is being deleted (cascade): nothing to protect.
  if not exists (select 1 from public.cards c where c.id = old.card_id) then
    return old;
  end if;
  if old.is_default then
    raise exception 'The default invite type can''t be removed. Make another type the default first.';
  end if;
  select t.id into v_default from public.invite_types t where t.card_id = old.card_id and t.is_default;
  if v_default is null then
    raise exception 'Choose a default invite type first';
  end if;
  update public.invitations set invite_type_id = v_default where invite_type_id = old.id;
  return old;
end;
$$;

drop trigger if exists invite_types_delete_guard on public.invite_types;
create trigger invite_types_delete_guard
before delete on public.invite_types
for each row execute function private.invite_type_delete_guard();

-- Turning Secret Santa off for a type drops its guests' opt-ins (not if locked).
create or replace function private.invite_type_gift_changed()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.invitations i
    join public.cards c on c.id = i.card_id
    where i.invite_type_id = new.id and i.gift_opt_in and c.ss_locked_at is not null
  ) then
    raise exception 'Guests in this group are in the locked Secret Santa draw. Reset the draw before turning Secret Santa off for them.';
  end if;
  delete from public.gift_shipping_addresses s
  using public.invitations i
  where s.invitation_id = i.id and i.invite_type_id = new.id;
  update public.invitations set gift_opt_in = false where invite_type_id = new.id and gift_opt_in;
  return null;
end;
$$;

drop trigger if exists invite_types_gift_changed on public.invite_types;
create trigger invite_types_gift_changed
after update of gift_secret_santa on public.invite_types
for each row
when (old.gift_secret_santa and not new.gift_secret_santa)
execute function private.invite_type_gift_changed();

-- Host: replace a card's invite types in one call. Types missing from the list
-- are removed (their guests move to the default). Returns the saved types.
create or replace function public.save_invite_types(p_card_id uuid, p_types jsonb)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  item jsonb;
  pos int := 0;
  v_id uuid;
  v_name text;
  v_note text;
  v_in boolean;
  v_virtual boolean;
  v_address boolean;
  v_keep uuid[] := '{}';
  v_default uuid;
  v_default_index int := null;
  v_ids uuid[] := '{}';
begin
  if not exists (select 1 from public.cards c where c.id = p_card_id and c.owner_id = (select auth.uid())) then
    raise exception 'Card not found';
  end if;
  if p_types is null or jsonb_typeof(p_types) <> 'array' or jsonb_array_length(p_types) = 0 then
    raise exception 'Add at least one invite type';
  end if;
  if jsonb_array_length(p_types) > 8 then
    raise exception 'Keep it to 8 invite types';
  end if;

  select coalesce(array_agg((e ->> 'id')::uuid), '{}') into v_ids
  from jsonb_array_elements(p_types) e
  where nullif(e ->> 'id', '') is not null and (e ->> 'id') ~* '^[0-9a-f-]{36}$';

  update public.invite_types set is_default = false where card_id = p_card_id and is_default;

  for item in select value from jsonb_array_elements(p_types)
  loop
    v_name := nullif(trim(coalesce(item ->> 'name', '')), '');
    if v_name is null then
      raise exception 'Every invite type needs a name';
    end if;
    if char_length(v_name) > 60 then
      raise exception 'Invite type names can be up to 60 characters';
    end if;
    v_note := nullif(trim(coalesce(item ->> 'guest_note', '')), '');
    if v_note is not null and char_length(v_note) > 500 then
      raise exception 'Notes for a group can be up to 500 characters';
    end if;
    v_in := coalesce((item ->> 'can_attend_in_person')::boolean, false);
    v_virtual := coalesce((item ->> 'can_join_virtually')::boolean, false);
    if not v_in and not v_virtual then
      raise exception '"%" needs in person, virtual, or both', v_name;
    end if;
    v_address := v_in or coalesce((item ->> 'sees_address')::boolean, false);

    v_id := null;
    if nullif(item ->> 'id', '') is not null and (item ->> 'id') ~* '^[0-9a-f-]{36}$' then
      select t.id into v_id from public.invite_types t
      where t.id = (item ->> 'id')::uuid and t.card_id = p_card_id;
    end if;
    -- A new entry with the same name as an existing, unlisted type reuses it.
    if v_id is null then
      select t.id into v_id from public.invite_types t
      where t.card_id = p_card_id and lower(trim(t.name)) = lower(v_name)
        and not (t.id = any (v_keep)) and not (t.id = any (v_ids));
    end if;

    begin
      if v_id is null then
        insert into public.invite_types (card_id, name, position, is_default, can_attend_in_person,
          can_join_virtually, sees_address, gift_grab_bag, gift_secret_santa, guest_note)
        values (p_card_id, v_name, pos, false, v_in, v_virtual, v_address,
          coalesce((item ->> 'gift_grab_bag')::boolean, false),
          coalesce((item ->> 'gift_secret_santa')::boolean, false), v_note)
        returning id into v_id;
      else
        update public.invite_types
           set name = v_name, position = pos, can_attend_in_person = v_in, can_join_virtually = v_virtual,
               sees_address = v_address,
               gift_grab_bag = coalesce((item ->> 'gift_grab_bag')::boolean, false),
               gift_secret_santa = coalesce((item ->> 'gift_secret_santa')::boolean, false),
               guest_note = v_note
         where id = v_id;
      end if;
    exception when unique_violation then
      raise exception 'Two invite types are both called "%"', v_name;
    end;

    v_keep := v_keep || v_id;
    if v_default_index is null and coalesce((item ->> 'is_default')::boolean, false) then
      v_default_index := pos;
    end if;
    pos := pos + 1;
  end loop;

  v_default := v_keep[coalesce(v_default_index, 0) + 1];
  update public.invite_types set is_default = true where id = v_default;

  for v_id in select t.id from public.invite_types t where t.card_id = p_card_id and not (t.id = any (v_keep))
  loop
    delete from public.invite_types where id = v_id;
  end loop;

  return coalesce((
    select jsonb_agg(to_jsonb(t) - 'created_at' - 'updated_at' order by t.position)
    from public.invite_types t where t.card_id = p_card_id
  ), '[]'::jsonb);
end;
$$;

-- ---------------------------------------------------------------------------
-- Guest RSVP and public invite, limited by invite type (enforced here, not in the UI)
-- ---------------------------------------------------------------------------

create or replace function public.respond_to_invite(p_token text, p_choice text, p_note text default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_inv uuid;
  g record;
  v_note text := nullif(trim(p_note), '');
  v_status public.rsvp_status;
  v_mode text;
  result jsonb;
begin
  if p_token is null or length(p_token) < 16 then
    raise exception 'Invite not found';
  end if;

  select i.id into v_inv from public.invitations i where i.token = p_token;
  if v_inv is null then
    raise exception 'Invite not found';
  end if;
  select * into g from private.guest_caps(v_inv);

  if v_note is not null and char_length(v_note) > 1000 then
    raise exception 'Note is too long';
  end if;

  case p_choice
    when 'in_person' then
      if not g.in_person then raise exception 'Your invitation is for the virtual gathering. Choose Joining virtually.'; end if;
      v_status := 'accepted'; v_mode := 'in_person';
    when 'virtual' then
      if not g.virtual then raise exception 'Your invitation doesn''t include the virtual gathering.'; end if;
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

  -- Shipping addresses are only for guests swapping gifts from afar.
  if v_status = 'declined' or v_mode = 'in_person' then
    delete from public.gift_shipping_addresses where invitation_id = v_inv;
  end if;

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

-- The public invite. party_address is null unless this guest's type may see it.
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
    'title', c.title,
    'category', c.category,
    'design', c.design,
    'effect', c.effect,
    'effect_intensity', c.effect_intensity,
    'effect_sound', c.effect_sound,
    'honoree_name', c.honoree_name,
    'honoree_age', c.honoree_age,
    'delivery_style', c.delivery_style,
    'greeting', c.greeting,
    'party_address', case when g.sees_address then c.party_address else null end,
    'party_date', c.party_date,
    'party_time', c.party_time,
    'party_end_time', c.party_end_time,
    'timezone', c.timezone,
    'special_instructions', c.special_instructions,
    'host_name', p.display_name,
    'rsvp_status', r.status,
    'rsvp_mode', r.attend_mode,
    'rsvp_note', r.note,
    -- What the party offers vs what this guest is invited to.
    'party_in_person', c.in_person,
    'in_person', g.in_person,
    'live_room_enabled', g.virtual,
    'virtual_opens_minutes', c.virtual_opens_minutes,
    'invite_type', jsonb_build_object(
      'name', g.type_name,
      'note', g.type_note,
      'in_person', g.in_person,
      'virtual', g.virtual,
      'sees_address', g.sees_address,
      'grab_bag', g.grab_bag,
      'secret_santa', g.secret_santa
    ),
    'sms', jsonb_build_object(
      'opted_in', i.sms_opt_in_at is not null and i.sms_opt_out_at is null,
      'phone_last4', case when i.sms_phone is not null then right(i.sms_phone, 4) end,
      'opted_out', i.sms_opt_out_at is not null
    ),
    'email_opted_out', exists (
      select 1 from public.contacts ct join public.email_opt_outs eo on eo.email = lower(ct.email)
      where ct.id = i.contact_id
    ),
    'gift', jsonb_build_object(
      'mode', case when g.secret_santa then 'secret_santa' when g.grab_bag then 'grab_bag' else 'none' end,
      'grab_bag', g.grab_bag,
      'secret_santa', g.secret_santa,
      'budget', c.gift_budget,
      'currency', c.gift_currency,
      'note', c.gift_note,
      'delivery', c.ss_delivery,
      'send_days_before', c.ss_send_days_before,
      'drawn', c.ss_drawn_at is not null,
      'locked', c.ss_locked_at is not null,
      'opt_in', i.gift_opt_in and g.secret_santa,
      'participants', (
        select count(*)
        from public.invitations i2
        join public.responses r2 on r2.invitation_id = i2.id
        join public.invite_types t2 on t2.id = i2.invite_type_id
        where i2.card_id = c.id and i2.gift_opt_in and t2.gift_secret_santa
          and r2.status in ('accepted', 'tentative')
      ),
      'has_match', g.secret_santa and c.ss_locked_at is not null and exists (
        select 1 from public.gift_assignments a where a.giver_invitation_id = i.id
      ),
      'wishlist', case when g.secret_santa then coalesce((
        select jsonb_agg(jsonb_build_object('label', w.label, 'url', w.url) order by w.position)
        from public.wishlist_items w
        where w.invitation_id = i.id
      ), '[]'::jsonb) else '[]'::jsonb end,
      -- The guest's own shipping address (only they and their Santa can read it).
      'shipping_address', case when g.secret_santa then (
        select s.address from public.gift_shipping_addresses s where s.invitation_id = i.id
      ) end
    )
  )
  into result
  from public.invitations i
  join public.cards c on c.id = i.card_id
  cross join lateral private.guest_caps(i.id) g
  left join public.profiles p on p.id = c.owner_id
  left join public.responses r on r.invitation_id = i.id
  where i.token = p_token;

  return result;
end;
$$;

-- Live access: admits only guests whose type includes the virtual gathering.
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
    'live_room_enabled', g.virtual,
    'can_join_virtually', g.virtual,
    'party_has_room', c.live_room_enabled,
    'invite_type', g.type_name,
    'title', c.title,
    'category', c.category,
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
  cross join lateral private.guest_caps(i.id) g
  left join public.profiles p on p.id = c.owner_id
  left join public.responses r on r.invitation_id = i.id
  where i.token = p_token;

  return result;
end;
$$;

-- ---------------------------------------------------------------------------
-- Secret Santa: only guests whose invite type includes it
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
  g record;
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
  select * into g from private.guest_caps(inv.id);
  if not g.secret_santa then
    raise exception 'The Secret Santa isn''t part of your invitation';
  end if;
  if coalesce(p_opt_in, false) and coalesce(inv.status::text, 'pending') not in ('accepted', 'tentative') then
    raise exception 'Reply Accept or Maybe to join the Secret Santa';
  end if;
  if inv.ss_locked_at is not null and inv.gift_opt_in is distinct from coalesce(p_opt_in, false) then
    raise exception 'Names have already been drawn';
  end if;

  update public.invitations set gift_opt_in = coalesce(p_opt_in, false) where id = inv.id;
  if not coalesce(p_opt_in, false) then
    delete from public.gift_shipping_addresses where invitation_id = inv.id;
  end if;

  return jsonb_build_object('opt_in', coalesce(p_opt_in, false));
end;
$$;

create or replace function public.save_wishlist(p_token text, p_items jsonb)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  inv_id uuid;
  item jsonb;
  pos int := 0;
  clean_label text;
  clean_url text;
begin
  if p_token is null or length(p_token) < 16 then
    raise exception 'Invite not found';
  end if;

  select i.id into inv_id from public.invitations i where i.token = p_token;
  if inv_id is null then
    raise exception 'Invite not found';
  end if;
  if not exists (select 1 from public.invitations i join public.cards c on c.id = i.card_id
                 where i.id = inv_id and c.gift_mode = 'secret_santa') then
    raise exception 'This party does not have a Secret Santa';
  end if;
  if not (select g.secret_santa from private.guest_caps(inv_id) g) then
    raise exception 'The Secret Santa isn''t part of your invitation';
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

-- Guest: save (or clear, with null/empty) a private shipping address so a
-- far-away Santa can mail the gift. Only for opted-in guests not attending in person.
create or replace function public.save_gift_shipping(p_token text, p_address text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  inv record;
  g record;
  v_address text := nullif(trim(p_address), '');
begin
  if p_token is null or length(p_token) < 16 then
    raise exception 'Invite not found';
  end if;
  select i.id, i.gift_opt_in, r.status, r.attend_mode into inv
  from public.invitations i
  left join public.responses r on r.invitation_id = i.id
  where i.token = p_token;
  if inv.id is null then
    raise exception 'Invite not found';
  end if;

  if v_address is null then
    delete from public.gift_shipping_addresses where invitation_id = inv.id;
    return jsonb_build_object('shipping_address', null);
  end if;

  select * into g from private.guest_caps(inv.id);
  if not g.secret_santa or not inv.gift_opt_in then
    raise exception 'Join the Secret Santa first';
  end if;
  if inv.attend_mode = 'in_person' or coalesce(inv.status::text, 'pending') = 'declined' then
    raise exception 'Shipping addresses are for guests joining from afar. You''ll swap gifts at the party.';
  end if;
  if char_length(v_address) not between 5 and 500 then
    raise exception 'Enter a full mailing address (up to 500 characters)';
  end if;

  insert into public.gift_shipping_addresses (invitation_id, address)
  values (inv.id, v_address)
  on conflict (invitation_id) do update set address = excluded.address, updated_at = now();

  return jsonb_build_object('shipping_address', v_address);
end;
$$;

-- The giver's own match. Null until the host locks the draw. Never returns
-- anyone else's pairing. The recipient's shipping address is included only here.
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
    'ship_to', (select s.address from public.gift_shipping_addresses s where s.invitation_id = rcp.id),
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
  join public.invite_types t on t.id = i.invite_type_id
  where i.card_id = p_card_id
    and i.gift_opt_in
    and t.gift_secret_santa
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

-- ---------------------------------------------------------------------------
-- Text messages: guest-given consent only (A2P 10DLC), plus STOP/START
-- ---------------------------------------------------------------------------

alter table public.invitations
  add column if not exists sms_phone text,
  add column if not exists sms_opt_in_at timestamptz,
  add column if not exists sms_opt_out_at timestamptz,
  add column if not exists sms_consent_version text,
  add column if not exists sms_confirm_count smallint not null default 0,
  add column if not exists guest_erased_at timestamptz;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'invitations_sms_phone_e164') then
    alter table public.invitations add constraint invitations_sms_phone_e164
      check (sms_phone is null or sms_phone ~ '^\+[1-9][0-9]{7,14}$');
  end if;
end;
$$;

-- Numbers that replied STOP (or opted out on the web). Never texted.
create table if not exists public.sms_opt_outs (
  phone text primary key check (phone ~ '^\+[1-9][0-9]{7,14}$'),
  source text not null default 'keyword' check (source in ('keyword', 'web', 'erase')),
  opted_out_at timestamptz not null default now()
);
alter table public.sms_opt_outs enable row level security;
revoke all on table public.sms_opt_outs from anon, authenticated;

-- Guest: opt in (with their own number) or out of texts about this party.
create or replace function public.set_sms_consent(p_token text, p_opt_in boolean, p_phone text default null, p_version text default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  inv record;
  v_phone text := nullif(trim(p_phone), '');
  v_send_confirm boolean := false;
begin
  if p_token is null or length(p_token) < 16 then
    raise exception 'Invite not found';
  end if;
  select i.id, i.sms_phone, i.sms_opt_in_at, i.sms_opt_out_at, i.sms_confirm_count into inv
  from public.invitations i where i.token = p_token;
  if inv.id is null then
    raise exception 'Invite not found';
  end if;

  if coalesce(p_opt_in, false) then
    if v_phone is null or v_phone !~ '^\+[1-9][0-9]{7,14}$' then
      raise exception 'Enter a mobile number, like (555) 123-4567';
    end if;
    if nullif(trim(p_version), '') is null or char_length(p_version) > 40 then
      raise exception 'Consent version missing';
    end if;
    -- A fresh confirmation text when the number is new or texts were off (max 3 per invite).
    v_send_confirm := (inv.sms_phone is distinct from v_phone or inv.sms_opt_in_at is null or inv.sms_opt_out_at is not null)
      and inv.sms_confirm_count < 3;
    update public.invitations
       set sms_phone = v_phone,
           sms_opt_in_at = now(),
           sms_opt_out_at = null,
           sms_consent_version = trim(p_version),
           sms_confirm_count = sms_confirm_count + case when v_send_confirm then 1 else 0 end
     where id = inv.id;
    -- A new, explicit web opt-in replaces an earlier STOP for this number.
    delete from public.sms_opt_outs where phone = v_phone;
  else
    update public.invitations
       set sms_opt_out_at = case when sms_opt_in_at is not null then now() else sms_opt_out_at end,
           sms_opt_in_at = null
     where id = inv.id;
    if inv.sms_phone is not null then
      insert into public.sms_opt_outs (phone, source) values (inv.sms_phone, 'web')
      on conflict (phone) do nothing;
    end if;
  end if;

  return jsonb_build_object(
    'opted_in', coalesce(p_opt_in, false),
    'phone_last4', case when coalesce(p_opt_in, false) then right(v_phone, 4) else right(inv.sms_phone, 4) end,
    'send_confirmation', v_send_confirm
  );
end;
$$;

-- Twilio webhook (server, job secret): STOP / START keywords for a number.
create or replace function public.sms_record_keyword(p_secret text, p_phone text, p_action text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  n int := 0;
begin
  if not private.check_job_secret('cron', p_secret) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if p_phone is null or p_phone !~ '^\+[1-9][0-9]{7,14}$' then
    raise exception 'Bad phone number';
  end if;

  if p_action = 'stop' then
    insert into public.sms_opt_outs (phone, source) values (p_phone, 'keyword')
    on conflict (phone) do update set source = 'keyword', opted_out_at = now();
    update public.invitations set sms_opt_out_at = now()
     where sms_phone = p_phone and sms_opt_out_at is null;
    get diagnostics n = row_count;
  elsif p_action = 'start' then
    delete from public.sms_opt_outs where phone = p_phone;
    -- Resubscribes only invitations where the guest had opted in themselves.
    update public.invitations set sms_opt_out_at = null
     where sms_phone = p_phone and sms_opt_out_at is not null and sms_consent_version is not null
       and guest_erased_at is null;
    update public.invitations set sms_opt_in_at = coalesce(sms_opt_in_at, now())
     where sms_phone = p_phone and sms_consent_version is not null and guest_erased_at is null;
    get diagnostics n = row_count;
  elsif p_action <> 'help' then
    raise exception 'Unknown action';
  end if;

  return jsonb_build_object('invitations', n);
end;
$$;

-- Server (job secret): may this number be texted now? Used before every send.
create or replace function private.sms_ok(p_phone text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_phone is not null and not exists (select 1 from public.sms_opt_outs o where o.phone = p_phone)
$$;
revoke all on function private.sms_ok(text) from public;

-- ---------------------------------------------------------------------------
-- Email opt-outs (one click from any email footer)
-- ---------------------------------------------------------------------------

create table if not exists public.email_opt_outs (
  email text primary key check (email = lower(email) and char_length(email) between 3 and 320),
  source text not null default 'link' check (source in ('link', 'erase')),
  opted_out_at timestamptz not null default now()
);
alter table public.email_opt_outs enable row level security;
revoke all on table public.email_opt_outs from anon, authenticated;

-- Guest: what we hold for this invite and their message settings.
create or replace function public.get_guest_preferences(p_token text)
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
    'host_name', p.display_name,
    'title', c.title,
    'has_email', ct.email is not null,
    'email_hint', case when ct.email is not null
      then left(ct.email, 1) || '•••@' || split_part(ct.email, '@', 2) end,
    'email_opted_out', ct.email is not null and exists (select 1 from public.email_opt_outs eo where eo.email = lower(ct.email)),
    'sms_opted_in', i.sms_opt_in_at is not null and i.sms_opt_out_at is null,
    'sms_phone_last4', right(i.sms_phone, 4),
    'erased', i.guest_erased_at is not null
  )
  into result
  from public.invitations i
  join public.cards c on c.id = i.card_id
  join public.contacts ct on ct.id = i.contact_id
  left join public.profiles p on p.id = c.owner_id
  where i.token = p_token;
  return result;
end;
$$;

create or replace function public.set_email_opt_out(p_token text, p_opt_out boolean)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_email text;
  v_found boolean;
begin
  if p_token is null or length(p_token) < 16 then
    raise exception 'Invite not found';
  end if;
  select true, lower(ct.email) into v_found, v_email
  from public.invitations i join public.contacts ct on ct.id = i.contact_id
  where i.token = p_token;
  if v_found is null then
    raise exception 'Invite not found';
  end if;
  if v_email is null then
    return jsonb_build_object('email_opted_out', false);
  end if;
  if coalesce(p_opt_out, true) then
    insert into public.email_opt_outs (email, source) values (v_email, 'link') on conflict (email) do nothing;
  else
    delete from public.email_opt_outs where email = v_email;
  end if;
  return jsonb_build_object('email_opted_out', coalesce(p_opt_out, true));
end;
$$;

-- Host: which guests on this card have opted out of email (never emailed).
create or replace function public.card_email_opt_outs(p_card_id uuid)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select i.id
  from public.invitations i
  join public.cards c on c.id = i.card_id
  join public.contacts ct on ct.id = i.contact_id
  join public.email_opt_outs eo on eo.email = lower(ct.email)
  where i.card_id = p_card_id and c.owner_id = (select auth.uid())
$$;

-- Guest: erase what they gave us and stop all messages. The host's own
-- address-book entry (name, email) stays with the host.
create or replace function public.guest_erase_my_data(p_token text)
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
  select i.id, i.card_id, i.sms_phone, lower(ct.email) as email, c.ss_locked_at into inv
  from public.invitations i
  join public.contacts ct on ct.id = i.contact_id
  join public.cards c on c.id = i.card_id
  where i.token = p_token;
  if inv.id is null then
    raise exception 'Invite not found';
  end if;

  delete from public.wishlist_items where invitation_id = inv.id;
  delete from public.gift_shipping_addresses where invitation_id = inv.id;
  update public.responses set note = null where invitation_id = inv.id;
  if inv.ss_locked_at is null then
    update public.invitations set gift_opt_in = false where id = inv.id and gift_opt_in;
  end if;
  if inv.sms_phone is not null then
    insert into public.sms_opt_outs (phone, source) values (inv.sms_phone, 'erase') on conflict (phone) do nothing;
  end if;
  if inv.email is not null then
    insert into public.email_opt_outs (email, source) values (inv.email, 'erase') on conflict (email) do nothing;
  end if;
  update public.invitations
     set sms_phone = null, sms_opt_in_at = null, sms_opt_out_at = null, sms_consent_version = null,
         guest_erased_at = now()
   where id = inv.id;

  return jsonb_build_object('erased', true);
end;
$$;

-- ---------------------------------------------------------------------------
-- Account deletion (signed-in user deletes everything they own, then their login)
-- ---------------------------------------------------------------------------

create or replace function public.delete_my_account()
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_cards int;
  v_login_deleted boolean := true;
begin
  if v_uid is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;

  -- Cards first: their guests reference contacts (ON DELETE RESTRICT).
  delete from public.cards where owner_id = v_uid;
  get diagnostics v_cards = row_count;
  delete from public.contacts where owner_id = v_uid;
  delete from public.profiles where id = v_uid;

  begin
    delete from auth.users where id = v_uid;
  exception when others then
    v_login_deleted := false;
  end;

  return jsonb_build_object('cards_deleted', v_cards, 'login_deleted', v_login_deleted);
end;
$$;

-- ---------------------------------------------------------------------------
-- Host tutorial
-- ---------------------------------------------------------------------------

alter table public.profiles add column if not exists tutorial_done_at timestamptz;

-- ---------------------------------------------------------------------------
-- Cron: Secret Santa sends honor opt-outs and use only guest-consented phones;
-- party-day text reminders for guests who opted in
-- ---------------------------------------------------------------------------

alter table public.gift_sends drop constraint if exists gift_sends_kind_check;
alter table public.gift_sends add constraint gift_sends_kind_check
  check (kind in ('match', 'reminder', 'party_day', 'sms_confirm'));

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
  ),
  targets as (
    select d.card_id, d.invitation_id, d.kind, ch.channel
    from due d
    join public.invitations i on i.id = d.invitation_id
    join public.contacts ct on ct.id = i.contact_id
    cross join lateral (values ('email'), ('sms')) as ch(channel)
    where ch.channel = any (coalesce(p_channels, '{}'))
      and (d.kind <> 'party_day' or ch.channel = 'sms')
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
    'greeting', c.greeting,
    'party_date', c.party_date,
    'party_time', c.party_time,
    'timezone', c.timezone,
    'attend_mode', r.attend_mode,
    'virtual_opens_minutes', c.virtual_opens_minutes,
    'gift_budget', c.gift_budget,
    'gift_currency', c.gift_currency,
    'gift_note', c.gift_note,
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
  left join public.gift_assignments a on a.giver_invitation_id = cl.invitation_id and cl.kind in ('match', 'reminder')
  left join public.invitations rcp on rcp.id = a.recipient_invitation_id;

  return result;
end;
$$;

-- Server (job secret): log the opt-in confirmation text, honoring STOP lists.
-- Returns the send id to finish with gift_finish_send, or null if not allowed.
create or replace function public.sms_claim_confirmation(p_secret text, p_token text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  inv record;
  v_send uuid;
begin
  if not private.check_job_secret('cron', p_secret) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  select i.id, i.card_id, i.sms_phone, i.recipient_name, p.display_name as host_name, c.title into inv
  from public.invitations i
  join public.cards c on c.id = i.card_id
  left join public.profiles p on p.id = c.owner_id
  where i.token = p_token and i.sms_opt_in_at is not null and i.sms_opt_out_at is null;
  if inv.id is null or not private.sms_ok(inv.sms_phone) then
    return null;
  end if;
  insert into public.gift_sends (card_id, invitation_id, kind, channel)
  values (inv.card_id, inv.id, 'sms_confirm', 'sms')
  on conflict (invitation_id, kind, channel) do update
    set status = 'pending', attempts = public.gift_sends.attempts + 1, error = null
  returning id into v_send;
  return jsonb_build_object('send_id', v_send, 'to_phone', inv.sms_phone, 'guest_name', inv.recipient_name,
    'host_name', inv.host_name, 'title', inv.title);
end;
$$;

-- ---------------------------------------------------------------------------
-- Function privileges (explicit; Supabase grants new functions to anon by default)
-- ---------------------------------------------------------------------------

revoke all on function private.sync_gift_flags() from public;
revoke all on function private.card_created_default_type() from public;
revoke all on function private.invitation_type_guard() from public;
revoke all on function private.invite_type_delete_guard() from public;
revoke all on function private.invite_type_gift_changed() from public;

revoke all on function public.save_invite_types(uuid, jsonb) from public, anon, authenticated;
revoke all on function public.respond_to_invite(text, text, text) from public, anon, authenticated;
revoke all on function public.get_public_invite(text) from public, anon, authenticated;
revoke all on function public.get_live_access(text) from public, anon, authenticated;
revoke all on function public.set_gift_opt_in(text, boolean) from public, anon, authenticated;
revoke all on function public.save_wishlist(text, jsonb) from public, anon, authenticated;
revoke all on function public.save_gift_shipping(text, text) from public, anon, authenticated;
revoke all on function public.get_my_secret_santa(text) from public, anon, authenticated;
revoke all on function public.draw_secret_santa(uuid) from public, anon, authenticated;
revoke all on function public.set_sms_consent(text, boolean, text, text) from public, anon, authenticated;
revoke all on function public.sms_record_keyword(text, text, text) from public, anon, authenticated;
revoke all on function public.get_guest_preferences(text) from public, anon, authenticated;
revoke all on function public.set_email_opt_out(text, boolean) from public, anon, authenticated;
revoke all on function public.card_email_opt_outs(uuid) from public, anon, authenticated;
revoke all on function public.guest_erase_my_data(text) from public, anon, authenticated;
revoke all on function public.delete_my_account() from public, anon, authenticated;
revoke all on function public.gift_claim_due_sends(text, text[]) from public, anon, authenticated;
revoke all on function public.sms_claim_confirmation(text, text) from public, anon, authenticated;

grant execute on function public.save_invite_types(uuid, jsonb) to authenticated;
grant execute on function public.respond_to_invite(text, text, text) to anon, authenticated;
grant execute on function public.get_public_invite(text) to anon, authenticated;
grant execute on function public.get_live_access(text) to anon, authenticated;
grant execute on function public.set_gift_opt_in(text, boolean) to anon, authenticated;
grant execute on function public.save_wishlist(text, jsonb) to anon, authenticated;
grant execute on function public.save_gift_shipping(text, text) to anon, authenticated;
grant execute on function public.get_my_secret_santa(text) to anon, authenticated;
grant execute on function public.draw_secret_santa(uuid) to authenticated;
grant execute on function public.set_sms_consent(text, boolean, text, text) to anon, authenticated;
grant execute on function public.get_guest_preferences(text) to anon, authenticated;
grant execute on function public.set_email_opt_out(text, boolean) to anon, authenticated;
grant execute on function public.card_email_opt_outs(uuid) to authenticated;
grant execute on function public.guest_erase_my_data(text) to anon, authenticated;
grant execute on function public.delete_my_account() to authenticated;
-- anon + job secret: the cron route and Twilio webhook run without a session.
grant execute on function public.gift_claim_due_sends(text, text[]) to anon;
grant execute on function public.sms_record_keyword(text, text, text) to anon;
grant execute on function public.sms_claim_confirmation(text, text) to anon;


-- ===== migrations/006_v6.3.sql =====

-- ===========================================================================
-- YuleRSVP update 6.3: one-time, site-wide text opt-in by web-form checkbox
-- (the registered Twilio campaign).
--
--   1. The host emails the invitation (link inside).
--   2. On the invitation page the guest may tick an UNCHECKED box and enter
--      their mobile number. That opts the NUMBER in to YuleRSVP texts once,
--      for every host and card (public.sms_subscribers).
--   3. Right after opting in they get one welcome text.
--   4. Hosts can then text that number invitation links, a party-day reminder
--      and a Secret Santa notice. STOP opts the number out everywhere; START
--      resubscribes.
--
-- Run in Supabase > SQL Editor after migrations/004_v6.sql. Works whether or
-- not migrations/005_v6.2.sql was run (it replaces 005 entirely; 005 is now a
-- no-op). Safe to run more than once. Stops and changes nothing if 004 is
-- missing.
-- ===========================================================================

do $$
begin
  if to_regclass('public.sms_opt_outs') is null
     or to_regprocedure('public.sms_record_keyword(text, text, text)') is null
     or to_regprocedure('private.check_job_secret(text, text)') is null then
    raise exception 'YuleRSVP: run migrations/004_v6.sql first, then run this file again.';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Remove the v6.2 reply-YES flow (if 005 was run)
-- ---------------------------------------------------------------------------

drop function if exists public.sms_record_yes(text, text);
drop function if exists public.sms_host_claim(uuid, text, text);
drop function if exists public.sms_claim_confirmation(text, text);

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

-- "(555) 201-6666", "+1 555 201 6666", "15552016666" -> "+15552016666"; else null.
create or replace function private.us_e164(p_phone text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when length(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g')) = 10
      then '+1' || regexp_replace(p_phone, '\D', '', 'g')
    when length(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g')) = 11
         and left(regexp_replace(p_phone, '\D', '', 'g'), 1) = '1'
      then '+' || regexp_replace(p_phone, '\D', '', 'g')
  end
$$;
revoke all on function private.us_e164(text) from public;

-- ---------------------------------------------------------------------------
-- Site-wide opt-in (one row per phone) and a consent audit log.
-- Neither table is readable by hosts or guests; access is through the
-- functions below only.
-- ---------------------------------------------------------------------------

create table if not exists public.sms_subscribers (
  phone text primary key check (phone ~ '^\+1[0-9]{10}$'),
  opted_in_at timestamptz not null default now(),
  consent_version text not null,
  consent_text text not null,
  source_card_id uuid references public.cards (id) on delete set null,
  source_invitation_id uuid references public.invitations (id) on delete set null,
  ip text,
  user_agent text,
  opted_out_at timestamptz,
  welcome_sent_at timestamptz,
  welcome_count smallint not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists sms_subscribers_set_updated_at on public.sms_subscribers;
create trigger sms_subscribers_set_updated_at
before update on public.sms_subscribers
for each row execute function public.set_updated_at();

create table if not exists public.sms_consent_events (
  id uuid primary key default gen_random_uuid(),
  phone text not null,
  event text not null check (event in ('opt_in', 'opt_in_again', 'stop', 'start', 'web_opt_out')),
  consent_version text,
  card_id uuid,
  invitation_id uuid,
  ip text,
  user_agent text,
  created_at timestamptz not null default now()
);
create index if not exists sms_consent_events_phone_idx on public.sms_consent_events (phone);

alter table public.sms_subscribers enable row level security;
alter table public.sms_consent_events enable row level security;
revoke all on table public.sms_subscribers from anon, authenticated;
revoke all on table public.sms_consent_events from anon, authenticated;

-- May this number be texted? Opted in on the web, not opted out, not STOPped.
create or replace function private.sms_subscribed(p_phone text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_phone is not null
    and exists (select 1 from public.sms_subscribers s where s.phone = p_phone and s.opted_out_at is null)
    and not exists (select 1 from public.sms_opt_outs o where o.phone = p_phone)
$$;
revoke all on function private.sms_subscribed(text) from public;

-- ---------------------------------------------------------------------------
-- Text log (created by 005 if it was run; created here otherwise)
-- ---------------------------------------------------------------------------

create table if not exists public.sms_sends (
  id uuid primary key default gen_random_uuid(),
  card_id uuid not null references public.cards (id) on delete cascade,
  invitation_id uuid not null references public.invitations (id) on delete cascade,
  phone text not null check (phone ~ '^\+1[0-9]{10}$'),
  kind text not null,
  status text not null default 'pending' check (status in ('pending', 'sent', 'failed')),
  provider_id text,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- v6.2 confirmation requests are not part of this campaign.
delete from public.sms_sends where kind not in ('opt_in_welcome', 'invitation', 'reminder', 'santa');
alter table public.sms_sends drop constraint if exists sms_sends_kind_check;
alter table public.sms_sends add constraint sms_sends_kind_check
  check (kind in ('opt_in_welcome', 'invitation', 'reminder', 'santa'));

create index if not exists sms_sends_card_id_idx on public.sms_sends (card_id);
create index if not exists sms_sends_invitation_kind_idx on public.sms_sends (invitation_id, kind);

drop trigger if exists sms_sends_set_updated_at on public.sms_sends;
create trigger sms_sends_set_updated_at
before update on public.sms_sends
for each row execute function public.set_updated_at();

alter table public.sms_sends enable row level security;
revoke all on table public.sms_sends from anon, authenticated;
grant select on table public.sms_sends to authenticated;

drop policy if exists "Hosts read the text log for their cards" on public.sms_sends;
create policy "Hosts read the text log for their cards"
on public.sms_sends for select
to authenticated
using (
  exists (
    select 1 from public.cards c
    where c.id = sms_sends.card_id
      and c.owner_id = (select auth.uid())
  )
);

-- ---------------------------------------------------------------------------
-- Guard: hosts (or anyone with the public key) can't write text-consent
-- columns through the API. Only the security-definer functions below can.
-- ---------------------------------------------------------------------------

create or replace function private.invitation_sms_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated') then
    if tg_op = 'INSERT' then
      if new.sms_phone is not null or new.sms_opt_in_at is not null or new.sms_opt_out_at is not null
         or new.sms_consent_version is not null then
        raise exception 'Text settings can only be changed by the guest.' using errcode = '42501';
      end if;
    elsif new.sms_phone is distinct from old.sms_phone
       or new.sms_opt_in_at is distinct from old.sms_opt_in_at
       or new.sms_opt_out_at is distinct from old.sms_opt_out_at
       or new.sms_consent_version is distinct from old.sms_consent_version
       or new.sms_confirm_count is distinct from old.sms_confirm_count then
      raise exception 'Text settings can only be changed by the guest.' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function private.invitation_sms_guard() from public;

drop trigger if exists invitations_sms_guard on public.invitations;
create trigger invitations_sms_guard
before insert or update on public.invitations
for each row execute function private.invitation_sms_guard();

-- 005's column is no longer used.
alter table public.invitations drop column if exists sms_confirm_sent_at;

-- A guest who erases their details also leaves the text log.
create or replace function private.invitation_erased_sms_log()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.sms_sends where invitation_id = new.id;
  return new;
end;
$$;
revoke all on function private.invitation_erased_sms_log() from public;

drop trigger if exists invitations_erased_sms_log on public.invitations;
create trigger invitations_erased_sms_log
after update of guest_erased_at on public.invitations
for each row
when (new.guest_erased_at is not null and old.guest_erased_at is null)
execute function private.invitation_erased_sms_log();

comment on column public.invitations.sms_phone is
  'Mobile number the guest entered with the opt-in checkbox on this invitation (E.164).';
comment on column public.invitations.sms_opt_in_at is
  'When the guest ticked the opt-in checkbox on this invitation (v6.3). Site-wide status lives in sms_subscribers.';

-- Older opt-ins (v6.1 checkbox wording, v6.2 reply-YES) don't count under the
-- new campaign. Numbers stay so nothing the guest typed is lost.
update public.invitations
   set sms_opt_in_at = null
 where sms_opt_in_at is not null
   and coalesce(sms_consent_version, '') <> 'sms-v3-2026-12';

-- ---------------------------------------------------------------------------
-- Guest (server action with the job secret, so IP and user agent are the
-- server's view): tick the box + number. One-time and site-wide.
-- Returns send_id for the welcome text when one should go out (first opt-in,
-- or opting in again after STOP; at most 3 welcomes per number ever).
-- ---------------------------------------------------------------------------

create or replace function public.sms_opt_in(
  p_secret text, p_token text, p_phone text, p_version text, p_consent_text text,
  p_ip text default null, p_user_agent text default null, p_can_send boolean default true)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  inv record;
  sub record;
  v_active boolean;
  v_send uuid;
begin
  if not private.check_job_secret('cron', p_secret) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if p_token is null or length(p_token) < 16 then
    raise exception 'Invite not found';
  end if;
  if p_phone is null or p_phone !~ '^\+1[0-9]{10}$' then
    raise exception 'Enter a US or Canadian mobile number, like (555) 123-4567.';
  end if;
  if nullif(trim(p_version), '') is null or char_length(p_version) > 40
     or nullif(trim(p_consent_text), '') is null or char_length(p_consent_text) > 1000 then
    raise exception 'Consent wording missing';
  end if;

  select i.id, i.card_id, i.guest_erased_at into inv
  from public.invitations i where i.token = p_token
  for update;
  if inv.id is null then
    raise exception 'Invite not found';
  end if;
  if inv.guest_erased_at is not null then
    raise exception 'You erased your details for this invitation.';
  end if;

  -- Guard against someone typing many numbers into one invitation.
  if (select count(*) from public.sms_consent_events e
      where e.invitation_id = inv.id and e.event in ('opt_in', 'opt_in_again')
        and e.created_at > now() - interval '24 hours') >= 5 then
    raise exception 'Too many tries on this invitation. Please try again tomorrow.';
  end if;

  select s.phone, s.opted_out_at, s.welcome_count into sub
  from public.sms_subscribers s where s.phone = p_phone
  for update;
  v_active := private.sms_subscribed(p_phone);

  update public.invitations
     set sms_phone = p_phone, sms_opt_in_at = now(), sms_opt_out_at = null, sms_consent_version = trim(p_version)
   where id = inv.id;

  if v_active then
    insert into public.sms_consent_events (phone, event, consent_version, card_id, invitation_id, ip, user_agent)
    values (p_phone, 'opt_in_again', trim(p_version), inv.card_id, inv.id, left(p_ip, 100), left(p_user_agent, 400));
    return jsonb_build_object('opted_in', true, 'already', true, 'phone_last4', right(p_phone, 4), 'send_id', null);
  end if;

  insert into public.sms_subscribers (phone, opted_in_at, consent_version, consent_text, source_card_id, source_invitation_id, ip, user_agent)
  values (p_phone, now(), trim(p_version), p_consent_text, inv.card_id, inv.id, left(p_ip, 100), left(p_user_agent, 400))
  on conflict (phone) do update
    set opted_in_at = now(), consent_version = excluded.consent_version, consent_text = excluded.consent_text,
        source_card_id = excluded.source_card_id, source_invitation_id = excluded.source_invitation_id,
        ip = excluded.ip, user_agent = excluded.user_agent, opted_out_at = null;
  -- A fresh, explicit web opt-in replaces an earlier STOP for this number.
  delete from public.sms_opt_outs where phone = p_phone;
  update public.invitations set sms_opt_out_at = null
   where sms_phone = p_phone and sms_opt_out_at is not null and guest_erased_at is null;
  insert into public.sms_consent_events (phone, event, consent_version, card_id, invitation_id, ip, user_agent)
  values (p_phone, 'opt_in', trim(p_version), inv.card_id, inv.id, left(p_ip, 100), left(p_user_agent, 400));

  if coalesce(p_can_send, false) and coalesce(sub.welcome_count, 0) < 3 then
    update public.sms_subscribers set welcome_count = welcome_count + 1 where phone = p_phone;
    insert into public.sms_sends (card_id, invitation_id, phone, kind)
    values (inv.card_id, inv.id, p_phone, 'opt_in_welcome')
    returning id into v_send;
  end if;

  return jsonb_build_object('opted_in', true, 'already', false, 'phone_last4', right(p_phone, 4), 'send_id', v_send);
end;
$$;

-- Guest (invitation or preferences page): status of the number they gave on
-- THIS invitation only.
create or replace function public.get_invite_sms_status(p_token text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object(
    'opted_in', private.sms_subscribed(i.sms_phone),
    'phone_last4', right(i.sms_phone, 4),
    'opted_out', i.sms_phone is not null and not private.sms_subscribed(i.sms_phone)
                 and (exists (select 1 from public.sms_opt_outs o where o.phone = i.sms_phone)
                      or exists (select 1 from public.sms_subscribers s where s.phone = i.sms_phone and s.opted_out_at is not null)),
    'erased', i.guest_erased_at is not null
  )
  from public.invitations i
  where p_token is not null and length(p_token) >= 16 and i.token = p_token
$$;

-- Guest: turn texts OFF (site-wide, same as replying STOP). Turning them on is
-- only possible with the checkbox (sms_opt_in).
create or replace function public.set_sms_consent(p_token text, p_opt_in boolean, p_phone text default null, p_version text default null)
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
  select i.id, i.card_id, i.sms_phone into inv from public.invitations i where i.token = p_token;
  if inv.id is null then
    raise exception 'Invite not found';
  end if;
  if coalesce(p_opt_in, false) then
    raise exception 'To get texts, tick the box on your invitation and enter your number.';
  end if;
  if inv.sms_phone is not null then
    insert into public.sms_opt_outs (phone, source) values (inv.sms_phone, 'web')
    on conflict (phone) do nothing;
    update public.sms_subscribers set opted_out_at = now() where phone = inv.sms_phone and opted_out_at is null;
    update public.invitations set sms_opt_out_at = now() where sms_phone = inv.sms_phone and sms_opt_out_at is null;
    insert into public.sms_consent_events (phone, event, card_id, invitation_id)
    values (inv.sms_phone, 'web_opt_out', inv.card_id, inv.id);
  end if;
  return jsonb_build_object('opted_in', false, 'phone_last4', right(inv.sms_phone, 4), 'send_confirmation', false);
end;
$$;

-- ---------------------------------------------------------------------------
-- Twilio webhook (anon + job secret): STOP everywhere, START resubscribes a
-- number that had opted in, HELP records nothing. YES is not special.
-- ---------------------------------------------------------------------------

create or replace function public.sms_record_keyword(p_secret text, p_phone text, p_action text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  n int := 0;
begin
  if not private.check_job_secret('cron', p_secret) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if p_phone is null or p_phone !~ '^\+[1-9][0-9]{7,14}$' then
    raise exception 'Bad phone number';
  end if;

  if p_action = 'stop' then
    insert into public.sms_opt_outs (phone, source) values (p_phone, 'keyword')
    on conflict (phone) do update set source = 'keyword', opted_out_at = now();
    update public.sms_subscribers set opted_out_at = now() where phone = p_phone and opted_out_at is null;
    update public.invitations set sms_opt_out_at = now() where sms_phone = p_phone and sms_opt_out_at is null;
    get diagnostics n = row_count;
    insert into public.sms_consent_events (phone, event) values (p_phone, 'stop');
  elsif p_action = 'start' then
    delete from public.sms_opt_outs where phone = p_phone;
    update public.sms_subscribers set opted_out_at = null where phone = p_phone;
    update public.invitations set sms_opt_out_at = null
     where sms_phone = p_phone and sms_opt_out_at is not null and guest_erased_at is null;
    get diagnostics n = row_count;
    insert into public.sms_consent_events (phone, event) values (p_phone, 'start');
  elsif p_action <> 'help' then
    raise exception 'Unknown action';
  end if;

  return jsonb_build_object('invitations', n);
end;
$$;

-- ---------------------------------------------------------------------------
-- Host (signed in): claim a text before sending it. The number is the one the
-- guest gave on this invitation, else the host's saved contact phone; either
-- way it must be opted in site-wide and not STOPped.
--   invitation  party not over; max 3 per guest; at most once per 24 hours
--   reminder    card has a start time; party day only; once
--   santa       guest has a locked Secret Santa match; party not over; once
-- ---------------------------------------------------------------------------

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

-- Host (own card) or server with the job secret: record the result.
create or replace function public.sms_finish_send(p_send_id uuid, p_ok boolean, p_provider_id text, p_error text, p_secret text default null)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  s record;
begin
  select ss.id, ss.phone, ss.kind, c.owner_id into s
  from public.sms_sends ss join public.cards c on c.id = ss.card_id
  where ss.id = p_send_id;
  if s.id is null then
    return;
  end if;
  if not (coalesce(s.owner_id = (select auth.uid()), false)
          or (p_secret is not null and private.check_job_secret('cron', p_secret))) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;

  update public.sms_sends
     set status = case when coalesce(p_ok, false) then 'sent' else 'failed' end,
         provider_id = left(p_provider_id, 64),
         error = left(p_error, 300)
   where id = s.id and status = 'pending';

  if coalesce(p_ok, false) and s.kind = 'opt_in_welcome' then
    update public.sms_subscribers set welcome_sent_at = now() where phone = s.phone;
  end if;
end;
$$;

-- Host: text status for each guest on their card. Only for phones on their
-- own guests; never who opted in elsewhere or when.
create or replace function public.card_sms_overview(p_card_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  result jsonb;
begin
  if not exists (select 1 from public.cards c where c.id = p_card_id and c.owner_id = (select auth.uid())) then
    return '[]'::jsonb;
  end if;
  select coalesce(jsonb_agg(jsonb_build_object(
    'invitation_id', x.id,
    'phone', x.phone,
    'phone_source', x.source,
    'status', case
      when x.erased then 'erased'
      when x.phone is null then 'not_opted_in'
      when private.sms_subscribed(x.phone) then 'opted_in'
      when exists (select 1 from public.sms_opt_outs o where o.phone = x.phone)
        or exists (select 1 from public.sms_subscribers s where s.phone = x.phone and s.opted_out_at is not null)
        then 'unsubscribed'
      else 'not_opted_in' end,
    'invitation_count', (select count(*) from public.sms_sends s where s.invitation_id = x.id and s.kind = 'invitation' and s.status in ('sent', 'pending')),
    'last_invitation_at', (select max(s.created_at) from public.sms_sends s where s.invitation_id = x.id and s.kind = 'invitation' and s.status in ('sent', 'pending')),
    'reminder_sent_at', (select max(s.created_at) from public.sms_sends s where s.invitation_id = x.id and s.kind = 'reminder' and s.status = 'sent'),
    'santa_sent_at', (select max(s.created_at) from public.sms_sends s where s.invitation_id = x.id and s.kind = 'santa' and s.status = 'sent'),
    'has_match', x.ss_locked_at is not null and exists (select 1 from public.gift_assignments a where a.giver_invitation_id = x.id),
    'last_error', (select s.error from public.sms_sends s where s.invitation_id = x.id and s.kind <> 'opt_in_welcome' order by s.created_at desc limit 1)
  )), '[]'::jsonb)
  into result
  from (
    select i.id, i.guest_erased_at is not null as erased, c.ss_locked_at,
           case when i.guest_erased_at is not null then null
                else coalesce(i.sms_phone, private.us_e164(ct.phone)) end as phone,
           case when i.sms_phone is not null then 'guest'
                when private.us_e164(ct.phone) is not null then 'contacts' end as source
    from public.invitations i
    join public.cards c on c.id = i.card_id
    join public.contacts ct on ct.id = i.contact_id
    where i.card_id = p_card_id
  ) x;
  return result;
end;
$$;

-- ---------------------------------------------------------------------------
-- Function privileges
-- ---------------------------------------------------------------------------

revoke all on function public.sms_opt_in(text, text, text, text, text, text, text, boolean) from public, anon, authenticated;
revoke all on function public.get_invite_sms_status(text) from public, anon, authenticated;
revoke all on function public.set_sms_consent(text, boolean, text, text) from public, anon, authenticated;
revoke all on function public.sms_record_keyword(text, text, text) from public, anon, authenticated;
revoke all on function public.sms_host_claim(uuid, text) from public, anon, authenticated;
revoke all on function public.sms_finish_send(uuid, boolean, text, text, text) from public, anon, authenticated;
revoke all on function public.card_sms_overview(uuid) from public, anon, authenticated;

grant execute on function public.get_invite_sms_status(text) to anon, authenticated;
grant execute on function public.set_sms_consent(text, boolean, text, text) to anon, authenticated;
grant execute on function public.sms_host_claim(uuid, text) to authenticated;
grant execute on function public.card_sms_overview(uuid) to authenticated;
-- anon + job secret (server action for the checkbox, Twilio webhook).
grant execute on function public.sms_opt_in(text, text, text, text, text, text, text, boolean) to anon;
grant execute on function public.sms_record_keyword(text, text, text) to anon;
grant execute on function public.sms_finish_send(uuid, boolean, text, text, text) to anon, authenticated;

-- ===== migrations/007_v6.4.sql =====
-- ===========================================================================
-- YuleRSVP update 6.4: one shareable invite link per card.
--
--   https://www.yulersvp.com/i/<code>  ->  guest confirms a phone or email
--   -> matched against THIS card's existing guest list -> their own
--   /invite/<token> page. No match -> "Ask <host> to add me" request the host
--   approves (adds a normal contact + invitation) or dismisses.
--
-- Run in Supabase > SQL Editor after migrations/006_v6.3.sql. Safe to run more
-- than once. Stops and changes nothing if 006 is missing.
-- ===========================================================================

do $$
begin
  if to_regclass('public.sms_subscribers') is null
     or to_regprocedure('private.us_e164(text)') is null then
    raise exception 'YuleRSVP: run migrations/006_v6.3.sql first, then run this file again.';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------

-- 10 random characters from an unambiguous alphabet (no 0/O/1/l/I): ~57 bits.
create or replace function private.generate_share_code()
returns text
language plpgsql
volatile
set search_path = ''
as $$
declare
  alphabet constant text := '23456789abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ';
  bytes bytea := extensions.gen_random_bytes(10);
  out text := '';
  k int;
begin
  for k in 0..9 loop
    out := out || substr(alphabet, (get_byte(bytes, k) % length(alphabet)) + 1, 1);
  end loop;
  return out;
end;
$$;
revoke all on function private.generate_share_code() from public;

-- Email for matching: trim + lowercase; Gmail ignores dots and +tags.
create or replace function private.norm_email(p text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p is null or position('@' in p) = 0 then null
    when split_part(lower(trim(p)), '@', 2) in ('gmail.com', 'googlemail.com') then
      replace(split_part(split_part(lower(trim(p)), '@', 1), '+', 1), '.', '') || '@gmail.com'
    else lower(trim(p))
  end
$$;
revoke all on function private.norm_email(text) from public;

-- Phone for matching: US/Canada -> +1XXXXXXXXXX; "+<digits>" kept as E.164.
create or replace function private.norm_phone(p text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p is null then null
    when private.us_e164(p) is not null then private.us_e164(p)
    when left(trim(p), 1) = '+' and length(regexp_replace(p, '\D', '', 'g')) between 8 and 15
      then '+' || regexp_replace(p, '\D', '', 'g')
  end
$$;
revoke all on function private.norm_phone(text) from public;

-- "Daniel Lamontagne" -> "Daniel L."; "Daniel" -> "Daniel"; email-looking -> null.
create or replace function private.share_host_name(p_display text, p_username text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  n text := regexp_replace(coalesce(nullif(trim(p_display), ''), nullif(trim(p_username), ''), ''), '\s+', ' ', 'g');
  w text[];
begin
  if n = '' or position('@' in n) > 0 or n ~* '^https?:' then
    return null;
  end if;
  n := regexp_replace(n, '[<>"\\]', '', 'g');
  w := regexp_split_to_array(n, ' ');
  if array_length(w, 1) = 1 then
    return left(w[1], 30);
  end if;
  return left(w[1], 30) || ' ' || upper(left(w[array_length(w, 1)], 1)) || '.';
end;
$$;
revoke all on function private.share_host_name(text, text) from public;

-- ---------------------------------------------------------------------------
-- Cards: one share code each, on by default
-- ---------------------------------------------------------------------------

alter table public.cards
  add column if not exists share_code text,
  add column if not exists share_enabled boolean not null default true;

update public.cards set share_code = private.generate_share_code() where share_code is null;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'cards_share_code_format') then
    alter table public.cards add constraint cards_share_code_format
      check (share_code ~ '^[A-Za-z0-9]{8,16}$');
  end if;
end;
$$;
create unique index if not exists cards_share_code_unique on public.cards (share_code);

-- security definer: hosts (role authenticated) insert cards but have no access to schema private.
create or replace function private.card_share_code_default()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.share_code is null then
    new.share_code := private.generate_share_code();
  end if;
  return new;
end;
$$;
revoke all on function private.card_share_code_default() from public;

drop trigger if exists cards_share_code_default on public.cards;
create trigger cards_share_code_default
before insert on public.cards
for each row execute function private.card_share_code_default();

alter table public.cards alter column share_code set not null;

-- Hosts change the code only through share_rotate_code (random), never by hand.
create or replace function private.card_share_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user in ('anon', 'authenticated') and new.share_code is distinct from old.share_code then
    raise exception 'Use "New link" to change the invite link.' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function private.card_share_guard() from public;

drop trigger if exists cards_share_guard on public.cards;
create trigger cards_share_guard
before update of share_code on public.cards
for each row execute function private.card_share_guard();

-- ---------------------------------------------------------------------------
-- Activity from the shared link (hosts read their own), add-me requests,
-- and a private attempt log for rate limits (nobody reads it via the API).
-- ---------------------------------------------------------------------------

create table if not exists public.share_link_events (
  id uuid primary key default gen_random_uuid(),
  card_id uuid not null references public.cards (id) on delete cascade,
  invitation_id uuid references public.invitations (id) on delete cascade,
  kind text not null check (kind in ('open', 'match', 'rsvp', 'request')),
  created_at timestamptz not null default now()
);
create index if not exists share_link_events_card_idx on public.share_link_events (card_id, created_at desc);

create table if not exists public.share_requests (
  id uuid primary key default gen_random_uuid(),
  card_id uuid not null references public.cards (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 80),
  email text check (email is null or char_length(email) <= 320),
  phone text check (phone is null or phone ~ '^\+[1-9][0-9]{7,14}$'),
  status text not null default 'pending' check (status in ('pending', 'approved', 'dismissed')),
  invitation_id uuid references public.invitations (id) on delete set null,
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  check (email is not null or phone is not null)
);
create index if not exists share_requests_card_idx on public.share_requests (card_id, created_at desc);

create table if not exists private.share_attempts (
  id bigint generated always as identity primary key,
  card_id uuid not null,
  ip_hash text not null,
  kind text not null,
  created_at timestamptz not null default now()
);
create index if not exists share_attempts_lookup_idx on private.share_attempts (card_id, kind, created_at);

alter table public.share_link_events enable row level security;
alter table public.share_requests enable row level security;
revoke all on table public.share_link_events from anon, authenticated;
revoke all on table public.share_requests from anon, authenticated;
grant select on table public.share_link_events to authenticated;
grant select on table public.share_requests to authenticated;

drop policy if exists "Hosts read their cards' link activity" on public.share_link_events;
create policy "Hosts read their cards' link activity"
on public.share_link_events for select to authenticated
using (exists (select 1 from public.cards c where c.id = share_link_events.card_id and c.owner_id = (select auth.uid())));

drop policy if exists "Hosts read their cards' add-me requests" on public.share_requests;
create policy "Hosts read their cards' add-me requests"
on public.share_requests for select to authenticated
using (exists (select 1 from public.cards c where c.id = share_requests.card_id and c.owner_id = (select auth.uid())));

-- Counts attempts in a window and records this one. True = over the limit.
create or replace function private.share_limited(p_card uuid, p_ip text, p_kind text, p_ip_max int, p_card_max int, p_window interval)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  n_ip int;
  n_card int;
begin
  delete from private.share_attempts where created_at < now() - interval '1 day';
  select count(*) filter (where ip_hash = p_ip), count(*) into n_ip, n_card
  from private.share_attempts
  where card_id = p_card and kind = p_kind and created_at > now() - p_window;
  if n_ip >= p_ip_max or n_card >= p_card_max then
    return true;
  end if;
  insert into private.share_attempts (card_id, ip_hash, kind) values (p_card, p_ip, p_kind);
  return false;
end;
$$;
revoke all on function private.share_limited(uuid, text, text, int, int, interval) from public;

-- ---------------------------------------------------------------------------
-- Public: link preview (no guest data). Used by the page and the OG image.
-- ---------------------------------------------------------------------------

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
      'timezone', c.timezone)
    else jsonb_build_object('enabled', false) end
  from public.cards c
  left join public.profiles p on p.id = c.owner_id
  where p_code ~ '^[A-Za-z0-9]{8,16}$' and c.share_code = p_code
$$;

-- ---------------------------------------------------------------------------
-- Server (job secret; the app passes a keyed hash of the visitor's IP):
-- confirm, ask to be added, log an open / RSVP.
-- ---------------------------------------------------------------------------

-- Returns {status: 'match', tokens:[{token,name}]} | {status:'no_match'} |
-- {status:'limited'} | {status:'off'} | {status:'invalid'}.
create or replace function public.share_confirm(p_secret text, p_code text, p_ip_hash text, p_value text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_card uuid;
  v_on boolean;
  v_email text;
  v_phone text;
  v_matches jsonb;
  v_first uuid;
begin
  if not private.check_job_secret('cron', p_secret) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if p_code is null or p_code !~ '^[A-Za-z0-9]{8,16}$' or nullif(p_ip_hash, '') is null then
    return jsonb_build_object('status', 'off');
  end if;
  select c.id, c.share_enabled into v_card, v_on from public.cards c where c.share_code = p_code;
  if v_card is null or not v_on then
    return jsonb_build_object('status', 'off');
  end if;

  if position('@' in coalesce(p_value, '')) > 0 then
    if trim(p_value) !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(p_value) > 320 then
      return jsonb_build_object('status', 'invalid');
    end if;
    v_email := private.norm_email(p_value);
  else
    v_phone := private.norm_phone(p_value);
    if v_phone is null then
      return jsonb_build_object('status', 'invalid');
    end if;
  end if;

  -- 10 tries per visitor and 60 per link, per 15 minutes (valid formats only).
  if private.share_limited(v_card, p_ip_hash, 'confirm', 10, 60, interval '15 minutes') then
    return jsonb_build_object('status', 'limited');
  end if;

  select jsonb_agg(jsonb_build_object('token', m.token, 'name', m.recipient_name, 'id', m.id) order by m.created_at), (array_agg(m.id order by m.created_at))[1]
    into v_matches, v_first
  from (
    select i.id, i.token, i.recipient_name, i.created_at
    from public.invitations i
    join public.contacts ct on ct.id = i.contact_id
    where i.card_id = v_card
      and i.guest_erased_at is null
      and ((v_email is not null and private.norm_email(ct.email) = v_email)
        or (v_phone is not null and (private.norm_phone(ct.phone) = v_phone or i.sms_phone = v_phone)))
    order by i.created_at
    limit 4
  ) m;

  if v_matches is null then
    return jsonb_build_object('status', 'no_match');
  end if;
  insert into public.share_link_events (card_id, invitation_id, kind)
  select v_card, (e->>'id')::uuid, 'match' from jsonb_array_elements(v_matches) e;
  return jsonb_build_object('status', 'match',
    'tokens', (select jsonb_agg(e - 'id') from jsonb_array_elements(v_matches) e));
end;
$$;

-- "Ask <host> to add me". 5 per visitor per link per hour, 30 per link per
-- hour; a repeat for the same email/phone while pending is folded in.
create or replace function public.share_request_add(p_secret text, p_code text, p_ip_hash text, p_name text, p_value text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_card uuid;
  v_on boolean;
  v_email text;
  v_phone text;
  -- Drop anything tag-like, then stray angle brackets and control characters.
  v_name text := trim(regexp_replace(regexp_replace(regexp_replace(coalesce(p_name, ''), '<[^>]*>', '', 'g'), '[\u0000-\u001f<>]', '', 'g'), '\s+', ' ', 'g'));
begin
  if not private.check_job_secret('cron', p_secret) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  select c.id, c.share_enabled into v_card, v_on from public.cards c
  where p_code ~ '^[A-Za-z0-9]{8,16}$' and c.share_code = p_code;
  if v_card is null or not v_on then
    return jsonb_build_object('status', 'off');
  end if;
  if char_length(v_name) < 1 or char_length(v_name) > 80 then
    return jsonb_build_object('status', 'invalid_name');
  end if;
  if position('@' in coalesce(p_value, '')) > 0 then
    if trim(p_value) !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(p_value) > 320 then
      return jsonb_build_object('status', 'invalid');
    end if;
    v_email := lower(trim(p_value));
  else
    v_phone := private.norm_phone(p_value);
    if v_phone is null then
      return jsonb_build_object('status', 'invalid');
    end if;
  end if;

  if exists (select 1 from public.share_requests r
             where r.card_id = v_card and r.status = 'pending'
               and ((v_email is not null and private.norm_email(r.email) = private.norm_email(v_email))
                 or (v_phone is not null and r.phone = v_phone))) then
    return jsonb_build_object('status', 'sent');
  end if;
  if private.share_limited(v_card, p_ip_hash, 'request', 5, 30, interval '1 hour') then
    return jsonb_build_object('status', 'limited');
  end if;

  insert into public.share_requests (card_id, name, email, phone) values (v_card, v_name, v_email, v_phone);
  insert into public.share_link_events (card_id, kind) values (v_card, 'request');
  return jsonb_build_object('status', 'sent');
end;
$$;

-- Opens (one per visitor per link per hour) and RSVPs that came via the link.
create or replace function public.share_log(p_secret text, p_kind text, p_code text, p_token text, p_ip_hash text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_card uuid;
  v_inv uuid;
begin
  if not private.check_job_secret('cron', p_secret) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if p_kind = 'open' then
    select c.id into v_card from public.cards c
    where p_code ~ '^[A-Za-z0-9]{8,16}$' and c.share_code = p_code and c.share_enabled;
    if v_card is null or nullif(p_ip_hash, '') is null then
      return;
    end if;
    if exists (select 1 from private.share_attempts a where a.card_id = v_card and a.kind = 'open'
               and a.ip_hash = p_ip_hash and a.created_at > now() - interval '1 hour') then
      return;
    end if;
    insert into private.share_attempts (card_id, ip_hash, kind) values (v_card, p_ip_hash, 'open');
    insert into public.share_link_events (card_id, kind) values (v_card, 'open');
  elsif p_kind = 'rsvp' then
    select i.id, i.card_id into v_inv, v_card from public.invitations i
    where p_token is not null and length(p_token) >= 16 and i.token = p_token;
    if v_inv is null then
      return;
    end if;
    insert into public.share_link_events (card_id, invitation_id, kind) values (v_card, v_inv, 'rsvp');
  end if;
end;
$$;

-- ---------------------------------------------------------------------------
-- Host (signed in): new code, on/off, approve or dismiss a request.
-- ---------------------------------------------------------------------------

create or replace function public.share_rotate_code(p_card_id uuid)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_code text;
begin
  loop
    v_code := private.generate_share_code();
    exit when not exists (select 1 from public.cards where share_code = v_code);
  end loop;
  update public.cards set share_code = v_code, share_enabled = true
   where id = p_card_id and owner_id = (select auth.uid());
  if not found then
    raise exception 'Card not found';
  end if;
  return v_code;
end;
$$;

create or replace function public.share_set_enabled(p_card_id uuid, p_enabled boolean)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  update public.cards set share_enabled = coalesce(p_enabled, false)
   where id = p_card_id and owner_id = (select auth.uid());
  if not found then
    raise exception 'Card not found';
  end if;
  return coalesce(p_enabled, false);
end;
$$;

-- Approve: reuse a contact with the same email or phone, else create one;
-- then add them to the card like any other guest. Never touches text opt-in.
create or replace function public.share_resolve_request(p_request_id uuid, p_approve boolean)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  r record;
  v_contact uuid;
  v_inv uuid;
begin
  select q.*, c.owner_id into r
  from public.share_requests q join public.cards c on c.id = q.card_id
  where q.id = p_request_id
  for update of q;
  if r.id is null or r.owner_id is distinct from v_uid then
    raise exception 'Request not found';
  end if;
  if r.status <> 'pending' then
    return jsonb_build_object('status', r.status, 'invitation_id', r.invitation_id);
  end if;

  if not coalesce(p_approve, false) then
    update public.share_requests set status = 'dismissed', resolved_at = now() where id = r.id;
    return jsonb_build_object('status', 'dismissed');
  end if;

  select ct.id into v_contact from public.contacts ct
  where ct.owner_id = v_uid
    and ((r.email is not null and private.norm_email(ct.email) = private.norm_email(r.email))
      or (r.phone is not null and private.norm_phone(ct.phone) = r.phone))
  order by (r.email is not null and lower(ct.email) = lower(r.email)) desc, ct.created_at
  limit 1;

  if v_contact is null then
    insert into public.contacts (owner_id, name, email, phone)
    values (v_uid, trim(r.name), r.email, r.phone)
    returning id into v_contact;
  else
    update public.contacts
       set email = coalesce(email, r.email), phone = coalesce(phone, r.phone)
     where id = v_contact
       and not (email is null and r.email is not null and exists (
         select 1 from public.contacts o where o.owner_id = v_uid and lower(o.email) = lower(r.email) and o.id <> v_contact));
  end if;

  insert into public.invitations (card_id, contact_id, recipient_name)
  values (r.card_id, v_contact, trim(r.name))
  on conflict (card_id, contact_id) do nothing
  returning id into v_inv;
  if v_inv is null then
    select i.id into v_inv from public.invitations i where i.card_id = r.card_id and i.contact_id = v_contact;
  end if;

  update public.share_requests set status = 'approved', resolved_at = now(), invitation_id = v_inv where id = r.id;
  return jsonb_build_object('status', 'approved', 'invitation_id', v_inv, 'contact_id', v_contact);
end;
$$;

-- ---------------------------------------------------------------------------
-- Function privileges
-- ---------------------------------------------------------------------------

revoke all on function public.get_share_preview(text) from public, anon, authenticated;
revoke all on function public.share_confirm(text, text, text, text) from public, anon, authenticated;
revoke all on function public.share_request_add(text, text, text, text, text) from public, anon, authenticated;
revoke all on function public.share_log(text, text, text, text, text) from public, anon, authenticated;
revoke all on function public.share_rotate_code(uuid) from public, anon, authenticated;
revoke all on function public.share_set_enabled(uuid, boolean) from public, anon, authenticated;
revoke all on function public.share_resolve_request(uuid, boolean) from public, anon, authenticated;

grant execute on function public.get_share_preview(text) to anon, authenticated;
-- anon + job secret (server actions only).
grant execute on function public.share_confirm(text, text, text, text) to anon, authenticated;
grant execute on function public.share_request_add(text, text, text, text, text) to anon, authenticated;
grant execute on function public.share_log(text, text, text, text, text) to anon, authenticated;
grant execute on function public.share_rotate_code(uuid) to authenticated;
grant execute on function public.share_set_enabled(uuid, boolean) to authenticated;
grant execute on function public.share_resolve_request(uuid, boolean) to authenticated;

-- ===== migrations/008_v6.5.sql =====
-- YuleRSVP v6.5
--   1. Real host names: first + last name on profiles. Usernames and email
--      addresses are never used as a person's name (a v4 default had copied the
--      email's first part into display_name).
--   2. "Shared during the party": recipes, notes, links, photos and PDFs (slides) shared in the
--      live room, saved to the card.
-- Requires migrations/007_v6.4.sql. Safe to run more than once.

do $$
begin
  if to_regclass('public.share_requests') is null
     or to_regprocedure('private.share_host_name(text, text)') is null then
    raise exception 'YuleRSVP: run migrations/007_v6.4.sql first, then run this file again.';
  end if;
end;
$$;

-- ===========================================================================
-- 1. Host names
-- ===========================================================================

alter table public.profiles
  add column if not exists first_name text,
  add column if not exists last_name text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_first_name_check') then
    alter table public.profiles add constraint profiles_first_name_check
      check (first_name is null or (char_length(first_name) between 1 and 40 and first_name !~ '[@<>]')) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'profiles_last_name_check') then
    alter table public.profiles add constraint profiles_last_name_check
      check (last_name is null or (char_length(last_name) between 1 and 40 and last_name !~ '[@<>]')) not valid;
  end if;
end;
$$;

-- Tidy one name part: no control characters, brackets, quotes or @; single spaces.
create or replace function private.clean_name_part(p text)
returns text
language sql
immutable
set search_path = ''
as $$
  select nullif(left(trim(regexp_replace(regexp_replace(coalesce(p, ''), '[\u0000-\u001f<>"\\@]', '', 'g'), '\s+', ' ', 'g')), 40), '');
$$;

-- True when a "name" is really a handle: an email or its first part, a
-- username, a URL, or anything with digits, underscores or dots between letters.
create or replace function private.name_is_handle(p_name text, p_email text, p_username text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select
    coalesce(trim(p_name), '') = ''
    or position('@' in p_name) > 0
    or p_name ~* '^(https?:|www\.)'
    or p_name ~ '[0-9_]'
    or p_name ~ '[A-Za-z]\.[A-Za-z]'
    or p_name !~ '[[:alpha:]]'
    -- exact (case-sensitive) copies of the email's first part or the username: what the
    -- v4 default wrote. A capitalized "Daniel" with daniel@… was typed by a person.
    or trim(p_name) = split_part(coalesce(p_email, ''), '@', 1)
    or replace(trim(p_name), ' ', '') = split_part(coalesce(p_email, ''), '@', 1)
    or trim(p_name) = coalesce(p_username, '');
$$;

revoke all on function private.clean_name_part(text) from public;
revoke all on function private.name_is_handle(text, text, text) from public;

-- Keep first_name / last_name / display_name in step:
--   * setting first/last rebuilds display_name ("Daniel Lamontagne");
--   * setting display_name directly (older app code) splits it into first/last;
--   * a handle-like display name is dropped (null), so guests see neutral wording.
create or replace function private.profile_names()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text;
  v_display text;
  v_names_changed boolean;
  v_display_changed boolean;
begin
  select u.email into v_email from auth.users u where u.id = new.id;
  new.first_name := private.clean_name_part(new.first_name);
  new.last_name := private.clean_name_part(new.last_name);
  -- Typed first names are trusted unless they look like a handle (digits, _, @, dots).
  if new.first_name is not null and private.name_is_handle(new.first_name, null, null) then
    new.first_name := null;
  end if;
  if new.last_name is not null and new.last_name ~ '[0-9_]' then
    new.last_name := null;
  end if;

  v_names_changed := (tg_op = 'INSERT' and new.first_name is not null)
    or (tg_op = 'UPDATE' and (new.first_name is distinct from old.first_name or new.last_name is distinct from old.last_name));

  if v_names_changed then
    if new.first_name is not null then
      new.display_name := left(concat_ws(' ', new.first_name, new.last_name), 80);
    else
      new.display_name := null;
      new.last_name := null;
    end if;
  else
    v_display := trim(regexp_replace(coalesce(new.display_name, ''), '\s+', ' ', 'g'));
    v_display_changed := tg_op = 'INSERT' or new.display_name is distinct from old.display_name;
    if v_display = '' or private.name_is_handle(v_display, v_email, new.username) then
      new.display_name := null;
      if v_display_changed then
        new.first_name := null;
        new.last_name := null;
      end if;
    else
      new.display_name := left(v_display, 80);
      if new.first_name is null or v_display_changed then
        new.first_name := private.clean_name_part(split_part(v_display, ' ', 1));
        new.last_name := private.clean_name_part(nullif(substr(v_display, length(split_part(v_display, ' ', 1)) + 2), ''));
      end if;
    end if;
  end if;
  return new;
end;
$$;
revoke all on function private.profile_names() from public;

drop trigger if exists profiles_names on public.profiles;
create trigger profiles_names
before insert or update of first_name, last_name, display_name, username on public.profiles
for each row execute function private.profile_names();

-- New accounts: first/last name from the sign-up form. No email fallback.
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_first text := private.clean_name_part(m ->> 'first_name');
  v_last text := private.clean_name_part(m ->> 'last_name');
  v_name text := nullif(trim(coalesce(m ->> 'display_name', m ->> 'full_name', m ->> 'name', '')), '');
  v_username text := lower(nullif(trim(m ->> 'username'), ''));
begin
  if v_username is not null and (
       v_username !~ '^[a-z0-9][a-z0-9_]{1,18}[a-z0-9]$'
       or private.is_reserved_username(v_username)
       or exists (select 1 from public.profiles p where p.username = v_username)
     ) then
    v_username := null;
  end if;

  begin
    insert into public.profiles (id, display_name, username, first_name, last_name)
    values (new.id, left(v_name, 80), v_username, v_first, v_last)
    on conflict (id) do nothing;
  exception when others then
    insert into public.profiles (id, display_name, first_name, last_name)
    values (new.id, left(v_name, 80), v_first, v_last)
    on conflict (id) do nothing;
  end;
  return new;
end;
$$;

-- Backfill: names from sign-up data where we have them; otherwise keep a real
-- display name and split it; handles (like "lamontagne1982") become null so the
-- app asks the host for their name.
update public.profiles p
set first_name = private.clean_name_part(u.raw_user_meta_data ->> 'first_name'),
    last_name = private.clean_name_part(u.raw_user_meta_data ->> 'last_name')
from auth.users u
where u.id = p.id
  and p.first_name is null
  and private.clean_name_part(u.raw_user_meta_data ->> 'first_name') is not null;

update public.profiles p
set display_name = p.display_name
where p.first_name is null;

-- Short public form for previews: "Daniel L.", or just "Daniel". Never a handle
-- (display_name is kept clean by the trigger above), so the username is ignored.
create or replace function private.share_host_name(p_display text, p_username text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  n text := trim(regexp_replace(regexp_replace(coalesce(p_display, ''), '[<>"\\]', '', 'g'), '\s+', ' ', 'g'));
  parts text[];
begin
  if n = '' or n ~ '@' or n ~* '^(https?:|www\.)' or n ~ '[0-9_]' then
    return null;
  end if;
  parts := regexp_split_to_array(n, ' ');
  if array_length(parts, 1) = 1 then
    return left(parts[1], 30);
  end if;
  return left(parts[1], 30) || ' ' || upper(left(parts[array_length(parts, 1)], 1)) || '.';
end;
$$;
revoke all on function private.share_host_name(text, text) from public;

-- Guest names typed into "Ask to be added" must be names, not email addresses.
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'share_requests_name_not_email') then
    alter table public.share_requests add constraint share_requests_name_not_email
      check (position('@' in name) = 0) not valid;
  end if;
end;
$$;

-- Contacts: a guest's name can't be an email address (hosts sometimes paste one).
create or replace function private.contact_name_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if position('@' in coalesce(new.name, '')) > 0 then
    raise exception 'Use the person''s name here. Their email goes in the Email field.';
  end if;
  return new;
end;
$$;
revoke all on function private.contact_name_guard() from public;
drop trigger if exists contacts_name_guard on public.contacts;
create trigger contacts_name_guard
before insert or update of name on public.contacts
for each row execute function private.contact_name_guard();

-- ===========================================================================
-- 2. Shared during the party
-- ===========================================================================

create table if not exists public.shared_items (
  id uuid primary key default gen_random_uuid(),
  card_id uuid not null references public.cards (id) on delete cascade,
  -- null when the host shared it
  invitation_id uuid references public.invitations (id) on delete set null,
  shared_by text not null check (char_length(shared_by) between 1 and 80),
  kind text not null check (kind in ('recipe', 'note', 'link', 'photo', 'pdf')),
  title text check (title is null or char_length(title) <= 120),
  ingredients text check (ingredients is null or char_length(ingredients) <= 4000),
  steps text check (steps is null or char_length(steps) <= 6000),
  body text check (body is null or char_length(body) <= 6000),
  url text check (url is null or (char_length(url) <= 500 and url ~* '^https?://[^\s<>"]+$')),
  photo_path text check (photo_path is null or photo_path ~ '^[0-9a-f-]{36}/[A-Za-z0-9]{32}\.(jpg|png|webp|pdf)$'),
  removed_at timestamptz,
  created_at timestamptz not null default now(),
  check (coalesce(title, ingredients, steps, body, url, photo_path) is not null),
  -- a PDF item always has its .pdf file; other kinds never carry a PDF
  check ((kind = 'pdf') = (photo_path is not null and photo_path like '%.pdf'))
);
create index if not exists shared_items_card_idx on public.shared_items (card_id, created_at);

create table if not exists private.shared_photo_tickets (
  path text primary key,
  card_id uuid not null references public.cards (id) on delete cascade,
  invitation_id uuid references public.invitations (id) on delete cascade,
  expires_at timestamptz not null default now() + interval '10 minutes'
);

alter table public.shared_items enable row level security;
revoke all on table public.shared_items from anon, authenticated;
grant select on table public.shared_items to authenticated;
drop policy if exists "Hosts read what was shared on their cards" on public.shared_items;
create policy "Hosts read what was shared on their cards"
on public.shared_items for select to authenticated
using (exists (select 1 from public.cards c where c.id = shared_items.card_id and c.owner_id = (select auth.uid())));

-- Tidy free text: no control characters (except newlines/tabs), no tags.
create or replace function private.clean_shared_text(p text, p_max int)
returns text
language sql
immutable
set search_path = ''
as $$
  select nullif(left(trim(regexp_replace(regexp_replace(coalesce(p, ''), '<[^>]*>', '', 'g'), '[\u0000-\u0008\u000b\u000c\u000e-\u001f<>]', '', 'g')), p_max), '');
$$;
revoke all on function private.clean_shared_text(text, int) from public;

-- Which guest is this token, and may they use the shared panel?
-- (Same rule as the video room: an invited, not-erased guest whose invite
-- includes the virtual gathering.)
create or replace function private.shared_guest(p_token text)
returns table (invitation_id uuid, card_id uuid, name text, can_share boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select i.id, i.card_id, i.recipient_name,
         (i.guest_erased_at is null and g.virtual and c.live_room_enabled)
  from public.invitations i
  join public.cards c on c.id = i.card_id
  cross join lateral private.guest_caps(i.id) g
  where p_token is not null and length(p_token) >= 16 and i.token = p_token and i.guest_erased_at is null;
$$;
revoke all on function private.shared_guest(text) from public;

create or replace function private.shared_items_json(p_card_id uuid, p_invitation_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', s.id, 'kind', s.kind, 'shared_by', s.shared_by, 'by_host', s.invitation_id is null,
    'mine', p_invitation_id is not null and s.invitation_id = p_invitation_id,
    'title', s.title, 'ingredients', s.ingredients, 'steps', s.steps, 'body', s.body, 'url', s.url,
    'has_photo', s.photo_path is not null, 'created_at', s.created_at
  ) order by s.created_at), '[]'::jsonb)
  from public.shared_items s
  where s.card_id = p_card_id and s.removed_at is null;
$$;
revoke all on function private.shared_items_json(uuid, uuid) from public;

-- Guest: list (invite page "Shared during the party", and the live room).
-- Any guest on the card may read; nothing else about other guests is returned
-- beyond the name each sharer chose to show in the room.
create or replace function public.shared_items_for_guest(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  g record;
begin
  select * into g from private.shared_guest(p_token);
  if g.invitation_id is null then
    return null;
  end if;
  return private.shared_items_json(g.card_id, g.invitation_id);
end;
$$;

-- Host: list.
create or replace function public.shared_items_for_host(p_card_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.cards c where c.id = p_card_id and c.owner_id = auth.uid()) then
    raise exception 'Card not found';
  end if;
  return private.shared_items_json(p_card_id, null);
end;
$$;

-- One-time upload path for a photo (10 minutes). The storage policy below only
-- accepts uploads to a path issued here.
create or replace function private.shared_new_ticket(p_card_id uuid, p_invitation_id uuid, p_ext text)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_path text;
begin
  if p_ext not in ('jpg', 'png', 'webp', 'pdf') then
    raise exception 'Share a JPEG, PNG or WebP photo, or a PDF.';
  end if;
  delete from private.shared_photo_tickets where expires_at < now();
  if (select count(*) from private.shared_photo_tickets t where t.card_id = p_card_id) >= 20 then
    raise exception 'Too many uploads at once. Please try again in a few minutes.';
  end if;
  v_path := p_card_id::text || '/' || substr(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 1, 32) || '.' || p_ext;
  insert into private.shared_photo_tickets (path, card_id, invitation_id) values (v_path, p_card_id, p_invitation_id);
  return v_path;
end;
$$;
revoke all on function private.shared_new_ticket(uuid, uuid, text) from public;

create or replace function public.shared_photo_ticket(p_token text, p_card_id uuid, p_ext text)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  g record;
begin
  if p_token is not null then
    select * into g from private.shared_guest(p_token);
    if g.invitation_id is null or not g.can_share then
      raise exception 'Sharing isn''t part of your invitation.';
    end if;
    return private.shared_new_ticket(g.card_id, g.invitation_id, p_ext);
  end if;
  if not exists (select 1 from public.cards c where c.id = p_card_id and c.owner_id = auth.uid()) then
    raise exception 'Card not found';
  end if;
  return private.shared_new_ticket(p_card_id, null, p_ext);
end;
$$;

-- Storage policy helpers (security definer: storage requests run as anon/authenticated).
create or replace function private.shared_upload_allowed(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from private.shared_photo_tickets t where t.path = p_name and t.expires_at > now());
$$;
create or replace function private.shared_photo_readable(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.shared_items s
    where s.photo_path = p_name and s.removed_at is null
  ) or exists (select 1 from private.shared_photo_tickets t where t.path = p_name and t.expires_at > now());
$$;
revoke all on function private.shared_upload_allowed(text) from public;
revoke all on function private.shared_photo_readable(text) from public;
grant execute on function private.shared_upload_allowed(text) to anon, authenticated;
grant execute on function private.shared_photo_readable(text) to anon, authenticated;

-- Add an item (guest by token, or host by card id).
create or replace function public.shared_item_add(
  p_token text, p_card_id uuid, p_kind text, p_title text, p_ingredients text, p_steps text,
  p_body text, p_url text, p_photo_path text, p_name text
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  g record;
  v_card uuid;
  v_inv uuid;
  v_by text;
  v_url text := nullif(trim(coalesce(p_url, '')), '');
  v_id uuid;
  v_host record;
begin
  if p_kind not in ('recipe', 'note', 'link', 'photo', 'pdf') then
    raise exception 'Pick what you''re sharing.';
  end if;
  if p_token is not null then
    select * into g from private.shared_guest(p_token);
    if g.invitation_id is null or not g.can_share then
      raise exception 'Sharing isn''t part of your invitation.';
    end if;
    v_card := g.card_id; v_inv := g.invitation_id; v_by := g.name;
    if (select count(*) from public.shared_items s where s.invitation_id = v_inv and s.created_at > now() - interval '1 hour') >= 10 then
      raise exception 'You''ve shared a lot this hour. Please try again later.';
    end if;
  else
    select c.id, p.display_name into v_host
    from public.cards c left join public.profiles p on p.id = c.owner_id
    where c.id = p_card_id and c.owner_id = auth.uid();
    if v_host.id is null then
      raise exception 'Card not found';
    end if;
    v_card := v_host.id; v_inv := null;
    v_by := coalesce(private.share_host_name(v_host.display_name, null), 'The host');
  end if;
  if (select count(*) from public.shared_items s where s.card_id = v_card and s.removed_at is null) >= 100 then
    raise exception 'This party has 100 shared items. Remove some to share more.';
  end if;
  if v_url is not null and (v_url !~* '^https?://[^\s<>"]+$' or char_length(v_url) > 500) then
    raise exception 'That link doesn''t look right. It should start with https://';
  end if;
  if p_photo_path is not null then
    if not exists (select 1 from private.shared_photo_tickets t
                   where t.path = p_photo_path and t.card_id = v_card and t.invitation_id is not distinct from v_inv) then
      raise exception 'That upload expired. Please add it again.';
    end if;
    delete from private.shared_photo_tickets where path = p_photo_path;
  end if;

  insert into public.shared_items (card_id, invitation_id, shared_by, kind, title, ingredients, steps, body, url, photo_path)
  values (
    v_card, v_inv, left(v_by, 80), p_kind,
    private.clean_shared_text(p_title, 120),
    private.clean_shared_text(p_ingredients, 4000),
    private.clean_shared_text(p_steps, 6000),
    private.clean_shared_text(p_body, 6000),
    v_url, p_photo_path
  )
  returning id into v_id;
  return jsonb_build_object('id', v_id);
exception when check_violation then
  raise exception 'Add a title, some text, a link or a photo.';
end;
$$;

-- Remove: the host removes anything on their card; a guest removes their own.
create or replace function public.shared_item_remove(p_token text, p_item_id uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  g record;
begin
  if p_token is not null then
    select * into g from private.shared_guest(p_token);
    update public.shared_items s set removed_at = now()
    where s.id = p_item_id and s.invitation_id = g.invitation_id and s.removed_at is null;
  else
    update public.shared_items s set removed_at = now()
    where s.id = p_item_id and s.removed_at is null
      and exists (select 1 from public.cards c where c.id = s.card_id and c.owner_id = auth.uid());
  end if;
  return found;
end;
$$;

-- Photo path for display (served through the app, never handed to the browser).
create or replace function public.shared_item_photo(p_token text, p_item_id uuid)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  g record;
  v text;
begin
  if p_token is not null then
    select * into g from private.shared_guest(p_token);
    select s.photo_path into v from public.shared_items s
    where s.id = p_item_id and s.card_id = g.card_id and s.removed_at is null;
  else
    select s.photo_path into v from public.shared_items s
    join public.cards c on c.id = s.card_id
    where s.id = p_item_id and c.owner_id = auth.uid() and s.removed_at is null;
  end if;
  return v;
end;
$$;

revoke all on function public.shared_items_for_guest(text) from public;
revoke all on function public.shared_items_for_host(uuid) from public;
revoke all on function public.shared_photo_ticket(text, uuid, text) from public;
revoke all on function public.shared_item_add(text, uuid, text, text, text, text, text, text, text, text) from public;
revoke all on function public.shared_item_remove(text, uuid) from public;
revoke all on function public.shared_item_photo(text, uuid) from public;
grant execute on function public.shared_items_for_guest(text) to anon, authenticated;
grant execute on function public.shared_items_for_host(uuid) to authenticated;
grant execute on function public.shared_photo_ticket(text, uuid, text) to anon, authenticated;
grant execute on function public.shared_item_add(text, uuid, text, text, text, text, text, text, text, text) to anon, authenticated;
grant execute on function public.shared_item_remove(text, uuid) to anon, authenticated;
grant execute on function public.shared_item_photo(text, uuid) to anon, authenticated;

-- A guest who erases their details (Email preferences & your data) also takes
-- back what they shared: their items are removed and their name is dropped.
create or replace function private.shared_items_on_erase()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.shared_items
     set removed_at = coalesce(removed_at, now()), shared_by = 'A guest',
         title = case when photo_path is null then 'Removed' end,
         ingredients = null, steps = null, body = null, url = null
   where invitation_id = new.id;
  return new;
end;
$$;
revoke all on function private.shared_items_on_erase() from public;
drop trigger if exists shared_items_on_erase on public.invitations;
create trigger shared_items_on_erase
  after update of guest_erased_at on public.invitations
  for each row when (new.guest_erased_at is not null and old.guest_erased_at is null)
  execute function private.shared_items_on_erase();

-- Storage bucket for shared photos and PDFs: private, 25 MB (the app keeps photos
-- under 4 MB), JPEG/PNG/WebP/PDF only.
do $$
begin
  if to_regclass('storage.buckets') is null then
    raise notice 'YuleRSVP: Supabase Storage not found; skipping the shared-photos bucket.';
    return;
  end if;
  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('shared-items', 'shared-items', false, 26214400, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
  on conflict (id) do update
    set public = false, file_size_limit = 26214400, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

  execute 'drop policy if exists "YuleRSVP shared photos: upload to an issued path" on storage.objects';
  execute $p$create policy "YuleRSVP shared photos: upload to an issued path" on storage.objects
    for insert to anon, authenticated
    with check (bucket_id = 'shared-items' and private.shared_upload_allowed(name))$p$;
  execute 'drop policy if exists "YuleRSVP shared photos: read shared photos" on storage.objects';
  execute $p$create policy "YuleRSVP shared photos: read shared photos" on storage.objects
    for select to anon, authenticated
    using (bucket_id = 'shared-items' and private.shared_photo_readable(name))$p$;
end;
$$;

-- ===== migrations/009_v6.6.sql =====
-- YuleRSVP v6.6 (part 1)
--   1. Joining: one plain choice per guest (In person / Online / Either) replaces
--      "invite types" on simple cards. Custom groups keep working untouched.
--   2. Gift exchange v2: a join-by date, an automatic random draw, households
--      ("don't draw these two together"), one-tap redraw before names go out,
--      "I've got my gift" / "It arrived", anonymous questions between a Santa and
--      their giftee, and email reminders. No new text messages.
--   3. Wish lists: idea chips (kind/idea_id), a short note, up to 15 items.
--   4. A "Later" choice for the name prompt (stored on the profile, not a cookie).
-- Requires migrations/008_v6.5.sql. Safe to run more than once.

do $$
begin
  if to_regclass('public.shared_items') is null
     or to_regprocedure('private.clean_shared_text(text, integer)') is null then
    raise exception 'YuleRSVP: run migrations/008_v6.5.sql first, then run this file again.';
  end if;
end;
$$;

-- ===========================================================================
-- 1. Joining model
-- ===========================================================================

alter table public.invite_types
  add column if not exists system_key text,
  add column if not exists retired_at timestamptz;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'invite_types_system_key_check') then
    alter table public.invite_types add constraint invite_types_system_key_check
      check (system_key is null or system_key in ('in_person', 'online', 'either'));
  end if;
end;
$$;

create unique index if not exists invite_types_system_key_uq
  on public.invite_types (card_id, system_key) where system_key is not null;

-- System types always carry the flags their key promises (gift exchange is card-level).
create or replace function private.invite_type_system_flags()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.system_key is not null then
    new.can_attend_in_person := new.system_key in ('in_person', 'either');
    new.can_join_virtually := new.system_key in ('online', 'either');
    new.sees_address := new.system_key in ('in_person', 'either');
    new.gift_grab_bag := true;
    new.gift_secret_santa := true;
  end if;
  return new;
end;
$$;

drop trigger if exists invite_types_system_flags on public.invite_types;
create trigger invite_types_system_flags
before insert or update on public.invite_types
for each row execute function private.invite_type_system_flags();

-- "Online", or "Online (2)" if the host already used that name for a custom group.
create or replace function private.unique_type_name(p_card uuid, p_base text)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v text := p_base;
  k int := 1;
begin
  while exists (select 1 from public.invite_types t where t.card_id = p_card and lower(trim(t.name)) = lower(v)) loop
    k := k + 1;
    v := p_base || ' (' || k || ')';
  end loop;
  return v;
end;
$$;
revoke all on function private.unique_type_name(uuid, text) from public;

-- Make sure a card has the three joining types (Either is the default for new guests
-- when the card has no default yet). Never changes existing types or guests.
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
  for r in select * from (values ('in_person', 'In person', 1), ('online', 'Online', 2), ('either', 'Either', 0)) v(k, nm, pos) loop
    if not exists (select 1 from public.invite_types t where t.card_id = p_card and t.system_key = r.k) then
      insert into public.invite_types (card_id, name, position, is_default, system_key)
      values (p_card, private.unique_type_name(p_card, r.nm), r.pos, false, r.k);
    end if;
  end loop;
  if not exists (select 1 from public.invite_types t where t.card_id = p_card and t.is_default) then
    update public.invite_types set is_default = true where card_id = p_card and system_key = 'either';
  end if;
end;
$$;
revoke all on function private.ensure_joining_types(uuid) from public;

-- New cards start with the joining types (Either is the default).
create or replace function private.card_created_default_type()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.ensure_joining_types(new.id);
  return null;
end;
$$;

-- Backfill (one time, safe): a card is "simple" when every type's address rule
-- matches in person, every type allows both gift exchanges, and no two types have
-- the same in-person/online combination. Those types get a system key by their
-- flags; names, notes, flags and guest assignments are never changed.
do $$
declare
  r record;
begin
  for r in
    select t.card_id
    from public.invite_types t
    group by t.card_id
    having bool_and(t.sees_address = t.can_attend_in_person and t.gift_grab_bag and t.gift_secret_santa)
       and count(*) = count(distinct (t.can_attend_in_person, t.can_join_virtually))
       and not bool_or(t.system_key is not null)
  loop
    update public.invite_types
       set system_key = case
         when can_attend_in_person and can_join_virtually then 'either'
         when can_attend_in_person then 'in_person'
         else 'online' end
     where card_id = r.card_id;
    perform private.ensure_joining_types(r.card_id);
  end loop;
end;
$$;

-- Older editor (custom groups): never deletes the joining choices or retired groups.
create or replace function public.save_invite_types(p_card_id uuid, p_types jsonb)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  item jsonb;
  pos int := 0;
  v_id uuid;
  v_name text;
  v_note text;
  v_in boolean;
  v_virtual boolean;
  v_address boolean;
  v_keep uuid[] := '{}';
  v_default uuid;
  v_default_index int := null;
  v_ids uuid[] := '{}';
begin
  if not exists (select 1 from public.cards c where c.id = p_card_id and c.owner_id = (select auth.uid())) then
    raise exception 'Card not found';
  end if;
  if p_types is null or jsonb_typeof(p_types) <> 'array' or jsonb_array_length(p_types) = 0 then
    raise exception 'Add at least one invite type';
  end if;
  if jsonb_array_length(p_types) > 8 then
    raise exception 'Keep it to 8 invite types';
  end if;

  select coalesce(array_agg((e ->> 'id')::uuid), '{}') into v_ids
  from jsonb_array_elements(p_types) e
  where nullif(e ->> 'id', '') is not null and (e ->> 'id') ~* '^[0-9a-f-]{36}$';

  update public.invite_types set is_default = false where card_id = p_card_id and is_default;

  for item in select value from jsonb_array_elements(p_types)
  loop
    v_name := nullif(trim(coalesce(item ->> 'name', '')), '');
    if v_name is null then
      raise exception 'Every invite type needs a name';
    end if;
    if char_length(v_name) > 60 then
      raise exception 'Invite type names can be up to 60 characters';
    end if;
    v_note := nullif(trim(coalesce(item ->> 'guest_note', '')), '');
    if v_note is not null and char_length(v_note) > 500 then
      raise exception 'Notes for a group can be up to 500 characters';
    end if;
    v_in := coalesce((item ->> 'can_attend_in_person')::boolean, false);
    v_virtual := coalesce((item ->> 'can_join_virtually')::boolean, false);
    if not v_in and not v_virtual then
      raise exception '"%" needs in person, virtual, or both', v_name;
    end if;
    v_address := v_in or coalesce((item ->> 'sees_address')::boolean, false);

    v_id := null;
    if nullif(item ->> 'id', '') is not null and (item ->> 'id') ~* '^[0-9a-f-]{36}$' then
      select t.id into v_id from public.invite_types t
      where t.id = (item ->> 'id')::uuid and t.card_id = p_card_id;
    end if;
    -- A new entry with the same name as an existing, unlisted type reuses it.
    if v_id is null then
      select t.id into v_id from public.invite_types t
      where t.card_id = p_card_id and lower(trim(t.name)) = lower(v_name)
        and not (t.id = any (v_keep)) and not (t.id = any (v_ids));
    end if;

    begin
      if v_id is null then
        insert into public.invite_types (card_id, name, position, is_default, can_attend_in_person,
          can_join_virtually, sees_address, gift_grab_bag, gift_secret_santa, guest_note)
        values (p_card_id, v_name, pos, false, v_in, v_virtual, v_address,
          coalesce((item ->> 'gift_grab_bag')::boolean, false),
          coalesce((item ->> 'gift_secret_santa')::boolean, false), v_note)
        returning id into v_id;
      else
        update public.invite_types
           set name = v_name, position = pos, can_attend_in_person = v_in, can_join_virtually = v_virtual,
               sees_address = v_address,
               gift_grab_bag = coalesce((item ->> 'gift_grab_bag')::boolean, false),
               gift_secret_santa = coalesce((item ->> 'gift_secret_santa')::boolean, false),
               guest_note = v_note
         where id = v_id;
      end if;
    exception when unique_violation then
      raise exception 'Two invite types are both called "%"', v_name;
    end;

    v_keep := v_keep || v_id;
    if v_default_index is null and coalesce((item ->> 'is_default')::boolean, false) then
      v_default_index := pos;
    end if;
    pos := pos + 1;
  end loop;

  v_default := v_keep[coalesce(v_default_index, 0) + 1];
  update public.invite_types set is_default = true where id = v_default;

  -- v6.6: the three joining choices and retired groups are never deleted here.
  for v_id in select t.id from public.invite_types t where t.card_id = p_card_id and not (t.id = any (v_keep))
                and t.system_key is null and t.retired_at is null
  loop
    delete from public.invite_types where id = v_id;
  end loop;

  return coalesce((
    select jsonb_agg(to_jsonb(t) - 'created_at' - 'updated_at' order by t.position)
    from public.invite_types t where t.card_id = p_card_id and t.retired_at is null
  ), '[]'::jsonb);
end;
$$;

-- Host-initiated "Switch to the simpler setup" and its 30-day undo.
create table if not exists public.joining_conversions (
  card_id uuid primary key references public.cards (id) on delete cascade,
  converted_at timestamptz not null default now(),
  old_default uuid,
  assignments jsonb not null default '[]'::jsonb
);
alter table public.joining_conversions enable row level security;
revoke all on table public.joining_conversions from anon, authenticated;
grant select on table public.joining_conversions to authenticated;
drop policy if exists "Hosts read their joining conversions" on public.joining_conversions;
create policy "Hosts read their joining conversions"
on public.joining_conversions for select to authenticated
using (exists (select 1 from public.cards c where c.id = card_id and c.owner_id = (select auth.uid())));

create or replace function public.convert_to_joining_types(p_card_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_moved int;
begin
  if not exists (select 1 from public.cards c where c.id = p_card_id and c.owner_id = (select auth.uid())) then
    raise exception 'Card not found';
  end if;
  insert into public.joining_conversions (card_id, converted_at, old_default, assignments)
  values (
    p_card_id, now(),
    (select t.id from public.invite_types t where t.card_id = p_card_id and t.is_default),
    coalesce((select jsonb_agg(jsonb_build_object('i', i.id, 't', i.invite_type_id)) from public.invitations i where i.card_id = p_card_id), '[]'::jsonb)
  )
  on conflict (card_id) do update
    set converted_at = excluded.converted_at, old_default = excluded.old_default, assignments = excluded.assignments;

  perform private.ensure_joining_types(p_card_id);

  -- Carry each group's note over to its new choice (the default group's note wins).
  update public.invite_types s
     set guest_note = src.guest_note
    from (
      select distinct on (k) k, guest_note from (
        select case when t.can_attend_in_person and t.can_join_virtually then 'either'
                    when t.can_attend_in_person then 'in_person' else 'online' end as k,
               t.guest_note, t.is_default, t.position
        from public.invite_types t
        where t.card_id = p_card_id and t.system_key is null and t.retired_at is null
          and coalesce(trim(t.guest_note), '') <> ''
      ) x order by k, is_default desc, position
    ) src
   where s.card_id = p_card_id and s.system_key = src.k and coalesce(trim(s.guest_note), '') = '';

  update public.invitations i
     set invite_type_id = (
       select s.id from public.invite_types s
       where s.card_id = p_card_id and s.system_key = case
         when t.can_attend_in_person and t.can_join_virtually then 'either'
         when t.can_attend_in_person then 'in_person' else 'online' end)
    from public.invite_types t
   where t.id = i.invite_type_id and i.card_id = p_card_id and t.system_key is null;
  get diagnostics v_moved = row_count;

  update public.invite_types set is_default = false
   where card_id = p_card_id and is_default and system_key is distinct from 'either';
  update public.invite_types set is_default = true
   where card_id = p_card_id and system_key = 'either' and not is_default;
  update public.invite_types set retired_at = now()
   where card_id = p_card_id and system_key is null and retired_at is null;

  return jsonb_build_object('moved', v_moved);
end;
$$;

create or replace function public.undo_joining_conversion(p_card_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v record;
begin
  if not exists (select 1 from public.cards c where c.id = p_card_id and c.owner_id = (select auth.uid())) then
    raise exception 'Card not found';
  end if;
  select * into v from public.joining_conversions j where j.card_id = p_card_id;
  if v.card_id is null then
    raise exception 'There is nothing to undo';
  end if;
  if v.converted_at < now() - interval '30 days' then
    raise exception 'The switch can only be undone within 30 days';
  end if;

  update public.invite_types set retired_at = null where card_id = p_card_id and retired_at is not null;
  update public.invitations i
     set invite_type_id = (a ->> 't')::uuid
    from jsonb_array_elements(v.assignments) a
   where i.id = (a ->> 'i')::uuid and i.card_id = p_card_id
     and (a ->> 't') is not null
     and exists (select 1 from public.invite_types t where t.id = (a ->> 't')::uuid and t.card_id = p_card_id);
  if v.old_default is not null and exists (select 1 from public.invite_types t where t.id = v.old_default) then
    update public.invite_types set is_default = false where card_id = p_card_id and is_default and id <> v.old_default;
    update public.invite_types set is_default = true where id = v.old_default and not is_default;
  end if;
  delete from public.joining_conversions where card_id = p_card_id;
  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public.convert_to_joining_types(uuid) from public, anon, authenticated;
revoke all on function public.undo_joining_conversion(uuid) from public, anon, authenticated;
grant execute on function public.convert_to_joining_types(uuid) to authenticated;
grant execute on function public.undo_joining_conversion(uuid) to authenticated;

-- ===========================================================================
-- 4. Name prompt "Later" (no cookie)
-- ===========================================================================

alter table public.profiles add column if not exists name_prompt_later_at timestamptz;

-- ===========================================================================
-- 2. Gift exchange v2 (used by the app only when GIFT_V2=true)
-- ===========================================================================

alter table public.cards
  add column if not exists ss_join_by date,
  add column if not exists ss_handoff text,
  add column if not exists ss_auto_draw boolean not null default true,
  add column if not exists ss_hold_for_review boolean not null default false,
  add column if not exists ss_everyone_in boolean not null default false,
  add column if not exists ss_wishlists boolean not null default true,
  add column if not exists ss_draw_note text,
  add column if not exists ss_host_notice_at timestamptz,
  add column if not exists ss_join_reminded_at timestamptz;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'cards_ss_handoff_check') then
    alter table public.cards add constraint cards_ss_handoff_check
      check (ss_handoff is null or ss_handoff in ('party', 'mail', 'mixed'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'cards_ss_draw_note_check') then
    alter table public.cards add constraint cards_ss_draw_note_check
      check (ss_draw_note is null or ss_draw_note in ('short', 'households'));
  end if;
end;
$$;

alter table public.invitations
  add column if not exists gift_excluded boolean not null default false,
  add column if not exists gift_added_by_host boolean not null default false;

-- Households: people in one group never draw each other.
create table if not exists public.gift_groups (
  id uuid primary key default gen_random_uuid(),
  card_id uuid not null references public.cards (id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 60),
  created_at timestamptz not null default now()
);
create index if not exists gift_groups_card_idx on public.gift_groups (card_id);
create table if not exists public.gift_group_members (
  group_id uuid not null references public.gift_groups (id) on delete cascade,
  invitation_id uuid not null references public.invitations (id) on delete cascade,
  card_id uuid not null references public.cards (id) on delete cascade,
  primary key (group_id, invitation_id),
  unique (card_id, invitation_id)
);
alter table public.gift_groups enable row level security;
alter table public.gift_group_members enable row level security;
revoke all on table public.gift_groups from anon, authenticated;
revoke all on table public.gift_group_members from anon, authenticated;
grant select on table public.gift_groups, public.gift_group_members to authenticated;
drop policy if exists "Hosts read gift groups" on public.gift_groups;
create policy "Hosts read gift groups" on public.gift_groups for select to authenticated
using (exists (select 1 from public.cards c where c.id = card_id and c.owner_id = (select auth.uid())));
drop policy if exists "Hosts read gift group members" on public.gift_group_members;
create policy "Hosts read gift group members" on public.gift_group_members for select to authenticated
using (exists (select 1 from public.cards c where c.id = card_id and c.owner_id = (select auth.uid())));

-- "I've got my gift" / "It arrived". One row per giver. Hosts never read it directly.
create table if not exists public.gift_progress (
  giver_invitation_id uuid primary key references public.invitations (id) on delete cascade,
  card_id uuid not null references public.cards (id) on delete cascade,
  sent_at timestamptz,
  received_at timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.gift_progress enable row level security;
revoke all on table public.gift_progress from anon, authenticated;

-- Anonymous questions between a Santa and the person they're shopping for.
-- The giftee never learns who their Santa is; hosts never read these.
create table if not exists public.gift_questions (
  id uuid primary key default gen_random_uuid(),
  card_id uuid not null references public.cards (id) on delete cascade,
  giver_invitation_id uuid not null references public.invitations (id) on delete cascade,
  from_role text not null check (from_role in ('santa', 'giftee')),
  body text not null check (char_length(trim(body)) between 1 and 300),
  answer text check (answer is null or char_length(trim(answer)) between 1 and 300),
  created_at timestamptz not null default now(),
  answered_at timestamptz
);
create index if not exists gift_questions_giver_idx on public.gift_questions (giver_invitation_id);
alter table public.gift_questions enable row level security;
revoke all on table public.gift_questions from anon, authenticated;

-- Clearing a draw also clears its progress marks and questions.
create or replace function private.clear_secret_santa_draw(p_card_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  delete from public.gift_assignments where card_id = p_card_id;
  delete from public.gift_progress where card_id = p_card_id;
  delete from public.gift_questions where card_id = p_card_id;
  -- So a fresh draw's match emails go out again after "Start over".
  delete from public.gift_sends where card_id = p_card_id and kind in ('match', 'reminder', 'shop_nudge');
  update public.cards
     set ss_drawn_at = null, ss_locked_at = null
   where id = p_card_id
     and (ss_drawn_at is not null or ss_locked_at is not null);
end;
$$;
revoke all on function private.clear_secret_santa_draw(uuid) from public;

-- Today in the card's time zone.
create or replace function private.card_today(p_tz text)
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone coalesce(p_tz, 'America/New_York'))::date
$$;

-- Who is in a v2 draw: joined, not left out, invited to the exchange, and either
-- replied Coming/Maybe or was added by the host (and hasn't said no).
create or replace function private.gift_v2_people(p_card uuid)
returns table (invitation_id uuid)
language sql
stable
security definer
set search_path = ''
as $$
  select i.id
  from public.invitations i
  left join public.responses r on r.invitation_id = i.id
  cross join lateral private.guest_caps(i.id) g
  where i.card_id = p_card
    and i.gift_opt_in
    and not i.gift_excluded
    and i.guest_erased_at is null
    and g.secret_santa
    and coalesce(r.status::text, 'pending') <> 'declined'
    and (coalesce(r.status::text, 'pending') in ('accepted', 'tentative') or i.gift_added_by_host)
$$;
revoke all on function private.gift_v2_people(uuid) from public;

-- The draw. Random (gen_random_uuid ordering), one ring so nobody draws themselves
-- and there are no two-way swaps; households never draw each other. Falls back to
-- a block shift when random tries keep failing (always works when no household is
-- more than half the group). Re-checked here, so a bad caller can't save a bad draw.
create or replace function private.gift_draw_v2(p_card uuid, p_auto boolean)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  c record;
  v_people uuid[];
  v_map jsonb := '{}'::jsonb;
  v_perm uuid[];
  n int;
  k int;
  tries int := 0;
  good boolean := false;
  v_max int;
  s int;
begin
  select * into c from public.cards where id = p_card for update;
  if c.id is null then
    return jsonb_build_object('ok', false, 'reason', 'missing');
  end if;
  if c.gift_mode <> 'secret_santa' then
    return jsonb_build_object('ok', false, 'reason', 'off');
  end if;
  if c.ss_locked_at is not null then
    return jsonb_build_object('ok', false, 'reason', 'locked');
  end if;

  select array_agg(p.invitation_id) into v_people from private.gift_v2_people(p_card) p;
  n := coalesce(array_length(v_people, 1), 0);
  if n < 3 then
    update public.cards set ss_draw_note = 'short', ss_host_notice_at = case when p_auto then null else now() end where id = p_card;
    return jsonb_build_object('ok', false, 'reason', 'short', 'count', n);
  end if;

  -- household key per person (their own id when not in a household)
  select coalesce(jsonb_object_agg(x.id::text, coalesce(m.group_id::text, x.id::text)), '{}'::jsonb)
    into v_map
  from unnest(v_people) x(id)
  left join public.gift_group_members m on m.invitation_id = x.id and m.card_id = p_card;

  select max(cnt) into v_max from (select count(*) cnt from jsonb_each_text(v_map) e group by e.value) z;
  if v_max * 2 > n then
    update public.cards set ss_draw_note = 'households', ss_host_notice_at = case when p_auto then null else now() end where id = p_card;
    return jsonb_build_object('ok', false, 'reason', 'households', 'count', n);
  end if;

  while tries < 200 and not good loop
    tries := tries + 1;
    select array_agg(x order by gen_random_uuid()) into v_perm from unnest(v_people) x;
    good := true;
    for k in 1..n loop
      if v_map ->> v_perm[k]::text = v_map ->> v_perm[(k % n) + 1]::text then
        good := false;
        exit;
      end if;
    end loop;
  end loop;

  if good then
    s := 1;
  else
    -- Blocks by household, largest first, then everyone gives floor(n/2) places ahead.
    select array_agg(x.id order by z.cnt desc, z.r, gen_random_uuid()) into v_perm
    from unnest(v_people) x(id)
    join (select e.value as g, count(*) cnt, min(gen_random_uuid()::text) r from jsonb_each_text(v_map) e group by e.value) z
      on z.g = v_map ->> x.id::text;
    s := n / 2;
  end if;

  delete from public.gift_assignments where card_id = p_card;
  delete from public.gift_progress where card_id = p_card;
  delete from public.gift_questions where card_id = p_card;
  for k in 1..n loop
    insert into public.gift_assignments (giver_invitation_id, card_id, recipient_invitation_id)
    values (v_perm[k], p_card, v_perm[((k - 1 + s) % n) + 1]);
  end loop;
  -- Final check (bijection, no self, no household pair).
  if exists (
    select 1 from public.gift_assignments a
    where a.card_id = p_card
      and (a.giver_invitation_id = a.recipient_invitation_id
           or v_map ->> a.giver_invitation_id::text = v_map ->> a.recipient_invitation_id::text)
  ) or (select count(distinct recipient_invitation_id) from public.gift_assignments where card_id = p_card) <> n then
    raise exception 'The draw could not be completed. Please try again.';
  end if;

  update public.cards
     set ss_drawn_at = now(),
         ss_locked_at = case when c.ss_hold_for_review then null else now() end,
         ss_draw_note = null,
         ss_host_notice_at = case when p_auto then null else now() end
   where id = p_card;
  return jsonb_build_object('ok', true, 'count', n, 'held', c.ss_hold_for_review);
end;
$$;
revoke all on function private.gift_draw_v2(uuid, boolean) from public;

-- Due for an automatic draw: join-by date passed in the card's zone, not drawn yet.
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
      and c.ss_auto_draw
      and c.ss_drawn_at is null and c.ss_locked_at is null
      and c.ss_draw_note is null
      and private.card_today(c.timezone) > c.ss_join_by
      and private.card_today(c.timezone) <= c.party_date
  )
$$;
revoke all on function private.gift_v2_due(uuid) from public;

-- Host: draw now, or draw again before names go out.
create or replace function public.gift_draw_now(p_card_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.cards c where c.id = p_card_id and c.owner_id = (select auth.uid())) then
    raise exception 'Card not found';
  end if;
  return private.gift_draw_v2(p_card_id, false);
end;
$$;

-- Page loads (host or guest) draw a card whose join-by date has passed, so a
-- once-a-day job is never the only trigger.
create or replace function public.gift_auto_draw_for_card(p_card_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.cards c where c.id = p_card_id and c.owner_id = (select auth.uid())) then
    raise exception 'Card not found';
  end if;
  if not private.gift_v2_due(p_card_id) then
    return jsonb_build_object('ok', false, 'reason', 'not_due');
  end if;
  return private.gift_draw_v2(p_card_id, true);
end;
$$;

create or replace function public.gift_auto_draw_for_token(p_token text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_card uuid;
begin
  if p_token is null or length(p_token) < 16 then
    return jsonb_build_object('ok', false, 'reason', 'not_due');
  end if;
  select i.card_id into v_card from public.invitations i where i.token = p_token;
  if v_card is null or not private.gift_v2_due(v_card) then
    return jsonb_build_object('ok', false, 'reason', 'not_due');
  end if;
  return private.gift_draw_v2(v_card, true);
end;
$$;

-- Clean up mailing addresses 30 days after the party (v2 cards).
create or replace function private.gift_v2_cleanup()
returns void
language sql
security definer
set search_path = ''
as $$
  delete from public.gift_shipping_addresses s
  using public.invitations i join public.cards c on c.id = i.card_id
  where s.invitation_id = i.id and c.ss_join_by is not null and c.party_date < current_date - 30
$$;
revoke all on function private.gift_v2_cleanup() from public;

-- Daily job: every due card.
create or replace function public.gift_auto_draw_due(p_secret text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  r record;
  v_drawn int := 0;
  v_other int := 0;
  res jsonb;
begin
  if not private.check_job_secret('cron', p_secret) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  perform private.gift_v2_cleanup();
  for r in select c.id from public.cards c
           where c.gift_mode = 'secret_santa' and c.ss_join_by is not null and c.ss_drawn_at is null
             and private.gift_v2_due(c.id)
           limit 200
  loop
    res := private.gift_draw_v2(r.id, true);
    if (res ->> 'ok')::boolean then v_drawn := v_drawn + 1; else v_other := v_other + 1; end if;
  end loop;
  return jsonb_build_object('drawn', v_drawn, 'not_drawn', v_other);
end;
$$;

-- Host: names go out (same as Lock in the older flow).
create or replace function public.gift_send_matches(p_card_id uuid)
returns timestamptz
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v timestamptz;
begin
  if not exists (select 1 from public.cards c where c.id = p_card_id and c.owner_id = (select auth.uid())) then
    raise exception 'Card not found';
  end if;
  if not exists (select 1 from public.gift_assignments a where a.card_id = p_card_id) then
    raise exception 'Draw names first';
  end if;
  update public.cards set ss_locked_at = coalesce(ss_locked_at, now()) where id = p_card_id returning ss_locked_at into v;
  return v;
end;
$$;

-- Host: leave someone out of the exchange (or put them back).
create or replace function public.gift_set_excluded(p_invitation_id uuid, p_excluded boolean)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v record;
begin
  select i.id, i.card_id, c.ss_locked_at into v
  from public.invitations i join public.cards c on c.id = i.card_id
  where i.id = p_invitation_id and c.owner_id = (select auth.uid());
  if v.id is null then
    raise exception 'Guest not found';
  end if;
  if coalesce(p_excluded, false) and v.ss_locked_at is not null
     and exists (select 1 from public.gift_assignments a where a.giver_invitation_id = v.id or a.recipient_invitation_id = v.id) then
    raise exception 'Names have already gone out. Start over first if this guest should be left out.';
  end if;
  update public.invitations
     set gift_excluded = coalesce(p_excluded, false),
         gift_opt_in = case when coalesce(p_excluded, false) then false else gift_opt_in end,
         gift_added_by_host = case when coalesce(p_excluded, false) then false else gift_added_by_host end
   where id = v.id;
end;
$$;

-- Host fast start: put guests already on the card straight into the exchange.
-- They can step out from their own page.
create or replace function public.gift_host_add_people(p_card_id uuid, p_invitations uuid[])
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_locked timestamptz;
  n int;
begin
  select c.ss_locked_at into v_locked from public.cards c where c.id = p_card_id and c.owner_id = (select auth.uid());
  if not found then
    raise exception 'Card not found';
  end if;
  if v_locked is not null then
    raise exception 'Names have already gone out';
  end if;
  update public.invitations i
     set gift_opt_in = true, gift_added_by_host = true, gift_excluded = false
   where i.card_id = p_card_id and i.id = any (coalesce(p_invitations, '{}'))
     and i.guest_erased_at is null
     and not exists (select 1 from public.responses r where r.invitation_id = i.id and r.status = 'declined')
     and not i.gift_opt_in;
  get diagnostics n = row_count;
  return n;
end;
$$;

-- Households.
create or replace function public.gift_group_save(p_card_id uuid, p_name text, p_invitations uuid[])
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_name text := nullif(left(trim(regexp_replace(coalesce(p_name, ''), '[<>"\\]', '', 'g')), 60), '');
begin
  if not exists (select 1 from public.cards c where c.id = p_card_id and c.owner_id = (select auth.uid())) then
    raise exception 'Card not found';
  end if;
  if coalesce(array_length(p_invitations, 1), 0) < 2 then
    raise exception 'Pick two or more guests for a group';
  end if;
  if exists (select 1 from unnest(p_invitations) x where not exists (select 1 from public.invitations i where i.id = x and i.card_id = p_card_id)) then
    raise exception 'Those guests aren''t on this card';
  end if;
  -- A person is in one group per card: moving them is fine.
  delete from public.gift_group_members m where m.card_id = p_card_id and m.invitation_id = any (p_invitations);
  delete from public.gift_groups g where g.card_id = p_card_id
    and (select count(*) from public.gift_group_members m where m.group_id = g.id) < 2;
  insert into public.gift_groups (card_id, name) values (p_card_id, coalesce(v_name, 'Household')) returning id into v_id;
  insert into public.gift_group_members (group_id, invitation_id, card_id)
  select v_id, x, p_card_id from unnest(p_invitations) x
  on conflict do nothing;
  -- A changed household invalidates a draw that hasn't gone out.
  if exists (select 1 from public.cards c where c.id = p_card_id and c.ss_drawn_at is not null and c.ss_locked_at is null) then
    perform private.clear_secret_santa_draw(p_card_id);
  end if;
  update public.cards set ss_draw_note = null where id = p_card_id and ss_draw_note = 'households';
  return v_id;
end;
$$;

create or replace function public.gift_group_remove(p_group_id uuid)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_card uuid;
begin
  select g.card_id into v_card from public.gift_groups g join public.cards c on c.id = g.card_id
  where g.id = p_group_id and c.owner_id = (select auth.uid());
  if v_card is null then
    raise exception 'Group not found';
  end if;
  delete from public.gift_groups where id = p_group_id;
  update public.cards set ss_draw_note = null where id = v_card and ss_draw_note = 'households';
end;
$$;

-- Host: counts and the givers who haven't marked their gift. Never who drew whom.
create or replace function public.gift_progress_for_host(p_card_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.cards c where c.id = p_card_id and c.owner_id = (select auth.uid())) then
    raise exception 'Card not found';
  end if;
  return (
    select jsonb_build_object(
      'total', count(*),
      'ready', count(*) filter (where p.sent_at is not null),
      'arrived', count(*) filter (where p.received_at is not null),
      'waiting', coalesce(jsonb_agg(i.recipient_name order by i.recipient_name) filter (where p.sent_at is null), '[]'::jsonb)
    )
    from public.gift_assignments a
    join public.invitations i on i.id = a.giver_invitation_id
    left join public.gift_progress p on p.giver_invitation_id = a.giver_invitation_id
    where a.card_id = p_card_id
  );
end;
$$;

-- Guest: "I've got my gift" (giver) and "It arrived" (receiver; giver stays hidden).
create or replace function public.gift_mark(p_token text, p_what text, p_on boolean)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_inv uuid;
  v_card uuid;
  v_giver uuid;
begin
  if p_token is null or length(p_token) < 16 or p_what not in ('sent', 'received') then
    raise exception 'Invite not found';
  end if;
  select i.id, i.card_id into v_inv, v_card
  from public.invitations i join public.cards c on c.id = i.card_id
  where i.token = p_token and c.ss_locked_at is not null;
  if v_inv is null then
    raise exception 'Names haven''t gone out yet';
  end if;
  if p_what = 'sent' then
    select a.giver_invitation_id into v_giver from public.gift_assignments a where a.giver_invitation_id = v_inv;
  else
    select a.giver_invitation_id into v_giver from public.gift_assignments a where a.recipient_invitation_id = v_inv;
  end if;
  if v_giver is null then
    raise exception 'You''re not in this gift exchange';
  end if;
  insert into public.gift_progress (giver_invitation_id, card_id) values (v_giver, v_card)
  on conflict (giver_invitation_id) do nothing;
  if p_what = 'sent' then
    update public.gift_progress set sent_at = case when p_on then coalesce(sent_at, now()) end, updated_at = now() where giver_invitation_id = v_giver;
  else
    update public.gift_progress set received_at = case when p_on then coalesce(received_at, now()) end, updated_at = now() where giver_invitation_id = v_giver;
  end if;
  return jsonb_build_object('ok', true);
end;
$$;

-- Guest: ask a question (Santa -> giftee, or giftee -> their Santa) or answer one.
create or replace function public.gift_question_ask(p_token text, p_to text, p_body text)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_inv uuid;
  v_card uuid;
  v_giver uuid;
  v_body text := nullif(left(trim(regexp_replace(coalesce(p_body, ''), '[\u0000-\u001f]', ' ', 'g')), 300), '');
  v_id uuid;
begin
  if p_token is null or length(p_token) < 16 or p_to not in ('giftee', 'santa') then
    raise exception 'Invite not found';
  end if;
  if v_body is null then
    raise exception 'Write a question first';
  end if;
  select i.id, i.card_id into v_inv, v_card
  from public.invitations i join public.cards c on c.id = i.card_id
  where i.token = p_token and c.ss_locked_at is not null;
  if v_inv is null then
    raise exception 'Names haven''t gone out yet';
  end if;
  if p_to = 'giftee' then
    select a.giver_invitation_id into v_giver from public.gift_assignments a where a.giver_invitation_id = v_inv;
  else
    select a.giver_invitation_id into v_giver from public.gift_assignments a where a.recipient_invitation_id = v_inv;
  end if;
  if v_giver is null then
    raise exception 'You''re not in this gift exchange';
  end if;
  if (select count(*) from public.gift_questions q where q.giver_invitation_id = v_giver) >= 20 then
    raise exception 'That''s plenty of questions for one gift';
  end if;
  insert into public.gift_questions (card_id, giver_invitation_id, from_role, body)
  values (v_card, v_giver, case when p_to = 'giftee' then 'santa' else 'giftee' end, v_body)
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.gift_question_answer(p_token text, p_question_id uuid, p_answer text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_inv uuid;
  q record;
  v_answer text := nullif(left(trim(regexp_replace(coalesce(p_answer, ''), '[\u0000-\u001f]', ' ', 'g')), 300), '');
begin
  if p_token is null or length(p_token) < 16 then
    raise exception 'Invite not found';
  end if;
  if v_answer is null then
    raise exception 'Write an answer first';
  end if;
  select i.id into v_inv from public.invitations i where i.token = p_token;
  select gq.*, a.recipient_invitation_id into q
  from public.gift_questions gq join public.gift_assignments a on a.giver_invitation_id = gq.giver_invitation_id
  where gq.id = p_question_id;
  if q.id is null or v_inv is null
     or (q.from_role = 'santa' and q.recipient_invitation_id <> v_inv)
     or (q.from_role = 'giftee' and q.giver_invitation_id <> v_inv) then
    raise exception 'Question not found';
  end if;
  update public.gift_questions set answer = v_answer, answered_at = now() where id = q.id;
end;
$$;

-- Server (job secret): who to email about a new question or answer. Returns the
-- other person's email and link, never the Santa's name to the giftee.
create or replace function public.gift_question_notice(p_secret text, p_question_id uuid, p_event text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  result jsonb;
begin
  if not private.check_job_secret('cron', p_secret) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  select jsonb_build_object(
    'to_email', ct.email,
    'token', i.token,
    'guest_name', i.recipient_name,
    'title', c.title,
    'category', c.category,
    'host_name', p.display_name,
    'body', case when p_event = 'asked' then q.body else q.answer end,
    'question', q.body,
    -- who is being emailed: the giftee (Santa asked) or the Santa (giftee asked); flipped for answers
    'to_role', case when (q.from_role = 'santa') = (p_event = 'asked') then 'giftee' else 'santa' end,
    'match_name', case when (q.from_role = 'santa') = (p_event = 'asked') then null else rcp.recipient_name end
  )
  into result
  from public.gift_questions q
  join public.gift_assignments a on a.giver_invitation_id = q.giver_invitation_id
  join public.invitations giver on giver.id = a.giver_invitation_id
  join public.invitations rcp on rcp.id = a.recipient_invitation_id
  join public.invitations i on i.id = case when (q.from_role = 'santa') = (p_event = 'asked') then rcp.id else giver.id end
  join public.contacts ct on ct.id = i.contact_id
  join public.cards c on c.id = q.card_id
  left join public.profiles p on p.id = c.owner_id
  where q.id = p_question_id and p_event in ('asked', 'answered')
    and ct.email is not null
    and i.guest_erased_at is null
    and not exists (select 1 from public.email_opt_outs eo where eo.email = lower(ct.email));
  return result;
end;
$$;

-- "Everyone who says yes is in": a Coming/Maybe reply puts the guest in (before
-- names are drawn). They can step out from their page. Turning the setting on
-- puts in everyone who already said yes.
create or replace function private.gift_everyone_in_reply()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status in ('accepted', 'tentative')
     and (tg_op = 'INSERT' or old.status not in ('accepted', 'tentative')) then
    update public.invitations i
       set gift_opt_in = true
      from public.cards c
     where i.id = new.invitation_id and c.id = i.card_id
       and c.gift_mode = 'secret_santa' and c.ss_everyone_in
       and c.ss_drawn_at is null and c.ss_locked_at is null
       and not i.gift_opt_in and not i.gift_excluded
       and (select g.secret_santa from private.guest_caps(i.id) g);
  end if;
  return null;
end;
$$;
drop trigger if exists responses_gift_everyone_in on public.responses;
create trigger responses_gift_everyone_in
after insert or update of status on public.responses
for each row execute function private.gift_everyone_in_reply();

create or replace function private.gift_everyone_in_card()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.ss_everyone_in and not coalesce(old.ss_everyone_in, false)
     and new.gift_mode = 'secret_santa' and new.ss_drawn_at is null and new.ss_locked_at is null then
    update public.invitations i
       set gift_opt_in = true
     where i.card_id = new.id and not i.gift_opt_in and not i.gift_excluded and i.guest_erased_at is null
       and exists (select 1 from public.responses r where r.invitation_id = i.id and r.status in ('accepted', 'tentative'))
       and (select g.secret_santa from private.guest_caps(i.id) g);
  end if;
  return null;
end;
$$;
drop trigger if exists cards_gift_everyone_in on public.cards;
create trigger cards_gift_everyone_in
after update of ss_everyone_in on public.cards
for each row execute function private.gift_everyone_in_card();

-- Guest: join or step out. v2 adds the join-by date and the host's "leave out".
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
begin
  if p_token is null or length(p_token) < 16 then
    raise exception 'Invite not found';
  end if;

  select i.id, i.gift_opt_in, i.gift_excluded, c.gift_mode, c.ss_locked_at, c.ss_drawn_at, c.ss_join_by,
         c.timezone, r.status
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
  if coalesce(p_opt_in, false) and inv.gift_excluded then
    raise exception 'Your host is running this gift exchange without you. Ask them if that''s a mistake.';
  end if;
  if coalesce(p_opt_in, false) and coalesce(inv.status::text, 'pending') not in ('accepted', 'tentative') then
    raise exception 'Reply Coming or Maybe to join the gift exchange';
  end if;
  if inv.ss_locked_at is not null and inv.gift_opt_in is distinct from coalesce(p_opt_in, false) then
    raise exception 'Names have already been drawn';
  end if;
  if coalesce(p_opt_in, false) and not inv.gift_opt_in and inv.ss_join_by is not null
     and (inv.ss_drawn_at is not null or private.card_today(inv.timezone) > inv.ss_join_by) then
    raise exception 'The gift exchange closed on %. Ask your host if you can still join.', to_char(inv.ss_join_by, 'FMMonth FMDD');
  end if;

  update public.invitations
     set gift_opt_in = coalesce(p_opt_in, false),
         gift_added_by_host = case when coalesce(p_opt_in, false) then gift_added_by_host else false end
   where id = inv.id;
  if not coalesce(p_opt_in, false) then
    delete from public.gift_shipping_addresses where invitation_id = inv.id;
  end if;

  return jsonb_build_object('opt_in', coalesce(p_opt_in, false));
end;
$$;

-- ===========================================================================
-- 3. Wish lists: idea chips, a short note, up to 15 items
-- ===========================================================================

alter table public.wishlist_items
  add column if not exists kind text not null default 'custom',
  add column if not exists idea_id text,
  add column if not exists note text;

do $$
begin
  alter table public.wishlist_items drop constraint if exists wishlist_items_position_check;
  if not exists (select 1 from pg_constraint where conname = 'wishlist_items_position_v66') then
    alter table public.wishlist_items add constraint wishlist_items_position_v66 check (position between 0 and 14);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'wishlist_items_kind_check') then
    alter table public.wishlist_items add constraint wishlist_items_kind_check
      check (kind in ('idea', 'custom') and (idea_id is null or idea_id ~ '^[a-z0-9-]{1,40}$')
             and (note is null or char_length(note) <= 120));
  end if;
end;
$$;

-- Same name and arguments as before (older pages send only label and url).
create or replace function public.save_wishlist(p_token text, p_items jsonb)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  inv_id uuid;
  item jsonb;
  pos int := 0;
  clean_label text;
  clean_url text;
  clean_note text;
  clean_idea text;
begin
  if p_token is null or length(p_token) < 16 then
    raise exception 'Invite not found';
  end if;

  select i.id into inv_id from public.invitations i where i.token = p_token;
  if inv_id is null then
    raise exception 'Invite not found';
  end if;
  if not exists (select 1 from public.invitations i join public.cards c on c.id = i.card_id
                 where i.id = inv_id and c.gift_mode = 'secret_santa') then
    raise exception 'This party does not have a gift exchange';
  end if;
  if not (select g.secret_santa from private.guest_caps(inv_id) g) then
    raise exception 'The gift exchange isn''t part of your invitation';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception 'Wish list must be a list';
  end if;
  if jsonb_array_length(p_items) > 15 then
    raise exception 'Keep your wish list to 15 items';
  end if;

  delete from public.wishlist_items where invitation_id = inv_id;

  for item in select value from jsonb_array_elements(p_items)
  loop
    clean_label := nullif(trim(coalesce(item ->> 'label', '')), '');
    clean_url := nullif(trim(coalesce(item ->> 'url', '')), '');
    clean_note := nullif(left(trim(coalesce(item ->> 'note', '')), 120), '');
    clean_idea := nullif(trim(coalesce(item ->> 'idea_id', '')), '');
    continue when clean_label is null;
    if char_length(clean_label) > 200 then
      raise exception 'Each wish can be up to 200 characters';
    end if;
    if clean_url is not null and (char_length(clean_url) > 500 or clean_url !~* '^https?://[^[:space:]]+$') then
      raise exception 'Links must start with http:// or https://';
    end if;
    if clean_idea is not null and clean_idea !~ '^[a-z0-9-]{1,40}$' then
      clean_idea := null;
    end if;
    insert into public.wishlist_items (invitation_id, position, label, url, kind, idea_id, note)
    values (inv_id, pos, clean_label, clean_url,
            case when clean_idea is not null then 'idea' else 'custom' end, clean_idea, clean_note);
    pos := pos + 1;
  end loop;

  return coalesce((
    select jsonb_agg(jsonb_build_object('label', w.label, 'url', w.url, 'kind', w.kind, 'idea_id', w.idea_id, 'note', w.note) order by w.position)
    from public.wishlist_items w where w.invitation_id = inv_id
  ), '[]'::jsonb);
end;
$$;

-- Shipping addresses: v2 "mail" cards ask everyone; "mixed" asks guests joining online.
create or replace function public.save_gift_shipping(p_token text, p_address text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  inv record;
  g record;
  v_address text := nullif(trim(p_address), '');
begin
  if p_token is null or length(p_token) < 16 then
    raise exception 'Invite not found';
  end if;
  select i.id, i.gift_opt_in, r.status, r.attend_mode, c.ss_handoff into inv
  from public.invitations i
  join public.cards c on c.id = i.card_id
  left join public.responses r on r.invitation_id = i.id
  where i.token = p_token;
  if inv.id is null then
    raise exception 'Invite not found';
  end if;

  if v_address is null then
    delete from public.gift_shipping_addresses where invitation_id = inv.id;
    return jsonb_build_object('shipping_address', null);
  end if;

  select * into g from private.guest_caps(inv.id);
  if not g.secret_santa or not inv.gift_opt_in then
    raise exception 'Join the gift exchange first';
  end if;
  if coalesce(inv.status::text, 'pending') = 'declined'
     or (inv.attend_mode = 'in_person' and coalesce(inv.ss_handoff, 'mixed') <> 'mail')
     or inv.ss_handoff = 'party' then
    raise exception 'Shipping addresses are for gifts sent by mail. You''ll swap gifts at the party.';
  end if;
  if char_length(v_address) not between 5 and 500 then
    raise exception 'Enter a full mailing address (up to 500 characters)';
  end if;

  insert into public.gift_shipping_addresses (invitation_id, address)
  values (inv.id, v_address)
  on conflict (invitation_id) do update set address = excluded.address, updated_at = now();

  return jsonb_build_object('shipping_address', v_address);
end;
$$;

-- The giver's own match, with wish list details. Same shape as before plus
-- kind/idea_id/note on wish list items and the handoff.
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
    'handoff', c.ss_handoff,
    'ship_to', (select s.address from public.gift_shipping_addresses s where s.invitation_id = rcp.id),
    'wishlist', coalesce((
      select jsonb_agg(jsonb_build_object('label', w.label, 'url', w.url, 'kind', w.kind, 'idea_id', w.idea_id, 'note', w.note) order by w.position)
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

-- Guest page extras for v2 (separate from get_public_invite so v6.5 keeps working).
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
    'closed', c.ss_join_by is not null and (c.ss_drawn_at is not null or private.card_today(c.timezone) > c.ss_join_by),
    'handoff', c.ss_handoff,
    'auto_draw', c.ss_auto_draw,
    'wishlists', c.ss_wishlists,
    'excluded', i.gift_excluded,
    'added_by_host', i.gift_added_by_host,
    'people', (select count(*) from private.gift_v2_people(c.id)),
    'i_have_gift', exists (select 1 from public.gift_progress p where p.giver_invitation_id = i.id and p.sent_at is not null),
    'has_santa', c.ss_locked_at is not null and exists (select 1 from public.gift_assignments a where a.recipient_invitation_id = i.id),
    'my_gift_arrived', exists (
      select 1 from public.gift_assignments a join public.gift_progress p on p.giver_invitation_id = a.giver_invitation_id
      where a.recipient_invitation_id = i.id and p.received_at is not null),
    -- Questions with the person I'm shopping for (I'm their Santa).
    'with_giftee', coalesce((
      select jsonb_agg(jsonb_build_object('id', q.id, 'mine', q.from_role = 'santa', 'body', q.body, 'answer', q.answer) order by q.created_at)
      from public.gift_questions q where q.giver_invitation_id = i.id
    ), '[]'::jsonb),
    -- Questions with my Santa (who stays anonymous).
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

-- Link preview extras (join-by date) for /i/<code>. Public, like get_share_preview.
create or replace function public.get_share_gift(p_code text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('join_by', c.ss_join_by, 'budget', c.gift_budget, 'currency', c.gift_currency)
  from public.cards c
  where p_code ~ '^[A-Za-z0-9]{8,16}$' and c.share_code = p_code and c.share_enabled
    and c.gift_mode = 'secret_santa' and c.ss_join_by is not null
    and private.card_today(c.timezone) <= c.ss_join_by
$$;

-- ===========================================================================
-- Email sends (daily job and right after names go out). Email only: the job
-- asks for the "email" channel, and the new kinds are never sent by text.
-- ===========================================================================

alter table public.gift_sends drop constraint if exists gift_sends_kind_check;
alter table public.gift_sends add constraint gift_sends_kind_check
  check (kind in ('match', 'reminder', 'party_day', 'sms_confirm', 'join_reminder', 'shop_nudge'));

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
  ),
  targets as (
    select d.card_id, d.invitation_id, d.kind, ch.channel
    from due d
    join public.invitations i on i.id = d.invitation_id
    join public.contacts ct on ct.id = i.contact_id
    cross join lateral (values ('email'), ('sms')) as ch(channel)
    where ch.channel = any (coalesce(p_channels, '{}'))
      and (d.kind <> 'party_day' or ch.channel = 'sms')
      and (d.kind not in ('join_reminder', 'shop_nudge') or ch.channel = 'email')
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

-- Server (job secret): tell hosts about automatic draws (done, held for review,
-- or not possible). Each outcome is claimed once.
create or replace function public.gift_claim_host_notices(p_secret text)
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
  with picked as (
    update public.cards c
       set ss_host_notice_at = now()
     where c.gift_mode = 'secret_santa' and c.ss_join_by is not null
       and c.ss_host_notice_at is null
       and (c.ss_drawn_at is not null or c.ss_draw_note is not null)
       and (now() at time zone c.timezone)::date <= c.party_date
    returning c.id, c.owner_id, c.title, c.category, c.ss_drawn_at, c.ss_locked_at, c.ss_draw_note
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'card_id', k.id,
    'to_email', u.email,
    'host_first', coalesce(p.first_name, ''),
    'title', k.title,
    'category', k.category,
    'outcome', case
      when k.ss_draw_note = 'short' then 'short'
      when k.ss_draw_note = 'households' then 'households'
      when k.ss_locked_at is null then 'held'
      else 'sent' end,
    'people', (select count(*) from public.gift_assignments a where a.card_id = k.id)
  )), '[]'::jsonb)
  into result
  from picked k
  join auth.users u on u.id = k.owner_id
  left join public.profiles p on p.id = k.owner_id
  where u.email is not null;
  return result;
end;
$$;

-- Host: "Remind guests who haven't joined" (email; at most once a day per card,
-- and each guest gets this reminder once).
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
  if c.ss_drawn_at is not null or c.ss_join_by is null or private.card_today(c.timezone) > c.ss_join_by then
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

-- Host: the two optional notes for the joining choices (spec 3.3). The in-person
-- note shows to In person and Either guests; the online note to Online guests.
create or replace function public.save_joining_notes(p_card_id uuid, p_in_person text, p_online text)
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_in text := nullif(left(trim(coalesce(p_in_person, '')), 500), '');
  v_on text := nullif(left(trim(coalesce(p_online, '')), 500), '');
begin
  if not exists (select 1 from public.cards c where c.id = p_card_id and c.owner_id = (select auth.uid())) then
    raise exception 'Card not found';
  end if;
  perform private.ensure_joining_types(p_card_id);
  update public.invite_types set guest_note = v_in where card_id = p_card_id and system_key in ('in_person', 'either');
  update public.invite_types set guest_note = v_on where card_id = p_card_id and system_key = 'online';
end;
$$;

-- ===========================================================================
-- Grants
-- ===========================================================================

revoke all on function public.gift_draw_now(uuid) from public, anon, authenticated;
revoke all on function public.gift_auto_draw_for_card(uuid) from public, anon, authenticated;
revoke all on function public.gift_auto_draw_for_token(text) from public, anon, authenticated;
revoke all on function public.gift_auto_draw_due(text) from public, anon, authenticated;
revoke all on function public.gift_send_matches(uuid) from public, anon, authenticated;
revoke all on function public.gift_set_excluded(uuid, boolean) from public, anon, authenticated;
revoke all on function public.gift_host_add_people(uuid, uuid[]) from public, anon, authenticated;
revoke all on function public.gift_group_save(uuid, text, uuid[]) from public, anon, authenticated;
revoke all on function public.gift_group_remove(uuid) from public, anon, authenticated;
revoke all on function public.gift_progress_for_host(uuid) from public, anon, authenticated;
revoke all on function public.gift_mark(text, text, boolean) from public, anon, authenticated;
revoke all on function public.gift_question_ask(text, text, text) from public, anon, authenticated;
revoke all on function public.gift_question_answer(text, uuid, text) from public, anon, authenticated;
revoke all on function public.gift_question_notice(text, uuid, text) from public, anon, authenticated;
revoke all on function public.get_invite_gift_v2(text) from public, anon, authenticated;
revoke all on function public.get_share_gift(text) from public, anon, authenticated;
revoke all on function public.gift_claim_host_notices(text) from public, anon, authenticated;
revoke all on function public.gift_queue_join_reminders(uuid) from public, anon, authenticated;
revoke all on function public.save_joining_notes(uuid, text, text) from public, anon, authenticated;
revoke all on function public.set_gift_opt_in(text, boolean) from public, anon, authenticated;
revoke all on function public.save_wishlist(text, jsonb) from public, anon, authenticated;
revoke all on function public.save_gift_shipping(text, text) from public, anon, authenticated;
revoke all on function public.get_my_secret_santa(text) from public, anon, authenticated;
revoke all on function public.gift_claim_due_sends(text, text[]) from public, anon, authenticated;

-- Hosts (signed in).
grant execute on function public.gift_draw_now(uuid) to authenticated;
grant execute on function public.gift_auto_draw_for_card(uuid) to authenticated;
grant execute on function public.gift_send_matches(uuid) to authenticated;
grant execute on function public.gift_set_excluded(uuid, boolean) to authenticated;
grant execute on function public.gift_host_add_people(uuid, uuid[]) to authenticated;
grant execute on function public.gift_group_save(uuid, text, uuid[]) to authenticated;
grant execute on function public.gift_group_remove(uuid) to authenticated;
grant execute on function public.gift_progress_for_host(uuid) to authenticated;
grant execute on function public.gift_queue_join_reminders(uuid) to authenticated;
grant execute on function public.save_joining_notes(uuid, text, text) to authenticated;
-- Guests (by their private link token).
grant execute on function public.gift_auto_draw_for_token(text) to anon, authenticated;
grant execute on function public.gift_mark(text, text, boolean) to anon, authenticated;
grant execute on function public.gift_question_ask(text, text, text) to anon, authenticated;
grant execute on function public.gift_question_answer(text, uuid, text) to anon, authenticated;
grant execute on function public.get_invite_gift_v2(text) to anon, authenticated;
grant execute on function public.get_share_gift(text) to anon, authenticated;
grant execute on function public.set_gift_opt_in(text, boolean) to anon, authenticated;
grant execute on function public.save_wishlist(text, jsonb) to anon, authenticated;
grant execute on function public.save_gift_shipping(text, text) to anon, authenticated;
grant execute on function public.get_my_secret_santa(text) to anon, authenticated;
-- Server jobs (job secret checked inside).
grant execute on function public.gift_auto_draw_due(text) to anon;
grant execute on function public.gift_question_notice(text, uuid, text) to anon;
grant execute on function public.gift_claim_host_notices(text) to anon;
grant execute on function public.gift_claim_due_sends(text, text[]) to anon;

-- ===== migrations/010_v6.7.sql =====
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

-- ===== migrations/011_v6.8.sql =====
-- YuleRSVP v6.8
--   1. Amazon gift ideas
--      - host_shop_settings: each host's own Amazon Associates tracking ID ("yourname-20").
--        Read and written only through host_shop_get / host_shop_save (signed in, own row).
--      - card_gift_picks: Amazon products a host suggests on a card (up to 12).
--      - wishlist_items.price_text: an optional price a guest typed for a wish ("$24").
--      - get_invite_shop(token): what a guest's page needs (the host's tag, the card's
--        picks, and typed prices for their own list and, once names are locked, their
--        match's list). Never returns names, emails or anything about other guests.
--   2. Joining choice: guests marked "Online" can still join Secret Santa but are never
--      in the in-person grab bag. private.guest_caps now also requires that a guest can
--      come in person for the grab bag, for custom invite types too.
-- Requires migrations/010_v6.7.sql. Safe to run more than once.

do $$
begin
  if to_regclass('public.affiliate_clicks') is null
     or to_regclass('public.contact_groups') is null
     or to_regprocedure('private.guest_caps(uuid)') is null
     or not exists (select 1 from information_schema.columns
                    where table_schema = 'public' and table_name = 'wishlist_items' and column_name = 'kind')
     or not exists (select 1 from information_schema.columns
                    where table_schema = 'public' and table_name = 'invite_types' and column_name = 'system_key') then
    raise exception 'YuleRSVP: run migrations/010_v6.7.sql first, then run this file again.';
  end if;
end;
$$;

-- ===========================================================================
-- 1. Amazon gift ideas
-- ===========================================================================

create table if not exists public.host_shop_settings (
  owner_id uuid primary key references auth.users (id) on delete cascade,
  amazon_tag text,
  updated_at timestamptz not null default now()
);

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'host_shop_settings_tag_format') then
    alter table public.host_shop_settings add constraint host_shop_settings_tag_format
      check (amazon_tag is null or amazon_tag ~ '^[A-Za-z0-9][A-Za-z0-9-]{1,38}[A-Za-z0-9]$');
  end if;
end;
$$;

alter table public.host_shop_settings enable row level security;
revoke all on table public.host_shop_settings from anon, authenticated;

create table if not exists public.card_gift_picks (
  id uuid primary key default gen_random_uuid(),
  card_id uuid not null references public.cards (id) on delete cascade,
  asin text not null,
  title text not null,
  price_text text,
  category text,
  position int not null default 0,
  created_at timestamptz not null default now(),
  unique (card_id, asin)
);

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'card_gift_picks_values') then
    alter table public.card_gift_picks add constraint card_gift_picks_values
      check (asin ~ '^[A-Z0-9]{10}$'
             and char_length(trim(title)) between 1 and 200
             and (price_text is null or char_length(price_text) <= 20)
             and (category is null or category in ('kitchen', 'apparel', 'home', 'toys', 'other')));
  end if;
end;
$$;

create index if not exists card_gift_picks_card_idx on public.card_gift_picks (card_id, position);
alter table public.card_gift_picks enable row level security;
revoke all on table public.card_gift_picks from anon, authenticated;

alter table public.wishlist_items add column if not exists price_text text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'wishlist_items_price_v68') then
    alter table public.wishlist_items add constraint wishlist_items_price_v68
      check (price_text is null or char_length(price_text) <= 20);
  end if;
end;
$$;

-- A tidy price like "$24" or "$24.99" from what someone typed, or null.
create or replace function private.clean_price(p text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  m text[];
begin
  m := regexp_match(regexp_replace(coalesce(p, ''), '([0-9]),([0-9]{3})', '\1\2', 'g'), '([0-9]{1,6}(?:[.,][0-9]{2})?)');
  if m is null then
    return null;
  end if;
  return '$' || replace(m[1], ',', '.');
end;
$$;

-- Host: their own settings.
create or replace function public.host_shop_get()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;
  return jsonb_build_object('amazon_tag', (select s.amazon_tag from public.host_shop_settings s where s.owner_id = v_uid));
end;
$$;

create or replace function public.host_shop_save(p_amazon_tag text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_tag text := nullif(trim(coalesce(p_amazon_tag, '')), '');
begin
  if v_uid is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;
  if v_tag is not null and v_tag !~ '^[A-Za-z0-9][A-Za-z0-9-]{1,38}[A-Za-z0-9]$' then
    raise exception 'That doesn''t look like an Amazon tracking ID. It usually looks like yourname-20.';
  end if;
  insert into public.host_shop_settings (owner_id, amazon_tag, updated_at)
  values (v_uid, v_tag, now())
  on conflict (owner_id) do update set amazon_tag = excluded.amazon_tag, updated_at = now();
  return jsonb_build_object('amazon_tag', v_tag);
end;
$$;

-- Host: the Amazon picks on their own card.
create or replace function public.card_gift_picks_for_host(p_card_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.cards c where c.id = p_card_id and c.owner_id = (select auth.uid())) then
    return '[]'::jsonb;
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', p.id, 'asin', p.asin, 'title', p.title, 'price', p.price_text, 'category', p.category)
                     order by p.position, p.created_at)
    from public.card_gift_picks p where p.card_id = p_card_id
  ), '[]'::jsonb);
end;
$$;

create or replace function public.card_gift_pick_add(p_card_id uuid, p_asin text, p_title text, p_price text, p_category text)
returns uuid
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_asin text := upper(trim(coalesce(p_asin, '')));
  v_title text := left(nullif(trim(regexp_replace(coalesce(p_title, ''), '[[:cntrl:]<>]', '', 'g')), ''), 200);
  v_cat text := case when p_category in ('kitchen', 'apparel', 'home', 'toys', 'other') then p_category end;
  v_id uuid;
  n int;
begin
  if not exists (select 1 from public.cards c where c.id = p_card_id and c.owner_id = (select auth.uid())) then
    raise exception 'That card could not be found.';
  end if;
  if v_asin !~ '^[A-Z0-9]{10}$' then
    raise exception 'That doesn''t look like an Amazon product link.';
  end if;
  if v_title is null then
    raise exception 'Add a short name for the gift, like "Cozy throw blanket".';
  end if;
  select id into v_id from public.card_gift_picks where card_id = p_card_id and asin = v_asin;
  if v_id is not null then
    update public.card_gift_picks
       set title = v_title, price_text = private.clean_price(p_price), category = coalesce(v_cat, category)
     where id = v_id;
    return v_id;
  end if;
  select count(*) into n from public.card_gift_picks where card_id = p_card_id;
  if n >= 12 then
    raise exception 'A card can have up to 12 gift ideas. Remove one to add another.';
  end if;
  insert into public.card_gift_picks (card_id, asin, title, price_text, category, position)
  values (p_card_id, v_asin, v_title, private.clean_price(p_price), v_cat, n)
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.card_gift_pick_remove(p_card_id uuid, p_pick_id uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.cards c where c.id = p_card_id and c.owner_id = (select auth.uid())) then
    raise exception 'That card could not be found.';
  end if;
  delete from public.card_gift_picks where id = p_pick_id and card_id = p_card_id;
  return found;
end;
$$;

-- Guest (by private link): the host's tag, the card's picks and typed prices.
create or replace function public.get_invite_shop(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  inv record;
  v_match uuid;
begin
  if p_token is null or length(p_token) < 16 then
    return null;
  end if;
  select i.id, i.card_id, c.owner_id, c.ss_locked_at into inv
  from public.invitations i join public.cards c on c.id = i.card_id
  where i.token = p_token and i.guest_erased_at is null;
  if inv.id is null then
    return null;
  end if;
  if inv.ss_locked_at is not null then
    select a.recipient_invitation_id into v_match from public.gift_assignments a where a.giver_invitation_id = inv.id;
  end if;
  return jsonb_build_object(
    'amazon_tag', (select s.amazon_tag from public.host_shop_settings s where s.owner_id = inv.owner_id),
    'picks', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'asin', p.asin, 'title', p.title, 'price', p.price_text, 'category', p.category)
                       order by p.position, p.created_at)
      from public.card_gift_picks p where p.card_id = inv.card_id), '[]'::jsonb),
    'my_prices', coalesce((
      select jsonb_object_agg(w.url, w.price_text) from public.wishlist_items w
      where w.invitation_id = inv.id and w.url is not null and w.price_text is not null), '{}'::jsonb),
    'match_prices', coalesce((
      select jsonb_object_agg(w.url, w.price_text) from public.wishlist_items w
      where v_match is not null and w.invitation_id = v_match and w.url is not null and w.price_text is not null), '{}'::jsonb)
  );
end;
$$;

-- Same name and arguments as before; now also keeps an optional typed price.
create or replace function public.save_wishlist(p_token text, p_items jsonb)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  inv_id uuid;
  item jsonb;
  pos int := 0;
  clean_label text;
  clean_url text;
  clean_note text;
  clean_idea text;
begin
  if p_token is null or length(p_token) < 16 then
    raise exception 'Invite not found';
  end if;

  select i.id into inv_id from public.invitations i where i.token = p_token;
  if inv_id is null then
    raise exception 'Invite not found';
  end if;
  if not exists (select 1 from public.invitations i join public.cards c on c.id = i.card_id
                 where i.id = inv_id and c.gift_mode = 'secret_santa') then
    raise exception 'This party does not have a gift exchange';
  end if;
  if not (select g.secret_santa from private.guest_caps(inv_id) g) then
    raise exception 'The gift exchange isn''t part of your invitation';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' then
    raise exception 'Wish list must be a list';
  end if;
  if jsonb_array_length(p_items) > 15 then
    raise exception 'Keep your wish list to 15 items';
  end if;

  delete from public.wishlist_items where invitation_id = inv_id;

  for item in select value from jsonb_array_elements(p_items)
  loop
    clean_label := nullif(trim(coalesce(item ->> 'label', '')), '');
    clean_url := nullif(trim(coalesce(item ->> 'url', '')), '');
    clean_note := nullif(left(trim(coalesce(item ->> 'note', '')), 120), '');
    clean_idea := nullif(trim(coalesce(item ->> 'idea_id', '')), '');
    continue when clean_label is null;
    if char_length(clean_label) > 200 then
      raise exception 'Each wish can be up to 200 characters';
    end if;
    if clean_url is not null and (char_length(clean_url) > 500 or clean_url !~* '^https?://[^[:space:]]+$') then
      raise exception 'Links must start with http:// or https://';
    end if;
    if clean_idea is not null and clean_idea !~ '^[a-z0-9-]{1,40}$' then
      clean_idea := null;
    end if;
    insert into public.wishlist_items (invitation_id, position, label, url, kind, idea_id, note, price_text)
    values (inv_id, pos, clean_label, clean_url,
            case when clean_idea is not null then 'idea' else 'custom' end, clean_idea, clean_note,
            case when clean_url is not null then private.clean_price(item ->> 'price') end);
    pos := pos + 1;
  end loop;

  return coalesce((
    select jsonb_agg(jsonb_build_object('label', w.label, 'url', w.url, 'kind', w.kind, 'idea_id', w.idea_id, 'note', w.note, 'price', w.price_text) order by w.position)
    from public.wishlist_items w where w.invitation_id = inv_id
  ), '[]'::jsonb);
end;
$$;

-- ===========================================================================
-- 2. Grab bag is for guests who can come in person
-- ===========================================================================

-- System types (In person / Online / Either) always carry the flags their key promises.
create or replace function private.invite_type_system_flags()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.system_key is not null then
    new.can_attend_in_person := new.system_key in ('in_person', 'either');
    new.can_join_virtually := new.system_key in ('online', 'either');
    new.sees_address := new.system_key in ('in_person', 'either');
    new.gift_grab_bag := new.system_key in ('in_person', 'either');
    new.gift_secret_santa := true;
  end if;
  return new;
end;
$$;

update public.invite_types set gift_grab_bag = false where system_key = 'online' and gift_grab_bag;

-- What a guest can actually do: their type's settings, limited by the card.
-- v6.8: the grab bag also needs the guest to be able to come in person.
create or replace function private.guest_caps(p_invitation_id uuid)
returns table (
  type_id uuid,
  type_name text,
  type_note text,
  in_person boolean,
  virtual boolean,
  sees_address boolean,
  grab_bag boolean,
  secret_santa boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    t.id,
    t.name,
    t.guest_note,
    coalesce(t.can_attend_in_person, true) and c.in_person,
    coalesce(t.can_join_virtually, true) and c.live_room_enabled,
    coalesce(t.sees_address, true) and c.in_person and char_length(trim(c.party_address)) > 0,
    coalesce(t.gift_grab_bag, true) and c.gift_grab_bag and coalesce(t.can_attend_in_person, true) and c.in_person,
    coalesce(t.gift_secret_santa, true) and c.gift_secret_santa
  from public.invitations i
  join public.cards c on c.id = i.card_id
  left join public.invite_types t
    on t.id = coalesce(i.invite_type_id, (select d.id from public.invite_types d where d.card_id = c.id and d.is_default))
  where i.id = p_invitation_id
$$;
revoke all on function private.guest_caps(uuid) from public;

-- ===========================================================================
-- Function privileges
-- ===========================================================================
revoke all on function private.clean_price(text) from public;
revoke all on function public.host_shop_get() from public, anon, authenticated;
revoke all on function public.host_shop_save(text) from public, anon, authenticated;
revoke all on function public.card_gift_picks_for_host(uuid) from public, anon, authenticated;
revoke all on function public.card_gift_pick_add(uuid, text, text, text, text) from public, anon, authenticated;
revoke all on function public.card_gift_pick_remove(uuid, uuid) from public, anon, authenticated;
revoke all on function public.get_invite_shop(text) from public, anon, authenticated;
revoke all on function public.save_wishlist(text, jsonb) from public, anon, authenticated;

-- Hosts (signed in).
grant execute on function public.host_shop_get() to authenticated;
grant execute on function public.host_shop_save(text) to authenticated;
grant execute on function public.card_gift_picks_for_host(uuid) to authenticated;
grant execute on function public.card_gift_pick_add(uuid, text, text, text, text) to authenticated;
grant execute on function public.card_gift_pick_remove(uuid, uuid) to authenticated;
-- Guests (by their private link token).
grant execute on function public.get_invite_shop(text) to anon, authenticated;
grant execute on function public.save_wishlist(text, jsonb) to anon, authenticated;

-- ===== migrations/012_v6.9.sql =====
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

-- ===========================================================================
-- v6.10 (same as migrations/013_v6.10.sql)
-- ===========================================================================
-- YuleRSVP v6.10
--   1. No waiting for a Secret Santa match after the draw. When the host draws names
--      (or the join-by date passes), everyone sees their person right away, and anyone
--      who joins after that, up to the join-by date, is matched on the spot: one pair
--      A -> B becomes A -> new -> B (a giver who hasn't bought yet is picked first).
--      Only A gets a new match (and the usual "your match changed" email).
--      A draw no longer closes joining by itself; only the join-by date does.
--   2. Mailing addresses: the host can see who has added one (never the address itself).
--      The address is still entered only by the guest and shown only to their giver.
--   3. public.yulersvp_v610() so the site can tell this update ran.
-- Requires migrations/012_v6.9.sql. Safe to run more than once. Nothing is deleted.



-- ===========================================================================
-- 1. Matched on the spot
-- ===========================================================================

-- Slot one person into a draw that already happened. Like the host's "Fix a match"
-- (private.gift_fix_add) but for a guest joining by themselves: it doesn't mark them
-- as added by the host. The caller has already turned their opt-in on.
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
    return jsonb_build_object('ok', true, 'matched', false, 'already', true);
  end if;
  if not exists (select 1 from private.gift_v2_people(p_card) p where p.invitation_id = p_inv) then
    raise exception 'Reply Coming or Maybe to join the gift exchange';
  end if;
  select i.recipient_name into v_name from public.invitations i where i.id = p_inv;
  select g.giver_invitation_id as giver, g.recipient_invitation_id as rcp into a
  from public.gift_assignments g
  left join public.gift_progress p on p.giver_invitation_id = g.giver_invitation_id
  where g.card_id = p_card
    and private.gift_hk(p_card, g.giver_invitation_id) <> v_hk
    and private.gift_hk(p_card, g.recipient_invitation_id) <> v_hk
  order by (p.sent_at is not null), gen_random_uuid()
  limit 1;
  if a.giver is null then
    raise exception 'We couldn''t match you without pairing people from the same household. Ask your host to add you.';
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

-- Guest: join or step out. v6.10: joining after the draw (up to the join-by date)
-- matches you right away. Stepping out after names are out still goes through the host.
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
  if v_join and inv.gift_excluded then
    raise exception 'Your host is running this gift exchange without you. Ask them if that''s a mistake.';
  end if;
  if v_join and coalesce(inv.status::text, 'pending') not in ('accepted', 'tentative') then
    raise exception 'Reply Coming or Maybe to join the gift exchange';
  end if;
  if v_join and not inv.gift_opt_in and inv.ss_join_by is not null
     and private.card_today(inv.timezone) > inv.ss_join_by then
    raise exception 'The gift exchange closed on %. Ask your host if you can still join.', to_char(inv.ss_join_by, 'FMMonth FMDD');
  end if;

  if v_join and not inv.gift_opt_in and inv.ss_drawn_at is not null and inv.ss_locked_at is null then
    raise exception 'Your host is checking the draw. Once names go out, join here and you''ll get your person right away.';
  end if;

  if inv.ss_locked_at is not null then
    if inv.gift_opt_in is not distinct from v_join then
      return jsonb_build_object('opt_in', v_join, 'matched', false);
    end if;
    if not v_join then
      raise exception 'Names have already been drawn. Ask your host if you need to step out.';
    end if;
    if private.card_today(inv.timezone) > inv.party_date then
      raise exception 'Names have already been drawn';
    end if;
    perform 1 from public.cards where id = inv.card_id for update;
    perform set_config('yulersvp.gift_fix', 'on', true);
    update public.invitations set gift_opt_in = true where id = inv.id;
    perform set_config('yulersvp.gift_fix', '', true);
    res := private.gift_instant_add(inv.card_id, inv.id);
    return jsonb_build_object('opt_in', true, 'matched', coalesce((res ->> 'matched')::boolean, false));
  end if;

  update public.invitations
     set gift_opt_in = v_join,
         gift_added_by_host = case when v_join then gift_added_by_host else false end
   where id = inv.id;
  if not v_join then
    delete from public.gift_shipping_addresses where invitation_id = inv.id;
  end if;
  return jsonb_build_object('opt_in', v_join, 'matched', false);
end;
$$;

-- "Everyone's in" cards: a guest who says Coming after the draw is matched right away
-- too (up to the join-by date). If they can't be fitted in, their reply still saves.
create or replace function private.gift_everyone_in_reply()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_card record;
  v_inv record;
begin
  if new.status in ('accepted', 'tentative')
     and (tg_op = 'INSERT' or old.status not in ('accepted', 'tentative')) then
    update public.invitations i
       set gift_opt_in = true
      from public.cards c
     where i.id = new.invitation_id and c.id = i.card_id
       and c.gift_mode = 'secret_santa' and c.ss_everyone_in
       and c.ss_drawn_at is null and c.ss_locked_at is null
       and not i.gift_opt_in and not i.gift_excluded
       and (select g.secret_santa from private.guest_caps(i.id) g);

    select i.id, i.card_id, i.gift_opt_in, i.gift_excluded into v_inv from public.invitations i where i.id = new.invitation_id;
    select cc.* into v_card from public.cards cc where cc.id = v_inv.card_id;
    if v_card.id is not null and v_card.gift_mode = 'secret_santa' and v_card.ss_everyone_in and v_card.ss_locked_at is not null
       and not v_inv.gift_opt_in and not v_inv.gift_excluded
       and (v_card.ss_join_by is null or private.card_today(v_card.timezone) <= v_card.ss_join_by)
       and private.card_today(v_card.timezone) <= v_card.party_date
       and (select g.secret_santa from private.guest_caps(v_inv.id) g) then
      begin
        perform set_config('yulersvp.gift_fix', 'on', true);
        update public.invitations set gift_opt_in = true where id = v_inv.id;
        perform set_config('yulersvp.gift_fix', '', true);
        perform private.gift_instant_add(v_card.id, v_inv.id);
      exception when others then
        perform set_config('yulersvp.gift_fix', '', true);
      end;
    end if;
  end if;
  return null;
end;
$$;

-- Guest page extras: "closed" now means only "past the join-by date", and
-- "instant" tells the page that joining after the draw matches you right away.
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
    'closed', c.ss_join_by is not null and private.card_today(c.timezone) > c.ss_join_by,
    'instant', true,
    'handoff', c.ss_handoff,
    'auto_draw', c.ss_auto_draw,
    'wishlists', c.ss_wishlists,
    'excluded', i.gift_excluded,
    'added_by_host', i.gift_added_by_host,
    'people', (select count(*) from private.gift_v2_people(c.id)),
    'i_have_gift', exists (select 1 from public.gift_progress p where p.giver_invitation_id = i.id and p.sent_at is not null),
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
-- 2. Mailing addresses: who has added one (host view, no address text)
-- ===========================================================================

create or replace function public.gift_address_flags(p_card_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(s.invitation_id), '[]'::jsonb)
  from public.gift_shipping_addresses s
  join public.invitations i on i.id = s.invitation_id
  join public.cards c on c.id = i.card_id
  where c.id = p_card_id and c.owner_id = (select auth.uid())
$$;

-- ===========================================================================
-- 3. Version check for the site
-- ===========================================================================

create or replace function public.yulersvp_v610()
returns boolean
language sql
immutable
set search_path = ''
as $$ select true $$;

-- ===========================================================================
-- Function privileges
-- ===========================================================================
revoke all on function public.set_gift_opt_in(text, boolean) from public, anon, authenticated;
revoke all on function public.get_invite_gift_v2(text) from public, anon, authenticated;
revoke all on function public.gift_address_flags(uuid) from public, anon, authenticated;
revoke all on function public.yulersvp_v610() from public, anon, authenticated;
revoke all on function private.gift_everyone_in_reply() from public;

grant execute on function public.set_gift_opt_in(text, boolean) to anon, authenticated;
grant execute on function public.get_invite_gift_v2(text) to anon, authenticated;
grant execute on function public.gift_address_flags(uuid) to authenticated;
grant execute on function public.yulersvp_v610() to anon, authenticated;
