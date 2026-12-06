-- Visitors (anon) read through the "view team" policies, which also call
-- my_team_ids(). Without EXECUTE the whole read fails with a permission error,
-- so share links showed nothing. For anon it simply returns no rows.
grant execute on function public.my_team_ids() to anon;
