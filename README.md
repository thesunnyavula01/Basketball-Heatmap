# Basketball Shot Chart

A web app for one basketball team's shot charts and stats, styled like MaxPreps.

- **Staff** (coaches and stat-keepers) sign in with email and password, then tap a half court during a game to log each shot: where it was taken, who took it, and make or miss.
- **Everyone else** opens the link with no account and sees team, player and game shot charts, zone heatmaps, box scores and season stats. The charts can be downloaded or shared as PNGs.

Built with **Next.js** (App Router) and **Supabase** (Postgres, Auth and Realtime, with row-level security). It is hosted on **Cloudflare Workers** through the OpenNext adapter.

---

## Pages

| Page | Who | What |
|---|---|---|
| `/` | public | Team header, record, recent and upcoming games, leaders, season heatmap |
| `/season` | public | Team shot chart and heatmap with filters, season stats, schedule |
| `/players`, `/players/[id]` | public | Roster; profile, season averages, game log, personal shot chart |
| `/games/[id]` | public | Score, box score, team shot chart; updates live during a game |
| `/login` | staff | Email and password sign in, forgot password |
| `/admin` | staff | Roster, games, team settings and seasons |
| `/admin/users` | admins | Invite staff, change roles, remove accounts |
| `/games/[id]/track` | staff | Live shot entry, built for a tablet in landscape; keeps working offline |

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

**Optional demo data:** paste [`supabase/seed.sql`](supabase/seed.sql) into the Supabase SQL editor and run it. It adds a "Demo Team" with 10 players and 2 games, and only runs if no team exists yet. To remove it later, run `delete from public.teams where name = 'Demo Team';`.

**Create the first admin:** follow "Phase 3: staff login setup" in [`docs/SETUP.md`](docs/SETUP.md). You create one user in the Supabase dashboard and make it an admin with one SQL statement. In the same section, set up the two email templates. Invites and password resets don't work without them.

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
| `NEXT_PUBLIC_SITE_URL` | Links in invite and password-reset emails | no | Settings → Build → Variables and secrets |
| `SUPABASE_SERVICE_ROLE_KEY` | Inviting and removing staff (server only) | **yes** | Settings → Variables and Secrets, type **Secret** |
| `SUPABASE_PROJECT_REF`, `SUPABASE_DB_PASSWORD`, `SUPABASE_ACCESS_TOKEN` | Supabase CLI on your machine | DB password and token are | not on Cloudflare |
| `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` | Optional: `npm run deploy` without `wrangler login` | token is | not on Cloudflare |

---

## Inviting staff

1. Sign in as an admin and open **Staff → Staff accounts** (`/admin/users`).
2. Enter the person's email and name, then pick a role:
   - **Scorer:** logs shots and manages roster and games.
   - **Admin:** everything a scorer can do, plus managing staff accounts.
3. They get an email, click the link, and choose a password. That's it.

Public sign-up is turned off in Supabase, so an invite is the only way to get an account. Supabase's built-in email sender allows only a few emails an hour. Before inviting a whole staff, set up custom SMTP under **Authentication → Emails → SMTP Settings**.

---

## Scoring without Wi-Fi

The live tracker keeps working if the gym connection drops:

1. **Before tip-off, while online,** open the game's tracker on the tablet. Installing the app also helps: in Chrome, **Install app**; in Safari, **Share → Add to Home Screen**. This saves the page on the device.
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
5. **Check it:** invite a scorer, log a mock game on a tablet at `/games/<id>/track`, and watch `/games/<id>` update live on a signed-out phone.

### Workers runtime notes

- Server code must only use APIs the Workers runtime supports. `nodejs_compat` covers what `@supabase/ssr` needs. Don't add Node-only packages such as `sharp` or native modules.
- PNG export runs in the browser (`lib/export-chart.ts`) for this reason.
- Session refresh is `middleware.ts` (edge). Next 16 warns that the `middleware` name is deprecated in favor of `proxy.ts`. That warning is expected: `proxy.ts` runs on Node, which OpenNext supports on Cloudflare only experimentally.
- Every page reads live data, so no ISR cache or R2 bucket is configured (`open-next.config.ts`).

---

## Project layout

```
app/                 routes (public pages, /admin, /games/[id]/track, auth)
components/          court SVG, shot chart explorer, tables, skeletons
lib/                 court geometry, zones, stats math, data helpers, Supabase clients
supabase/migrations  schema, row-level security, triggers, realtime
docs/PLAN.md         phased build plan with "as built" notes
docs/SETUP.md        account and dashboard setup, step by step
```

Court coordinates are stored in feet. The half court is 50 × 47 ft with the rim at (25, 5.25). The three-point line (high school, college or NBA) is a team setting, and the database works out `is_three` when each shot is saved.
