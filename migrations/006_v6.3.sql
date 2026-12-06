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
