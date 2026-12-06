-- =====================================================================
-- Basketball Heatmap: initial schema
-- Staff (profiles) write; everyone (anon) reads team/game/shot data.
-- Court coordinates are in feet: x 0..50 across the baseline,
-- y 0..47 from the baseline to half court, rim center at (25, 5.25).
-- =====================================================================

-- ---------- Enums ----------------------------------------------------
create type public.staff_role as enum ('admin', 'scorer');
create type public.game_status as enum ('scheduled', 'live', 'final');
create type public.home_away as enum ('home', 'away', 'neutral');
create type public.three_point_rule as enum ('hs', 'college', 'nba');

-- ---------- Tables ---------------------------------------------------
create table public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  role         public.staff_role not null default 'scorer',
  created_at   timestamptz not null default now()
);

create table public.teams (
  id               uuid primary key default gen_random_uuid(),
  name             text not null,
  school           text,
  mascot           text,
  primary_color    text not null default '#0b3d91' check (primary_color ~ '^#[0-9a-fA-F]{6}$'),
  secondary_color  text not null default '#ffffff' check (secondary_color ~ '^#[0-9a-fA-F]{6}$'),
  logo_url         text,
  three_point_rule public.three_point_rule not null default 'hs',
  created_at       timestamptz not null default now()
);

create table public.seasons (
  id         uuid primary key default gen_random_uuid(),
  team_id    uuid not null references public.teams (id) on delete cascade,
  label      text not null,                -- e.g. '2026-27'
  is_current boolean not null default false,
  created_at timestamptz not null default now(),
  unique (team_id, label)
);
-- At most one current season per team
create unique index seasons_one_current_per_team
  on public.seasons (team_id) where is_current;

create table public.players (
  id            uuid primary key default gen_random_uuid(),
  team_id       uuid not null references public.teams (id) on delete cascade,
  first_name    text not null,
  last_name     text not null,
  jersey_number smallint check (jersey_number between 0 and 99),
  position      text check (position in ('PG', 'SG', 'SF', 'PF', 'C', 'G', 'F')),
  grade         smallint check (grade between 6 and 12),
  height_inches smallint check (height_inches between 48 and 96),
  active        boolean not null default true,
  created_at    timestamptz not null default now()
);
create index players_team_idx on public.players (team_id);

create table public.games (
  id         uuid primary key default gen_random_uuid(),
  season_id  uuid not null references public.seasons (id) on delete cascade,
  opponent   text not null,
  game_date  date not null,
  home_away  public.home_away not null default 'home',
  location   text,
  team_score smallint check (team_score >= 0),
  opp_score  smallint check (opp_score >= 0),
  status     public.game_status not null default 'scheduled',
  created_at timestamptz not null default now()
);
create index games_season_idx on public.games (season_id, game_date);

create table public.shots (
  id         uuid primary key default gen_random_uuid(),
  game_id    uuid not null references public.games (id) on delete cascade,
  player_id  uuid not null references public.players (id) on delete cascade,
  x_ft       numeric(5, 2) not null check (x_ft between 0 and 50),
  y_ft       numeric(5, 2) not null check (y_ft between 0 and 47),
  made       boolean not null,
  is_three   boolean not null default false,   -- set by trigger, never by clients
  period     smallint not null default 1 check (period between 1 and 8),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index shots_game_idx on public.shots (game_id);
create index shots_player_idx on public.shots (player_id);

create table public.free_throws (
  id         uuid primary key default gen_random_uuid(),
  game_id    uuid not null references public.games (id) on delete cascade,
  player_id  uuid not null references public.players (id) on delete cascade,
  made       boolean not null,
  period     smallint not null default 1 check (period between 1 and 8),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index free_throws_game_idx on public.free_throws (game_id);
create index free_throws_player_idx on public.free_throws (player_id);

-- ---------- Helper functions -----------------------------------------
-- Mirrors lib/court.ts. A shot on the line counts as a 2.
create or replace function public.is_three_pointer(
  x numeric, y numeric, rule public.three_point_rule default 'hs'
) returns boolean
language sql immutable
set search_path = ''
as $$
  with r as (
    select case rule when 'hs' then 19.75 when 'college' then 22.146 else 23.75 end as radius,
           case rule when 'hs' then 19.75 when 'college' then 21.65  else 22.0  end as corner
  )
  select case
    when y <= 5.25 + sqrt(greatest(r.radius ^ 2 - r.corner ^ 2, 0))
      then abs(x - 25) > r.corner
    else sqrt((x - 25) ^ 2 + (y - 5.25) ^ 2) > r.radius
  end
  from r
$$;

-- Is the current user staff / admin? SECURITY DEFINER so RLS policies can
-- call them without recursing into profiles' own policies.
create or replace function public.is_staff()
returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.profiles where id = auth.uid()) $$;

create or replace function public.is_admin()
returns boolean language sql stable security definer set search_path = ''
as $$ select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin') $$;

-- ---------- Triggers -------------------------------------------------
-- Shots / free throws: player must belong to the game's team.
-- Shots: compute is_three from the team's three-point rule.
create or replace function public.check_stat_row()
returns trigger language plpgsql set search_path = ''
as $$
declare
  game_team uuid;
  rule      public.three_point_rule;
begin
  select s.team_id, t.three_point_rule
    into game_team, rule
    from public.games g
    join public.seasons s on s.id = g.season_id
    join public.teams t on t.id = s.team_id
   where g.id = new.game_id;

  if not exists (
    select 1 from public.players p where p.id = new.player_id and p.team_id = game_team
  ) then
    raise exception 'Player % is not on the team playing game %', new.player_id, new.game_id;
  end if;

  if tg_table_name = 'shots' then
    new.is_three := public.is_three_pointer(new.x_ft, new.y_ft, rule);
  end if;
  return new;
end;
$$;

create trigger shots_check before insert or update on public.shots
  for each row execute function public.check_stat_row();
create trigger free_throws_check before insert or update on public.free_throws
  for each row execute function public.check_stat_row();

-- ---------- Stats view -----------------------------------------------
create or replace view public.player_game_stats
with (security_invoker = true) as
with fg as (
  select game_id, player_id,
         count(*) filter (where made)                    as fgm,
         count(*)                                        as fga,
         count(*) filter (where made and is_three)       as fg3m,
         count(*) filter (where is_three)                as fg3a
    from public.shots group by game_id, player_id
), ft as (
  select game_id, player_id,
         count(*) filter (where made) as ftm,
         count(*)                     as fta
    from public.free_throws group by game_id, player_id
)
select coalesce(fg.game_id, ft.game_id)     as game_id,
       coalesce(fg.player_id, ft.player_id) as player_id,
       coalesce(fg.fgm, 0)  as fgm,  coalesce(fg.fga, 0)  as fga,
       coalesce(fg.fg3m, 0) as fg3m, coalesce(fg.fg3a, 0) as fg3a,
       coalesce(ft.ftm, 0)  as ftm,  coalesce(ft.fta, 0)  as fta,
       (2 * coalesce(fg.fgm, 0) + coalesce(fg.fg3m, 0) + coalesce(ft.ftm, 0)) as points
  from fg
  full join ft on ft.game_id = fg.game_id and ft.player_id = fg.player_id;

-- ---------- Row Level Security ---------------------------------------
alter table public.profiles    enable row level security;
alter table public.teams       enable row level security;
alter table public.seasons     enable row level security;
alter table public.players     enable row level security;
alter table public.games       enable row level security;
alter table public.shots       enable row level security;
alter table public.free_throws enable row level security;

-- Public read for everything except staff profiles
create policy "public read" on public.teams       for select to anon, authenticated using (true);
create policy "public read" on public.seasons     for select to anon, authenticated using (true);
create policy "public read" on public.players     for select to anon, authenticated using (true);
create policy "public read" on public.games       for select to anon, authenticated using (true);
create policy "public read" on public.shots       for select to anon, authenticated using (true);
create policy "public read" on public.free_throws for select to anon, authenticated using (true);

-- Staff write
create policy "staff insert" on public.teams for insert to authenticated with check (public.is_staff());
create policy "staff update" on public.teams for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "admin delete" on public.teams for delete to authenticated using (public.is_admin());

create policy "staff insert" on public.seasons for insert to authenticated with check (public.is_staff());
create policy "staff update" on public.seasons for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "staff delete" on public.seasons for delete to authenticated using (public.is_staff());

create policy "staff insert" on public.players for insert to authenticated with check (public.is_staff());
create policy "staff update" on public.players for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "staff delete" on public.players for delete to authenticated using (public.is_staff());

create policy "staff insert" on public.games for insert to authenticated with check (public.is_staff());
create policy "staff update" on public.games for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "staff delete" on public.games for delete to authenticated using (public.is_staff());

create policy "staff insert" on public.shots for insert to authenticated with check (public.is_staff());
create policy "staff update" on public.shots for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "staff delete" on public.shots for delete to authenticated using (public.is_staff());

create policy "staff insert" on public.free_throws for insert to authenticated with check (public.is_staff());
create policy "staff update" on public.free_throws for update to authenticated using (public.is_staff()) with check (public.is_staff());
create policy "staff delete" on public.free_throws for delete to authenticated using (public.is_staff());

-- Profiles: staff see each other; only admins manage them
create policy "staff read" on public.profiles for select to authenticated using (public.is_staff());
create policy "admin insert" on public.profiles for insert to authenticated with check (public.is_admin());
create policy "admin update" on public.profiles for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin delete" on public.profiles for delete to authenticated using (public.is_admin());

-- ---------- Grants (explicit, in case the project doesn't auto-expose new tables) ----
grant usage on schema public to anon, authenticated;
grant select on public.teams, public.seasons, public.players, public.games,
                public.shots, public.free_throws, public.player_game_stats
  to anon, authenticated;
grant insert, update, delete on public.teams, public.seasons, public.players,
                public.games, public.shots, public.free_throws
  to authenticated;
grant select, insert, update, delete on public.profiles to authenticated;
revoke all on public.profiles from anon;
grant execute on function public.is_three_pointer(numeric, numeric, public.three_point_rule)
  to anon, authenticated;
revoke execute on function public.is_staff(), public.is_admin() from public, anon;
grant execute on function public.is_staff(), public.is_admin() to authenticated;

-- ---------- Realtime (live game view on a second device) -------------
alter publication supabase_realtime add table public.shots, public.free_throws;
