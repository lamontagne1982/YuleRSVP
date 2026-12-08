-- YuleRSVP v6.5
--   1. Real host names: first + last name on profiles. Usernames and email
--      addresses are never used as a person's name (a v4 default had copied the
--      email's first part into display_name).
--   2. "Shared during the party": recipes, notes, links, photos and PDFs (slides) shared in the
--      live room, saved to the card.
-- Requires migrations/007_v6.4.sql. Safe to run more than once.

do $$
begin
  if to_regclass('public.share_requests') is null
     or to_regprocedure('private.share_host_name(text, text)') is null then
    raise exception 'YuleRSVP: run migrations/007_v6.4.sql first, then run this file again.';
  end if;
end;
$$;

-- ===========================================================================
-- 1. Host names
-- ===========================================================================

alter table public.profiles
  add column if not exists first_name text,
  add column if not exists last_name text;

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'profiles_first_name_check') then
    alter table public.profiles add constraint profiles_first_name_check
      check (first_name is null or (char_length(first_name) between 1 and 40 and first_name !~ '[@<>]')) not valid;
  end if;
  if not exists (select 1 from pg_constraint where conname = 'profiles_last_name_check') then
    alter table public.profiles add constraint profiles_last_name_check
      check (last_name is null or (char_length(last_name) between 1 and 40 and last_name !~ '[@<>]')) not valid;
  end if;
end;
$$;

-- Tidy one name part: no control characters, brackets, quotes or @; single spaces.
create or replace function private.clean_name_part(p text)
returns text
language sql
immutable
set search_path = ''
as $$
  select nullif(left(trim(regexp_replace(regexp_replace(coalesce(p, ''), '[\u0000-\u001f<>"\\@]', '', 'g'), '\s+', ' ', 'g')), 40), '');
$$;

-- True when a "name" is really a handle: an email or its first part, a
-- username, a URL, or anything with digits, underscores or dots between letters.
create or replace function private.name_is_handle(p_name text, p_email text, p_username text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select
    coalesce(trim(p_name), '') = ''
    or position('@' in p_name) > 0
    or p_name ~* '^(https?:|www\.)'
    or p_name ~ '[0-9_]'
    or p_name ~ '[A-Za-z]\.[A-Za-z]'
    or p_name !~ '[[:alpha:]]'
    -- exact (case-sensitive) copies of the email's first part or the username: what the
    -- v4 default wrote. A capitalized "Daniel" with daniel@… was typed by a person.
    or trim(p_name) = split_part(coalesce(p_email, ''), '@', 1)
    or replace(trim(p_name), ' ', '') = split_part(coalesce(p_email, ''), '@', 1)
    or trim(p_name) = coalesce(p_username, '');
$$;

revoke all on function private.clean_name_part(text) from public;
revoke all on function private.name_is_handle(text, text, text) from public;

-- Keep first_name / last_name / display_name in step:
--   * setting first/last rebuilds display_name ("Daniel Lamontagne");
--   * setting display_name directly (older app code) splits it into first/last;
--   * a handle-like display name is dropped (null), so guests see neutral wording.
create or replace function private.profile_names()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text;
  v_display text;
  v_names_changed boolean;
  v_display_changed boolean;
begin
  select u.email into v_email from auth.users u where u.id = new.id;
  new.first_name := private.clean_name_part(new.first_name);
  new.last_name := private.clean_name_part(new.last_name);
  -- Typed first names are trusted unless they look like a handle (digits, _, @, dots).
  if new.first_name is not null and private.name_is_handle(new.first_name, null, null) then
    new.first_name := null;
  end if;
  if new.last_name is not null and new.last_name ~ '[0-9_]' then
    new.last_name := null;
  end if;

  v_names_changed := (tg_op = 'INSERT' and new.first_name is not null)
    or (tg_op = 'UPDATE' and (new.first_name is distinct from old.first_name or new.last_name is distinct from old.last_name));

  if v_names_changed then
    if new.first_name is not null then
      new.display_name := left(concat_ws(' ', new.first_name, new.last_name), 80);
    else
      new.display_name := null;
      new.last_name := null;
    end if;
  else
    v_display := trim(regexp_replace(coalesce(new.display_name, ''), '\s+', ' ', 'g'));
    v_display_changed := tg_op = 'INSERT' or new.display_name is distinct from old.display_name;
    if v_display = '' or private.name_is_handle(v_display, v_email, new.username) then
      new.display_name := null;
      if v_display_changed then
        new.first_name := null;
        new.last_name := null;
      end if;
    else
      new.display_name := left(v_display, 80);
      if new.first_name is null or v_display_changed then
        new.first_name := private.clean_name_part(split_part(v_display, ' ', 1));
        new.last_name := private.clean_name_part(nullif(substr(v_display, length(split_part(v_display, ' ', 1)) + 2), ''));
      end if;
    end if;
  end if;
  return new;
end;
$$;
revoke all on function private.profile_names() from public;

drop trigger if exists profiles_names on public.profiles;
create trigger profiles_names
before insert or update of first_name, last_name, display_name, username on public.profiles
for each row execute function private.profile_names();

-- New accounts: first/last name from the sign-up form. No email fallback.
create or replace function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_first text := private.clean_name_part(m ->> 'first_name');
  v_last text := private.clean_name_part(m ->> 'last_name');
  v_name text := nullif(trim(coalesce(m ->> 'display_name', m ->> 'full_name', m ->> 'name', '')), '');
  v_username text := lower(nullif(trim(m ->> 'username'), ''));
begin
  if v_username is not null and (
       v_username !~ '^[a-z0-9][a-z0-9_]{1,18}[a-z0-9]$'
       or private.is_reserved_username(v_username)
       or exists (select 1 from public.profiles p where p.username = v_username)
     ) then
    v_username := null;
  end if;

  begin
    insert into public.profiles (id, display_name, username, first_name, last_name)
    values (new.id, left(v_name, 80), v_username, v_first, v_last)
    on conflict (id) do nothing;
  exception when others then
    insert into public.profiles (id, display_name, first_name, last_name)
    values (new.id, left(v_name, 80), v_first, v_last)
    on conflict (id) do nothing;
  end;
  return new;
end;
$$;

-- Backfill: names from sign-up data where we have them; otherwise keep a real
-- display name and split it; handles (like "lamontagne1982") become null so the
-- app asks the host for their name.
update public.profiles p
set first_name = private.clean_name_part(u.raw_user_meta_data ->> 'first_name'),
    last_name = private.clean_name_part(u.raw_user_meta_data ->> 'last_name')
from auth.users u
where u.id = p.id
  and p.first_name is null
  and private.clean_name_part(u.raw_user_meta_data ->> 'first_name') is not null;

update public.profiles p
set display_name = p.display_name
where p.first_name is null;

-- Short public form for previews: "Daniel L.", or just "Daniel". Never a handle
-- (display_name is kept clean by the trigger above), so the username is ignored.
create or replace function private.share_host_name(p_display text, p_username text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  n text := trim(regexp_replace(regexp_replace(coalesce(p_display, ''), '[<>"\\]', '', 'g'), '\s+', ' ', 'g'));
  parts text[];
begin
  if n = '' or n ~ '@' or n ~* '^(https?:|www\.)' or n ~ '[0-9_]' then
    return null;
  end if;
  parts := regexp_split_to_array(n, ' ');
  if array_length(parts, 1) = 1 then
    return left(parts[1], 30);
  end if;
  return left(parts[1], 30) || ' ' || upper(left(parts[array_length(parts, 1)], 1)) || '.';
end;
$$;
revoke all on function private.share_host_name(text, text) from public;

-- Guest names typed into "Ask to be added" must be names, not email addresses.
do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'share_requests_name_not_email') then
    alter table public.share_requests add constraint share_requests_name_not_email
      check (position('@' in name) = 0) not valid;
  end if;
end;
$$;

-- Contacts: a guest's name can't be an email address (hosts sometimes paste one).
create or replace function private.contact_name_guard()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if position('@' in coalesce(new.name, '')) > 0 then
    raise exception 'Use the person''s name here. Their email goes in the Email field.';
  end if;
  return new;
end;
$$;
revoke all on function private.contact_name_guard() from public;
drop trigger if exists contacts_name_guard on public.contacts;
create trigger contacts_name_guard
before insert or update of name on public.contacts
for each row execute function private.contact_name_guard();

-- ===========================================================================
-- 2. Shared during the party
-- ===========================================================================

create table if not exists public.shared_items (
  id uuid primary key default gen_random_uuid(),
  card_id uuid not null references public.cards (id) on delete cascade,
  -- null when the host shared it
  invitation_id uuid references public.invitations (id) on delete set null,
  shared_by text not null check (char_length(shared_by) between 1 and 80),
  kind text not null check (kind in ('recipe', 'note', 'link', 'photo', 'pdf')),
  title text check (title is null or char_length(title) <= 120),
  ingredients text check (ingredients is null or char_length(ingredients) <= 4000),
  steps text check (steps is null or char_length(steps) <= 6000),
  body text check (body is null or char_length(body) <= 6000),
  url text check (url is null or (char_length(url) <= 500 and url ~* '^https?://[^\s<>"]+$')),
  photo_path text check (photo_path is null or photo_path ~ '^[0-9a-f-]{36}/[A-Za-z0-9]{32}\.(jpg|png|webp|pdf)$'),
  removed_at timestamptz,
  created_at timestamptz not null default now(),
  check (coalesce(title, ingredients, steps, body, url, photo_path) is not null),
  -- a PDF item always has its .pdf file; other kinds never carry a PDF
  check ((kind = 'pdf') = (photo_path is not null and photo_path like '%.pdf'))
);
create index if not exists shared_items_card_idx on public.shared_items (card_id, created_at);

create table if not exists private.shared_photo_tickets (
  path text primary key,
  card_id uuid not null references public.cards (id) on delete cascade,
  invitation_id uuid references public.invitations (id) on delete cascade,
  expires_at timestamptz not null default now() + interval '10 minutes'
);

alter table public.shared_items enable row level security;
revoke all on table public.shared_items from anon, authenticated;
grant select on table public.shared_items to authenticated;
drop policy if exists "Hosts read what was shared on their cards" on public.shared_items;
create policy "Hosts read what was shared on their cards"
on public.shared_items for select to authenticated
using (exists (select 1 from public.cards c where c.id = shared_items.card_id and c.owner_id = (select auth.uid())));

-- Tidy free text: no control characters (except newlines/tabs), no tags.
create or replace function private.clean_shared_text(p text, p_max int)
returns text
language sql
immutable
set search_path = ''
as $$
  select nullif(left(trim(regexp_replace(regexp_replace(coalesce(p, ''), '<[^>]*>', '', 'g'), '[\u0000-\u0008\u000b\u000c\u000e-\u001f<>]', '', 'g')), p_max), '');
$$;
revoke all on function private.clean_shared_text(text, int) from public;

-- Which guest is this token, and may they use the shared panel?
-- (Same rule as the video room: an invited, not-erased guest whose invite
-- includes the virtual gathering.)
create or replace function private.shared_guest(p_token text)
returns table (invitation_id uuid, card_id uuid, name text, can_share boolean)
language sql
stable
security definer
set search_path = ''
as $$
  select i.id, i.card_id, i.recipient_name,
         (i.guest_erased_at is null and g.virtual and c.live_room_enabled)
  from public.invitations i
  join public.cards c on c.id = i.card_id
  cross join lateral private.guest_caps(i.id) g
  where p_token is not null and length(p_token) >= 16 and i.token = p_token and i.guest_erased_at is null;
$$;
revoke all on function private.shared_guest(text) from public;

create or replace function private.shared_items_json(p_card_id uuid, p_invitation_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', s.id, 'kind', s.kind, 'shared_by', s.shared_by, 'by_host', s.invitation_id is null,
    'mine', p_invitation_id is not null and s.invitation_id = p_invitation_id,
    'title', s.title, 'ingredients', s.ingredients, 'steps', s.steps, 'body', s.body, 'url', s.url,
    'has_photo', s.photo_path is not null, 'created_at', s.created_at
  ) order by s.created_at), '[]'::jsonb)
  from public.shared_items s
  where s.card_id = p_card_id and s.removed_at is null;
$$;
revoke all on function private.shared_items_json(uuid, uuid) from public;

-- Guest: list (invite page "Shared during the party", and the live room).
-- Any guest on the card may read; nothing else about other guests is returned
-- beyond the name each sharer chose to show in the room.
create or replace function public.shared_items_for_guest(p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  g record;
begin
  select * into g from private.shared_guest(p_token);
  if g.invitation_id is null then
    return null;
  end if;
  return private.shared_items_json(g.card_id, g.invitation_id);
end;
$$;

-- Host: list.
create or replace function public.shared_items_for_host(p_card_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not exists (select 1 from public.cards c where c.id = p_card_id and c.owner_id = auth.uid()) then
    raise exception 'Card not found';
  end if;
  return private.shared_items_json(p_card_id, null);
end;
$$;

-- One-time upload path for a photo (10 minutes). The storage policy below only
-- accepts uploads to a path issued here.
create or replace function private.shared_new_ticket(p_card_id uuid, p_invitation_id uuid, p_ext text)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_path text;
begin
  if p_ext not in ('jpg', 'png', 'webp', 'pdf') then
    raise exception 'Share a JPEG, PNG or WebP photo, or a PDF.';
  end if;
  delete from private.shared_photo_tickets where expires_at < now();
  if (select count(*) from private.shared_photo_tickets t where t.card_id = p_card_id) >= 20 then
    raise exception 'Too many uploads at once. Please try again in a few minutes.';
  end if;
  v_path := p_card_id::text || '/' || substr(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 1, 32) || '.' || p_ext;
  insert into private.shared_photo_tickets (path, card_id, invitation_id) values (v_path, p_card_id, p_invitation_id);
  return v_path;
end;
$$;
revoke all on function private.shared_new_ticket(uuid, uuid, text) from public;

create or replace function public.shared_photo_ticket(p_token text, p_card_id uuid, p_ext text)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  g record;
begin
  if p_token is not null then
    select * into g from private.shared_guest(p_token);
    if g.invitation_id is null or not g.can_share then
      raise exception 'Sharing isn''t part of your invitation.';
    end if;
    return private.shared_new_ticket(g.card_id, g.invitation_id, p_ext);
  end if;
  if not exists (select 1 from public.cards c where c.id = p_card_id and c.owner_id = auth.uid()) then
    raise exception 'Card not found';
  end if;
  return private.shared_new_ticket(p_card_id, null, p_ext);
end;
$$;

-- Storage policy helpers (security definer: storage requests run as anon/authenticated).
create or replace function private.shared_upload_allowed(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from private.shared_photo_tickets t where t.path = p_name and t.expires_at > now());
$$;
create or replace function private.shared_photo_readable(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.shared_items s
    where s.photo_path = p_name and s.removed_at is null
  ) or exists (select 1 from private.shared_photo_tickets t where t.path = p_name and t.expires_at > now());
$$;
revoke all on function private.shared_upload_allowed(text) from public;
revoke all on function private.shared_photo_readable(text) from public;
grant execute on function private.shared_upload_allowed(text) to anon, authenticated;
grant execute on function private.shared_photo_readable(text) to anon, authenticated;

-- Add an item (guest by token, or host by card id).
create or replace function public.shared_item_add(
  p_token text, p_card_id uuid, p_kind text, p_title text, p_ingredients text, p_steps text,
  p_body text, p_url text, p_photo_path text, p_name text
)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  g record;
  v_card uuid;
  v_inv uuid;
  v_by text;
  v_url text := nullif(trim(coalesce(p_url, '')), '');
  v_id uuid;
  v_host record;
begin
  if p_kind not in ('recipe', 'note', 'link', 'photo', 'pdf') then
    raise exception 'Pick what you''re sharing.';
  end if;
  if p_token is not null then
    select * into g from private.shared_guest(p_token);
    if g.invitation_id is null or not g.can_share then
      raise exception 'Sharing isn''t part of your invitation.';
    end if;
    v_card := g.card_id; v_inv := g.invitation_id; v_by := g.name;
    if (select count(*) from public.shared_items s where s.invitation_id = v_inv and s.created_at > now() - interval '1 hour') >= 10 then
      raise exception 'You''ve shared a lot this hour. Please try again later.';
    end if;
  else
    select c.id, p.display_name into v_host
    from public.cards c left join public.profiles p on p.id = c.owner_id
    where c.id = p_card_id and c.owner_id = auth.uid();
    if v_host.id is null then
      raise exception 'Card not found';
    end if;
    v_card := v_host.id; v_inv := null;
    v_by := coalesce(private.share_host_name(v_host.display_name, null), 'The host');
  end if;
  if (select count(*) from public.shared_items s where s.card_id = v_card and s.removed_at is null) >= 100 then
    raise exception 'This party has 100 shared items. Remove some to share more.';
  end if;
  if v_url is not null and (v_url !~* '^https?://[^\s<>"]+$' or char_length(v_url) > 500) then
    raise exception 'That link doesn''t look right. It should start with https://';
  end if;
  if p_photo_path is not null then
    if not exists (select 1 from private.shared_photo_tickets t
                   where t.path = p_photo_path and t.card_id = v_card and t.invitation_id is not distinct from v_inv) then
      raise exception 'That upload expired. Please add it again.';
    end if;
    delete from private.shared_photo_tickets where path = p_photo_path;
  end if;

  insert into public.shared_items (card_id, invitation_id, shared_by, kind, title, ingredients, steps, body, url, photo_path)
  values (
    v_card, v_inv, left(v_by, 80), p_kind,
    private.clean_shared_text(p_title, 120),
    private.clean_shared_text(p_ingredients, 4000),
    private.clean_shared_text(p_steps, 6000),
    private.clean_shared_text(p_body, 6000),
    v_url, p_photo_path
  )
  returning id into v_id;
  return jsonb_build_object('id', v_id);
exception when check_violation then
  raise exception 'Add a title, some text, a link or a photo.';
end;
$$;

-- Remove: the host removes anything on their card; a guest removes their own.
create or replace function public.shared_item_remove(p_token text, p_item_id uuid)
returns boolean
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  g record;
begin
  if p_token is not null then
    select * into g from private.shared_guest(p_token);
    update public.shared_items s set removed_at = now()
    where s.id = p_item_id and s.invitation_id = g.invitation_id and s.removed_at is null;
  else
    update public.shared_items s set removed_at = now()
    where s.id = p_item_id and s.removed_at is null
      and exists (select 1 from public.cards c where c.id = s.card_id and c.owner_id = auth.uid());
  end if;
  return found;
end;
$$;

-- Photo path for display (served through the app, never handed to the browser).
create or replace function public.shared_item_photo(p_token text, p_item_id uuid)
returns text
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  g record;
  v text;
begin
  if p_token is not null then
    select * into g from private.shared_guest(p_token);
    select s.photo_path into v from public.shared_items s
    where s.id = p_item_id and s.card_id = g.card_id and s.removed_at is null;
  else
    select s.photo_path into v from public.shared_items s
    join public.cards c on c.id = s.card_id
    where s.id = p_item_id and c.owner_id = auth.uid() and s.removed_at is null;
  end if;
  return v;
end;
$$;

revoke all on function public.shared_items_for_guest(text) from public;
revoke all on function public.shared_items_for_host(uuid) from public;
revoke all on function public.shared_photo_ticket(text, uuid, text) from public;
revoke all on function public.shared_item_add(text, uuid, text, text, text, text, text, text, text, text) from public;
revoke all on function public.shared_item_remove(text, uuid) from public;
revoke all on function public.shared_item_photo(text, uuid) from public;
grant execute on function public.shared_items_for_guest(text) to anon, authenticated;
grant execute on function public.shared_items_for_host(uuid) to authenticated;
grant execute on function public.shared_photo_ticket(text, uuid, text) to anon, authenticated;
grant execute on function public.shared_item_add(text, uuid, text, text, text, text, text, text, text, text) to anon, authenticated;
grant execute on function public.shared_item_remove(text, uuid) to anon, authenticated;
grant execute on function public.shared_item_photo(text, uuid) to anon, authenticated;

-- A guest who erases their details (Email preferences & your data) also takes
-- back what they shared: their items are removed and their name is dropped.
create or replace function private.shared_items_on_erase()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.shared_items
     set removed_at = coalesce(removed_at, now()), shared_by = 'A guest',
         title = case when photo_path is null then 'Removed' end,
         ingredients = null, steps = null, body = null, url = null
   where invitation_id = new.id;
  return new;
end;
$$;
revoke all on function private.shared_items_on_erase() from public;
drop trigger if exists shared_items_on_erase on public.invitations;
create trigger shared_items_on_erase
  after update of guest_erased_at on public.invitations
  for each row when (new.guest_erased_at is not null and old.guest_erased_at is null)
  execute function private.shared_items_on_erase();

-- Storage bucket for shared photos and PDFs: private, 25 MB (the app keeps photos
-- under 4 MB), JPEG/PNG/WebP/PDF only.
do $$
begin
  if to_regclass('storage.buckets') is null then
    raise notice 'YuleRSVP: Supabase Storage not found; skipping the shared-photos bucket.';
    return;
  end if;
  insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('shared-items', 'shared-items', false, 26214400, array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
  on conflict (id) do update
    set public = false, file_size_limit = 26214400, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

  execute 'drop policy if exists "YuleRSVP shared photos: upload to an issued path" on storage.objects';
  execute $p$create policy "YuleRSVP shared photos: upload to an issued path" on storage.objects
    for insert to anon, authenticated
    with check (bucket_id = 'shared-items' and private.shared_upload_allowed(name))$p$;
  execute 'drop policy if exists "YuleRSVP shared photos: read shared photos" on storage.objects';
  execute $p$create policy "YuleRSVP shared photos: read shared photos" on storage.objects
    for select to anon, authenticated
    using (bucket_id = 'shared-items' and private.shared_photo_readable(name))$p$;
end;
$$;
