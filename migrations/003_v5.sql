-- ===========================================================================
-- YuleRSVP update 5: usernames, sign-in by username, in-person / virtual
-- RSVPs, and the host-chosen virtual gathering.
--
-- Run AFTER migrations/002_v4.sql (run 002 first if you haven't). Safe to run
-- more than once. Paste the whole file into Supabase > SQL Editor > Run.
-- ===========================================================================

do $$
begin
  if not exists (
       select 1 from information_schema.columns
       where table_schema = 'public' and table_name = 'cards' and column_name = 'timezone'
     )
     or to_regclass('public.invitation_sends') is null
     or to_regprocedure('private.check_job_secret(text, text)') is null then
    raise exception 'YuleRSVP: run migrations/002_v4.sql first, then run this file again.';
  end if;
end;
$$;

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
