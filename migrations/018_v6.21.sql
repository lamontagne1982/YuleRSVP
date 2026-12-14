-- YuleRSVP v6.21
--   1. Two kinds of party: cards.party_kind ('gathering' or 'online'). Existing cards become
--      Gatherings, except cards that are online only, or that already use breakout rooms or
--      shared recipes while the party has a video room: those become Online Parties.
--   2. Who's bringing what (optional, off by default): cards.bring_list_enabled and
--      public.bring_items. Guests claim a dish or item by their private link; the host and
--      co-hosts see the list.
--   3. Optional animated background per card: cards.animated_background ('none' by default,
--      or 'auto' to follow the occasion).
--   4. Co-hosts: public.card_cohosts. The creator invites a co-host by email; the co-host signs in
--      with their own account (confirmed email) and can see replies, share the link, send invites
--      and reminders, and add or remove guests. Only the creator can delete the party or remove a
--      co-host. Co-hosts never see the creator's other parties or contacts beyond this party's guests.
--   Everything is ADDITIVE: new columns with defaults, new tables, new functions, new policies.
--   No table, column, policy or function signature that v6.20 uses is dropped or renamed, so
--   v6.20 keeps working against this database.
-- Requires migrations/017_v6.20.sql. Safe to run more than once.

do $$
begin
  if to_regprocedure('public.yulersvp_v620()') is null then
    raise exception 'YuleRSVP: run migrations/017_v6.20.sql first, then run this file again.';
  end if;
end;
$$;

-- ===========================================================================
-- 1. Two kinds of party
-- ===========================================================================
alter table public.cards add column if not exists party_kind text;
alter table public.cards add column if not exists bring_list_enabled boolean not null default false;
alter table public.cards add column if not exists animated_background text not null default 'none';

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'cards_party_kind_values') then
    alter table public.cards add constraint cards_party_kind_values check (party_kind is null or party_kind in ('gathering', 'online'));
  end if;
  if not exists (select 1 from pg_constraint where conname = 'cards_animated_background_values') then
    alter table public.cards add constraint cards_animated_background_values check (animated_background in ('none', 'auto'));
  end if;
end;
$$;

-- Existing cards (only those not decided yet, so running again changes nothing).
update public.cards c
set party_kind = case
  when c.in_person = false and c.live_room_enabled then 'online'
  when c.live_room_enabled and (
    exists (select 1 from public.live_breakouts b where b.card_id = c.id)
    or exists (select 1 from public.shared_items s where s.card_id = c.id and s.kind in ('recipe', 'pdf'))
  ) then 'online'
  else 'gathering'
end
where c.party_kind is null;

alter table public.cards alter column party_kind set default 'gathering';

-- ===========================================================================
-- 2. Co-hosts
-- ===========================================================================
create table if not exists public.card_cohosts (
  id uuid primary key default gen_random_uuid(),
  card_id uuid not null references public.cards (id) on delete cascade,
  email text not null check (char_length(email) between 3 and 254 and email = lower(email) and position('@' in email) > 1),
  user_id uuid references auth.users (id) on delete set null,
  invited_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  accepted_at timestamptz
);
create unique index if not exists card_cohosts_card_email_uq on public.card_cohosts (card_id, email);
create index if not exists card_cohosts_user_idx on public.card_cohosts (user_id);
alter table public.card_cohosts enable row level security;
revoke all on table public.card_cohosts from anon, authenticated;

-- The signed-in person manages this card: they created it, or they are an accepted co-host.
create or replace function private.manages_card(p_card uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (select auth.uid()) is not null and (
    exists (select 1 from public.cards c where c.id = p_card and c.owner_id = (select auth.uid()))
    or exists (select 1 from public.card_cohosts h where h.card_id = p_card and h.user_id = (select auth.uid()))
  )
$$;
revoke all on function private.manages_card(uuid) from public;
-- Policies run as the signed-in user, so that user must be allowed to call this check.
grant usage on schema private to authenticated;
grant execute on function private.manages_card(uuid) to authenticated;

create or replace function private.owns_card(p_card uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.cards c where c.id = p_card and c.owner_id = (select auth.uid()))
$$;
revoke all on function private.owns_card(uuid) from public;

-- Link pending invitations to this account, by its confirmed email.
create or replace function private.claim_cohost_invites()
returns void
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_email text := private.my_verified_email();
begin
  if v_email is null or (select auth.uid()) is null then
    return;
  end if;
  update public.card_cohosts h
  set user_id = (select auth.uid()), accepted_at = coalesce(h.accepted_at, now())
  where h.user_id is null and h.email = v_email;
end;
$$;
revoke all on function private.claim_cohost_invites() from public;

-- Co-hosts can read the cards they help with (never delete them: delete stays owner only).
drop policy if exists "Co-hosts read the cards they help with" on public.cards;
create policy "Co-hosts read the cards they help with" on public.cards for select to authenticated
using (exists (select 1 from public.card_cohosts h where h.card_id = cards.id and h.user_id = (select auth.uid())));

drop policy if exists "Co-hosts update the cards they help with" on public.cards;
create policy "Co-hosts update the cards they help with" on public.cards for update to authenticated
using (exists (select 1 from public.card_cohosts h where h.card_id = cards.id and h.user_id = (select auth.uid())))
with check (exists (select 1 from public.card_cohosts h where h.card_id = cards.id and h.user_id = (select auth.uid())));

-- A co-host can't hand the party to someone else or change who created it.
create or replace function private.guard_card_owner()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.owner_id is distinct from old.owner_id then
    raise exception 'The creator of a party cannot be changed';
  end if;
  return new;
end;
$$;
drop trigger if exists cards_guard_owner on public.cards;
create trigger cards_guard_owner before update on public.cards
for each row execute function private.guard_card_owner();

-- Guests of those cards, and their replies.
drop policy if exists "Co-hosts manage guests on the cards they help with" on public.invitations;
create policy "Co-hosts manage guests on the cards they help with" on public.invitations for all to authenticated
using (exists (select 1 from public.card_cohosts h where h.card_id = invitations.card_id and h.user_id = (select auth.uid())))
with check (
  exists (select 1 from public.card_cohosts h where h.card_id = invitations.card_id and h.user_id = (select auth.uid()))
  and exists (
    select 1 from public.contacts ct join public.cards c on c.owner_id = ct.owner_id
    where ct.id = invitations.contact_id and c.id = invitations.card_id
  )
);

drop policy if exists "Co-hosts read replies on the cards they help with" on public.responses;
create policy "Co-hosts read replies on the cards they help with" on public.responses for select to authenticated
using (exists (
  select 1 from public.invitations i join public.card_cohosts h on h.card_id = i.card_id
  where i.id = responses.invitation_id and h.user_id = (select auth.uid())
));

-- The contacts already invited to a card they help with (to show email and phone), plus the
-- creator's contacts so they can add guests. Contacts of the creator only, and only for co-hosts.
drop policy if exists "Co-hosts read the creator's contacts" on public.contacts;
create policy "Co-hosts read the creator's contacts" on public.contacts for select to authenticated
using (exists (
  select 1 from public.card_cohosts h join public.cards c on c.id = h.card_id
  where h.user_id = (select auth.uid()) and c.owner_id = contacts.owner_id
));

drop policy if exists "Co-hosts manage invite types on the cards they help with" on public.invite_types;
create policy "Co-hosts manage invite types on the cards they help with" on public.invite_types for all to authenticated
using (exists (select 1 from public.card_cohosts h where h.card_id = invite_types.card_id and h.user_id = (select auth.uid())))
with check (exists (select 1 from public.card_cohosts h where h.card_id = invite_types.card_id and h.user_id = (select auth.uid())));

drop policy if exists "Co-hosts read gift groups" on public.gift_groups;
create policy "Co-hosts read gift groups" on public.gift_groups for select to authenticated
using (exists (select 1 from public.card_cohosts h where h.card_id = gift_groups.card_id and h.user_id = (select auth.uid())));
drop policy if exists "Co-hosts read gift group members" on public.gift_group_members;
create policy "Co-hosts read gift group members" on public.gift_group_members for select to authenticated
using (exists (select 1 from public.card_cohosts h where h.card_id = gift_group_members.card_id and h.user_id = (select auth.uid())));

drop policy if exists "Co-hosts see pairings only when the host chooses to" on public.gift_assignments;
create policy "Co-hosts see pairings only when the host chooses to" on public.gift_assignments for select to authenticated
using (exists (
  select 1 from public.card_cohosts h join public.cards c on c.id = h.card_id
  where h.card_id = gift_assignments.card_id and h.user_id = (select auth.uid()) and c.ss_host_can_view
));

drop policy if exists "Co-hosts read the delivery log" on public.gift_sends;
create policy "Co-hosts read the delivery log" on public.gift_sends for select to authenticated
using (exists (select 1 from public.card_cohosts h where h.card_id = gift_sends.card_id and h.user_id = (select auth.uid())));

drop policy if exists "Co-hosts read invitation emails" on public.invitation_sends;
create policy "Co-hosts read invitation emails" on public.invitation_sends for select to authenticated
using (exists (select 1 from public.card_cohosts h where h.card_id = invitation_sends.card_id and h.user_id = (select auth.uid())));
drop policy if exists "Co-hosts log invitation emails" on public.invitation_sends;
create policy "Co-hosts log invitation emails" on public.invitation_sends for insert to authenticated
with check (
  sent_by = (select auth.uid())
  and exists (select 1 from public.card_cohosts h where h.card_id = invitation_sends.card_id and h.user_id = (select auth.uid()))
);

drop policy if exists "Co-hosts read the text log" on public.sms_sends;
create policy "Co-hosts read the text log" on public.sms_sends for select to authenticated
using (exists (select 1 from public.card_cohosts h where h.card_id = sms_sends.card_id and h.user_id = (select auth.uid())));

drop policy if exists "Co-hosts read link activity" on public.share_link_events;
create policy "Co-hosts read link activity" on public.share_link_events for select to authenticated
using (exists (select 1 from public.card_cohosts h where h.card_id = share_link_events.card_id and h.user_id = (select auth.uid())));

drop policy if exists "Co-hosts read add-me requests" on public.share_requests;
create policy "Co-hosts read add-me requests" on public.share_requests for select to authenticated
using (exists (select 1 from public.card_cohosts h where h.card_id = share_requests.card_id and h.user_id = (select auth.uid())));

drop policy if exists "Co-hosts read what was shared" on public.shared_items;
create policy "Co-hosts read what was shared" on public.shared_items for select to authenticated
using (exists (select 1 from public.card_cohosts h where h.card_id = shared_items.card_id and h.user_id = (select auth.uid())));

drop policy if exists "Co-hosts read joining conversions" on public.joining_conversions;
create policy "Co-hosts read joining conversions" on public.joining_conversions for select to authenticated
using (exists (select 1 from public.card_cohosts h where h.card_id = joining_conversions.card_id and h.user_id = (select auth.uid())));

drop policy if exists "Co-hosts manage breakout rooms" on public.live_breakouts;
create policy "Co-hosts manage breakout rooms" on public.live_breakouts for all to authenticated
using (exists (select 1 from public.card_cohosts h where h.card_id = live_breakouts.card_id and h.user_id = (select auth.uid())))
with check (exists (select 1 from public.card_cohosts h where h.card_id = live_breakouts.card_id and h.user_id = (select auth.uid())));

-- The creator sees and manages the co-hosts of their own cards. A co-host sees the list too.
drop policy if exists "Creator and co-hosts read co-hosts" on public.card_cohosts;
create policy "Creator and co-hosts read co-hosts" on public.card_cohosts for select to authenticated
using (private.manages_card(card_id) or user_id = (select auth.uid()));
grant select on table public.card_cohosts to authenticated;

-- Invite a co-host by email (creator only).
create or replace function public.cohost_invite(p_card_id uuid, p_email text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_email text := lower(trim(coalesce(p_email, '')));
  v_owner uuid;
  v_owner_email text;
  v_id uuid;
begin
  select c.owner_id into v_owner from public.cards c where c.id = p_card_id and c.owner_id = (select auth.uid());
  if v_owner is null then
    return jsonb_build_object('ok', false, 'error', 'Only the person who created this party can add a co-host.');
  end if;
  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' or char_length(v_email) > 254 then
    return jsonb_build_object('ok', false, 'error', 'Type the co-host''s email address.');
  end if;
  select lower(u.email) into v_owner_email from auth.users u where u.id = v_owner;
  if v_owner_email = v_email then
    return jsonb_build_object('ok', false, 'error', 'That''s your own email address. Add someone else as a co-host.');
  end if;
  if (select count(*) from public.card_cohosts h where h.card_id = p_card_id) >= 5 then
    return jsonb_build_object('ok', false, 'error', 'A party can have up to 5 co-hosts.');
  end if;
  insert into public.card_cohosts (card_id, email, invited_by)
  values (p_card_id, v_email, (select auth.uid()))
  on conflict (card_id, email) do nothing
  returning id into v_id;
  -- If that person already has an account with this confirmed email, link it now.
  update public.card_cohosts h
  set user_id = u.id, accepted_at = coalesce(h.accepted_at, now())
  from auth.users u
  where h.card_id = p_card_id and h.email = v_email and h.user_id is null
    and lower(u.email) = v_email and u.email_confirmed_at is not null;
  return jsonb_build_object('ok', true, 'added', v_id is not null);
end;
$$;
revoke all on function public.cohost_invite(uuid, text) from public, anon;
grant execute on function public.cohost_invite(uuid, text) to authenticated;

-- Remove a co-host (creator only).
create or replace function public.cohost_remove(p_card_id uuid, p_cohost_id uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not private.owns_card(p_card_id) then
    raise exception 'Only the person who created this party can remove a co-host.';
  end if;
  delete from public.card_cohosts where id = p_cohost_id and card_id = p_card_id;
  return true;
end;
$$;
revoke all on function public.cohost_remove(uuid, uuid) from public, anon;
grant execute on function public.cohost_remove(uuid, uuid) to authenticated;

-- Co-hosts of one card, for the card page.
create or replace function public.cohosts_for_card(p_card_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform private.claim_cohost_invites();
  if not private.manages_card(p_card_id) then
    return null;
  end if;
  return jsonb_build_object(
    'is_owner', private.owns_card(p_card_id),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object('id', h.id, 'email', h.email, 'accepted', h.user_id is not null) order by h.created_at)
      from public.card_cohosts h where h.card_id = p_card_id
    ), '[]'::jsonb)
  );
end;
$$;
revoke all on function public.cohosts_for_card(uuid) from public, anon;
grant execute on function public.cohosts_for_card(uuid) to authenticated;

-- Parties the signed-in person helps host (never the creator's other parties).
create or replace function public.my_cohosted_cards()
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  perform private.claim_cohost_invites();
  return coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', c.id, 'title', c.title, 'party_date', c.party_date, 'party_time', c.party_time,
      'party_kind', coalesce(c.party_kind, 'gathering'),
      'host_name', private.host_full_name(p.first_name, p.last_name, p.display_name)
    ) order by c.party_date)
    from public.card_cohosts h
    join public.cards c on c.id = h.card_id
    left join public.profiles p on p.id = c.owner_id
    where h.user_id = (select auth.uid())
  ), '[]'::jsonb);
end;
$$;
revoke all on function public.my_cohosted_cards() from public, anon;
grant execute on function public.my_cohosted_cards() to authenticated;

-- The creator's name and email, so invitations a co-host sends still come from the creator.
create or replace function public.card_creator_identity(p_card_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v jsonb;
begin
  if not private.manages_card(p_card_id) then
    return null;
  end if;
  select jsonb_build_object('owner_id', c.owner_id, 'email', u.email, 'first_name', p.first_name, 'last_name', p.last_name,
                            'display_name', p.display_name, 'username', p.username)
  into v
  from public.cards c
  left join auth.users u on u.id = c.owner_id
  left join public.profiles p on p.id = c.owner_id
  where c.id = p_card_id;
  return v;
end;
$$;
revoke all on function public.card_creator_identity(uuid) from public, anon;
grant execute on function public.card_creator_identity(uuid) to authenticated;

-- A co-host adds guests from the creator's contacts (the creator's own contact list is never changed).
create or replace function public.cohost_add_guests(p_card_id uuid, p_contact_ids uuid[], p_invite_type_id uuid default null)
returns int
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_owner uuid;
  v_added int := 0;
  v_type uuid;
begin
  if not private.manages_card(p_card_id) then
    raise exception 'That card could not be found.';
  end if;
  select owner_id into v_owner from public.cards where id = p_card_id;
  if p_invite_type_id is not null and not exists (select 1 from public.invite_types t where t.id = p_invite_type_id and t.card_id = p_card_id) then
    raise exception 'That invite type could not be found.';
  end if;
  v_type := p_invite_type_id;
  insert into public.invitations (card_id, contact_id, recipient_name, invite_type_id)
  select p_card_id, ct.id, ct.name, v_type
  from public.contacts ct
  where ct.id = any(p_contact_ids) and ct.owner_id = v_owner
    and not exists (select 1 from public.invitations i where i.card_id = p_card_id and i.contact_id = ct.id)
  on conflict do nothing;
  get diagnostics v_added = row_count;
  return v_added;
end;
$$;
revoke all on function public.cohost_add_guests(uuid, uuid[], uuid) from public, anon;
grant execute on function public.cohost_add_guests(uuid, uuid[], uuid) to authenticated;

-- ===========================================================================
-- 3. Who's bringing what
-- ===========================================================================
create table if not exists public.bring_items (
  id uuid primary key default gen_random_uuid(),
  card_id uuid not null references public.cards (id) on delete cascade,
  invitation_id uuid references public.invitations (id) on delete set null,
  label text not null check (char_length(trim(label)) between 1 and 80),
  created_by_host boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists bring_items_card_idx on public.bring_items (card_id);
alter table public.bring_items enable row level security;
revoke all on table public.bring_items from anon, authenticated;

-- Guest: the list on their invitation (only when the host turned it on).
create or replace function public.bring_list_for_guest(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_inv uuid;
  v_card uuid;
  v_on boolean;
begin
  select i.id, i.card_id into v_inv, v_card from public.invitations i where i.token = p_token and i.guest_erased_at is null;
  if v_inv is null then return null; end if;
  select c.bring_list_enabled into v_on from public.cards c where c.id = v_card;
  if not coalesce(v_on, false) then return jsonb_build_object('enabled', false, 'items', '[]'::jsonb); end if;
  return jsonb_build_object('enabled', true, 'items', coalesce((
    select jsonb_agg(jsonb_build_object(
      'id', b.id, 'label', b.label, 'mine', b.invitation_id = v_inv,
      'name', case when b.invitation_id is null then null when b.invitation_id = v_inv then 'You' else i.recipient_name end
    ) order by b.created_at)
    from public.bring_items b left join public.invitations i on i.id = b.invitation_id
    where b.card_id = v_card
  ), '[]'::jsonb));
end;
$$;
revoke all on function public.bring_list_for_guest(text) from public;
grant execute on function public.bring_list_for_guest(text) to anon, authenticated;

-- Guest: add what they're bringing (up to 5 per guest, 200 per party).
create or replace function public.bring_item_add(p_token text, p_label text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_inv uuid;
  v_card uuid;
  v_label text := trim(regexp_replace(regexp_replace(coalesce(p_label, ''), '<[^>]*>', '', 'g'), '\s+', ' ', 'g'));
begin
  select i.id, i.card_id into v_inv, v_card from public.invitations i where i.token = p_token and i.guest_erased_at is null;
  if v_inv is null then raise exception 'Invite not found'; end if;
  if not coalesce((select c.bring_list_enabled from public.cards c where c.id = v_card), false) then
    raise exception 'This party isn''t asking guests to bring anything.';
  end if;
  if char_length(v_label) < 1 then raise exception 'Type what you''re bringing.'; end if;
  v_label := left(v_label, 80);
  if (select count(*) from public.bring_items b where b.invitation_id = v_inv) >= 5 then
    raise exception 'You can add up to 5 things.';
  end if;
  if (select count(*) from public.bring_items b where b.card_id = v_card) >= 200 then
    raise exception 'The list is full.';
  end if;
  insert into public.bring_items (card_id, invitation_id, label) values (v_card, v_inv, v_label);
  return public.bring_list_for_guest(p_token);
end;
$$;
revoke all on function public.bring_item_add(text, text) from public;
grant execute on function public.bring_item_add(text, text) to anon, authenticated;

-- Guest: take back one of their own items.
create or replace function public.bring_item_remove(p_token text, p_item_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_inv uuid;
begin
  select i.id into v_inv from public.invitations i where i.token = p_token and i.guest_erased_at is null;
  if v_inv is null then raise exception 'Invite not found'; end if;
  delete from public.bring_items b where b.id = p_item_id and b.invitation_id = v_inv;
  return public.bring_list_for_guest(p_token);
end;
$$;
revoke all on function public.bring_item_remove(text, uuid) from public;
grant execute on function public.bring_item_remove(text, uuid) to anon, authenticated;

-- Host or co-host: the list, and turning it on or off.
create or replace function public.bring_list_for_host(p_card_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.manages_card(p_card_id) then return null; end if;
  return jsonb_build_object(
    'enabled', coalesce((select c.bring_list_enabled from public.cards c where c.id = p_card_id), false),
    'items', coalesce((
      select jsonb_agg(jsonb_build_object('id', b.id, 'label', b.label, 'invitation_id', b.invitation_id,
                                          'name', i.recipient_name, 'by_host', b.created_by_host) order by b.created_at)
      from public.bring_items b left join public.invitations i on i.id = b.invitation_id
      where b.card_id = p_card_id
    ), '[]'::jsonb)
  );
end;
$$;
revoke all on function public.bring_list_for_host(uuid) from public, anon;
grant execute on function public.bring_list_for_host(uuid) to authenticated;

create or replace function public.bring_list_set(p_card_id uuid, p_on boolean)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not private.manages_card(p_card_id) then raise exception 'That card could not be found.'; end if;
  update public.cards set bring_list_enabled = coalesce(p_on, false) where id = p_card_id;
  return coalesce(p_on, false);
end;
$$;
revoke all on function public.bring_list_set(uuid, boolean) from public, anon;
grant execute on function public.bring_list_set(uuid, boolean) to authenticated;

create or replace function public.bring_item_host_change(p_card_id uuid, p_item_id uuid, p_label text, p_invitation_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_label text := trim(regexp_replace(regexp_replace(coalesce(p_label, ''), '<[^>]*>', '', 'g'), '\s+', ' ', 'g'));
begin
  if not private.manages_card(p_card_id) then raise exception 'That card could not be found.'; end if;
  if p_item_id is null then
    if char_length(v_label) < 1 then raise exception 'Type what''s needed.'; end if;
    if p_invitation_id is not null and not exists (select 1 from public.invitations i where i.id = p_invitation_id and i.card_id = p_card_id) then
      raise exception 'That guest could not be found.';
    end if;
    insert into public.bring_items (card_id, invitation_id, label, created_by_host) values (p_card_id, p_invitation_id, left(v_label, 80), true);
  elsif char_length(v_label) < 1 then
    delete from public.bring_items where id = p_item_id and card_id = p_card_id;
  else
    update public.bring_items set label = left(v_label, 80) where id = p_item_id and card_id = p_card_id;
  end if;
  return public.bring_list_for_host(p_card_id);
end;
$$;
revoke all on function public.bring_item_host_change(uuid, uuid, text, uuid) from public, anon;
grant execute on function public.bring_item_host_change(uuid, uuid, text, uuid) to authenticated;

-- ===========================================================================
-- 4. Host marks gift participation ("Bringing a grab bag gift", "In the Secret Santa")
-- ===========================================================================
-- Secret Santa: invitations.gift_opt_in. Grab bag: the guest's invite type decides, so the host
-- moves nothing here; "bringing" is recorded as ready-or-not only by the guest. Instead the host
-- can mark a guest as bringing a grab bag gift with public.grab_bag_ready (the guest's own mark).
create or replace function public.host_set_gift_marks(p_invitation_id uuid, p_secret_santa boolean, p_grab_bag boolean)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_card uuid;
begin
  select i.card_id into v_card from public.invitations i where i.id = p_invitation_id;
  if v_card is null or not private.manages_card(v_card) then
    raise exception 'That guest could not be found.';
  end if;
  if p_secret_santa is not null then
    if (select c.ss_locked_at from public.cards c where c.id = v_card) is not null and
       (select i.gift_opt_in from public.invitations i where i.id = p_invitation_id) is distinct from p_secret_santa then
      raise exception 'Names are locked, so the Secret Santa list can''t change now.';
    end if;
    update public.invitations set gift_opt_in = p_secret_santa where id = p_invitation_id;
  end if;
  if p_grab_bag is not null then
    if p_grab_bag then
      insert into public.grab_bag_ready (invitation_id, card_id) values (p_invitation_id, v_card) on conflict (invitation_id) do nothing;
    else
      delete from public.grab_bag_ready where invitation_id = p_invitation_id;
    end if;
  end if;
  return jsonb_build_object(
    'secret_santa', (select i.gift_opt_in from public.invitations i where i.id = p_invitation_id),
    'grab_bag', exists (select 1 from public.grab_bag_ready g where g.invitation_id = p_invitation_id)
  );
end;
$$;
revoke all on function public.host_set_gift_marks(uuid, boolean, boolean) from public, anon;
grant execute on function public.host_set_gift_marks(uuid, boolean, boolean) to authenticated;

create or replace function public.yulersvp_v621()
returns boolean
language sql
stable
as $$ select true $$;
revoke all on function public.yulersvp_v621() from public;
grant execute on function public.yulersvp_v621() to anon, authenticated;

-- ===========================================================================
-- 5. Co-hosts can use the host's card functions (same signatures, same results for owners)
-- ===========================================================================

-- from 004_v6.sql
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
  where i.card_id = p_card_id and private.manages_card(c.id)
$$;

-- from 012_v6.9.sql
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
  select * into c from public.cards where id = p_card_id and private.manages_card(id);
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

-- from 011_v6.8.sql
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
  if not exists (select 1 from public.cards c where c.id = p_card_id and private.manages_card(c.id)) then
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

-- from 011_v6.8.sql
create or replace function public.card_gift_pick_remove(p_card_id uuid, p_pick_id uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.cards c where c.id = p_card_id and private.manages_card(c.id)) then
    raise exception 'That card could not be found.';
  end if;
  delete from public.card_gift_picks where id = p_pick_id and card_id = p_card_id;
  return found;
end;
$$;

-- from 011_v6.8.sql
create or replace function public.card_gift_picks_for_host(p_card_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.cards c where c.id = p_card_id and private.manages_card(c.id)) then
    return '[]'::jsonb;
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', p.id, 'asin', p.asin, 'title', p.title, 'price', p.price_text, 'category', p.category)
                     order by p.position, p.created_at)
    from public.card_gift_picks p where p.card_id = p_card_id
  ), '[]'::jsonb);
end;
$$;

-- from 016_v6.16.sql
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
  v_approx boolean;
begin
  if not exists (select 1 from public.cards c where c.id = p_card_id and private.manages_card(c.id)) then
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
    v_approx := coalesce((item ->> 'approx')::boolean, true);
    if v_key is null or v_key !~ '^(toast|gifts|kids|hi|c[1-9])$' then
      continue;
    end if;
    if v_key ~ '^c' and v_label is null then
      continue;
    end if;
    if v_at is not null and v_at !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then
      raise exception 'Times look like 7:30 PM.';
    end if;
    insert into public.card_moments (card_id, key, label, at_time, is_approx, hidden, position)
    values (p_card_id, v_key, case when v_key ~ '^c' then v_label end, v_at::time, v_approx, coalesce((item ->> 'hidden')::boolean, false), pos)
    on conflict (card_id, key) do nothing;
    pos := pos + 1;
  end loop;
  -- Picks for a moment that no longer exists go away.
  delete from public.moment_picks p
  where p.card_id = p_card_id
    and (p.moment_key ~ '^c' and not exists (select 1 from public.card_moments m where m.card_id = p_card_id and m.key = p.moment_key and not m.hidden)
         or exists (select 1 from public.card_moments m where m.card_id = p_card_id and m.key = p.moment_key and m.hidden));
  -- The room's opening time follows the anchor moment (or falls back to the start).
  update public.cards set virtual_opens_anchor = virtual_opens_anchor where id = p_card_id and virtual_opens_anchor is not null;
  return private.card_moments_json(p_card_id);
end;
$$;

-- from 006_v6.3.sql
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
  if not exists (select 1 from public.cards c where c.id = p_card_id and private.manages_card(c.id)) then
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

-- from 009_v6.6.sql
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
  if not exists (select 1 from public.cards c where c.id = p_card_id and private.manages_card(c.id)) then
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

-- from 012_v6.9.sql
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

  if card.id is null or not private.manages_card(card.id) then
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

-- from 010_v6.7.sql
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
  select * into c from public.cards where id = p_card_id and private.manages_card(id);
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

-- from 013_v6.10.sql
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
  where c.id = p_card_id and private.manages_card(c.id)
$$;

-- from 009_v6.6.sql
create or replace function public.gift_auto_draw_for_card(p_card_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.cards c where c.id = p_card_id and private.manages_card(c.id)) then
    raise exception 'Card not found';
  end if;
  if not private.gift_v2_due(p_card_id) then
    return jsonb_build_object('ok', false, 'reason', 'not_due');
  end if;
  return private.gift_draw_v2(p_card_id, true);
end;
$$;

-- from 009_v6.6.sql
create or replace function public.gift_draw_now(p_card_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.cards c where c.id = p_card_id and private.manages_card(c.id)) then
    raise exception 'Card not found';
  end if;
  return private.gift_draw_v2(p_card_id, false);
end;
$$;

-- from 010_v6.7.sql
create or replace function public.gift_fix_add(p_card_id uuid, p_invitation_id uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.cards c where c.id = p_card_id and private.manages_card(c.id) and c.gift_mode = 'secret_santa') then
    raise exception 'Card not found';
  end if;
  if not exists (select 1 from public.gift_assignments g where g.card_id = p_card_id) then
    raise exception 'Names haven''t been drawn yet';
  end if;
  perform 1 from public.cards where id = p_card_id for update;
  return private.gift_fix_add(p_card_id, p_invitation_id);
end;
$$;

-- from 010_v6.7.sql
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
  if not exists (select 1 from public.cards c where c.id = p_card_id and private.manages_card(c.id) and c.gift_mode = 'secret_santa') then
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

-- from 009_v6.6.sql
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
  where g.id = p_group_id and private.manages_card(c.id);
  if v_card is null then
    raise exception 'Group not found';
  end if;
  delete from public.gift_groups where id = p_group_id;
  update public.cards set ss_draw_note = null where id = v_card and ss_draw_note = 'households';
end;
$$;

-- from 009_v6.6.sql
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
  if not exists (select 1 from public.cards c where c.id = p_card_id and private.manages_card(c.id)) then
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

-- from 010_v6.7.sql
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
  if not exists (select 1 from public.cards c where c.id = p_card_id and private.manages_card(c.id)) then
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

-- from 009_v6.6.sql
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
  select c.ss_locked_at into v_locked from public.cards c where c.id = p_card_id and private.manages_card(c.id);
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

-- from 010_v6.7.sql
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
  where q.card_id = p_card_id and private.manages_card(c.id) and q.status = 'pending'
$$;

-- from 009_v6.6.sql
create or replace function public.gift_progress_for_host(p_card_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.cards c where c.id = p_card_id and private.manages_card(c.id)) then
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

-- from 015_v6.12.sql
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
  select * into c from public.cards where id = p_card_id and private.manages_card(id) for update;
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

-- from 015_v6.12.sql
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
  select * into c from public.cards where id = p_card_id and private.manages_card(id);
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

-- from 015_v6.12.sql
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
  select * into c from public.cards where id = p_card_id and private.manages_card(id);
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

-- from 010_v6.7.sql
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
  if r.id is null or not private.manages_card(r.card_id) then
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

-- from 009_v6.6.sql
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
  if not exists (select 1 from public.cards c where c.id = p_card_id and private.manages_card(c.id)) then
    raise exception 'Card not found';
  end if;
  if not exists (select 1 from public.gift_assignments a where a.card_id = p_card_id) then
    raise exception 'Draw names first';
  end if;
  update public.cards set ss_locked_at = coalesce(ss_locked_at, now()) where id = p_card_id returning ss_locked_at into v;
  return v;
end;
$$;

-- from 009_v6.6.sql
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
  where i.id = p_invitation_id and private.manages_card(c.id);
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

-- from 012_v6.9.sql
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
  where i.id = p_invitation_id and private.manages_card(c.id);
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

-- from 002_v4.sql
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

  if card.id is null or not private.manages_card(card.id) then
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

-- from 002_v4.sql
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
    where c.id = p_card_id and private.manages_card(c.id)
  ) then
    raise exception 'Card not found';
  end if;
  perform private.clear_secret_santa_draw(p_card_id);
end;
$$;

-- from 009_v6.6.sql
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
  if not exists (select 1 from public.cards c where c.id = p_card_id and private.manages_card(c.id)) then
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

-- from 009_v6.6.sql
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
  if not exists (select 1 from public.cards c where c.id = p_card_id and private.manages_card(c.id)) then
    raise exception 'Card not found';
  end if;
  perform private.ensure_joining_types(p_card_id);
  update public.invite_types set guest_note = v_in where card_id = p_card_id and system_key in ('in_person', 'either');
  update public.invite_types set guest_note = v_on where card_id = p_card_id and system_key = 'online';
end;
$$;

-- from 007_v6.4.sql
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
  if r.id is null or not private.manages_card(r.card_id) then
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
  where ct.owner_id = r.owner_id
    and ((r.email is not null and private.norm_email(ct.email) = private.norm_email(r.email))
      or (r.phone is not null and private.norm_phone(ct.phone) = r.phone))
  order by (r.email is not null and lower(ct.email) = lower(r.email)) desc, ct.created_at
  limit 1;

  if v_contact is null then
    insert into public.contacts (owner_id, name, email, phone)
    values (r.owner_id, trim(r.name), r.email, r.phone)
    returning id into v_contact;
  else
    update public.contacts
       set email = coalesce(email, r.email), phone = coalesce(phone, r.phone)
     where id = v_contact
       and not (email is null and r.email is not null and exists (
         select 1 from public.contacts o where o.owner_id = r.owner_id and lower(o.email) = lower(r.email) and o.id <> v_contact));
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

-- from 007_v6.4.sql
create or replace function public.share_set_enabled(p_card_id uuid, p_enabled boolean)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  update public.cards set share_enabled = coalesce(p_enabled, false)
   where id = p_card_id and private.manages_card(id);
  if not found then
    raise exception 'Card not found';
  end if;
  return coalesce(p_enabled, false);
end;
$$;

-- from 008_v6.5.sql
create or replace function public.shared_items_for_host(p_card_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.cards c where c.id = p_card_id and private.manages_card(c.id)) then
    raise exception 'Card not found';
  end if;
  return private.shared_items_json(p_card_id, null);
end;
$$;

-- from 015_v6.12.sql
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
  where i.id = p_invitation_id and private.manages_card(c.id)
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

-- from 009_v6.6.sql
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
  if not exists (select 1 from public.cards c where c.id = p_card_id and private.manages_card(c.id)) then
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

-- ===========================================================================
-- 6. The card's look, for guests (animated background choice)
-- ===========================================================================
create or replace function public.card_look_for_guest(p_token text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('animated_background', coalesce(c.animated_background, 'none'), 'party_kind', coalesce(c.party_kind, 'gathering'))
  from public.invitations i join public.cards c on c.id = i.card_id
  where i.token = p_token and i.guest_erased_at is null
$$;
revoke all on function public.card_look_for_guest(text) from public;
grant execute on function public.card_look_for_guest(text) to anon, authenticated;
