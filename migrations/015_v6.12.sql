-- YuleRSVP v6.12
--   1. Gift reminders: at most ONE reminder email per guest per party (manual or
--      automatic), and no automatic one after the host reminded that guest in any way
--      (the reminder email or a copied group-text message). Enforced by
--      public.gift_reminders (unique index + trigger on gift_sends), not just the UI.
--   2. "Remind the N still shopping": gift_remind_claim (claims the once-only email for
--      each person who still needs to buy) and gift_remind_group_text (records that the
--      host copied a message for their own group text).
--   3. "The party is tomorrow" email, the day before (once per guest, email only).
--   4. Texts: no gift/shop text. sms_host_claim accepts only the registered kinds
--      (invitation, party-day reminder, Secret Santa) and returns the host's name, which
--      signs every text as registered ("Sent via YuleRSVP by <host>."); sms_host_name gives
--      it for the opt-in confirmation and the HELP reply (server job only).
--   5. November note to past HOSTS (email, opt-out link, off unless NOVEMBER_HOST_EMAIL=on):
--      host_email_prefs, host_november_sends, november_claim_hosts, host_email_unsubscribe.
--   6. First-sign-in tour prompt: profiles.tour_prompt_done_at, tour_prompt_state / tour_prompt_done.
--   7. public.yulersvp_v612() so the site can tell this update ran.
-- Requires migrations/014_v6.11.sql. Safe to run more than once. Nothing is deleted.

do $$
begin
  if to_regprocedure('public.yulersvp_v611()') is null
     or to_regprocedure('public.gift_status_for_host(uuid)') is null then
    raise exception 'YuleRSVP: run migrations/014_v6.11.sql first, then run this file again.';
  end if;
end;
$$;

-- ===========================================================================
-- 1. Gift reminders: once per guest per party
-- ===========================================================================

create table if not exists public.gift_reminders (
  id uuid primary key default gen_random_uuid(),
  card_id uuid not null references public.cards (id) on delete cascade,
  invitation_id uuid not null references public.invitations (id) on delete cascade,
  source text not null check (source in ('manual', 'auto')),
  channel text not null check (channel in ('email', 'group_text')),
  created_at timestamptz not null default now()
);
alter table public.gift_reminders enable row level security;
revoke all on table public.gift_reminders from public, anon, authenticated;
create index if not exists gift_reminders_card_idx on public.gift_reminders (card_id);
-- The hard limit: one reminder email per guest per party (an invitation belongs to one party).
create unique index if not exists gift_reminders_one_email on public.gift_reminders (invitation_id) where channel = 'email';
-- One group-text record per guest (copying the message again changes nothing).
create unique index if not exists gift_reminders_one_group on public.gift_reminders (invitation_id) where channel = 'group_text';

-- No automatic reminder after any manual one (checked on insert, inside the database).
create or replace function private.gift_reminders_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.source = 'auto' and exists (
    select 1 from public.gift_reminders r where r.invitation_id = new.invitation_id and r.source = 'manual') then
    raise exception 'This guest was already reminded by the host.' using errcode = '23505';
  end if;
  return new;
end;
$$;
drop trigger if exists gift_reminders_guard on public.gift_reminders;
create trigger gift_reminders_guard before insert on public.gift_reminders
for each row execute function private.gift_reminders_guard();

-- The daily job's gift nudges ('shop_nudge' a week out, 'reminder' for older cards) pass
-- through here: a nudge is dropped unless it can take the guest's one reminder email.
-- Secret Santa match emails ('match') and everything else are untouched.
create or replace function private.gift_sends_reminder_gate()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.kind not in ('shop_nudge', 'reminder') then
    return new;
  end if;
  if new.channel <> 'email' then
    return null;
  end if;
  if exists (select 1 from public.gift_reminders r where r.invitation_id = new.invitation_id) then
    return null;
  end if;
  begin
    insert into public.gift_reminders (card_id, invitation_id, source, channel)
    values (new.card_id, new.invitation_id, 'auto', 'email');
  exception when unique_violation then
    return null;
  end;
  return new;
end;
$$;
drop trigger if exists gift_sends_reminder_gate on public.gift_sends;
create trigger gift_sends_reminder_gate before insert on public.gift_sends
for each row execute function private.gift_sends_reminder_gate();

-- Who still needs to buy (Secret Santa givers with their person, grab-bag players not ready).
create or replace function private.gift_still_shopping(p_card uuid)
returns table (invitation_id uuid, kind text)
language sql
stable
security definer
set search_path = ''
as $$
  select a.giver_invitation_id, 'santa'
  from public.gift_assignments a
  join public.cards c on c.id = a.card_id
  join public.invitations i on i.id = a.giver_invitation_id
  where a.card_id = p_card and c.ss_locked_at is not null and i.guest_erased_at is null
    and not exists (select 1 from public.gift_progress p where p.giver_invitation_id = a.giver_invitation_id and p.sent_at is not null)
  union
  select gp.invitation_id, 'grab'
  from private.grab_bag_players(p_card) gp
  join public.invitations i on i.id = gp.invitation_id
  where i.guest_erased_at is null
    and not exists (select 1 from public.grab_bag_ready b where b.invitation_id = gp.invitation_id)
$$;

-- Host: claim the once-only reminder email for everyone still shopping who hasn't had one.
-- Returns who to email now, and who was skipped (already reminded, no email, unsubscribed).
create or replace function public.gift_remind_claim(p_card_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  c record;
  v_people jsonb;
  v_total int;
begin
  select * into c from public.cards where id = p_card_id and owner_id = (select auth.uid()) for update;
  if c.id is null then
    raise exception 'That card could not be found.';
  end if;
  if c.party_date < private.card_today(c.timezone) then
    raise exception 'This party has already happened.';
  end if;
  select count(*) into v_total from private.gift_still_shopping(p_card_id);
  with eligible as (
    select s.invitation_id, s.kind, i.recipient_name, ct.email, i.token
    from private.gift_still_shopping(p_card_id) s
    join public.invitations i on i.id = s.invitation_id
    join public.contacts ct on ct.id = i.contact_id
    where ct.email is not null
      and not exists (select 1 from public.email_opt_outs eo where eo.email = lower(ct.email))
      and not exists (select 1 from public.gift_reminders r where r.invitation_id = s.invitation_id and r.channel = 'email')
  ),
  claimed as (
    insert into public.gift_reminders (card_id, invitation_id, source, channel)
    select p_card_id, e.invitation_id, 'manual', 'email' from eligible e
    on conflict do nothing
    returning invitation_id
  )
  select coalesce(jsonb_agg(jsonb_build_object('invitation_id', e.invitation_id, 'name', e.recipient_name,
           'email', e.email, 'token', e.token, 'kind', e.kind) order by e.recipient_name), '[]'::jsonb)
    into v_people
  from eligible e join claimed cl on cl.invitation_id = e.invitation_id;
  update public.cards set gift_nudged_at = now() where id = p_card_id;
  return jsonb_build_object('people', v_people, 'still_shopping', v_total);
end;
$$;

-- Host copied "a message for your group text": counts as a manual reminder for everyone
-- still shopping, so no automatic email follows. Returns how many that covers.
create or replace function public.gift_remind_group_text(p_card_id uuid)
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
    raise exception 'That card could not be found.';
  end if;
  insert into public.gift_reminders (card_id, invitation_id, source, channel)
  select p_card_id, s.invitation_id, 'manual', 'group_text' from private.gift_still_shopping(p_card_id) s
  on conflict do nothing;
  get diagnostics n = row_count;
  return n;
end;
$$;

-- Host check-in: who still needs to buy, and who already had their one reminder email.
create or replace function public.gift_remind_status(p_card_id uuid)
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
    'still_shopping', (select count(*) from private.gift_still_shopping(p_card_id)),
    'can_email', (
      select count(*) from private.gift_still_shopping(p_card_id) s
      join public.invitations i on i.id = s.invitation_id
      join public.contacts ct on ct.id = i.contact_id
      where ct.email is not null
        and not exists (select 1 from public.email_opt_outs eo where eo.email = lower(ct.email))
        and not exists (select 1 from public.gift_reminders r where r.invitation_id = s.invitation_id and r.channel = 'email')),
    'emailed', (
      select count(*) from private.gift_still_shopping(p_card_id) s
      where exists (select 1 from public.gift_reminders r where r.invitation_id = s.invitation_id and r.channel = 'email')),
    'emailed_ids', coalesce((select jsonb_agg(r.invitation_id) from public.gift_reminders r where r.card_id = p_card_id and r.channel = 'email'), '[]'::jsonb),
    'group_text_at', (select max(r.created_at) from public.gift_reminders r where r.card_id = p_card_id and r.channel = 'group_text')
  );
end;
$$;

-- ===========================================================================
-- 2. Texts: only the registered kinds
-- ===========================================================================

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
    -- v6.12: no gift/shop text (not a registered message). Only the registered kinds.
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
    'party_time', to_char(inv.party_time, 'HH24:MI'),
    -- v6.12: texts are signed "Sent via YuleRSVP by <host name>." (as registered).
    'host_name', (select p.display_name from public.profiles p where p.id = (select auth.uid()))
  );
end;
$$;

-- v6.12: the host name that signs a text. By invitation token (the opt-in welcome: the host of
-- the invitation the guest opted in on), or by phone (the HELP reply: the host who last texted
-- that number, else the host whose invitation it opted in on). Server job only (secret).
create or replace function public.sms_host_name(p_secret text, p_token text default null, p_phone text default null)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v text;
begin
  if not private.check_job_secret('cron', p_secret) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if p_token is not null then
    select p.display_name into v
      from public.invitations i
      join public.cards c on c.id = i.card_id
      left join public.profiles p on p.id = c.owner_id
     where i.token = p_token;
    return v;
  end if;
  if p_phone is not null then
    select p.display_name into v
      from public.sms_sends s
      join public.cards c on c.id = s.card_id
      left join public.profiles p on p.id = c.owner_id
     where s.phone = p_phone and s.status = 'sent'
     order by s.created_at desc limit 1;
    if v is null then
      select p.display_name into v
        from public.sms_subscribers sub
        join public.cards c on c.id = sub.source_card_id
        left join public.profiles p on p.id = c.owner_id
       where sub.phone = p_phone;
    end if;
    return v;
  end if;
  return null;
end;
$$;

-- ===========================================================================
-- 3. "The party is tomorrow" email (day before, once per guest)
-- ===========================================================================

alter table public.gift_sends drop constraint if exists gift_sends_kind_check;
alter table public.gift_sends add constraint gift_sends_kind_check
  check (kind in ('match', 'reminder', 'party_day', 'sms_confirm', 'join_reminder', 'shop_nudge', 'party_morning', 'party_tomorrow'));

-- Accepted or "maybe" guests with an email who haven't unsubscribed, on the day before.
create or replace function public.party_claim_tomorrow(p_secret text)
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
  with targets as (
    select c.id as card_id, i.id as invitation_id
    from public.cards c
    join public.invitations i on i.card_id = c.id
    join public.contacts ct on ct.id = i.contact_id
    join public.responses r on r.invitation_id = i.id
    where c.party_date = private.card_today(c.timezone) + 1
      and r.status::text in ('accepted', 'tentative')
      and not i.is_host
      and i.guest_erased_at is null
      and ct.email is not null
      and not exists (select 1 from public.email_opt_outs eo where eo.email = lower(ct.email))
      and not exists (select 1 from public.gift_sends s where s.invitation_id = i.id and s.kind = 'party_tomorrow' and s.channel = 'email'
                      and (s.status = 'sent' or s.attempts >= 3 or (s.status = 'pending' and s.updated_at > now() - interval '1 hour')))
    limit 300
  ),
  claimed as (
    insert into public.gift_sends (card_id, invitation_id, kind, channel)
    select card_id, invitation_id, 'party_tomorrow', 'email' from targets
    on conflict (invitation_id, kind, channel) do update
      set status = 'pending', attempts = public.gift_sends.attempts + 1, error = null
      where public.gift_sends.attempts < 3
        and (public.gift_sends.status = 'failed'
             or (public.gift_sends.status = 'pending' and public.gift_sends.updated_at < now() - interval '1 hour'))
    returning id, card_id, invitation_id
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'send_id', cl.id, 'kind', 'party_tomorrow', 'channel', 'email',
    'to_email', ct.email, 'guest_name', i.recipient_name, 'token', i.token,
    'host_name', p.display_name, 'title', c.title, 'category', c.category,
    'party_date', c.party_date, 'party_time', c.party_time, 'party_end_time', c.party_end_time,
    'timezone', c.timezone, 'attend_mode', r.attend_mode, 'party_address', c.party_address
  )), '[]'::jsonb)
  into result
  from claimed cl
  join public.invitations i on i.id = cl.invitation_id
  join public.contacts ct on ct.id = i.contact_id
  join public.cards c on c.id = cl.card_id
  left join public.profiles p on p.id = c.owner_id
  left join public.responses r on r.invitation_id = i.id;
  return result;
end;
$$;

-- ===========================================================================
-- 4. November note to past hosts (email only, never guests)
-- ===========================================================================

create table if not exists public.host_email_prefs (
  user_id uuid primary key references auth.users (id) on delete cascade,
  unsub_token text not null unique default (replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '')),
  november_opt_out_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.host_email_prefs enable row level security;
revoke all on table public.host_email_prefs from public, anon, authenticated;

create table if not exists public.host_november_sends (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  year int not null,
  status text not null default 'pending' check (status in ('pending', 'sent', 'failed')),
  error text,
  created_at timestamptz not null default now(),
  unique (user_id, year)
);
alter table public.host_november_sends enable row level security;
revoke all on table public.host_november_sends from public, anon, authenticated;

-- Claims this year's note for past hosts (a card with a party date before today, a
-- confirmed email, not unsubscribed). Only November 1-14 (UTC); once per host per year.
create or replace function public.november_claim_hosts(p_secret text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_year int := extract(year from now() at time zone 'utc')::int;
  result jsonb;
begin
  if not private.check_job_secret('cron', p_secret) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if extract(month from now() at time zone 'utc') <> 11 or extract(day from now() at time zone 'utc') > 14 then
    return '[]'::jsonb;
  end if;
  insert into public.host_email_prefs (user_id)
  select distinct c.owner_id from public.cards c where c.party_date < current_date
  on conflict (user_id) do nothing;
  with targets as (
    select u.id as user_id
    from auth.users u
    join public.host_email_prefs hp on hp.user_id = u.id
    where u.email is not null and u.email_confirmed_at is not null
      and hp.november_opt_out_at is null
      and not exists (select 1 from public.email_opt_outs eo where eo.email = lower(u.email))
      and exists (select 1 from public.cards c where c.owner_id = u.id and c.party_date < current_date)
      and not exists (select 1 from public.host_november_sends s where s.user_id = u.id and s.year = v_year)
    limit 500
  ),
  claimed as (
    insert into public.host_november_sends (user_id, year)
    select user_id, v_year from targets
    on conflict (user_id, year) do nothing
    returning id, user_id
  )
  select coalesce(jsonb_agg(jsonb_build_object('send_id', cl.id, 'email', u.email,
           'name', coalesce(p.first_name, p.display_name), 'unsub_token', hp.unsub_token)), '[]'::jsonb)
    into result
  from claimed cl
  join auth.users u on u.id = cl.user_id
  join public.host_email_prefs hp on hp.user_id = cl.user_id
  left join public.profiles p on p.id = cl.user_id;
  return result;
end;
$$;

create or replace function public.november_finish(p_secret text, p_send_id uuid, p_ok boolean, p_error text)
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
  update public.host_november_sends
     set status = case when p_ok then 'sent' else 'failed' end, error = left(p_error, 300)
   where id = p_send_id;
end;
$$;

-- One-click unsubscribe (link in the email footer and the List-Unsubscribe header).
create or replace function public.host_email_unsubscribe(p_token text)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  n int;
begin
  if p_token is null or p_token !~ '^[0-9a-f]{64}$' then
    return false;
  end if;
  update public.host_email_prefs set november_opt_out_at = coalesce(november_opt_out_at, now()) where unsub_token = p_token;
  get diagnostics n = row_count;
  return n > 0;
end;
$$;

-- ===========================================================================
-- 5. First-sign-in tour prompt
-- ===========================================================================

alter table public.profiles add column if not exists tour_prompt_done_at timestamptz;

create or replace function public.tour_prompt_state()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select p.tour_prompt_done_at is null from public.profiles p where p.id = (select auth.uid())), false)
$$;

create or replace function public.tour_prompt_done()
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  update public.profiles set tour_prompt_done_at = coalesce(tour_prompt_done_at, now()) where id = (select auth.uid())
$$;

-- ===========================================================================
-- 6. Version check
-- ===========================================================================

create or replace function public.yulersvp_v612()
returns boolean
language sql
immutable
set search_path = ''
as $$ select true $$;

-- ===========================================================================
-- Function privileges
-- ===========================================================================
revoke all on function private.gift_still_shopping(uuid) from public, anon, authenticated;
revoke all on function public.gift_remind_claim(uuid) from public, anon, authenticated;
revoke all on function public.gift_remind_group_text(uuid) from public, anon, authenticated;
revoke all on function public.gift_remind_status(uuid) from public, anon, authenticated;
revoke all on function public.sms_host_claim(uuid, text) from public, anon, authenticated;
revoke all on function public.sms_host_name(text, text, text) from public, anon, authenticated;
revoke all on function public.party_claim_tomorrow(text) from public, anon, authenticated;
revoke all on function public.november_claim_hosts(text) from public, anon, authenticated;
revoke all on function public.november_finish(text, uuid, boolean, text) from public, anon, authenticated;
revoke all on function public.host_email_unsubscribe(text) from public, anon, authenticated;
revoke all on function public.tour_prompt_state() from public, anon, authenticated;
revoke all on function public.tour_prompt_done() from public, anon, authenticated;
revoke all on function public.yulersvp_v612() from public, anon, authenticated;

grant execute on function public.gift_remind_claim(uuid) to authenticated;
grant execute on function public.gift_remind_group_text(uuid) to authenticated;
grant execute on function public.gift_remind_status(uuid) to authenticated;
grant execute on function public.sms_host_claim(uuid, text) to authenticated;
grant execute on function public.sms_host_name(text, text, text) to anon;
grant execute on function public.party_claim_tomorrow(text) to anon;
grant execute on function public.november_claim_hosts(text) to anon;
grant execute on function public.november_finish(text, uuid, boolean, text) to anon;
grant execute on function public.host_email_unsubscribe(text) to anon, authenticated;
grant execute on function public.tour_prompt_state() to authenticated;
grant execute on function public.tour_prompt_done() to authenticated;
grant execute on function public.yulersvp_v612() to anon, authenticated;
