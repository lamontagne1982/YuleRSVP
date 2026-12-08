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

