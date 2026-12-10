-- YuleRSVP v6.10
--   1. No waiting for a Secret Santa match after the draw. When the host draws names
--      (or the join-by date passes), everyone sees their person right away, and anyone
--      who joins after that, up to the join-by date, is matched on the spot: one pair
--      A -> B becomes A -> new -> B (a giver who hasn't bought yet is picked first).
--      Only A gets a new match (and the usual "your match changed" email).
--      A draw no longer closes joining by itself; only the join-by date does.
--   2. Mailing addresses: the host can see who has added one (never the address itself).
--      The address is still entered only by the guest and shown only to their giver.
--   3. public.yulersvp_v610() so the site can tell this update ran.
-- Requires migrations/012_v6.9.sql. Safe to run more than once. Nothing is deleted.

do $$
begin
  if to_regclass('public.card_moments') is null
     or to_regprocedure('public.draw_secret_santa(uuid)') is null
     or to_regprocedure('private.gift_fix_add(uuid, uuid)') is null
     or to_regprocedure('private.gift_v2_people(uuid)') is null
     or not exists (select 1 from information_schema.columns
                    where table_schema = 'public' and table_name = 'responses' and column_name = 'set_by_host') then
    raise exception 'YuleRSVP: run migrations/012_v6.9.sql first, then run this file again.';
  end if;
end;
$$;

-- ===========================================================================
-- 1. Matched on the spot
-- ===========================================================================

-- Slot one person into a draw that already happened. Like the host's "Fix a match"
-- (private.gift_fix_add) but for a guest joining by themselves: it doesn't mark them
-- as added by the host. The caller has already turned their opt-in on.
create or replace function private.gift_instant_add(p_card uuid, p_inv uuid)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_name text;
  v_hk text := private.gift_hk(p_card, p_inv);
  a record;
begin
  if exists (select 1 from public.gift_assignments x where x.card_id = p_card and x.giver_invitation_id = p_inv) then
    return jsonb_build_object('ok', true, 'matched', false, 'already', true);
  end if;
  if not exists (select 1 from private.gift_v2_people(p_card) p where p.invitation_id = p_inv) then
    raise exception 'Reply Coming or Maybe to join the gift exchange';
  end if;
  select i.recipient_name into v_name from public.invitations i where i.id = p_inv;
  select g.giver_invitation_id as giver, g.recipient_invitation_id as rcp into a
  from public.gift_assignments g
  left join public.gift_progress p on p.giver_invitation_id = g.giver_invitation_id
  where g.card_id = p_card
    and private.gift_hk(p_card, g.giver_invitation_id) <> v_hk
    and private.gift_hk(p_card, g.recipient_invitation_id) <> v_hk
  order by (p.sent_at is not null), gen_random_uuid()
  limit 1;
  if a.giver is null then
    raise exception 'We couldn''t match you without pairing people from the same household. Ask your host to add you.';
  end if;
  update public.gift_assignments set recipient_invitation_id = p_inv where giver_invitation_id = a.giver;
  insert into public.gift_assignments (giver_invitation_id, card_id, recipient_invitation_id) values (p_inv, p_card, a.rcp);
  perform private.gift_reset_givers(p_card, array[a.giver]);
  insert into public.gift_fix_log (card_id, kind, guest_name, affected)
  values (p_card, 'added', left(coalesce(nullif(trim(v_name), ''), 'A guest'), 120), 2);
  return jsonb_build_object('ok', true, 'matched', true);
end;
$$;
revoke all on function private.gift_instant_add(uuid, uuid) from public;

-- Guest: join or step out. v6.10: joining after the draw (up to the join-by date)
-- matches you right away. Stepping out after names are out still goes through the host.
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
  v_join boolean := coalesce(p_opt_in, false);
  res jsonb;
begin
  if p_token is null or length(p_token) < 16 then
    raise exception 'Invite not found';
  end if;
  select i.id, i.card_id, i.gift_opt_in, i.gift_excluded, c.gift_mode, c.ss_locked_at, c.ss_drawn_at, c.ss_join_by,
         c.timezone, c.party_date, r.status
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
  if v_join and inv.gift_excluded then
    raise exception 'Your host is running this gift exchange without you. Ask them if that''s a mistake.';
  end if;
  if v_join and coalesce(inv.status::text, 'pending') not in ('accepted', 'tentative') then
    raise exception 'Reply Coming or Maybe to join the gift exchange';
  end if;
  if v_join and not inv.gift_opt_in and inv.ss_join_by is not null
     and private.card_today(inv.timezone) > inv.ss_join_by then
    raise exception 'The gift exchange closed on %. Ask your host if you can still join.', to_char(inv.ss_join_by, 'FMMonth FMDD');
  end if;

  if v_join and not inv.gift_opt_in and inv.ss_drawn_at is not null and inv.ss_locked_at is null then
    raise exception 'Your host is checking the draw. Once names go out, join here and you''ll get your person right away.';
  end if;

  if inv.ss_locked_at is not null then
    if inv.gift_opt_in is not distinct from v_join then
      return jsonb_build_object('opt_in', v_join, 'matched', false);
    end if;
    if not v_join then
      raise exception 'Names have already been drawn. Ask your host if you need to step out.';
    end if;
    if private.card_today(inv.timezone) > inv.party_date then
      raise exception 'Names have already been drawn';
    end if;
    perform 1 from public.cards where id = inv.card_id for update;
    perform set_config('yulersvp.gift_fix', 'on', true);
    update public.invitations set gift_opt_in = true where id = inv.id;
    perform set_config('yulersvp.gift_fix', '', true);
    res := private.gift_instant_add(inv.card_id, inv.id);
    return jsonb_build_object('opt_in', true, 'matched', coalesce((res ->> 'matched')::boolean, false));
  end if;

  update public.invitations
     set gift_opt_in = v_join,
         gift_added_by_host = case when v_join then gift_added_by_host else false end
   where id = inv.id;
  if not v_join then
    delete from public.gift_shipping_addresses where invitation_id = inv.id;
  end if;
  return jsonb_build_object('opt_in', v_join, 'matched', false);
end;
$$;

-- "Everyone's in" cards: a guest who says Coming after the draw is matched right away
-- too (up to the join-by date). If they can't be fitted in, their reply still saves.
create or replace function private.gift_everyone_in_reply()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_card record;
  v_inv record;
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

    select i.id, i.card_id, i.gift_opt_in, i.gift_excluded into v_inv from public.invitations i where i.id = new.invitation_id;
    select cc.* into v_card from public.cards cc where cc.id = v_inv.card_id;
    if v_card.id is not null and v_card.gift_mode = 'secret_santa' and v_card.ss_everyone_in and v_card.ss_locked_at is not null
       and not v_inv.gift_opt_in and not v_inv.gift_excluded
       and (v_card.ss_join_by is null or private.card_today(v_card.timezone) <= v_card.ss_join_by)
       and private.card_today(v_card.timezone) <= v_card.party_date
       and (select g.secret_santa from private.guest_caps(v_inv.id) g) then
      begin
        perform set_config('yulersvp.gift_fix', 'on', true);
        update public.invitations set gift_opt_in = true where id = v_inv.id;
        perform set_config('yulersvp.gift_fix', '', true);
        perform private.gift_instant_add(v_card.id, v_inv.id);
      exception when others then
        perform set_config('yulersvp.gift_fix', '', true);
      end;
    end if;
  end if;
  return null;
end;
$$;

-- Guest page extras: "closed" now means only "past the join-by date", and
-- "instant" tells the page that joining after the draw matches you right away.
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
    'closed', c.ss_join_by is not null and private.card_today(c.timezone) > c.ss_join_by,
    'instant', true,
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
    'with_giftee', coalesce((
      select jsonb_agg(jsonb_build_object('id', q.id, 'mine', q.from_role = 'santa', 'body', q.body, 'answer', q.answer) order by q.created_at)
      from public.gift_questions q where q.giver_invitation_id = i.id
    ), '[]'::jsonb),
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

-- ===========================================================================
-- 2. Mailing addresses: who has added one (host view, no address text)
-- ===========================================================================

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
  where c.id = p_card_id and c.owner_id = (select auth.uid())
$$;

-- ===========================================================================
-- 3. Version check for the site
-- ===========================================================================

create or replace function public.yulersvp_v610()
returns boolean
language sql
immutable
set search_path = ''
as $$ select true $$;

-- ===========================================================================
-- Function privileges
-- ===========================================================================
revoke all on function public.set_gift_opt_in(text, boolean) from public, anon, authenticated;
revoke all on function public.get_invite_gift_v2(text) from public, anon, authenticated;
revoke all on function public.gift_address_flags(uuid) from public, anon, authenticated;
revoke all on function public.yulersvp_v610() from public, anon, authenticated;
revoke all on function private.gift_everyone_in_reply() from public;

grant execute on function public.set_gift_opt_in(text, boolean) to anon, authenticated;
grant execute on function public.get_invite_gift_v2(text) to anon, authenticated;
grant execute on function public.gift_address_flags(uuid) to authenticated;
grant execute on function public.yulersvp_v610() to anon, authenticated;
