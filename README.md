# Basketball Shot Chart

A web app for basketball shot charts and stats, styled like MaxPreps. Any team can use it.

- **Anyone can sign up** (with email confirmation) and create one or more teams. The creator is the team's **owner**.
- **Owners and admins** add players and games, then tap a half court during a game to log each shot: where it was taken, who took it, and make or miss. Shots can be moved, edited or deleted after the game.
- **Visitors** open the team's unlisted share link with no account and see team, player and game shot charts, zone heatmaps, box scores and season stats. The charts can be downloaded or shared as PNGs.
- The game page is the same for everyone. Members see an **Edit shots** button on it, and visitors don't.

Built with **Next.js** (App Router) and **Supabase** (Postgres, Auth and Realtime, with row-level security). It is hosted on **Cloudflare Workers** through the OpenNext adapter.

---

## Pages

| Page | Who | What |
|---|---|---|
| `/` | everyone | Landing page when signed out; **My teams** when signed in |
| `/signup`, `/login`, `/forgot-password` | everyone | Accounts (sign-up needs email confirmation) |
| `/teams/new` | signed in | Create a team (you become its owner) |
| `/join/[code]` | signed in | Join a team as an admin through its join link |
| `/t/[code]` | share link | Team header, record, recent and upcoming games, leaders, season heatmap |
| `/t/[code]/season` | share link | Team shot chart and heatmap with filters, season stats, schedule |
| `/t/[code]/players`, `/t/[code]/players/[id]` | share link | Roster; profile, season averages, game log, personal shot chart |
| `/t/[code]/games/[id]` | share link | Score, box score, team shot chart; updates live during a game |
| `/t/[code]/games/[id]?edit=1` | members | The same page in edit mode: live shot entry, built for a tablet in landscape; keeps working offline |
| `/t/[code]/manage` | members | Roster, games, seasons, sharing and admins |

`[code]` is the team's share code. Share pages aren't indexed by search engines, and a visitor without the code can't see anything.

---

## Local setup

You need **Node.js 20 or newer** and a **Supabase project**. [`docs/SETUP.md`](docs/SETUP.md) walks through creating the project and the Auth settings, step by step.

```powershell
git clone https://github.com/thesunnyavula01/Basketball-Heatmap.git
cd Basketball-Heatmap
npm install
Copy-Item .env.example .env.local   # then fill in the values (see below)
```

**Create the database.** The CLI commands read `SUPABASE_ACCESS_TOKEN` and `SUPABASE_DB_PASSWORD` from your shell:

```powershell
npx supabase link --project-ref <your-project-ref>
npm run db:push
```

**Set up the email templates:** follow "Sign-up and email setup" in [`docs/SETUP.md`](docs/SETUP.md). Sign-up confirmation and password resets don't work without them. Then open the app, sign up, confirm your email and create your team. There is no demo data.

```powershell
npm run dev        # http://localhost:3000
```

### Commands

| Command | What it does |
|---|---|
| `npm run dev` | Dev server at http://localhost:3000 |
| `npm run build` | Production Next.js build |
| `npm run preview` | Builds for Cloudflare and runs it in the local Workers runtime (http://localhost:8787) |
| `npm run deploy` | Builds and deploys to Cloudflare from your machine (usually unnecessary: pushing to `main` deploys) |
| `npm run typecheck` / `npm run lint` | TypeScript and ESLint |
| `npm run db:push` | Applies new `supabase/migrations/*.sql` to the Supabase project |
| `npm run db:types` | Regenerates `types/database.ts` after a schema change |

---

## Environment variables

Real values live in `.env.local`, which git ignores; never commit it. `.env.example` lists every name. On Cloudflare, `NEXT_PUBLIC_*` values are **build** variables, because they are built into the JavaScript, while server-only secrets are **runtime** secrets.

| Variable | Used for | Secret? | Where it goes on Cloudflare |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Browser and server | no | Settings → Build → Variables and secrets |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Browser and server (row-level security protects data) | no | Settings → Build → Variables and secrets |
| `NEXT_PUBLIC_SITE_URL` | Links in sign-up and password-reset emails; must start with `https://` in production | no | Settings → Build → Variables and secrets |
| `SUPABASE_SERVICE_ROLE_KEY` | Not used by the app. Only for your own admin scripts on your machine | **yes** | not on Cloudflare (delete it there if you added it) |
| `SUPABASE_PROJECT_REF`, `SUPABASE_DB_PASSWORD`, `SUPABASE_ACCESS_TOKEN` | Supabase CLI on your machine | DB password and token are | not on Cloudflare |
| `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` | Optional: `npm run deploy` without `wrangler login` | token is | not on Cloudflare |

---

## Teams, sharing and admins

Everything is on the team's **Manage → Sharing & admins** page.

- **Share link** (`/t/<code>`): send it to parents, players and fans. It's unlisted, so only people with the link can see the team. If it gets passed around too far, the owner clicks **New share link** and the old one stops working.
- **Join link** (`/join/<code>`): send it to coaches or stat-keepers who should log shots. They sign up or sign in, click **Join team**, and become admins. The owner can turn the link off or replace it at any time.
- **Roles:**
  - **Admins** add and edit players, games, seasons and shots.
  - **The owner** can also rename, recolor or delete the team, manage both links, remove admins and hand ownership to another admin.
  - An admin can leave a team at any time.

Each team has one owner. One account can own or help with any number of teams.

Supabase's built-in email sender allows only a few emails an hour. Before real teams start signing up, set up custom SMTP under **Authentication → Emails → SMTP Settings**.

---

## Scoring without Wi-Fi

The live tracker keeps working if the gym connection drops:

1. **Before tip-off, while online,** open the game and click **Track shots** on the tablet. Installing the app also helps: in Chrome, **Install app**; in Safari, **Share → Add to Home Screen**. This saves the page on the device.
2. If the connection drops, keep logging. The status light changes to **Offline · N on this device**, and queued shots appear slightly dimmed.
3. When the connection returns, everything uploads in order on its own. The light goes back to **All saved**. Reloading or closing the tab in between is fine.
4. If the sign-in expired meanwhile, the tracker says so. Sign in again in a new tab, and uploading resumes.

Don't clear the browser's site data while entries are waiting to upload: that is where they're stored.

---

## Deploying to Cloudflare

The Worker is connected to this GitHub repo through Cloudflare **Workers Builds**:

- A push to `main` builds and deploys production.
- Other branches get a preview URL.
- Build command: `npx opennextjs-cloudflare build`. Deploy command: `npx opennextjs-cloudflare deploy`.

### Going to production (one time)

1. **Optional custom domain:** Cloudflare → your Worker → **Settings → Domains & Routes → Add → Custom domain**. Without one, the app lives at `https://basketball-heatmap.<subdomain>.workers.dev`.
2. **Point the app at its real address:** Worker → Settings → Build → Variables and secrets, then set `NEXT_PUBLIC_SITE_URL` to the production URL (no trailing slash).
3. **Tell Supabase about it:** Authentication → URL Configuration:
   - **Site URL:** the production URL.
   - **Redirect URLs:** add `https://<production-domain>/**`. Keep `http://localhost:3000/**` for local work.
4. **Redeploy:** Worker → Deployments → retry the latest build, or push a commit. `NEXT_PUBLIC_*` values only take effect in a new build.
5. **Check it:** sign up, create a team, add a player and a game, and log a mock game on a tablet. Then open the share link on a signed-out phone and watch the game update live.

### Workers runtime notes

- Server code must only use APIs the Workers runtime supports. `nodejs_compat` covers what `@supabase/ssr` needs. Don't add Node-only packages such as `sharp` or native modules.
- PNG export runs in the browser (`lib/export-chart.ts`) for this reason.
- Session refresh is `middleware.ts` (edge). Next 16 warns that the `middleware` name is deprecated in favor of `proxy.ts`. That warning is expected: `proxy.ts` runs on Node, which OpenNext supports on Cloudflare only experimentally.
- Every page reads live data, so no ISR cache or R2 bucket is configured (`open-next.config.ts`).

---

## Project layout

```
app/(site)/          landing, My teams, sign-up/login, create team, join team
app/t/[code]/        share pages, game page with edit mode, /manage
components/          court SVG, shot chart explorer, tables, skeletons
lib/                 court geometry, zones, stats math, data helpers, Supabase clients
supabase/migrations  schema, row-level security, triggers, realtime
docs/PLAN.md         phased build plan with "as built" notes
docs/SETUP.md        account and dashboard setup, step by step
```

Court coordinates are stored in feet. The half court is 50 × 47 ft with the rim at (25, 5.25). The three-point line (high school, college or NBA) is a team setting, and the database works out `is_three` when each shot is saved.
