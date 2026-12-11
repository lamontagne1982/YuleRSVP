-- YuleRSVP v6.20
--   1. The invite link preview names the host in full ("Daniel Lamontagne invited you").
--      get_share_preview gains host_full (the name the host typed on their profile, first and
--      last). host_short stays for older pages. Still no address and nothing about any guest.
--   2. Find my invitation from the home page: public.find_my_invitations (server only, with the
--      job secret and a keyed hash of the visitor's IP). A guest types the email or phone number
--      their invitation went to and gets back only their own invitations: party, host's full name,
--      date and time, their own private link and, when the party has a video call, the party's
--      7-digit phone code. Never other guests, notes, addresses or host controls.
--      Limits: 8 tries per visitor per 15 minutes, 5 per email or phone per hour (from any
--      visitor), 600 site-wide per 15 minutes. Only valid-looking entries count.
--   3. Parties you're invited to (signed in): public.my_invitations_v620 returns what
--      my_invitations returned plus the host's full name, the guest's own link and phone code,
--      matched on the account's confirmed email (and confirmed phone number, if the account has
--      one). Parties the person hosts are left out.
--   4. public.yulersvp_v620() so the site can tell this update ran.
-- Requires migrations/016_v6.16.sql. Safe to run more than once. Adds one private table for the
-- lookup limits; nothing existing is changed or deleted.

do $$
begin
  if to_regprocedure('public.yulersvp_v616()') is null then
    raise exception 'YuleRSVP: run migrations/016_v6.16.sql first, then run this file again.';
  end if;
end;
$$;

-- ===========================================================================
-- 1. The host's full name, for guests
-- ===========================================================================

-- The name the host typed (first + last), cleaned. Null when there is no real name
-- (an email, a web address, digits or underscores), so callers say "You're invited".
create or replace function private.host_full_name(p_first text, p_last text, p_display text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  typed text := trim(concat_ws(' ', nullif(trim(coalesce(p_first, '')), ''), nullif(trim(coalesce(p_last, '')), '')));
  n text;
begin
  n := coalesce(nullif(typed, ''), coalesce(p_display, ''));
  n := trim(regexp_replace(regexp_replace(regexp_replace(n, '<[^>]*>', '', 'g'), '[[:cntrl:]<>"\\]', '', 'g'), '\s+', ' ', 'g'));
  if n = '' or n ~ '@' or n ~* '^(https?:|www\.)' or n ~ '[0-9_]' then
    return null;
  end if;
  return left(n, 60);
end;
$$;
revoke all on function private.host_full_name(text, text, text) from public;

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
      'host_full', private.host_full_name(p.first_name, p.last_name, p.display_name),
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
-- 2. Find my invitation (home page)
-- ===========================================================================

create table if not exists private.lookup_attempts (
  id bigint generated always as identity primary key,
  ip_hash text not null,
  value_hash text not null,
  created_at timestamptz not null default now()
);
create index if not exists lookup_attempts_created_idx on private.lookup_attempts (created_at);
create index if not exists lookup_attempts_ip_idx on private.lookup_attempts (ip_hash, created_at);
create index if not exists lookup_attempts_value_idx on private.lookup_attempts (value_hash, created_at);
revoke all on table private.lookup_attempts from public;

-- One invitation, as its own guest may see it (shared by the two functions below).
create or replace function private.invitation_summary(p_invitation_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  r record;
  g record;
begin
  select i.id, i.token, i.recipient_name, c.id as card_id, c.title, c.category, c.party_date,
         c.party_time, c.party_end_time, c.timezone, p.first_name, p.last_name, p.display_name,
         coalesce(rs.status::text, 'pending') as status, rs.attend_mode
    into r
  from public.invitations i
  join public.cards c on c.id = i.card_id
  left join public.profiles p on p.id = c.owner_id
  left join public.responses rs on rs.invitation_id = i.id
  where i.id = p_invitation_id;
  if r.id is null then
    return null;
  end if;
  select * into g from private.guest_caps(r.id);
  return jsonb_build_object(
    'token', r.token,
    'guest_name', r.recipient_name,
    'title', r.title,
    'category', r.category,
    'host_name', private.host_full_name(r.first_name, r.last_name, r.display_name),
    'party_date', r.party_date,
    'party_time', to_char(r.party_time, 'HH24:MI'),
    'party_end_time', to_char(r.party_end_time, 'HH24:MI'),
    'timezone', r.timezone,
    'status', r.status,
    'attend_mode', r.attend_mode,
    'in_person', coalesce(g.in_person, false),
    'online', coalesce(g.virtual, false),
    'dialin_code', case when coalesce(g.virtual, false) then private.card_dialin_code(r.card_id) end,
    'today', private.card_today(r.timezone) = r.party_date,
    'past', private.card_today(r.timezone) > r.party_date
  );
end;
$$;
revoke all on function private.invitation_summary(uuid) from public;

-- Returns {status:'match', items:[...]} | {status:'no_match'} | {status:'limited'} | {status:'invalid'}.
create or replace function public.find_my_invitations(p_secret text, p_ip_hash text, p_value text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_email text;
  v_phone text;
  v_hash text;
  n_ip int;
  n_value int;
  n_all int;
  v_items jsonb;
begin
  if not private.check_job_secret('cron', p_secret) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if nullif(trim(coalesce(p_ip_hash, '')), '') is null or char_length(p_ip_hash) > 64 then
    return jsonb_build_object('status', 'invalid');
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
  v_hash := encode(extensions.digest(coalesce(v_email, v_phone), 'sha256'), 'hex');

  delete from private.lookup_attempts where created_at < now() - interval '1 day';
  select count(*) filter (where ip_hash = p_ip_hash and created_at > now() - interval '15 minutes'),
         count(*) filter (where value_hash = v_hash),
         count(*) filter (where created_at > now() - interval '15 minutes')
    into n_ip, n_value, n_all
  from private.lookup_attempts
  where created_at > now() - interval '1 hour';
  if n_ip >= 8 or n_value >= 5 or n_all >= 600 then
    return jsonb_build_object('status', 'limited');
  end if;
  insert into private.lookup_attempts (ip_hash, value_hash) values (p_ip_hash, v_hash);

  select jsonb_agg(private.invitation_summary(m.id) order by m.party_date, m.created_at)
    into v_items
  from (
    select i.id, c.party_date, i.created_at
    from public.invitations i
    join public.contacts ct on ct.id = i.contact_id
    join public.cards c on c.id = i.card_id
    where i.guest_erased_at is null
      and not coalesce(i.is_host, false)
      and c.party_date >= private.card_today(c.timezone) - 1
      and ((v_email is not null and private.norm_email(ct.email) = v_email)
        or (v_phone is not null and (private.norm_phone(ct.phone) = v_phone or i.sms_phone = v_phone)))
    order by c.party_date, i.created_at
    limit 8
  ) m;

  if v_items is null then
    return jsonb_build_object('status', 'no_match');
  end if;
  return jsonb_build_object('status', 'match', 'items', v_items);
end;
$$;

-- ===========================================================================
-- 3. Parties you're invited to (signed in)
-- ===========================================================================

-- The account's confirmed phone number (Supabase keeps it as digits, e.g. 15551234567), or null.
create or replace function private.my_verified_phone()
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v text;
begin
  select private.norm_phone(nullif(trim(u.phone), '')) into v
  from auth.users u
  where u.id = (select auth.uid()) and u.phone_confirmed_at is not null;
  return v;
exception when undefined_column then
  return null;
end;
$$;
revoke all on function private.my_verified_phone() from public;

create or replace function public.my_invitations_v620()
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_email text;
  v_phone text;
begin
  if v_uid is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;
  v_email := private.my_verified_email();
  v_phone := private.my_verified_phone();
  if v_email is null and v_phone is null then
    return jsonb_build_object('verified', false, 'items', '[]'::jsonb);
  end if;
  return jsonb_build_object('verified', true, 'items', coalesce((
    select jsonb_agg(private.invitation_summary(m.id) order by m.today desc, m.past, m.party_date)
    from (
      select i.id, c.party_date,
             private.card_today(c.timezone) = c.party_date as today,
             private.card_today(c.timezone) > c.party_date as past
      from public.invitations i
      join public.contacts ct on ct.id = i.contact_id
      join public.cards c on c.id = i.card_id
      where i.guest_erased_at is null
        and not coalesce(i.is_host, false)
        and c.owner_id <> v_uid
        and c.party_date >= private.card_today(c.timezone) - 60
        and ((v_email is not null and (lower(trim(ct.email)) = v_email or private.norm_email(ct.email) = private.norm_email(v_email)))
          or (v_phone is not null and (private.norm_phone(ct.phone) = v_phone or i.sms_phone = v_phone)))
      limit 50
    ) m
  ), '[]'::jsonb));
end;
$$;

-- ===========================================================================
-- 4. Version check
-- ===========================================================================

create or replace function public.yulersvp_v620()
returns boolean
language sql
immutable
set search_path = ''
as $$ select true $$;

-- ===========================================================================
-- Function privileges
-- ===========================================================================
revoke all on function public.get_share_preview(text) from public, anon, authenticated;
revoke all on function public.find_my_invitations(text, text, text) from public, anon, authenticated;
revoke all on function public.my_invitations_v620() from public, anon, authenticated;
revoke all on function public.yulersvp_v620() from public, anon, authenticated;

grant execute on function public.get_share_preview(text) to anon, authenticated;
-- anon + job secret (the site's server only).
grant execute on function public.find_my_invitations(text, text, text) to anon, authenticated;
grant execute on function public.my_invitations_v620() to authenticated;
grant execute on function public.yulersvp_v620() to anon, authenticated;
