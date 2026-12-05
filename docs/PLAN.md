# Basketball Shot Chart / Heatmap: Phased Build Plan

## Context
The repo `thesunnyavula01/Basketball-Heatmap` is empty and cloned into `PeaktoPeak/`. The goal is a web app with a MaxPreps-style look for tracking one basketball team's shots:
- Staff (coaches and stat-keepers) sign in with **email + password** through Supabase.
- During a game, staff tap a **half court** (like the reference screenshot) to log each shot: where it was taken, which player took it, and make or miss.
- The app keeps a database of players, games and stats.
- **Anyone with the link can view** team, player and game shot charts and heatmaps without signing in. Only staff can make changes.

**Stack:** Next.js (App Router, TypeScript, Tailwind) + Supabase (Auth + Postgres + row-level security) + Vercel hosting.

---

## Phase 0: Planning (this document)
Decisions already made: the stack, staff-edit/public-view access, email login, and a half court.

**Data model** (Postgres, `supabase/migrations/0001_init.sql`):

| table | key columns |
|---|---|
| `profiles` | `id` (links to `auth.users`), `display_name`, `role` (`admin` \| `scorer`) |
| `teams` | `id`, `name`, `school`, `mascot`, `primary_color`, `secondary_color`, `logo_url` |
| `seasons` | `id`, `team_id`, `label` (for example "2026-27"), `is_current` |
| `players` | `id`, `team_id`, `first_name`, `last_name`, `jersey_number`, `position`, `grade/class`, `height`, `active` |
| `games` | `id`, `season_id`, `opponent`, `game_date`, `home_away`, `team_score`, `opp_score`, `status` (`scheduled` \| `live` \| `final`) |
| `shots` | `id`, `game_id`, `player_id`, `x_ft`, `y_ft` (court coordinates in feet), `made` (bool), `is_three` (computed when saved), `period`, `created_by`, `created_at` |
| `free_throws` | `id`, `game_id`, `player_id`, `made`, `period` (logged with buttons, not placed on the court) |

**Court coordinates:** half court is 50 ft wide × 47 ft deep, and the rim center is at (25, 5.25). Each shot is stored in feet so the court drawing can be resized freely. The 3-point distance lives in one config value. It defaults to **high school (NFHS 19'9")**, with an NBA/college option.

**Row-level security:** anyone can `SELECT` every table. Only signed-in users who have a `profiles` row can `INSERT`, `UPDATE` or `DELETE`. Managing users is limited to `admin`.

**Pages:**
- **Public:** `/` (team home, record, recent games), `/players`, `/players/[id]`, `/games/[id]` (box score + shot chart), `/season` (team heatmap)
- **Staff:** `/login`, `/admin/roster`, `/admin/games`, `/games/[id]/track` (live entry), `/admin/users`

---

## Phase 1: Accounts and environment variables
Goal: before any app code exists, every service is set up and every secret is listed and stored safely.

**Accounts and services to create**
1. **Supabase project.** Choose a region close to your users and save the database password.
2. **Vercel project** linked to the GitHub repo. This deploys a preview for each pull request and production on `main`.
3. Optional: the **Supabase CLI**, for migrations and type generation.

**Supabase dashboard settings**
- Auth → Providers → Email: enabled. **Turn off "Allow new users to sign up"**, so only invited staff can get accounts.
- Auth → URL Configuration: Site URL is `http://localhost:3000` for now, plus redirect URLs for localhost and the Vercel domains.
- Auth → Email templates: change the invite and password-reset emails to say what the app is.

**Environment variables**

| var | where it is used | secret? | source |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | browser + server | no | Project Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` (publishable key) | browser + server | no; row-level security protects the data | Project Settings → API |
| `SUPABASE_SERVICE_ROLE_KEY` (secret key) | **server only** (inviting users, seed script) | **yes** | Project Settings → API |
| `NEXT_PUBLIC_SITE_URL` | auth email redirect links | no | `http://localhost:3000` locally, Vercel URL in production |
| `SUPABASE_PROJECT_REF` | CLI `link` and `gen types` | no | project URL subdomain |
| `SUPABASE_DB_PASSWORD` | CLI `db push` only | **yes** | saved when the project was created |
| `SUPABASE_ACCESS_TOKEN` | CLI only, on your machine or in CI | **yes** | supabase.com/dashboard/account/tokens |

**Files**
- `.env.example`: every variable name with no values. This file is committed.
- `.env.local`: the real values. It is git-ignored and never committed.
- `.gitignore`: covers `.env*` except `.env.example`, plus `node_modules` and `.next`.
- Vercel → Settings → Environment Variables: copy over the first four variables for Production and Preview. The CLI-only variables stay off Vercel.

**Check:** `.env.local` exists with every variable filled in, and `git status` does not show it.

---

## Phase 2: Scaffold and database
- `npx create-next-app@latest . --ts --tailwind --app --eslint`. Add `@supabase/supabase-js` and `@supabase/ssr`, then run `supabase init`.
- `lib/supabase/client.ts` (browser), `lib/supabase/server.ts` (server components and server actions), `lib/supabase/admin.ts` (service-role key, server only).
- Migration `0001_init.sql`: the tables above, foreign keys, indexes on `shots(game_id)` and `shots(player_id)`, and row-level security policies.
- A SQL view `player_game_stats` that adds up FGM/FGA, 3PM/3PA, FTM/FTA and points per player per game.
- `supabase/seed.sql`: one team, 10 players and 2 games with sample shots.
- `npx supabase gen types typescript` writes `types/database.ts`.

**Check:** `supabase db push` succeeds, the tables appear in the dashboard, and a signed-out request can read data but cannot insert it.

## Phase 3: Login
- `/login` page with email + password, using `signInWithPassword`, plus a "Forgot password" flow.
- `middleware.ts` refreshes the session using the `@supabase/ssr` approach and redirects signed-out users away from `/admin/*` and `/games/*/track`.
- Header: sign in or out, and the user's name when signed in.
- `/admin/users` (admin only): invite staff by email with `auth.admin.inviteUserByEmail` in a server action, which creates the `profiles` row.
- The first admin is created by hand in the Supabase dashboard, then given `role = 'admin'` in SQL.

**Check:** sign in and out works. A scorer can't open `/admin/users`. A signed-out visitor to `/admin/roster` is redirected to `/login`.

## Phase 4: Roster and games
- `/admin/roster`: add, edit and deactivate players (number, name, position, class, height).
- `/admin/games`: create a game (opponent, date, home or away), set its status, and enter final scores.
- Team settings: name, colors and logo. These colors drive the MaxPreps-style theme.

**Check:** create 10 players and 1 game, then see them on the public `/players` page.

## Phase 5: Court and live shot entry (main feature)
- `components/Court.tsx`: an SVG half court drawn in feet (`viewBox="0 0 50 47"`) with the lane, free-throw circle, restricted arc, 3-point arc with straight corner lines, rim and backboard. It uses a dark theme like the reference image.
- `/games/[id]/track` is built for a tablet in landscape:
  1. Tap the court: a marker appears, and the click position is converted to feet.
  2. A roster sheet slides up with large jersey-number buttons. The last player used is highlighted.
  3. Two large buttons, **Make** and **Miss**, save the shot. `is_three` is worked out from the distance to the rim and the corner lines.
  4. Free-throw buttons per player, a period selector, a live running score and box score, and an **Undo last** button. Tapping an existing dot lets you edit or delete it.
- Saves show up on screen immediately while the server catches up, and Supabase Realtime lets a second device watching the game update live.

**Check:** log about 20 shots on a tablet-sized screen. Each shot's position, player and result are stored correctly, 3-pointers near the arc and in the corners are classified correctly, and Undo works.

## Phase 6: Public charts and stats (MaxPreps feel)
- **Shot chart view:** makes as filled team-colored dots and misses as hollow gray circles, matching the legend in the reference image.
- **Heatmap view:** a zone chart (restricted area, paint, left/right mid-range, left/right/top 3, left/right corner 3) colored cold to hot by FG% against a baseline, with "FGM/FGA · %" in each zone. A dot-density heat layer is also available.
- Filters: player, game, season, period, and makes or misses.
- `/players/[id]`: profile card (number, position, class), season averages (PPG, FG%, 3P%, FT%), game log and personal shot chart.
- `/games/[id]`: score header, box score table and team shot chart.
- `/`: team header in team colors, record, recent results, leaders and the season heatmap.

**Check:** the seeded data shows correct percentages per zone, the filters change both views, and pages load on a phone while signed out.

## Phase 7: Polish and deployment
- Responsive layout for phones and tablets, loading and empty states, error messages.
- Production deploy on Vercel. Set Supabase Site URL and redirect URLs to the production domain.
- Share/export a shot chart as a PNG.
- Short README covering setup steps, environment variables and how to invite staff.

**Check:** on the production URL, an invited scorer logs a full mock game on a tablet, and a signed-out phone sees the updated charts.
