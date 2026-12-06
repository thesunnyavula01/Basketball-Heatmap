# Basketball Shot Chart / Heatmap: Phased Build Plan

## Context
The repo `thesunnyavula01/Basketball-Heatmap` started empty and is cloned into `PeaktoPeak/`. The original goal was a web app with a MaxPreps-style look for tracking one basketball team's shots (Phase 9 turned it into a multi-team app):
- Staff (coaches and stat-keepers) sign in with **email + password** through Supabase.
- During a game, staff tap a **half court** (like the reference screenshot) to log each shot: where it was taken, which player took it, and make or miss.
- The app keeps a database of players, games and stats.
- **Anyone with the link can view** team, player and game shot charts and heatmaps without signing in. Only staff can make changes.

**Stack:** Next.js (App Router, TypeScript, Tailwind) + Supabase (Auth + Postgres + row-level security) + **Cloudflare Workers** hosting, using the OpenNext adapter (`@opennextjs/cloudflare`) and Workers Builds connected to GitHub.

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
2. **Cloudflare account** (free plan is enough). The Worker itself is created and connected to GitHub at the end of Phase 2, once there is an app to build. From then on, Workers Builds deploys production from `main` and makes a preview URL for other branches.
3. Optional: the **Supabase CLI**, for migrations and type generation. **Wrangler** (the Cloudflare CLI) is installed as a project dependency in Phase 2.

**Supabase dashboard settings**
- Auth → Providers → Email: enabled. **Turn off "Allow new users to sign up"**, so only invited staff can get accounts.
- Auth → URL Configuration: Site URL is `http://localhost:3000` for now, plus redirect URLs for localhost and the `*.workers.dev` domain (or your custom domain).
- Auth → Email templates: change the invite and password-reset emails to say what the app is.

**Environment variables**

Cloudflare handles two kinds of variables differently. `NEXT_PUBLIC_*` values are written into the JavaScript **when the app is built**, so they must be set as **build** variables. Server-only secrets are read **while the app runs**, so they are set as encrypted **runtime** secrets on the Worker.

| var | where it is used | secret? | Cloudflare location | source |
|---|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | browser + server | no | **Build** variable | Project Settings → API |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` (publishable key) | browser + server | no; row-level security protects the data | **Build** variable | Project Settings → API |
| `NEXT_PUBLIC_SITE_URL` | auth email redirect links | no | **Build** variable | `http://localhost:3000` locally, `https://<worker>.<subdomain>.workers.dev` or custom domain in production |
| `SUPABASE_SERVICE_ROLE_KEY` (secret key) | **server only** (inviting users, seed script) | **yes** | **Runtime secret** | Project Settings → API |
| `SUPABASE_PROJECT_REF` | Supabase CLI `link` and `gen types` | no | not on Cloudflare | project URL subdomain |
| `SUPABASE_DB_PASSWORD` | Supabase CLI `db push` only | **yes** | not on Cloudflare | saved when the project was created |
| `SUPABASE_ACCESS_TOKEN` | Supabase CLI only | **yes** | not on Cloudflare | supabase.com/dashboard/account/tokens |
| `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` | *optional*: only for deploying from your machine or CI without `wrangler login` | token is **yes** | not on Cloudflare | Cloudflare dashboard → account home / My Profile → API Tokens |

**Files**
- `.env.example`: every variable name with no values. This file is committed.
- `.env.local`: the real values, used by `next dev`. It is git-ignored and never committed.
- `.dev.vars`: added in Phase 2 for `wrangler`/OpenNext local preview. It only says to load `.env.local` (`NEXTJS_ENV=development`), so `.env.local` stays the one place for real values. It is git-ignored.
- `.gitignore`: covers `.env*` except `.env.example`, `.dev.vars`, plus `node_modules`, `.next`, `.open-next` and `.wrangler`.
- Cloudflare dashboard → your Worker → Settings: the three `NEXT_PUBLIC_*` values go under **Build → Variables and secrets**, and `SUPABASE_SERVICE_ROLE_KEY` goes under **Variables and Secrets** as type *Secret*. The CLI-only variables stay off Cloudflare.

**Check:** `.env.local` exists with every variable filled in, and `git status` does not show it.

---

## Phase 2: Scaffold and database ✅ done (2026-12-05)
**As built:** Next.js 16.5 with `@opennextjs/cloudflare` 1.20. Cache Components are **off** because OpenNext doesn't fully support them yet. The migration is `supabase/migrations/20261205000000_init.sql`. A trigger computes `is_three` from the team's `three_point_rule` (`hs`/`college`/`nba`), mirrored in `lib/court.ts`. `shots` and `free_throws` are in the Realtime publication. No R2/ISR cache is configured. Supabase CLI v3 needs `--remote` (`npm run db:push`).

- `npx create-next-app@latest . --ts --tailwind --app --eslint`. Add `@supabase/supabase-js` and `@supabase/ssr`, then run `supabase init`.
- `lib/supabase/client.ts` (browser), `lib/supabase/server.ts` (server components and server actions), `lib/supabase/admin.ts` (service-role key, server only).
- Migration `0001_init.sql`: the tables above, foreign keys, indexes on `shots(game_id)` and `shots(player_id)`, and row-level security policies.
- A SQL view `player_game_stats` that adds up FGM/FGA, 3PM/3PA, FTM/FTA and points per player per game.
- `supabase/seed.sql`: one team, 10 players and 2 games with sample shots.
- `npx supabase gen types typescript` writes `types/database.ts`.
- **Cloudflare adapter:** add `@opennextjs/cloudflare` and `wrangler`. Add `wrangler.jsonc` (Worker name, `main: .open-next/worker.js`, `compatibility_flags: ["nodejs_compat"]`, a recent `compatibility_date`, and static assets from `.open-next/assets`), plus `open-next.config.ts`. Add `.dev.vars` and these package scripts: `preview` (build + run locally in the Workers runtime) and `deploy`.
- **Connect the Worker to GitHub:** Cloudflare dashboard → Workers & Pages → Create → Import a repository → `Basketball-Heatmap`. Build command `npx opennextjs-cloudflare build`, deploy command `npx opennextjs-cloudflare deploy`. Then add the build variables and the runtime secret listed in Phase 1.

**Check:** `supabase db push` succeeds, the tables appear in the dashboard, and a signed-out request can read data but cannot insert it. `npm run preview` serves the app in the local Workers runtime, and the first Cloudflare build on `main` succeeds.

## Phase 3: Login ✅ done (2026-12-05)
**As built:** session refresh lives in **`middleware.ts` (edge runtime)**, not `proxy.ts`. Next 16's `proxy.ts` is Node-only, which OpenNext supports on Cloudflare only experimentally, so the build warning about the deprecated `middleware` name is expected. Email links land on `/auth/confirm` (`token_hash` + `type`, with a PKCE `code` fallback) and need the custom email templates in `docs/SETUP.md`. Staff management uses the service-role client in admin-only server actions: invite, change role, resend invite, remove. Admins can't demote or remove themselves.

- `/login` page with email + password, using `signInWithPassword`, plus a "Forgot password" flow.
- Middleware refreshes the session using the `@supabase/ssr` approach and redirects signed-out users away from `/admin/*` and `/games/*/track`.
- Header: sign in or out, and the user's name when signed in.
- `/admin/users` (admin only): invite staff by email with `auth.admin.inviteUserByEmail` in a server action, which creates the `profiles` row.
- The first admin is created by hand in the Supabase dashboard, then given `role = 'admin'` in SQL.

**Check:** sign in and out works. A scorer can't open `/admin/users`. A signed-out visitor to `/admin/roster` is redirected to `/login`.

## Phase 4: Roster and games ✅ done (2026-12-05)
**As built:** the app tracks one team, the first one created (`lib/team.ts` → `getTeam()`). Team colors become the CSS variables `--brand`, `--brand-2` and `--brand-text` in the root layout, so the whole site follows them. `/admin/team` edits the team and manages seasons (only one can be current, and only empty seasons can be deleted). Changing the three-point line re-scores existing shots. `/admin/roster` warns about duplicate jersey numbers, and players with logged stats can be deactivated but not deleted. `/admin/games` filters by season and has Go live / Mark final shortcuts. Deleting a game asks for confirmation and states how many logged shots it removes. The public `/players` page is live. Writes go through the user's own Supabase session, so RLS enforces staff-only access.

- `/admin/roster`: add, edit and deactivate players (number, name, position, class, height).
- `/admin/games`: create a game (opponent, date, home or away), set its status, and enter final scores.
- Team settings: name, colors and logo. These colors drive the MaxPreps-style theme.

**Check:** create 10 players and 1 game, then see them on the public `/players` page.

## Phase 5: Court and live shot entry ✅ built (2026-12-05)
**As built:** `components/court.tsx` draws the court for the team's rule. HS has a 12' lane and no restricted arc; NBA has a 16' lane, a restricted arc and 22' corners. `lib/stats.ts` holds the box-score math. The tracker at `/games/[id]/track` writes straight from the browser with the scorer's session, so RLS enforces staff-only access. New shots appear instantly and roll back with an error if the save fails. Supabase Realtime keeps every open device in sync for shots, free throws and the `games` row (migration `20261206000000_realtime_games.sql`). `games.team_score` follows the logged points automatically. The opponent's score is entered with ±1/2/3 buttons. Logging the first shot sets a scheduled game to live. Undo removes the last entry made on this device. The app's 3-point check matched the database at 1,518 sampled points. Saving shots while offline was added in Phase 8.

- `components/Court.tsx`: an SVG half court drawn in feet (`viewBox="0 0 50 47"`) with the lane, free-throw circle, restricted arc, 3-point arc with straight corner lines, rim and backboard. It uses a dark theme like the reference image.
- `/games/[id]/track` is built for a tablet in landscape:
  1. Tap the court: a marker appears, and the click position is converted to feet.
  2. A roster sheet slides up with large jersey-number buttons. The last player used is highlighted.
  3. Two large buttons, **Make** and **Miss**, save the shot. `is_three` is worked out from the distance to the rim and the corner lines.
  4. Free-throw buttons per player, a period selector, a live running score and box score, and an **Undo last** button. Tapping an existing dot lets you edit or delete it.
- Saves show up on screen immediately while the server catches up, and Supabase Realtime lets a second device watching the game update live.

**Check:** log about 20 shots on a tablet-sized screen. Each shot's position, player and result are stored correctly, 3-pointers near the arc and in the corners are classified correctly, and Undo works.

## Phase 6: Public charts and stats (MaxPreps feel) ✅ built (2026-12-05)
**As built:** `components/shot-chart-explorer.tsx` is the one chart component used on every public page. It has three views (Shot chart, Zones, Heat), and its filters (player, game, period, makes/misses) run in the browser, so every view updates together. The season is picked with `?season=` on `/season` and `/players/[id]`. Zones live in `lib/zones.ts`. Corner threes are threes below 14 ft (or below the corner break, if that is higher), and "top" threes are within 30° of straight on. Each zone is colored against a baseline FG% (high school, or a college/NBA set), and a full color means ±15 points. If only makes or misses are shown, zones switch to "share of shots", because FG% means nothing there. On the seeded data, a browser check confirmed that every shot sits in exactly one drawn zone and that every zone's count matches its label. The Heat view is a Gaussian density on a 1 ft grid. Data helpers (`lib/data.ts`) page past PostgREST's 1,000-row limit. `/season` is the full team view (charts, season stats, schedule). `/games/[id]` adds logged points by period and refreshes itself through Realtime while a game is live. GP means games with at least one logged attempt, because minutes aren't tracked. Misses are now drawn as hollow rings, on the tracker too.

- **Shot chart view:** makes as filled team-colored dots and misses as hollow gray circles, matching the legend in the reference image.
- **Heatmap view:** a zone chart (restricted area, paint, left/right mid-range, left/right/top 3, left/right corner 3) colored cold to hot by FG% against a baseline, with "FGM/FGA · %" in each zone. A dot-density heat layer is also available.
- Filters: player, game, season, period, and makes or misses.
- `/players/[id]`: profile card (number, position, class), season averages (PPG, FG%, 3P%, FT%), game log and personal shot chart.
- `/games/[id]`: score header, box score table and team shot chart.
- `/`: team header in team colors, record, recent results, leaders and the season heatmap.

**Check:** the seeded data shows correct percentages per zone, the filters change both views, and pages load on a phone while signed out.

## Phase 7: Polish and deployment ✅ built (2026-12-05); production setup is in the dashboard
**As built:** every public route, the tracker and `/admin` have a `loading.tsx` skeleton shaped like the real page (`components/skeletons.tsx`). `app/error.tsx` shows a friendly message with a **Try again** button (Next 16's `retry`), says when the device is offline, and shows the error reference. `app/global-error.tsx` covers a failing root layout, and `app/not-found.tsx` handles bad player and game links. Phone browsers tint their toolbar with the team color (`generateViewport`). Every chart has **Download PNG**, plus **Share** where the browser can share files (most phones). `lib/export-chart.ts` draws a 2160 px card in the browser: a team-colored title with the active filters, the court, a legend and the FG summary. It was checked for all three views. `README.md` covers setup, environment variables, inviting staff and the production steps. **Left for you, in the Cloudflare and Supabase dashboards:** the optional custom domain, the production `NEXT_PUBLIC_SITE_URL`, Supabase's Site URL and redirect URLs, custom SMTP, and the end-to-end check on the production URL.

- Responsive layout for phones and tablets, loading and empty states, error messages.
- Production on Cloudflare: optionally attach a custom domain to the Worker (Settings → Domains & Routes). Set `NEXT_PUBLIC_SITE_URL` (build variable) and Supabase's Site URL and redirect URLs to the production domain, then redeploy.
- Keep server code on APIs the Workers runtime supports (`nodejs_compat` covers what `@supabase/ssr` needs). Avoid Node-only libraries such as `sharp` and native modules. PNG export (below) is done in the browser for this reason.
- Share/export a shot chart as a PNG.
- Short README covering setup steps, environment variables and how to invite staff.

**Check:** on the production URL, an invited scorer logs a full mock game on a tablet, and a signed-out phone sees the updated charts.

## Phase 8: Offline shot logging ✅ built (2026-12-05)
Goal: a scorer can keep logging when the gym Wi-Fi drops, and nothing is lost or doubled.

**As built:**
- **Saved on the device first.** `lib/tracker-store.ts` writes every change to a per-game "outbox" in localStorage before sending it: shots, free throws, edits, deletes, opponent score and game status. The screen shows server-confirmed rows plus the outbox, so queued entries look normal, just dimmed.
- **Uploads are safe to retry.** Entries are sent in order, one at a time. Rows get their UUIDs on the device, and inserts are upserts that ignore duplicates, so a retry after a lost reply can't create a second shot.
- **Retries.** Network errors, timeouts and 5xx responses retry with backoff (2 s up to 30 s), and right away when the browser comes back online or Realtime reconnects. A change the database refuses (for example the player-on-team check) is dropped and reported, so one bad entry can't block the queue.
- **Expired sessions** keep entries on the device and ask the scorer to sign in again in a new tab.
- **Fewer requests.** An edit to a queued shot merges into its insert. Undoing a queued shot cancels it. Opponent-score taps merge into one update. Nothing merges into a request that is already being sent.
- **Several tabs.** A Web Lock lets only one tab upload a game's queue, and storage events keep open tabs in step.
- **Reload with no connection.** The store keeps the latest copy of the game on the device. A reload with no connection starts from that copy, because it's newer than the cached HTML, then refreshes from the server once online.
- **Installable app.** `app/manifest.ts` (team name and color, with icons in `public/icons/` and `app/apple-icon.png`) lets staff add the app to a tablet's home screen.
- **Service worker** (`public/sw.js`, registered in production only):
  - Pages: network first, falling back to the last good copy, then `/offline`.
  - `/_next/static`: cache first.
  - The page tells the worker which scripts it loaded, so a tracker opened once online also reopens offline. Staff forms and sign-in pages are never cached. Supabase requests aren't touched.
- **Site-wide banner.** `components/pending-sync.tsx` keeps uploading queued entries from any page, and says so, if the scorer leaves the tracker before they're sent.

**Tested:**
- A Node harness ran the store against a fake Supabase with offline, lost-reply, reject and expired-session modes. All 9 scenarios passed.
- In Chrome, a temporary page that was not committed showed the queue, both banners and saving to the device. With the server stopped, the tracker reloaded from the service worker with its queued entries, and a never-opened page showed `/offline`.
- The real signed-in upload path still needs a check on a tablet: turn Wi-Fi off, log shots, turn it back on.

**Limits:**
- The tracker page must be opened once while online, before tip-off.
- Queued entries live in that browser's storage. Clearing site data before they upload deletes them.
- When two devices edit the same shot offline, the last upload wins.


## Phase 9: Multi-team accounts ✅ built (2026-12-05)
Goal: any team can use the app. People sign up, create teams, invite helpers, and share an unlisted link with fans. The single hard-coded team, the demo data and staff invites are gone.

**As built:**
- **Accounts.** Open sign-up with email confirmation (`/signup`). A trigger creates each user's profile from the name they entered. `/` is a landing page when signed out and **My teams** when signed in.
- **Teams and roles.** `team_members(team_id, user_id, role)` with role `owner` or `admin`, one owner per team. `create_team()` makes the team, its first season and the owner row in one step. Direct inserts into `teams` are blocked.
- **Share link.** Every team has a random `share_code`. Visitor pages live under `/t/[code]` and read through a cookie-free Supabase client that sends the code in an `x-share-code` header. Row-level security lets an anonymous request read only the team whose code it carries. The owner can rotate the code, and the old link then stops working. Share pages are `noindex`.
- **Join link.** `team_invites` holds one join code per team, which only the owner can read. `/join/[code]` shows the team name to anyone (`team_for_invite()`), and `join_team()` adds the signed-in user as an admin. The owner can turn the link off or replace it.
- **Permissions:**
  - Members (owner and admins) read and write seasons, players, games, shots and free throws.
  - Only the owner updates or deletes the team, rotates either link, removes admins or transfers ownership (`transfer_ownership()`).
  - Admins can leave a team.
  - `team_id` is copied onto games, shots and free throws by triggers, so every policy is a simple team check.
- **One game page.** `/t/[code]/games/[id]` is the same for visitors and members. Members get **Track shots** / **Edit shots**, which open `?edit=1` (the tracker, still offline-capable). In edit mode a shot can be moved: the next court tap sets its new spot, and the database re-scores 2 vs 3.
- **Visitor live updates.** Triggers send a public Realtime broadcast (`game:<id>`, no data) on any change, and the visitor's page refetches. Members' trackers still use row-level `postgres_changes`.
- **Management** is under `/t/[code]/manage`: overview with setup steps, roster, games, team and seasons, and sharing and admins.
- **No service role in the app.** Everything runs as the signed-in user or the anonymous visitor under row-level security. `lib/supabase/admin.ts` and the staff invite page were removed.

**Tested:**
- Against the live project, a Node script created 3 users and a team, then checked 34 rules and cleaned up after itself:
  - Visitors with and without the code, and with a wrong or rotated code.
  - An outsider, the owner and an admin.
  - The join link turned on and off, and removing an admin.
  - Moving a shot re-scores it, and visitors get the live ping.
- In the browser on localhost, two test accounts went through the whole flow: create team, add player and game, log and move shots, view the share link signed out, and join as an admin. Afterwards both accounts and the team were deleted.
- Typecheck, lint and the production build pass.
