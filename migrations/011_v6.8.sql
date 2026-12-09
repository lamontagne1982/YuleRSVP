-- YuleRSVP v6.8
--   1. Amazon gift ideas
--      - host_shop_settings: each host's own Amazon Associates tracking ID ("yourname-20").
--        Read and written only through host_shop_get / host_shop_save (signed in, own row).
--      - card_gift_picks: Amazon products a host suggests on a card (up to 12).
--      - wishlist_items.price_text: an optional price a guest typed for a wish ("$24").
--      - get_invite_shop(token): what a guest's page needs (the host's tag, the card's
--        picks, and typed prices for their own list and, once names are locked, their
--        match's list). Never returns names, emails or anything about other guests.
--   2. Joining choice: guests marked "Online" can still join Secret Santa but are never
--      in the in-person grab bag. private.guest_caps now also requires that a guest can
--      come in person for the grab bag, for custom invite types too.
-- Requires migrations/010_v6.7.sql. Safe to run more than once.

do $$
begin
  if to_regclass('public.affiliate_clicks') is null
     or to_regclass('public.contact_groups') is null
     or to_regprocedure('private.guest_caps(uuid)') is null
     or not exists (select 1 from information_schema.columns
                    where table_schema = 'public' and table_name = 'wishlist_items' and column_name = 'kind')
     or not exists (select 1 from information_schema.columns
                    where table_schema = 'public' and table_name = 'invite_types' and column_name = 'system_key') then
    raise exception 'YuleRSVP: run migrations/010_v6.7.sql first, then run this file again.';
  end if;
end;
$$;

-- ===========================================================================
-- 1. Amazon gift ideas
-- ===========================================================================

create table if not exists public.host_shop_settings (
  owner_id uuid primary key references auth.users (id) on delete cascade,
  amazon_tag text,
  updated_at timestamptz not null default now()
);

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'host_shop_settings_tag_format') then
    alter table public.host_shop_settings add constraint host_shop_settings_tag_format
      check (amazon_tag is null or amazon_tag ~ '^[A-Za-z0-9][A-Za-z0-9-]{1,38}[A-Za-z0-9]$');
  end if;
end;
$$;

alter table public.host_shop_settings enable row level security;
revoke all on table public.host_shop_settings from anon, authenticated;

create table if not exists public.card_gift_picks (
  id uuid primary key default gen_random_uuid(),
  card_id uuid not null references public.cards (id) on delete cascade,
  asin text not null,
  title text not null,
  price_text text,
  category text,
  position int not null default 0,
  created_at timestamptz not null default now(),
  unique (card_id, asin)
);

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'card_gift_picks_values') then
    alter table public.card_gift_picks add constraint card_gift_picks_values
      check (asin ~ '^[A-Z0-9]{10}$'
             and char_length(trim(title)) between 1 and 200
             and (price_text is null or char_length(price_text) <= 20)
             and (category is null or category in ('kitchen', 'apparel', 'home', 'toys', 'other')));
  end if;
end;
$$;

create index if not exists card_gift_picks_card_idx on public.card_gift_picks (card_id, position);
alter table public.card_gift_picks enable row level security;
revoke all on table public.card_gift_picks from anon, authenticated;

alter table public.wishlist_items add column if not exists price_text text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'wishlist_items_price_v68') then
    alter table public.wishlist_items add constraint wishlist_items_price_v68
      check (price_text is null or char_length(price_text) <= 20);
  end if;
end;
$$;

-- A tidy price like "$24" or "$24.99" from what someone typed, or null.
create or replace function private.clean_price(p text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  m text[];
begin
  m := regexp_match(regexp_replace(coalesce(p, ''), '([0-9]),([0-9]{3})', '\1\2', 'g'), '([0-9]{1,6}(?:[.,][0-9]{2})?)');
  if m is null then
    return null;
  end if;
  return '$' || replace(m[1], ',', '.');
end;
$$;

-- Host: their own settings.
create or replace function public.host_shop_get()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
begin
  if v_uid is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;
  return jsonb_build_object('amazon_tag', (select s.amazon_tag from public.host_shop_settings s where s.owner_id = v_uid));
end;
$$;

create or replace function public.host_shop_save(p_amazon_tag text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_tag text := nullif(trim(coalesce(p_amazon_tag, '')), '');
begin
  if v_uid is null then
    raise exception 'Sign in first' using errcode = '42501';
  end if;
  if v_tag is not null and v_tag !~ '^[A-Za-z0-9][A-Za-z0-9-]{1,38}[A-Za-z0-9]$' then
    raise exception 'That doesn''t look like an Amazon tracking ID. It usually looks like yourname-20.';
  end if;
  insert into public.host_shop_settings (owner_id, amazon_tag, updated_at)
  values (v_uid, v_tag, now())
  on conflict (owner_id) do update set amazon_tag = excluded.amazon_tag, updated_at = now();
  return jsonb_build_object('amazon_tag', v_tag);
end;
$$;

-- Host: the Amazon picks on their own card.
create or replace function public.card_gift_picks_for_host(p_card_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.cards c where c.id = p_card_id and c.owner_id = (select auth.uid())) then
    return '[]'::jsonb;
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', p.id, 'asin', p.asin, 'title', p.title, 'price', p.price_text, 'category', p.category)
                     order by p.position, p.created_at)
    from public.card_gift_picks p where p.card_id = p_card_id
  ), '[]'::jsonb);
end;
$$;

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
  if not exists (select 1 from public.cards c where c.id = p_card_id and c.owner_id = (select auth.uid())) then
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

create or replace function public.card_gift_pick_remove(p_card_id uuid, p_pick_id uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.cards c where c.id = p_card_id and c.owner_id = (select auth.uid())) then
    raise exception 'That card could not be found.';
  end if;
  delete from public.card_gift_picks where id = p_pick_id and card_id = p_card_id;
  return found;
end;
$$;

-- Guest (by private link): the host's tag, the card's picks and typed prices.
create or replace function public.get_invite_shop(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  inv record;
  v_match uuid;
begin
  if p_token is null or length(p_token) < 16 then
    return null;
  end if;
  select i.id, i.card_id, c.owner_id, c.ss_locked_at into inv
  from public.invitations i join public.cards c on c.id = i.card_id
  where i.token = p_token and i.guest_erased_at is null;
  if inv.id is null then
    return null;
  end if;
  if inv.ss_locked_at is not null then
    select a.recipient_invitation_id into v_match from public.gift_assignments a where a.giver_invitation_id = inv.id;
  end if;
  return jsonb_build_object(
    'amazon_tag', (select s.amazon_tag from public.host_shop_settings s where s.owner_id = inv.owner_id),
    'picks', coalesce((
      select jsonb_agg(jsonb_build_object('id', p.id, 'asin', p.asin, 'title', p.title, 'price', p.price_text, 'category', p.category)
                       order by p.position, p.created_at)
      from public.card_gift_picks p where p.card_id = inv.card_id), '[]'::jsonb),
    'my_prices', coalesce((
      select jsonb_object_agg(w.url, w.price_text) from public.wishlist_items w
      where w.invitation_id = inv.id and w.url is not null and w.price_text is not null), '{}'::jsonb),
    'match_prices', coalesce((
      select jsonb_object_agg(w.url, w.price_text) from public.wishlist_items w
      where v_match is not null and w.invitation_id = v_match and w.url is not null and w.price_text is not null), '{}'::jsonb)
  );
end;
$$;

-- Same name and arguments as before; now also keeps an optional typed price.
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
    insert into public.wishlist_items (invitation_id, position, label, url, kind, idea_id, note, price_text)
    values (inv_id, pos, clean_label, clean_url,
            case when clean_idea is not null then 'idea' else 'custom' end, clean_idea, clean_note,
            case when clean_url is not null then private.clean_price(item ->> 'price') end);
    pos := pos + 1;
  end loop;

  return coalesce((
    select jsonb_agg(jsonb_build_object('label', w.label, 'url', w.url, 'kind', w.kind, 'idea_id', w.idea_id, 'note', w.note, 'price', w.price_text) order by w.position)
    from public.wishlist_items w where w.invitation_id = inv_id
  ), '[]'::jsonb);
end;
$$;

-- ===========================================================================
-- 2. Grab bag is for guests who can come in person
-- ===========================================================================

-- System types (In person / Online / Either) always carry the flags their key promises.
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
    new.gift_grab_bag := new.system_key in ('in_person', 'either');
    new.gift_secret_santa := true;
  end if;
  return new;
end;
$$;

update public.invite_types set gift_grab_bag = false where system_key = 'online' and gift_grab_bag;

-- What a guest can actually do: their type's settings, limited by the card.
-- v6.8: the grab bag also needs the guest to be able to come in person.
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
    coalesce(t.gift_grab_bag, true) and c.gift_grab_bag and coalesce(t.can_attend_in_person, true) and c.in_person,
    coalesce(t.gift_secret_santa, true) and c.gift_secret_santa
  from public.invitations i
  join public.cards c on c.id = i.card_id
  left join public.invite_types t
    on t.id = coalesce(i.invite_type_id, (select d.id from public.invite_types d where d.card_id = c.id and d.is_default))
  where i.id = p_invitation_id
$$;
revoke all on function private.guest_caps(uuid) from public;

-- ===========================================================================
-- Function privileges
-- ===========================================================================
revoke all on function private.clean_price(text) from public;
revoke all on function public.host_shop_get() from public, anon, authenticated;
revoke all on function public.host_shop_save(text) from public, anon, authenticated;
revoke all on function public.card_gift_picks_for_host(uuid) from public, anon, authenticated;
revoke all on function public.card_gift_pick_add(uuid, text, text, text, text) from public, anon, authenticated;
revoke all on function public.card_gift_pick_remove(uuid, uuid) from public, anon, authenticated;
revoke all on function public.get_invite_shop(text) from public, anon, authenticated;
revoke all on function public.save_wishlist(text, jsonb) from public, anon, authenticated;

-- Hosts (signed in).
grant execute on function public.host_shop_get() to authenticated;
grant execute on function public.host_shop_save(text) to authenticated;
grant execute on function public.card_gift_picks_for_host(uuid) to authenticated;
grant execute on function public.card_gift_pick_add(uuid, text, text, text, text) to authenticated;
grant execute on function public.card_gift_pick_remove(uuid, uuid) to authenticated;
-- Guests (by their private link token).
grant execute on function public.get_invite_shop(text) to anon, authenticated;
grant execute on function public.save_wishlist(text, jsonb) to anon, authenticated;
