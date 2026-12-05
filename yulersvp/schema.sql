-- YuleRSVP initial schema
-- Paste into the Supabase SQL editor and run once on a fresh project.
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
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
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
    'special_instructions', c.special_instructions,
    'host_name', p.display_name,
    'rsvp_status', r.status,
    'rsvp_note', r.note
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

revoke all on function public.get_public_invite(text) from public;
revoke all on function public.submit_public_rsvp(text, public.rsvp_status, text) from public;
grant execute on function public.get_public_invite(text) to anon, authenticated;
grant execute on function public.submit_public_rsvp(text, public.rsvp_status, text) to anon, authenticated;
