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
