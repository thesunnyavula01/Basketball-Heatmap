-- =====================================================================
-- Demo data: one team, 10 players, 2 finished games with shots and FTs.
-- Safe to re-run: does nothing if any team already exists.
-- To remove it later:  delete from public.teams where name = 'Demo Team';
-- (cascades to seasons, players, games, shots and free throws)
-- =====================================================================
do $$
declare
  v_team   uuid;
  v_season uuid;
  v_game   uuid;
  v_player uuid;
  v_players uuid[];
  v_games   uuid[];
  d numeric; a numeric; x numeric; y numeric; p_make numeric;
  i int; g int;
begin
  if exists (select 1 from public.teams) then
    raise notice 'Seed skipped: teams already exist';
    return;
  end if;

  perform setseed(0.42);

  insert into public.teams (name, school, mascot, primary_color, secondary_color)
  values ('Demo Team', 'Demo High School', 'Eagles', '#0b3d91', '#f5b700')
  returning id into v_team;

  insert into public.seasons (team_id, label, is_current)
  values (v_team, '2026-27', true)
  returning id into v_season;

  with ins as (
    insert into public.players (team_id, first_name, last_name, jersey_number, position, grade, height_inches)
    values
      (v_team, 'Marcus', 'Hill',     1, 'PG', 12, 71),
      (v_team, 'Jalen',  'Brooks',   3, 'SG', 11, 73),
      (v_team, 'Tyler',  'Nguyen',   5, 'SG', 12, 72),
      (v_team, 'Andre',  'Coleman', 10, 'SF', 11, 76),
      (v_team, 'Chris',  'Patel',   11, 'SF', 10, 75),
      (v_team, 'Devin',  'Ortiz',   14, 'PF', 12, 78),
      (v_team, 'Sam',    'Walker',  21, 'PF', 11, 77),
      (v_team, 'Isaiah', 'Grant',   23, 'C',  12, 80),
      (v_team, 'Noah',   'Kim',     24, 'G',  9,  70),
      (v_team, 'Eli',    'Foster',  32, 'C',  10, 79)
    returning id
  )
  select array_agg(id) into v_players from ins;

  with ins as (
    insert into public.games (season_id, opponent, game_date, home_away, status, opp_score)
    values
      (v_season, 'Central Tigers', date '2026-11-21', 'home', 'final', 48),
      (v_season, 'Westside Hawks', date '2026-11-28', 'away', 'final', 55)
    returning id
  )
  select array_agg(id) into v_games from ins;

  foreach v_game in array v_games loop
    -- ~45 field-goal attempts per game
    for i in 1..45 loop
      v_player := v_players[1 + floor(random() * 10)::int];
      a := random() * pi();                         -- angle from the baseline
      if random() < 0.40 then
        d := random() * 6;          p_make := 0.58; -- at the rim / paint
      elsif random() < 0.42 then
        d := 8 + random() * 9;      p_make := 0.40; -- mid-range
      else
        d := 20.5 + random() * 3.5; p_make := 0.33; -- beyond the arc
      end if;
      x := least(greatest(25 + d * cos(a), 0.5), 49.5);
      y := least(greatest(5.25 + d * sin(a), 0.5), 46.5);

      insert into public.shots (game_id, player_id, x_ft, y_ft, made, period)
      values (v_game, v_player, round(x, 2), round(y, 2), random() < p_make, 1 + floor(random() * 4)::int);
    end loop;

    -- ~12 free throws per game
    for i in 1..12 loop
      insert into public.free_throws (game_id, player_id, made, period)
      values (v_game, v_players[1 + floor(random() * 10)::int], random() < 0.68, 1 + floor(random() * 4)::int);
    end loop;
  end loop;

  -- Final scores for our team from the logged stats
  update public.games g
     set team_score = s.pts
    from (select game_id, sum(points)::smallint as pts
            from public.player_game_stats group by game_id) s
   where s.game_id = g.id;
end
$$;
