-- ===========================================================================
-- YuleRSVP update 6: invite types (who gets what kind of invitation), card
-- categories and opening effects, guest SMS consent + opt-outs, email
-- opt-outs, guest data erasure, account deletion, private Secret Santa
-- shipping addresses, and the host tutorial flag.
--
-- Run order on an existing database (Supabase > SQL Editor, one file at a time):
--   1. migrations/002_v4.sql   (skip if already run)
--   2. migrations/003_v5.sql   (skip if already run)
--   3. migrations/004_v6.sql   (this file)
-- Safe to run more than once. If 003 is missing this file stops at the top
-- and changes nothing.
-- ===========================================================================

do $$
begin
  if to_regprocedure('public.respond_to_invite(text, text, text)') is null
     or not exists (
       select 1 from information_schema.columns
       where table_schema = 'public' and table_name = 'responses' and column_name = 'attend_mode'
     ) then
    raise exception 'YuleRSVP: run migrations/002_v4.sql and migrations/003_v5.sql first (in that order), then run this file again.';
  end if;
end;
$$;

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
