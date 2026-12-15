-- YuleRSVP v6.22
--   1. Gifts for the guest of honor: cards.honoree_gifts (nullable boolean). NULL means "the kind's
--      default": on for the guest-of-honor kinds (graduation, baby shower and so on), off for Birthday.
--      The app shows "Gifts for <first name>" with gift idea searches; no names are drawn.
--      public.honoree_gifts_for_guest(p_token) gives a guest's invitation the setting.
--   2. Celebration of Life has no gift features: a trigger keeps the gift exchange, grab bag and
--      guest-of-honor gifts off, and keeps the opening effect to None or Petals.
--   3. public.yulersvp_v622() marker.
--   New kinds of party and card designs need no schema change (cards.category and cards.design are
--   validated text, migration 004).
--   Everything is ADDITIVE: one new nullable column, new functions, one new trigger. Nothing v6.21
--   uses is dropped or renamed, so v6.21 keeps working against this database.
-- Requires migrations/018_v6.21.sql. Safe to run more than once.

do $$
begin
  if to_regprocedure('public.yulersvp_v621()') is null then
    raise exception 'YuleRSVP: run migrations/018_v6.21.sql first, then run this file again.';
  end if;
end;
$$;

-- ===========================================================================
-- 1. Gifts for the guest of honor
-- ===========================================================================
alter table public.cards add column if not exists honoree_gifts boolean;

create or replace function public.honoree_gifts_for_guest(p_token text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select jsonb_build_object('setting', c.honoree_gifts)
  from public.invitations i join public.cards c on c.id = i.card_id
  where i.token = p_token and i.guest_erased_at is null
$$;
revoke all on function public.honoree_gifts_for_guest(text) from public;
grant execute on function public.honoree_gifts_for_guest(text) to anon, authenticated;

-- ===========================================================================
-- 2. Celebration of Life: no gift features, calm effects only
-- ===========================================================================
create or replace function private.cards_v622_quiet_kinds()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.category = 'celebration_of_life' then
    new.gift_secret_santa := false;
    new.gift_grab_bag := false;
    new.gift_mode := 'none';
    new.gift_budget := null;
    new.gift_note := null;
    new.honoree_gifts := false;
    if new.effect not in ('none', 'petals') then
      new.effect := 'none';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists cards_v622_quiet_kinds on public.cards;
create trigger cards_v622_quiet_kinds
  before insert or update on public.cards
  for each row execute function private.cards_v622_quiet_kinds();

-- ===========================================================================
-- 3. Marker
-- ===========================================================================
create or replace function public.yulersvp_v622()
returns boolean
language sql
stable
as $$ select true $$;
revoke all on function public.yulersvp_v622() from public;
grant execute on function public.yulersvp_v622() to anon, authenticated;
