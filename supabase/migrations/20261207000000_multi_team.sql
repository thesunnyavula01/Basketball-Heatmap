-- =====================================================================
-- Many teams, each with its own members.
--
-- - Anyone can sign up. Any signed-in user can create teams (create_team).
-- - team_members: one 'owner' per team plus any number of 'admin's.
--   Members read and write their team's data. Only the owner changes team
--   settings, manages members and links, or deletes the team.
-- - Visitors read a team only through its unlisted share link: the app sends
--   the link's code in an `x-share-code` request header, and RLS checks it.
--   There is no way to list teams without a code.
-- - Admins join with the owner's join link (team_invites, owner-only).
-- - games, shots and free_throws carry team_id (set by triggers) so every
--   policy is a plain team check.
-- =====================================================================

-- ---------- Drop the single-team staff model ----------------------------
drop policy if exists "public read" on public.teams;
drop policy if exists "public read" on public.seasons;
drop policy if exists "public read" on public.players;
drop policy if exists "public read" on public.games;
drop policy if exists "public read" on public.shots;
drop policy if exists "public read" on public.free_throws;
drop policy if exists "staff insert" on public.teams;
drop policy if exists "staff update" on public.teams;
drop policy if exists "admin delete" on public.teams;
drop policy if exists "staff insert" on public.seasons;
drop policy if exists "staff update" on public.seasons;
drop policy if exists "staff delete" on public.seasons;
drop policy if exists "staff insert" on public.players;
drop policy if exists "staff update" on public.players;
drop policy if exists "staff delete" on public.players;
drop policy if exists "staff insert" on public.games;
drop policy if exists "staff update" on public.games;
drop policy if exists "staff delete" on public.games;
drop policy if exists "staff insert" on public.shots;
drop policy if exists "staff update" on public.shots;
drop policy if exists "staff delete" on public.shots;
drop policy if exists "staff insert" on public.free_throws;
drop policy if exists "staff update" on public.free_throws;
drop policy if exists "staff delete" on public.free_throws;
drop policy if exists "staff read" on public.profiles;
drop policy if exists "admin insert" on public.profiles;
drop policy if exists "admin update" on public.profiles;
drop policy if exists "admin delete" on public.profiles;

drop function if exists public.is_staff();
drop function if exists public.is_admin();
alter table public.profiles drop column if exists role;
drop type if exists public.staff_role;

-- ---------- Random codes for links -------------------------------------
-- 10 characters from a 31-letter alphabet without look-alikes (0/o, 1/l/i).
create or replace function public.new_code(len int default 10)
returns text language sql volatile set search_path = ''
as $$
  select string_agg(
           substr('23456789abcdefghjkmnpqrstuvwxyz', (get_byte(b, i) % 31) + 1, 1), ''
         )
    from (select extensions.gen_random_bytes(len) as b) r,
         generate_series(0, len - 1) as i
$$;

-- ---------- Tables -----------------------------------------------------
create type public.member_role as enum ('owner', 'admin');

alter table public.teams
  add column share_code text not null unique default public.new_code(10)
    check (share_code ~ '^[a-z0-9]{6,32}$');

create table public.team_members (
  team_id    uuid not null references public.teams (id) on delete cascade,
  user_id    uuid not null references auth.users (id) on delete cascade,
  role       public.member_role not null default 'admin',
  created_at timestamptz not null default now(),
  primary key (team_id, user_id)
);
create index team_members_user_idx on public.team_members (user_id);
create unique index team_members_one_owner on public.team_members (team_id) where role = 'owner';

-- The owner's join link. A null code means joining is turned off.
create table public.team_invites (
  team_id    uuid primary key references public.teams (id) on delete cascade,
  code       text unique default public.new_code(10),
  updated_at timestamptz not null default now()
);

-- Denormalized team_id so every policy is a direct check
alter table public.games       add column team_id uuid references public.teams (id) on delete cascade;
alter table public.shots       add column team_id uuid references public.teams (id) on delete cascade;
alter table public.free_throws add column team_id uuid references public.teams (id) on delete cascade;

update public.games g set team_id = s.team_id from public.seasons s where s.id = g.season_id;
update public.shots x set team_id = g.team_id from public.games g where g.id = x.game_id;
update public.free_throws x set team_id = g.team_id from public.games g where g.id = x.game_id;

alter table public.games       alter column team_id set not null;
alter table public.shots       alter column team_id set not null;
alter table public.free_throws alter column team_id set not null;

create index games_team_idx       on public.games (team_id);
create index shots_team_idx       on public.shots (team_id);
create index free_throws_team_idx on public.free_throws (team_id);

-- ---------- Triggers that keep team_id right ----------------------------
create or replace function public.set_game_team()
returns trigger language plpgsql set search_path = ''
as $$
begin
  select s.team_id into new.team_id from public.seasons s where s.id = new.season_id;
  if new.team_id is null then
    raise exception 'Season % does not exist', new.season_id;
  end if;
  return new;
end;
$$;

create trigger games_set_team before insert or update of season_id, team_id on public.games
  for each row execute function public.set_game_team();

-- Shots / free throws: team comes from the game; the player must be on that
-- team; shots get is_three from the team's three-point rule.
create or replace function public.check_stat_row()
returns trigger language plpgsql set search_path = ''
as $$
declare
  game_team uuid;
  rule      public.three_point_rule;
begin
  select g.team_id, t.three_point_rule
    into game_team, rule
    from public.games g
    join public.teams t on t.id = g.team_id
   where g.id = new.game_id;

  if game_team is null then
    raise exception 'Game % does not exist', new.game_id;
  end if;

  if not exists (
    select 1 from public.players p where p.id = new.player_id and p.team_id = game_team
  ) then
    raise exception 'Player % is not on the team playing game %', new.player_id, new.game_id;
  end if;

  new.team_id := game_team;
  if tg_table_name = 'shots' then
    new.is_three := public.is_three_pointer(new.x_ft, new.y_ft, rule);
  end if;
  return new;
end;
$$;

-- A player stays on the team they were created for
create or replace function public.keep_player_team()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if new.team_id <> old.team_id then
    raise exception 'A player cannot move to another team';
  end if;
  return new;
end;
$$;

create trigger players_keep_team before update of team_id on public.players
  for each row execute function public.keep_player_team();

-- ---------- Profiles: one per account, made at sign-up ------------------
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(nullif(trim(new.raw_user_meta_data ->> 'display_name'), ''), ''))
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

insert into public.profiles (id, display_name)
select u.id, coalesce(u.raw_user_meta_data ->> 'display_name', '')
  from auth.users u
 where not exists (select 1 from public.profiles p where p.id = u.id);

-- ---------- Access helpers (SECURITY DEFINER: policies call them without
-- recursing into team_members' own policies) ------------------------------
create or replace function public.my_team_ids()
returns setof uuid language sql stable security definer set search_path = ''
as $$ select team_id from public.team_members where user_id = auth.uid() $$;

create or replace function public.my_owned_team_ids()
returns setof uuid language sql stable security definer set search_path = ''
as $$ select team_id from public.team_members where user_id = auth.uid() and role = 'owner' $$;

-- The team whose share code came with this API request, if any
create or replace function public.shared_team_id()
returns uuid language sql stable security definer set search_path = ''
as $$
  select t.id from public.teams t
   where t.share_code = nullif(
     (nullif(current_setting('request.headers', true), '')::json ->> 'x-share-code'), ''
   )
$$;

-- People who share a team with the caller (to show names on the members list)
create or replace function public.my_teammate_ids()
returns setof uuid language sql stable security definer set search_path = ''
as $$
  select distinct other.user_id
    from public.team_members mine
    join public.team_members other on other.team_id = mine.team_id
   where mine.user_id = auth.uid()
$$;

-- ---------- Row Level Security ---------------------------------------
alter table public.team_members enable row level security;
alter table public.team_invites enable row level security;

-- Teams: visible with the share code or to members; only the owner edits.
-- New teams are made with create_team().
create policy "view team" on public.teams for select to anon, authenticated
  using (id = (select public.shared_team_id()) or id in (select public.my_team_ids()));
create policy "owner update" on public.teams for update to authenticated
  using (id in (select public.my_owned_team_ids()))
  with check (id in (select public.my_owned_team_ids()));
create policy "owner delete" on public.teams for delete to authenticated
  using (id in (select public.my_owned_team_ids()));

-- Seasons, players, games, shots, free throws: same read rule; members write.
do $$
declare tbl text;
begin
  foreach tbl in array array['seasons', 'players', 'games', 'shots', 'free_throws'] loop
    execute format(
      'create policy "view team data" on public.%I for select to anon, authenticated
         using (team_id = (select public.shared_team_id()) or team_id in (select public.my_team_ids()))', tbl);
    execute format(
      'create policy "member insert" on public.%I for insert to authenticated
         with check (team_id in (select public.my_team_ids()))', tbl);
    execute format(
      'create policy "member update" on public.%I for update to authenticated
         using (team_id in (select public.my_team_ids()))
         with check (team_id in (select public.my_team_ids()))', tbl);
    execute format(
      'create policy "member delete" on public.%I for delete to authenticated
         using (team_id in (select public.my_team_ids()))', tbl);
  end loop;
end $$;

-- Members: members see each other. The owner removes admins; an admin can
-- leave. Joining and ownership changes go through functions below.
create policy "members see members" on public.team_members for select to authenticated
  using (team_id in (select public.my_team_ids()));
create policy "remove member" on public.team_members for delete to authenticated
  using (
    role <> 'owner'
    and (team_id in (select public.my_owned_team_ids()) or user_id = auth.uid())
  );

-- Join links: owner only
create policy "owner reads invite" on public.team_invites for select to authenticated
  using (team_id in (select public.my_owned_team_ids()));

-- Profiles: your own, plus people on your teams. You edit your own.
create policy "read profiles" on public.profiles for select to authenticated
  using (id = auth.uid() or id in (select public.my_teammate_ids()));
create policy "update own profile" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- ---------- Team functions -------------------------------------------
-- Creates a team with the caller as owner, a join link and a current season.
create or replace function public.create_team(
  p_name text,
  p_school text default null,
  p_mascot text default null,
  p_primary_color text default '#0b3d91',
  p_secondary_color text default '#ffffff',
  p_three_point_rule public.three_point_rule default 'hs',
  p_season_label text default null
) returns public.teams
language plpgsql security definer set search_path = ''
as $$
declare
  me   uuid := auth.uid();
  team public.teams;
  yr   int := extract(year from now())::int;
begin
  if me is null then raise exception 'Sign in to create a team' using errcode = '42501'; end if;
  if coalesce(trim(p_name), '') = '' then raise exception 'Team name is required' using errcode = '23514'; end if;
  -- Spam guard: plenty for a real program (varsity, JV, freshman, travel teams…)
  if (select count(*) from public.team_members where user_id = me and role = 'owner') >= 25 then
    raise exception 'You already own 25 teams' using errcode = '23514';
  end if;

  insert into public.teams (name, school, mascot, primary_color, secondary_color, three_point_rule)
  values (trim(p_name), nullif(trim(p_school), ''), nullif(trim(p_mascot), ''),
          p_primary_color, p_secondary_color, p_three_point_rule)
  returning * into team;

  insert into public.team_members (team_id, user_id, role) values (team.id, me, 'owner');
  insert into public.team_invites (team_id) values (team.id);
  insert into public.seasons (team_id, label, is_current)
  values (team.id, coalesce(nullif(trim(p_season_label), ''), yr || '-' || right((yr + 1)::text, 2)), true);

  return team;
end;
$$;

-- What a join link points at (shown before signing in, so anon can call it)
create or replace function public.team_for_invite(p_code text)
returns table (team_id uuid, name text, mascot text, school text, primary_color text, secondary_color text, logo_url text)
language sql stable security definer set search_path = ''
as $$
  select t.id, t.name, t.mascot, t.school, t.primary_color, t.secondary_color, t.logo_url
    from public.team_invites i
    join public.teams t on t.id = i.team_id
   where i.code is not null and i.code = lower(trim(p_code))
$$;

-- Join a team as an admin with its join link. Returns the team's share code.
create or replace function public.join_team(p_code text)
returns text
language plpgsql security definer set search_path = ''
as $$
declare
  me   uuid := auth.uid();
  team uuid;
  code text;
begin
  if me is null then raise exception 'Sign in to join a team' using errcode = '42501'; end if;
  select i.team_id, t.share_code into team, code
    from public.team_invites i join public.teams t on t.id = i.team_id
   where i.code is not null and i.code = lower(trim(p_code));
  if team is null then
    raise exception 'That join link is invalid or has been reset' using errcode = 'P0002';
  end if;
  insert into public.team_members (team_id, user_id, role) values (team, me, 'admin')
  on conflict (team_id, user_id) do nothing;
  return code;
end;
$$;

-- Owner: new share link (the old one stops working). Returns the new code.
create or replace function public.rotate_share_code(p_team uuid)
returns text
language plpgsql security definer set search_path = ''
as $$
declare code text;
begin
  if p_team not in (select public.my_owned_team_ids()) then
    raise exception 'Only the team owner can do that' using errcode = '42501';
  end if;
  update public.teams set share_code = public.new_code(10) where id = p_team returning share_code into code;
  return code;
end;
$$;

-- Owner: new join link, or turn joining off (p_enabled = false)
create or replace function public.set_invite_code(p_team uuid, p_enabled boolean default true)
returns text
language plpgsql security definer set search_path = ''
as $$
declare code text;
begin
  if p_team not in (select public.my_owned_team_ids()) then
    raise exception 'Only the team owner can do that' using errcode = '42501';
  end if;
  insert into public.team_invites (team_id, code, updated_at)
  values (p_team, case when p_enabled then public.new_code(10) end, now())
  on conflict (team_id) do update set code = excluded.code, updated_at = now()
  returning team_invites.code into code;
  return code;
end;
$$;

-- Owner: hand the team to another member (the old owner becomes an admin)
create or replace function public.transfer_ownership(p_team uuid, p_new_owner uuid)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if p_team not in (select public.my_owned_team_ids()) then
    raise exception 'Only the team owner can do that' using errcode = '42501';
  end if;
  if not exists (select 1 from public.team_members where team_id = p_team and user_id = p_new_owner) then
    raise exception 'That person is not on this team' using errcode = 'P0002';
  end if;
  update public.team_members set role = 'admin' where team_id = p_team and role = 'owner';
  update public.team_members set role = 'owner' where team_id = p_team and user_id = p_new_owner;
end;
$$;

-- Members list with emails (emails live in auth.users)
create or replace function public.team_member_list(p_team uuid)
returns table (user_id uuid, display_name text, email text, role public.member_role, joined_at timestamptz)
language sql stable security definer set search_path = ''
as $$
  select m.user_id, coalesce(p.display_name, ''), u.email::text, m.role, m.created_at
    from public.team_members m
    join auth.users u on u.id = m.user_id
    left join public.profiles p on p.id = m.user_id
   where m.team_id = p_team
     and p_team in (select public.my_team_ids())
   order by m.role, m.created_at
$$;

-- ---------- Live updates for visitors ----------------------------------
-- Visitors aren't signed in, so Realtime's row-level change feed (which
-- applies RLS) can't reach them. Instead every change to a game sends a
-- tiny "changed" ping on a public broadcast topic named after the game's id,
-- which only someone with the share link can know. The page then re-renders
-- through the normal, RLS-checked read path. Errors never block the write.
create or replace function public.broadcast_game_change()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare gid uuid;
begin
  if tg_table_name = 'games' then
    gid := coalesce(new.id, old.id);
  else
    gid := coalesce(new.game_id, old.game_id);
  end if;
  begin
    perform realtime.send(jsonb_build_object('table', tg_table_name), 'change', 'game:' || gid::text, false);
  exception when others then
    null;
  end;
  return null;
end;
$$;

create trigger shots_broadcast after insert or update or delete on public.shots
  for each row execute function public.broadcast_game_change();
create trigger free_throws_broadcast after insert or update or delete on public.free_throws
  for each row execute function public.broadcast_game_change();
create trigger games_broadcast after update on public.games
  for each row execute function public.broadcast_game_change();

-- ---------- Grants ---------------------------------------------------
grant select on public.teams, public.seasons, public.players, public.games,
                public.shots, public.free_throws, public.player_game_stats
  to anon, authenticated;
grant update, delete on public.teams to authenticated;
revoke insert on public.teams from authenticated;
grant select, delete on public.team_members to authenticated;
revoke all on public.team_members from anon;
grant select on public.team_invites to authenticated;
revoke all on public.team_invites from anon;
revoke insert, delete on public.profiles from authenticated;
grant select, update on public.profiles to authenticated;

revoke execute on all functions in schema public from public, anon;
grant execute on function public.is_three_pointer(numeric, numeric, public.three_point_rule) to anon, authenticated;
grant execute on function public.shared_team_id() to anon, authenticated;
grant execute on function public.team_for_invite(text) to anon, authenticated;
grant execute on function
  public.my_team_ids(), public.my_owned_team_ids(), public.my_teammate_ids(),
  public.create_team(text, text, text, text, text, public.three_point_rule, text),
  public.join_team(text), public.rotate_share_code(uuid), public.set_invite_code(uuid, boolean),
  public.transfer_ownership(uuid, uuid), public.team_member_list(uuid)
  to authenticated;
