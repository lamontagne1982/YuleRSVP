-- YuleRSVP v6.23
--   Yule Know It, the built-in party game for Online Parties.
--   1. public.live_games: one row per game (at most one unfinished game per card).
--   2. private.live_game_questions: the questions with their right answers. The private schema is
--      never granted to guests or hosts, so no browser can read a right answer before the reveal.
--   3. public.live_game_players and public.live_game_answers (answers are never readable by anyone
--      but these functions).
--   4. public.card_game_plans: what the host picked in "Plan the game" (and their own questions).
--   5. Security definer functions: game_start, game_join, game_answer, game_advance,
--      game_host_action, game_state. game_state never returns the right answer or the fun fact
--      before the reveal, for the host or anyone else.
--   6. public.yulersvp_v623() marker.
--   Everything is ADDITIVE: new tables and new functions only. Nothing v6.22 uses is dropped or
--   renamed, so v6.22 keeps working against this database, and the site keeps working before this
--   file runs (the game simply says it needs the latest database update).
-- Requires migrations/019_v6.22.sql. Safe to run more than once.

do $$
begin
  if to_regprocedure('public.yulersvp_v622()') is null then
    raise exception 'YuleRSVP: run migrations/019_v6.22.sql first, then run this file again.';
  end if;
end;
$$;

-- ===========================================================================
-- 1. Tables
-- ===========================================================================
create table if not exists public.live_games (
  id uuid primary key default gen_random_uuid(),
  card_id uuid not null references public.cards (id) on delete cascade,
  status text not null default 'intro',
  paused_from text,
  paused_left_ms integer,
  seq integer not null default 1,
  mode text not null default 'points',
  set_label text not null default '',
  theme text not null default 'general',
  question_count integer not null,
  answer_seconds integer,
  play_as text not null default 'solo',
  team_names text[] not null default '{}',
  idx integer not null default 0,
  phase_started_at timestamptz not null default now(),
  phase_ends_at timestamptz,
  started_by text not null,
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  winner_name text,
  skipped integer[] not null default '{}',
  constraint live_games_status_values check (status in ('intro', 'question', 'reveal', 'standings', 'paused', 'finished')),
  constraint live_games_paused_from_values check (paused_from is null or paused_from in ('intro', 'question', 'reveal', 'standings')),
  constraint live_games_mode_values check (mode in ('points', 'memories')),
  constraint live_games_play_as_values check (play_as in ('solo', 'teams')),
  constraint live_games_count_range check (question_count between 1 and 20),
  constraint live_games_seconds_range check (answer_seconds is null or answer_seconds between 10 and 60),
  constraint live_games_idx_range check (idx >= 0 and idx < question_count),
  constraint live_games_teams_size check (cardinality(team_names) <= 4)
);
create index if not exists live_games_card_idx on public.live_games (card_id, started_at desc);
create unique index if not exists live_games_one_open_per_card on public.live_games (card_id) where status <> 'finished';
alter table public.live_games enable row level security;
revoke all on table public.live_games from anon, authenticated;
grant select on table public.live_games to authenticated;
drop policy if exists "live_games: managers read" on public.live_games;
create policy "live_games: managers read" on public.live_games for select to authenticated
using (private.manages_card(card_id));

create table if not exists private.live_game_questions (
  game_id uuid not null references public.live_games (id) on delete cascade,
  idx integer not null,
  prompt text not null,
  choices text[] not null,
  correct smallint not null,
  fun_fact text,
  author_key text,
  about text,
  primary key (game_id, idx),
  constraint live_game_questions_choices check (cardinality(choices) between 2 and 4),
  constraint live_game_questions_correct check (correct >= 0 and correct < cardinality(choices))
);
revoke all on table private.live_game_questions from public, anon, authenticated;

create table if not exists public.live_game_players (
  game_id uuid not null references public.live_games (id) on delete cascade,
  player_key text not null,
  name text not null,
  team smallint,
  joined_at_idx integer,
  watching boolean not null default false,
  phone boolean not null default false,
  score integer not null default 0,
  last_points integer not null default 0,
  joined_at timestamptz not null default now(),
  primary key (game_id, player_key),
  constraint live_game_players_key_len check (char_length(player_key) between 1 and 128),
  constraint live_game_players_name_len check (char_length(name) between 1 and 80),
  constraint live_game_players_team_range check (team is null or team between 0 and 3)
);
alter table public.live_game_players enable row level security;
revoke all on table public.live_game_players from anon, authenticated;
grant select on table public.live_game_players to authenticated;
drop policy if exists "live_game_players: managers read" on public.live_game_players;
create policy "live_game_players: managers read" on public.live_game_players for select to authenticated
using (exists (select 1 from public.live_games g where g.id = live_game_players.game_id and private.manages_card(g.card_id)));

create table if not exists public.live_game_answers (
  game_id uuid not null references public.live_games (id) on delete cascade,
  idx integer not null,
  player_key text not null,
  choice smallint not null,
  speed real not null default 0,
  changes integer not null default 1,
  answered_at timestamptz not null default now(),
  correct boolean,
  points integer,
  constraint live_game_answers_one unique (game_id, idx, player_key),
  constraint live_game_answers_choice check (choice between 0 and 3)
);
alter table public.live_game_answers enable row level security;
-- Nobody reads answers directly; only the functions below do.
revoke all on table public.live_game_answers from public, anon, authenticated;

create table if not exists public.card_game_plans (
  card_id uuid primary key references public.cards (id) on delete cascade,
  settings jsonb not null default '{}'::jsonb,
  own_questions jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now(),
  constraint card_game_plans_settings_obj check (jsonb_typeof(settings) = 'object'),
  constraint card_game_plans_own_array check (jsonb_typeof(own_questions) = 'array' and jsonb_array_length(own_questions) <= 30),
  constraint card_game_plans_size check (octet_length(settings::text) < 4000 and octet_length(own_questions::text) < 60000)
);
alter table public.card_game_plans enable row level security;
revoke all on table public.card_game_plans from anon, authenticated;
grant select, insert, update, delete on table public.card_game_plans to authenticated;
drop policy if exists "card_game_plans: managers" on public.card_game_plans;
create policy "card_game_plans: managers" on public.card_game_plans for all to authenticated
using (private.manages_card(card_id)) with check (private.manages_card(card_id));

-- Each own question: question up to 140 characters, 2 to 4 different answers up to 40 characters,
-- the right one first in the stored list order given by "correct", an optional fun fact up to 200.
create or replace function private.card_game_plans_check()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  q jsonb;
  n integer;
  a jsonb;
begin
  for q in select value from jsonb_array_elements(new.own_questions) loop
    if jsonb_typeof(q) <> 'object' or jsonb_typeof(q -> 'answers') <> 'array' then
      raise exception 'Each question needs answers.';
    end if;
    if char_length(coalesce(q ->> 'question', '')) not between 1 and 140 then
      raise exception 'Questions can be up to 140 characters.';
    end if;
    n := jsonb_array_length(q -> 'answers');
    if n not between 2 and 4 then
      raise exception 'Each question needs 2 to 4 answers.';
    end if;
    for a in select value from jsonb_array_elements(q -> 'answers') loop
      if jsonb_typeof(a) <> 'string' or char_length(a #>> '{}') not between 1 and 40 then
        raise exception 'Answers can be up to 40 characters.';
      end if;
    end loop;
    if coalesce((q ->> 'correct')::int, -1) not between 0 and n - 1 then
      raise exception 'Pick the right answer.';
    end if;
    if char_length(coalesce(q ->> 'fact', '')) > 200 then
      raise exception 'Fun facts can be up to 200 characters.';
    end if;
  end loop;
  new.updated_at := now();
  return new;
end;
$$;
drop trigger if exists card_game_plans_check on public.card_game_plans;
create trigger card_game_plans_check before insert or update on public.card_game_plans
  for each row execute function private.card_game_plans_check();

-- ===========================================================================
-- 2. Who is calling: the host (signed in, manages the card) or a guest (invitation token)
-- ===========================================================================
create or replace function private.game_caller(p_card uuid, p_token text)
returns table (player_key text, player_name text, manager boolean)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if p_token is null then
    if p_card is null or not private.manages_card(p_card) then
      raise exception 'not_allowed' using errcode = '42501';
    end if;
    return query
      select 'host-' || (select auth.uid())::text,
             coalesce(nullif(split_part(trim(p.display_name), ' ', 1), ''), 'Host'),
             true
      from (select 1) x left join public.profiles p on p.id = (select auth.uid());
    return;
  end if;
  if length(p_token) < 16 or length(p_token) > 200 then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
  return query
    select i.id::text, coalesce(nullif(trim(i.recipient_name), ''), 'Guest'), false
    from public.invitations i
    cross join lateral private.guest_caps(i.id) g
    where i.token = p_token and i.card_id = p_card and i.guest_erased_at is null and g.virtual;
  if not found then
    raise exception 'not_allowed' using errcode = '42501';
  end if;
end;
$$;
revoke all on function private.game_caller(uuid, text) from public;

-- ===========================================================================
-- 3. The state everyone sees. The right answer, the fun fact and the answer counts are included
--    only once the question has been revealed.
-- ===========================================================================
create or replace function private.game_snapshot(p_game uuid, p_key text, p_manager boolean)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  g public.live_games%rowtype;
  q private.live_game_questions%rowtype;
  phase text;
  revealed boolean;
  result jsonb;
  me jsonb;
  eligible integer;
  answered integer;
  my_choice smallint;
begin
  select * into g from public.live_games where id = p_game;
  if not found then
    return null;
  end if;
  phase := case when g.status = 'paused' then g.paused_from else g.status end;
  revealed := phase in ('reveal', 'standings') or g.status = 'finished';
  select * into q from private.live_game_questions where game_id = g.id and idx = g.idx;

  select jsonb_build_object('key', pl.player_key, 'name', pl.name, 'team', pl.team, 'joinedAt', pl.joined_at_idx,
                            'watching', pl.watching, 'score', pl.score, 'lastPoints', pl.last_points)
    into me from public.live_game_players pl where pl.game_id = g.id and pl.player_key = p_key;

  select count(*) into eligible from public.live_game_players pl
    where pl.game_id = g.id and not pl.watching and pl.player_key is distinct from q.author_key;
  select count(*) into answered from public.live_game_answers a
    join public.live_game_players pl on pl.game_id = a.game_id and pl.player_key = a.player_key
    where a.game_id = g.id and a.idx = g.idx and not pl.watching;
  select a.choice into my_choice from public.live_game_answers a where a.game_id = g.id and a.idx = g.idx and a.player_key = p_key;

  result := jsonb_build_object(
    'id', g.id,
    'status', g.status,
    'phase', phase,
    'seq', g.seq,
    'idx', g.idx,
    'count', g.question_count,
    'mode', g.mode,
    'setLabel', g.set_label,
    'theme', g.theme,
    'answerSeconds', g.answer_seconds,
    'playAs', g.play_as,
    'teamNames', to_jsonb(g.team_names),
    'phaseStartedAt', g.phase_started_at,
    'phaseEndsAt', g.phase_ends_at,
    'pausedLeftMs', g.paused_left_ms,
    'serverNow', now(),
    'winnerName', g.winner_name,
    'manager', p_manager,
    'me', me,
    'answered', answered,
    'of', eligible,
    'myChoice', my_choice,
    'players', coalesce((
      select jsonb_agg(jsonb_build_object('key', pl.player_key, 'name', pl.name, 'team', pl.team, 'score', pl.score,
                                          'lastPoints', case when revealed then pl.last_points else 0 end,
                                          'joinedAt', pl.joined_at_idx, 'phone', pl.phone, 'watching', pl.watching)
                       order by pl.score desc, pl.joined_at)
      from public.live_game_players pl where pl.game_id = g.id), '[]'::jsonb)
  );
  if q.game_id is not null and phase <> 'intro' then
    result := result || jsonb_build_object('question', jsonb_build_object(
      'idx', q.idx,
      'prompt', q.prompt,
      'choices', to_jsonb(q.choices),
      'double', g.mode = 'points' and g.question_count >= 5 and q.idx = g.question_count - 1,
      'mine', q.author_key is not distinct from p_key,
      'about', q.about
    ));
  end if;
  if revealed and q.game_id is not null then
    result := result || jsonb_build_object('reveal', jsonb_build_object(
      'correct', q.correct,
      'funFact', q.fun_fact,
      'counts', (select jsonb_agg((select count(*) from public.live_game_answers a where a.game_id = g.id and a.idx = g.idx and a.choice = n) order by n)
                 from generate_series(0, cardinality(q.choices) - 1) n),
      'right', coalesce((select jsonb_agg(a.player_key) from public.live_game_answers a where a.game_id = g.id and a.idx = g.idx and a.correct), '[]'::jsonb),
      'fastest', (select a.player_key from public.live_game_answers a where a.game_id = g.id and a.idx = g.idx and a.correct order by a.speed desc, a.answered_at limit 1),
      'myPoints', (select a.points from public.live_game_answers a where a.game_id = g.id and a.idx = g.idx and a.player_key = p_key),
      'skipped', g.idx = any(g.skipped)
    ));
  end if;
  return result;
end;
$$;
revoke all on function private.game_snapshot(uuid, text, boolean) from public;

-- Score the current question (question -> reveal).
create or replace function private.game_score(p_game uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.live_games%rowtype;
  q private.live_game_questions%rowtype;
  dbl integer;
begin
  select * into g from public.live_games where id = p_game;
  select * into q from private.live_game_questions where game_id = g.id and idx = g.idx;
  dbl := case when g.question_count >= 5 and g.idx = g.question_count - 1 then 2 else 1 end;
  update public.live_game_answers a
     set correct = (a.choice = q.correct),
         points = case
           when g.mode = 'memories' or a.choice <> q.correct then 0
           when g.answer_seconds is null then 100 * dbl
           else (100 + round(50 * greatest(0, least(1, a.speed))))::int * dbl
         end
   where a.game_id = g.id and a.idx = g.idx;
  update public.live_game_players pl set last_points = 0 where pl.game_id = g.id;
  update public.live_game_players pl
     set score = pl.score + a.points, last_points = a.points
    from public.live_game_answers a
   where a.game_id = g.id and a.idx = g.idx and a.player_key = pl.player_key and pl.game_id = g.id;
end;
$$;
revoke all on function private.game_score(uuid) from public;

-- Move the game to a phase, with its clock.
create or replace function private.game_go(p_game uuid, p_status text, p_idx integer)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.live_games%rowtype;
  secs numeric;
  winner text;
begin
  select * into g from public.live_games where id = p_game;
  if p_status = 'finished' then
    if g.mode = 'points' then
      if g.play_as = 'teams' and cardinality(g.team_names) > 0 then
        select g.team_names[t.team + 1] into winner from (
          select pl.team, avg(pl.score) s from public.live_game_players pl
          where pl.game_id = g.id and pl.team is not null and not pl.watching group by pl.team order by 2 desc limit 1) t;
      else
        select pl.name into winner from public.live_game_players pl
        where pl.game_id = g.id and not pl.watching order by pl.score desc, pl.joined_at limit 1;
      end if;
    end if;
    update public.live_games set status = 'finished', paused_from = null, paused_left_ms = null, phase_started_at = now(),
      phase_ends_at = null, finished_at = now(), winner_name = winner, seq = seq + 1
    where id = g.id;
    return;
  end if;
  secs := case p_status
    when 'intro' then 7
    when 'question' then g.answer_seconds
    when 'reveal' then case when g.mode = 'memories' then 10 else 7 end
    when 'standings' then 5
  end;
  if p_status = 'question' and g.mode = 'memories' then
    secs := null;
  end if;
  update public.live_games set status = p_status, idx = p_idx, paused_from = null, paused_left_ms = null,
    phase_started_at = now(), phase_ends_at = case when secs is null then null else now() + make_interval(secs => secs) end,
    seq = seq + 1
  where id = g.id;
end;
$$;
revoke all on function private.game_go(uuid, text, integer) from public;

create or replace function private.game_next(p_game uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  g public.live_games%rowtype;
begin
  select * into g from public.live_games where id = p_game;
  if g.status = 'intro' then
    perform private.game_go(g.id, 'question', 0);
  elsif g.status = 'question' then
    perform private.game_score(g.id);
    perform private.game_go(g.id, 'reveal', g.idx);
  elsif g.status = 'reveal' then
    if g.idx >= g.question_count - 1 then
      perform private.game_go(g.id, 'finished', g.idx);
    elsif g.mode = 'memories' then
      perform private.game_go(g.id, 'question', g.idx + 1);
    else
      perform private.game_go(g.id, 'standings', g.idx);
    end if;
  elsif g.status = 'standings' then
    perform private.game_go(g.id, 'question', g.idx + 1);
  end if;
end;
$$;
revoke all on function private.game_next(uuid) from public;

-- ===========================================================================
-- 4. Public functions (the API routes call these with the caller's own session or token)
-- ===========================================================================

-- Host starts a game. p_settings: mode, answerSeconds (null = No rush), setLabel, theme, playAs,
-- teamNames, players [{key, name, team, phone, watching}]. p_questions: [{prompt, choices, correct,
-- fact, author, about}]. The answers are shuffled here, on the server.
create or replace function public.game_start(p_card uuid, p_settings jsonb, p_questions jsonb)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  me record;
  c public.cards%rowtype;
  gid uuid;
  n integer;
  i integer := 0;
  q jsonb;
  ch text[];
  perm integer[];
  shuffled text[];
  right_at smallint;
  p jsonb;
  secs integer;
  mode text;
  teams text[];
begin
  select * into me from private.game_caller(p_card, null);
  select * into c from public.cards where id = p_card;
  if coalesce(c.party_kind, '') <> 'online' then
    raise exception 'online_only';
  end if;
  if not c.live_room_enabled then
    raise exception 'no_room';
  end if;
  if jsonb_typeof(p_questions) <> 'array' then
    raise exception 'bad_questions';
  end if;
  n := jsonb_array_length(p_questions);
  if n < 1 or n > 20 then
    raise exception 'bad_questions';
  end if;
  -- A game left open for more than 6 hours is over.
  update public.live_games set status = 'finished', finished_at = now(), phase_ends_at = null, seq = seq + 1
   where card_id = p_card and status <> 'finished' and started_at < now() - interval '6 hours';
  if exists (select 1 from public.live_games where card_id = p_card and status <> 'finished') then
    raise exception 'game_running';
  end if;
  mode := case when p_settings ->> 'mode' = 'memories' then 'memories' else 'points' end;
  secs := case when mode = 'memories' or p_settings ->> 'answerSeconds' is null then null
               else least(60, greatest(10, (p_settings ->> 'answerSeconds')::int)) end;
  teams := coalesce((select array_agg(left(t, 30)) from jsonb_array_elements_text(coalesce(p_settings -> 'teamNames', '[]'::jsonb)) t), '{}');
  if cardinality(teams) > 4 then
    raise exception 'bad_teams';
  end if;
  insert into public.live_games (card_id, status, mode, set_label, theme, question_count, answer_seconds, play_as, team_names,
                                 phase_started_at, phase_ends_at, started_by)
  values (p_card, 'intro', mode, left(coalesce(p_settings ->> 'setLabel', ''), 60), left(coalesce(p_settings ->> 'theme', 'general'), 30), n, secs,
          case when p_settings ->> 'playAs' = 'teams' and cardinality(teams) >= 2 and mode = 'points' then 'teams' else 'solo' end,
          case when p_settings ->> 'playAs' = 'teams' and mode = 'points' then teams else '{}' end,
          now(), now() + interval '7 seconds', me.player_key)
  returning id into gid;

  for q in select value from jsonb_array_elements(p_questions) loop
    if jsonb_typeof(q -> 'choices') <> 'array' then
      raise exception 'bad_questions';
    end if;
    select array_agg(left(x, 60) order by o) into ch from jsonb_array_elements_text(q -> 'choices') with ordinality as t(x, o);
    if cardinality(ch) not between 2 and 4 or char_length(coalesce(q ->> 'prompt', '')) not between 1 and 200
       or (select count(distinct lower(trim(x))) from unnest(ch) x) <> cardinality(ch)
       or coalesce((q ->> 'correct')::int, -1) not between 0 and cardinality(ch) - 1 then
      raise exception 'bad_questions';
    end if;
    select array_agg(k order by random()) into perm from generate_series(1, cardinality(ch)) k;
    select array_agg(ch[k] order by o) into shuffled from unnest(perm) with ordinality as t(k, o);
    right_at := (array_position(perm, (q ->> 'correct')::int + 1) - 1)::smallint;
    insert into private.live_game_questions (game_id, idx, prompt, choices, correct, fun_fact, author_key, about)
    values (gid, i, q ->> 'prompt', shuffled, right_at, left(nullif(q ->> 'fact', ''), 300),
            case when q ->> 'author' = 'host' then me.player_key else null end, left(nullif(q ->> 'about', ''), 80));
    i := i + 1;
  end loop;

  insert into public.live_game_players (game_id, player_key, name, team, joined_at_idx, watching, phone)
  values (gid, me.player_key, me.player_name,
          case when p_settings ->> 'playAs' = 'teams' and cardinality(teams) >= 2 then 0 else null end, null, false, false)
  on conflict do nothing;
  for p in select value from jsonb_array_elements(coalesce(p_settings -> 'players', '[]'::jsonb)) loop
    if char_length(coalesce(p ->> 'key', '')) between 1 and 128 and char_length(coalesce(p ->> 'name', '')) between 1 and 80 then
      insert into public.live_game_players (game_id, player_key, name, team, joined_at_idx, watching, phone)
      values (gid, p ->> 'key', p ->> 'name',
              case when cardinality(teams) >= 2 and (p ->> 'team') is not null then least(cardinality(teams) - 1, greatest(0, (p ->> 'team')::int)) else null end,
              null, coalesce((p ->> 'watching')::boolean, false), coalesce((p ->> 'phone')::boolean, false))
      on conflict (game_id, player_key) do update set team = excluded.team, watching = excluded.watching;
    end if;
  end loop;
  -- The host's own team comes from the list when it's there.
  return private.game_snapshot(gid, me.player_key, true);
end;
$$;

-- Join (or rejoin) the open game: latecomers start at 0 and join the smallest team.
create or replace function public.game_join(p_card uuid, p_token text, p_watch boolean default false)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  me record;
  g public.live_games%rowtype;
  small integer;
begin
  select * into me from private.game_caller(p_card, p_token);
  select * into g from public.live_games where card_id = p_card and status <> 'finished' order by started_at desc limit 1;
  if not found then
    return jsonb_build_object('game', null, 'lastWinner',
      (select w.winner_name from public.live_games w where w.card_id = p_card and w.status = 'finished' and w.mode = 'points'
       and w.finished_at > now() - interval '6 hours' order by w.finished_at desc limit 1));
  end if;
  if cardinality(g.team_names) >= 2 then
    select t.n into small from generate_series(0, cardinality(g.team_names) - 1) t(n)
      order by (select count(*) from public.live_game_players pl where pl.game_id = g.id and pl.team = t.n), t.n limit 1;
  end if;
  insert into public.live_game_players (game_id, player_key, name, team, joined_at_idx, watching)
  values (g.id, me.player_key, me.player_name, small,
          case when g.status = 'intro' or (g.status = 'paused' and g.paused_from = 'intro') then null else g.idx end,
          coalesce(p_watch, false))
  on conflict (game_id, player_key) do update set watching = coalesce(p_watch, public.live_game_players.watching);
  return jsonb_build_object('game', private.game_snapshot(g.id, me.player_key, me.manager));
end;
$$;

-- Answer the current question. You can change your answer until the clock runs out (plus 750 ms
-- for the network). A phone guest's answer comes from the host's device (p_for), first press counts.
create or replace function public.game_answer(p_card uuid, p_token text, p_game uuid, p_idx integer, p_choice integer, p_for text default null, p_for_name text default null)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  me record;
  g public.live_games%rowtype;
  q private.live_game_questions%rowtype;
  who text;
  prior public.live_game_answers%rowtype;
  eligible integer;
  answered integer;
  spd real := 0;
begin
  select * into me from private.game_caller(p_card, p_token);
  select * into g from public.live_games where id = p_game and card_id = p_card for update;
  if not found or g.status <> 'question' or g.idx <> p_idx then
    raise exception 'closed';
  end if;
  if g.phase_ends_at is not null and now() > g.phase_ends_at + interval '750 milliseconds' then
    raise exception 'closed';
  end if;
  select * into q from private.live_game_questions where game_id = g.id and idx = g.idx;
  if p_choice is null or p_choice < 0 or p_choice >= cardinality(q.choices) then
    raise exception 'bad_choice';
  end if;
  who := me.player_key;
  if p_for is not null then
    if not me.manager or p_for not like 'phone-%' or char_length(p_for) > 128 then
      raise exception 'not_allowed' using errcode = '42501';
    end if;
    who := p_for;
    insert into public.live_game_players (game_id, player_key, name, joined_at_idx, phone)
    values (g.id, who, left(coalesce(nullif(p_for_name, ''), 'Phone guest'), 80), case when g.idx > 0 then g.idx else null end, true)
    on conflict (game_id, player_key) do update
      set name = case when nullif(p_for_name, '') is null then public.live_game_players.name else left(p_for_name, 80) end;
  else
    insert into public.live_game_players (game_id, player_key, name, joined_at_idx)
    values (g.id, who, me.player_name, case when g.idx > 0 then g.idx else null end)
    on conflict (game_id, player_key) do update set watching = false;
  end if;
  if q.author_key is not distinct from who then
    raise exception 'own_question';
  end if;
  select * into prior from public.live_game_answers where game_id = g.id and idx = g.idx and player_key = who;
  if found then
    if p_for is not null then
      return jsonb_build_object('ok', true, 'first', false);
    end if;
    if prior.changes >= 10 then
      raise exception 'too_many';
    end if;
  end if;
  if g.answer_seconds is not null and g.phase_ends_at is not null then
    spd := greatest(0, least(1, extract(epoch from (g.phase_ends_at - now())) / g.answer_seconds));
  end if;
  insert into public.live_game_answers (game_id, idx, player_key, choice, speed)
  values (g.id, g.idx, who, p_choice, spd)
  on conflict (game_id, idx, player_key) do update set choice = excluded.choice, speed = excluded.speed,
    changes = public.live_game_answers.changes + 1, answered_at = now();

  select count(*) into eligible from public.live_game_players pl
    where pl.game_id = g.id and not pl.watching and pl.player_key is distinct from q.author_key;
  select count(*) into answered from public.live_game_answers a
    join public.live_game_players pl on pl.game_id = a.game_id and pl.player_key = a.player_key
    where a.game_id = g.id and a.idx = g.idx and not pl.watching;
  -- Everyone has answered: the clock finishes quickly (the question stays up at least 3 seconds).
  if eligible > 0 and answered >= eligible then
    if g.phase_ends_at is null or g.phase_ends_at > greatest(g.phase_started_at + interval '3 seconds', now() + interval '1.5 seconds') then
      update public.live_games
         set phase_ends_at = greatest(g.phase_started_at + interval '3 seconds', now() + interval '1.5 seconds'), seq = seq + 1
       where id = g.id;
    end if;
  end if;
  return jsonb_build_object('ok', true, 'answered', answered, 'of', eligible, 'seq', (select seq from public.live_games where id = g.id));
end;
$$;

-- Move to the next phase when its time is up. Compare and set on seq, so two devices pressing at
-- once move it only one step. The host's device drives it; anyone may nudge it 3 seconds late.
create or replace function public.game_advance(p_card uuid, p_token text, p_game uuid, p_seq integer)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  me record;
  g public.live_games%rowtype;
  due timestamptz;
begin
  select * into me from private.game_caller(p_card, p_token);
  select * into g from public.live_games where id = p_game and card_id = p_card for update;
  if not found then
    raise exception 'closed';
  end if;
  if g.seq = p_seq and g.status in ('intro', 'question', 'reveal', 'standings') and g.phase_ends_at is not null then
    due := g.phase_ends_at
      + case when g.status = 'question' then interval '750 milliseconds' else interval '0' end
      + case when me.manager then interval '0' else interval '3 seconds' end;
    if now() >= due then
      perform private.game_next(g.id);
    end if;
  end if;
  return private.game_snapshot(g.id, me.player_key, me.manager);
end;
$$;

-- Host controls: pause, resume, skip, reveal (No rush and Memories only), end.
create or replace function public.game_host_action(p_card uuid, p_game uuid, p_action text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  me record;
  g public.live_games%rowtype;
begin
  select * into me from private.game_caller(p_card, null);
  select * into g from public.live_games where id = p_game and card_id = p_card for update;
  if not found or g.status = 'finished' then
    raise exception 'closed';
  end if;
  if p_action = 'pause' then
    if g.status <> 'paused' then
      update public.live_games set paused_from = g.status, status = 'paused',
        paused_left_ms = case when g.phase_ends_at is null then null else greatest(0, (extract(epoch from (g.phase_ends_at - now())) * 1000)::int) end,
        phase_ends_at = null, seq = seq + 1
      where id = g.id;
    end if;
  elsif p_action = 'resume' then
    if g.status = 'paused' then
      update public.live_games set status = g.paused_from, paused_from = null,
        phase_ends_at = case when g.paused_left_ms is null then null else now() + make_interval(secs => greatest(g.paused_left_ms, 3000) / 1000.0) end,
        phase_started_at = case when g.paused_left_ms is null or g.answer_seconds is null or g.paused_from <> 'question' then phase_started_at
                                else now() - make_interval(secs => greatest(0, g.answer_seconds - greatest(g.paused_left_ms, 3000) / 1000.0)) end,
        paused_left_ms = null, seq = seq + 1
      where id = g.id;
    end if;
  elsif p_action = 'skip' then
    -- Skip this question: show the answer now with no points awarded.
    if coalesce(g.paused_from, g.status) = 'question' then
      update public.live_game_answers set correct = null, points = 0 where game_id = g.id and idx = g.idx;
      update public.live_game_players set last_points = 0 where game_id = g.id;
      update public.live_games set skipped = array_append(skipped, g.idx) where id = g.id;
      perform private.game_go(g.id, 'reveal', g.idx);
    elsif coalesce(g.paused_from, g.status) = 'intro' then
      perform private.game_go(g.id, 'question', 0);
    else
      update public.live_games set status = coalesce(g.paused_from, g.status) where id = g.id;
      perform private.game_next(g.id);
    end if;
  elsif p_action = 'reveal' then
    if g.status <> 'question' or (g.answer_seconds is not null and g.mode = 'points') then
      raise exception 'not_now';
    end if;
    perform private.game_next(g.id);
  elsif p_action = 'end' then
    perform private.game_go(g.id, 'finished', g.idx);
  else
    raise exception 'bad_action';
  end if;
  return private.game_snapshot(g.id, me.player_key, true);
end;
$$;

-- The current game for this caller (or the last winner, for "Rematch!").
create or replace function public.game_state(p_card uuid, p_token text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  me record;
  g public.live_games%rowtype;
begin
  select * into me from private.game_caller(p_card, p_token);
  select * into g from public.live_games where card_id = p_card and (status <> 'finished' or finished_at > now() - interval '2 minutes')
    order by started_at desc limit 1;
  return jsonb_build_object(
    'game', case when g.id is null then null else private.game_snapshot(g.id, me.player_key, me.manager) end,
    'lastWinner', (select w.winner_name from public.live_games w where w.card_id = p_card and w.status = 'finished' and w.mode = 'points'
                   and w.finished_at > now() - interval '6 hours' order by w.finished_at desc limit 1));
end;
$$;

revoke all on function public.game_start(uuid, jsonb, jsonb) from public;
revoke all on function public.game_join(uuid, text, boolean) from public;
revoke all on function public.game_answer(uuid, text, uuid, integer, integer, text, text) from public;
revoke all on function public.game_advance(uuid, text, uuid, integer) from public;
revoke all on function public.game_host_action(uuid, uuid, text) from public;
revoke all on function public.game_state(uuid, text) from public;
grant execute on function public.game_start(uuid, jsonb, jsonb) to authenticated;
grant execute on function public.game_host_action(uuid, uuid, text) to authenticated;
grant execute on function public.game_join(uuid, text, boolean) to anon, authenticated;
grant execute on function public.game_answer(uuid, text, uuid, integer, integer, text, text) to anon, authenticated;
grant execute on function public.game_advance(uuid, text, uuid, integer) to anon, authenticated;
grant execute on function public.game_state(uuid, text) to anon, authenticated;

-- ===========================================================================
-- 5. Marker
-- ===========================================================================
create or replace function public.yulersvp_v623()
returns boolean
language sql
stable
as $$ select true $$;
revoke all on function public.yulersvp_v623() from public;
grant execute on function public.yulersvp_v623() to anon, authenticated;
