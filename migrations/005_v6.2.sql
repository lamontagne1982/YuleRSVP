-- ===========================================================================
-- YuleRSVP update 6.2: texting matches the registered Twilio A2P 10DLC
-- campaign exactly.
--
--   1. The host enters a guest's mobile number and sends ONE confirmation
--      request ("<Host> invited you to a party on YuleRSVP. Reply YES ...").
--   2. Nothing else is texted until the guest replies YES.
--   3. On YES the guest gets their invitation link automatically.
--   4. Afterwards the host may send a party-day reminder or a Secret Santa
--      notice, to YES guests only.
--
-- invitations.sms_opt_in_at now means "the guest replied YES" (time of the
-- reply). Guest self opt-in from the invitation page (v6/v6.1 checkbox) is
-- retired; set_sms_consent can only turn texts OFF now.
--
-- Run in Supabase > SQL Editor after migrations/004_v6.sql. Safe to run more
-- than once. If 004 is missing this file stops at the top and changes nothing.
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
-- Columns and the text log
-- ---------------------------------------------------------------------------

alter table public.invitations
  add column if not exists sms_confirm_sent_at timestamptz;

comment on column public.invitations.sms_phone is
  'Guest mobile (E.164, +1 only for new numbers) entered by the host for the YES confirmation flow.';
comment on column public.invitations.sms_opt_in_at is
  'When the guest replied YES to the confirmation text (v6.2). Null = not confirmed.';
comment on column public.invitations.sms_confirm_sent_at is
  'When the last confirmation request text was accepted by Twilio.';

-- Every text the app sends, one row per send (rate limits and host status).
create table if not exists public.sms_sends (
  id uuid primary key default gen_random_uuid(),
  card_id uuid not null references public.cards (id) on delete cascade,
  invitation_id uuid not null references public.invitations (id) on delete cascade,
  phone text not null check (phone ~ '^\+1[0-9]{10}$'),
  kind text not null check (kind in ('confirm_request', 'invitation', 'reminder', 'santa')),
  status text not null default 'pending' check (status in ('pending', 'sent', 'failed')),
  provider_id text,
  error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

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
-- Guard: hosts can't write text-consent columns directly through the API
-- (they'd otherwise be able to mark a guest as "replied YES"). The functions
-- below are security definer, so they run as the owner and pass.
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
         or new.sms_consent_version is not null or new.sms_confirm_sent_at is not null then
        raise exception 'Text settings can only be changed by YuleRSVP.' using errcode = '42501';
      end if;
    elsif new.sms_phone is distinct from old.sms_phone
       or new.sms_opt_in_at is distinct from old.sms_opt_in_at
       or new.sms_opt_out_at is distinct from old.sms_opt_out_at
       or new.sms_consent_version is distinct from old.sms_consent_version
       or new.sms_confirm_count is distinct from old.sms_confirm_count
       or new.sms_confirm_sent_at is distinct from old.sms_confirm_sent_at then
      raise exception 'Text settings can only be changed by YuleRSVP.' using errcode = '42501';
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

-- ---------------------------------------------------------------------------
-- Retire the v6/v6.1 guest checkbox opt-in
-- ---------------------------------------------------------------------------

-- Checkbox opt-ins never replied YES, so they are not confirmed under the
-- campaign. The number stays so the host can send the confirmation request.
update public.invitations
   set sms_opt_in_at = null
 where sms_opt_in_at is not null
   and sms_opt_out_at is null
   and coalesce(sms_consent_version, '') not like 'sms-v3%';

-- The checkbox confirmation text is gone.
drop function if exists public.sms_claim_confirmation(text, text);

-- Guest (invite page / preferences page): turn texts OFF. Turning them on
-- happens only by replying YES to the host's confirmation text.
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
  select i.id, i.sms_phone into inv from public.invitations i where i.token = p_token;
  if inv.id is null then
    raise exception 'Invite not found';
  end if;
  if coalesce(p_opt_in, false) then
    raise exception 'Texts start when your host texts you and you reply YES.';
  end if;

  update public.invitations
     set sms_opt_out_at = case when sms_phone is not null then now() else sms_opt_out_at end
   where id = inv.id;
  if inv.sms_phone is not null then
    insert into public.sms_opt_outs (phone, source) values (inv.sms_phone, 'web')
    on conflict (phone) do nothing;
  end if;

  return jsonb_build_object('opted_in', false, 'phone_last4', right(inv.sms_phone, 4), 'send_confirmation', false);
end;
$$;

-- ---------------------------------------------------------------------------
-- Twilio webhook (anon + job secret)
-- ---------------------------------------------------------------------------

-- STOP: opt the number out everywhere. START: lift the opt-out and restore
-- invitations where the guest had replied YES. HELP: nothing to record.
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
    update public.invitations set sms_opt_out_at = null
     where sms_phone = p_phone and sms_opt_out_at is not null
       and sms_opt_in_at is not null and guest_erased_at is null;
    get diagnostics n = row_count;
  elsif p_action <> 'help' then
    raise exception 'Unknown action';
  end if;

  return jsonb_build_object('invitations', n);
end;
$$;

-- YES: confirm every invitation waiting on this number (a confirmation request
-- was sent, no YES yet, not opted out, party not over) and claim one
-- invitation text per confirmed invitation. Unknown or opted-out number: [].
create or replace function public.sms_record_yes(p_secret text, p_phone text)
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
  if p_phone is null or p_phone !~ '^\+1[0-9]{10}$' then
    return '[]'::jsonb;
  end if;
  if exists (select 1 from public.sms_opt_outs o where o.phone = p_phone) then
    return '[]'::jsonb;
  end if;

  with waiting as (
    select i.id, i.card_id
    from public.invitations i
    join public.cards c on c.id = i.card_id
    where i.sms_phone = p_phone
      and i.sms_opt_in_at is null
      and i.sms_opt_out_at is null
      and i.guest_erased_at is null
      and i.sms_confirm_sent_at is not null
      and c.party_date >= (now() at time zone c.timezone)::date
    for update of i
  ),
  confirmed as (
    update public.invitations i
       set sms_opt_in_at = now(), sms_consent_version = 'sms-v3-yes-2026-12'
      from waiting w
     where i.id = w.id
    returning i.id, i.card_id, i.token
  ),
  claimed as (
    insert into public.sms_sends (card_id, invitation_id, phone, kind)
    select card_id, id, p_phone, 'invitation' from confirmed
    returning id, invitation_id
  )
  select coalesce(jsonb_agg(jsonb_build_object('send_id', cl.id, 'token', cf.token, 'to_phone', p_phone)), '[]'::jsonb)
    into result
  from claimed cl join confirmed cf on cf.id = cl.invitation_id;

  return result;
end;
$$;

-- ---------------------------------------------------------------------------
-- Host (signed in): claim a text before sending it. Every rule lives here,
-- so the app can't send anything the campaign doesn't allow.
--   confirm_request  number is new or unconfirmed; not STOPped; party not over;
--                    max 3 per guest+number; at most once per 24 hours
--   invitation       only after YES, and only if the automatic one failed
--   reminder         only after YES; card has a start time; party day only; once
--   santa            only after YES; guest has a locked Secret Santa match; once
-- ---------------------------------------------------------------------------

create or replace function public.sms_host_claim(p_invitation_id uuid, p_kind text, p_phone text default null)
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

  select i.id, i.card_id, i.token, i.sms_phone, i.sms_opt_in_at, i.sms_opt_out_at, i.guest_erased_at,
         c.party_date, c.party_time, c.timezone, c.ss_locked_at
    into inv
  from public.invitations i
  join public.cards c on c.id = i.card_id
  where i.id = p_invitation_id and c.owner_id = v_uid
  for update of i;

  if inv.id is null then
    raise exception 'That guest could not be found.';
  end if;
  if inv.guest_erased_at is not null then
    raise exception 'This guest erased their details, so they can''t be texted.';
  end if;
  v_today := (now() at time zone inv.timezone)::date;

  if p_kind = 'confirm_request' then
    v_phone := coalesce(nullif(trim(p_phone), ''), inv.sms_phone);
    if v_phone is null or v_phone !~ '^\+1[0-9]{10}$' then
      raise exception 'Enter a US or Canadian mobile number, like (555) 123-4567.';
    end if;
    if exists (select 1 from public.sms_opt_outs o where o.phone = v_phone) then
      raise exception 'That number replied STOP, so YuleRSVP can''t text it. They can reply START to opt back in.';
    end if;
    if inv.party_date < v_today then
      raise exception 'This party has already happened.';
    end if;
    if v_phone is distinct from inv.sms_phone then
      update public.invitations
         set sms_phone = v_phone, sms_opt_in_at = null, sms_opt_out_at = null,
             sms_consent_version = null, sms_confirm_sent_at = null
       where id = inv.id;
      inv.sms_opt_in_at := null;
      inv.sms_opt_out_at := null;
    end if;
    if inv.sms_opt_out_at is not null then
      raise exception 'This guest turned texts off.';
    end if;
    if inv.sms_opt_in_at is not null then
      raise exception 'This guest already replied YES.';
    end if;
    select count(*), max(s.created_at) into n, v_last
    from public.sms_sends s
    where s.invitation_id = inv.id and s.phone = v_phone and s.kind = 'confirm_request'
      and s.status in ('sent', 'pending');
    if n >= 3 then
      raise exception 'You''ve sent this guest 3 confirmation texts, the most allowed. Share their link another way.';
    end if;
    if v_last is not null and v_last > now() - interval '24 hours' then
      raise exception 'You can resend the confirmation text once every 24 hours.';
    end if;

  elsif p_kind in ('invitation', 'reminder', 'santa') then
    v_phone := inv.sms_phone;
    if v_phone is null or v_phone !~ '^\+1[0-9]{10}$' or inv.sms_opt_in_at is null or inv.sms_opt_out_at is not null
       or exists (select 1 from public.sms_opt_outs o where o.phone = v_phone) then
      raise exception 'Only guests who replied YES can get this text.';
    end if;
    if p_kind = 'invitation' then
      if exists (select 1 from public.sms_sends s where s.invitation_id = inv.id and s.kind = 'invitation'
                   and (s.status = 'sent' or (s.status = 'pending' and s.created_at > now() - interval '10 minutes'))) then
        raise exception 'This guest already has their invitation link.';
      end if;
    elsif p_kind = 'reminder' then
      if inv.party_time is null then
        raise exception 'Add a start time to the card first. The reminder text includes it.';
      end if;
      if inv.party_date <> v_today then
        raise exception 'The reminder says "today", so it can be sent only on the day of the party.';
      end if;
    else
      if inv.ss_locked_at is null or not exists (
        select 1 from public.gift_assignments a where a.giver_invitation_id = inv.id) then
        raise exception 'This guest doesn''t have a Secret Santa match yet.';
      end if;
      if inv.party_date < v_today then
        raise exception 'This party has already happened.';
      end if;
    end if;
    if p_kind <> 'invitation' and exists (
      select 1 from public.sms_sends s where s.invitation_id = inv.id and s.kind = p_kind
        and (s.status = 'sent' or (s.status = 'pending' and s.created_at > now() - interval '10 minutes'))) then
      raise exception 'You already sent this text to this guest.';
    end if;

  else
    raise exception 'Unknown text';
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

-- Host (signed in, own card) or server with the job secret: record the result.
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
  select ss.id, ss.invitation_id, ss.kind, c.owner_id into s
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

  if coalesce(p_ok, false) and s.kind = 'confirm_request' then
    update public.invitations set sms_confirm_sent_at = now() where id = s.invitation_id;
  end if;
end;
$$;

-- Host: text status for every guest on a card (the host entered these numbers).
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
    'invitation_id', i.id,
    'phone', i.sms_phone,
    'confirmed_at', i.sms_opt_in_at,
    'opted_out', i.sms_opt_out_at is not null
                 or (i.sms_phone is not null and exists (select 1 from public.sms_opt_outs o where o.phone = i.sms_phone)),
    'erased', i.guest_erased_at is not null,
    'confirm_count', (select count(*) from public.sms_sends s where s.invitation_id = i.id and s.phone = i.sms_phone
                        and s.kind = 'confirm_request' and s.status in ('sent', 'pending')),
    'last_confirm_at', (select max(s.created_at) from public.sms_sends s where s.invitation_id = i.id and s.phone = i.sms_phone
                        and s.kind = 'confirm_request' and s.status in ('sent', 'pending')),
    'invitation_sent', exists (select 1 from public.sms_sends s where s.invitation_id = i.id and s.kind = 'invitation' and s.status = 'sent'),
    'reminder_sent_at', (select max(s.created_at) from public.sms_sends s where s.invitation_id = i.id and s.kind = 'reminder' and s.status = 'sent'),
    'santa_sent_at', (select max(s.created_at) from public.sms_sends s where s.invitation_id = i.id and s.kind = 'santa' and s.status = 'sent'),
    'has_match', c.ss_locked_at is not null and exists (select 1 from public.gift_assignments a where a.giver_invitation_id = i.id),
    'last_error', (select s.error from public.sms_sends s where s.invitation_id = i.id order by s.created_at desc limit 1)
  )), '[]'::jsonb)
  into result
  from public.invitations i
  join public.cards c on c.id = i.card_id
  where i.card_id = p_card_id;
  return result;
end;
$$;

-- ---------------------------------------------------------------------------
-- Function privileges
-- ---------------------------------------------------------------------------

revoke all on function public.set_sms_consent(text, boolean, text, text) from public, anon, authenticated;
revoke all on function public.sms_record_keyword(text, text, text) from public, anon, authenticated;
revoke all on function public.sms_record_yes(text, text) from public, anon, authenticated;
revoke all on function public.sms_host_claim(uuid, text, text) from public, anon, authenticated;
revoke all on function public.sms_finish_send(uuid, boolean, text, text, text) from public, anon, authenticated;
revoke all on function public.card_sms_overview(uuid) from public, anon, authenticated;

grant execute on function public.set_sms_consent(text, boolean, text, text) to anon, authenticated;
grant execute on function public.sms_host_claim(uuid, text, text) to authenticated;
grant execute on function public.card_sms_overview(uuid) to authenticated;
-- anon + job secret (Twilio webhook); hosts finish their own sends signed in.
grant execute on function public.sms_record_keyword(text, text, text) to anon;
grant execute on function public.sms_record_yes(text, text) to anon;
grant execute on function public.sms_finish_send(uuid, boolean, text, text, text) to anon, authenticated;
