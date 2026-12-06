# Phase 1: Accounts & Environment Setup

Do these steps once, in this order. When you finish, `.env.local` holds every value and the app can be built in Phase 2.

## 1. Create the Supabase project
1. Sign in at https://supabase.com/dashboard and click **New project**.
2. Name it something like `basketball-heatmap` and pick the region closest to your team.
3. Choose a strong **database password** and save it in your password manager. You'll need it for `SUPABASE_DB_PASSWORD`.
4. Wait a minute or two for the project to finish setting up.

## 2. Copy the API values
Open **Project Settings → API / API Keys**:

| Dashboard field | Put it in `.env.local` as |
|---|---|
| Project URL (`https://xxxx.supabase.co`) | `NEXT_PUBLIC_SUPABASE_URL` |
| The `xxxx` part of that URL | `SUPABASE_PROJECT_REF` |
| Publishable / `anon` key | `NEXT_PUBLIC_SUPABASE_ANON_KEY` |
| Secret / `service_role` key | `SUPABASE_SERVICE_ROLE_KEY` (secret, server-only) |

Then go to https://supabase.com/dashboard/account/tokens, generate a personal access token, and put it in `SUPABASE_ACCESS_TOKEN`.

## 3. Configure Auth
**Authentication → Sign In / Providers**
- **Email**: enabled.
- **Allow new users to sign up**: **OFF**. Staff are invited by an admin, and nobody can create an account on their own.
- "Confirm email" can stay on. Invited users confirm by accepting the invite.

**Authentication → URL Configuration**
- **Site URL**: `http://localhost:3000` for now. Change it to the production URL when you go live (see "Going to production" in the [README](../README.md#going-to-production-one-time)).
- **Redirect URLs**: add `http://localhost:3000/**` and `http://localhost:8787/**` (the local Workers preview). Once the Worker exists, also add `https://*.<your-subdomain>.workers.dev/**`, and your custom domain if you use one.

**Authentication → Email Templates** (optional): change the *Invite user* and *Reset password* wording to mention the team and app.

## 4. Fill in `.env.local`
`.env.local` is already in the project root, copied from `.env.example`. Paste in the values from steps 1–2. Leave `NEXT_PUBLIC_SITE_URL=http://localhost:3000`.

Check that it is ignored:
```powershell
git check-ignore .env.local
```
That command should print `.env.local`. If it prints nothing, **stop**. Don't commit until `.env.local` is ignored.

`.env.local` holds the values for local development. Cloudflare never reads it: production values are entered in the Cloudflare dashboard (step 5).

## 5. Set up Cloudflare
**Now (Phase 1):**
1. Create a free account at https://dash.cloudflare.com/sign-up if you don't have one.
2. Open **Workers & Pages** once. Cloudflare asks you to pick your `workers.dev` subdomain (for example `sunny.workers.dev`). Write it down: your app will live at `https://basketball-heatmap.<subdomain>.workers.dev` unless you add a custom domain.

**Later (end of Phase 2, once there is an app to build):**
1. **Workers & Pages → Create → Import a repository** → connect GitHub → choose `thesunnyavula01/Basketball-Heatmap`.
   - Build command: `npx opennextjs-cloudflare build`
   - Deploy command: `npx opennextjs-cloudflare deploy`
2. Worker → **Settings → Build → Variables and secrets**. These are written into the app when it's built, so they **must** go here:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_SITE_URL`: `https://basketball-heatmap.<subdomain>.workers.dev`
3. Worker → **Settings → Variables and Secrets** (runtime) → **Add** → type **Secret**:
   - `SUPABASE_SERVICE_ROLE_KEY`
4. Do **not** add the Supabase CLI variables (`SUPABASE_PROJECT_REF`, `SUPABASE_DB_PASSWORD`, `SUPABASE_ACCESS_TOKEN`) to Cloudflare.

`CLOUDFLARE_ACCOUNT_ID` and `CLOUDFLARE_API_TOKEN` in `.env.example` are optional. You only need them to deploy from your own machine or a CI job without running `npx wrangler login`. With GitHub-connected builds, leave them blank.

## Everyday commands (after Phase 2)
| Command | What it does |
|---|---|
| `npm run dev` | Local dev server at http://localhost:3000 |
| `npm run preview` | Builds and runs the app in the local Cloudflare Workers runtime at http://localhost:8787 |
| `npm run db:push` | Applies new files in `supabase/migrations/` to your Supabase project |
| `npm run db:types` | Regenerates `types/database.ts` after a schema change |

The Supabase CLI commands need `SUPABASE_ACCESS_TOKEN` and `SUPABASE_DB_PASSWORD` in your shell environment, not just in `.env.local`. Running `npx supabase link --project-ref <ref>` once links the folder to your project.

**Demo data:** Phase 2 loaded a "Demo Team" with 10 players and 2 games. Remove it any time in the Supabase SQL editor with `delete from public.teams where name = 'Demo Team';`.

## Phase 3: staff login setup (one time)

### A. Create the first admin
Signups are off, so the very first account is made by hand. Every later account comes from the in-app invite page.
1. Supabase → **Authentication → Users → Add user → Create new user**. Enter your email and a password, and tick **Auto Confirm User**.
2. Supabase → **SQL Editor**, run (with your email):
   ```sql
   insert into public.profiles (id, display_name, role)
   select id, 'Your Name', 'admin' from auth.users where email = 'you@example.com';
   ```
3. Sign in at `/login`. You land on `/admin`. **Staff accounts** is where you invite everyone else.

### B. Email templates (required for invites and password resets)
Supabase's default email links don't work with server-side sign-in. In **Authentication → Emails → Templates**, replace the link in two templates:

**Invite user**:
```html
<h2>You're invited to the Shot Chart staff</h2>
<p><a href="{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=invite">Accept the invite and choose a password</a></p>
```

**Reset password**:
```html
<h2>Reset your Shot Chart password</h2>
<p><a href="{{ .RedirectTo }}&token_hash={{ .TokenHash }}&type=recovery">Choose a new password</a></p>
```

`{{ .RedirectTo }}` is the app's own `/auth/confirm?next=/account/set-password` address, built from `NEXT_PUBLIC_SITE_URL`. **It only works if that address is on Supabase's Redirect URLs list**: `http://localhost:3000/**` locally, and `https://basketball-heatmap.<subdomain>.workers.dev/**` in production. If it isn't on the list, Supabase falls back to the Site URL and the link breaks.

**Email sending limits:** Supabase's built-in email sender only allows a few emails per hour and is meant for testing. Before inviting a whole staff, set up custom SMTP (any provider, e.g. Resend or your school's mail) under **Authentication → Emails → SMTP Settings**.

## 6. Tools on your machine
- **Node.js 20 LTS or newer**: run `node -v` to check.
- **Supabase CLI** and **Wrangler** run through `npx` once Phase 2 installs them, so nothing extra needs installing now.

## Phase 1 is done when
- [ ] Supabase project exists and public sign-ups are off
- [ ] `.env.local` has the 7 Supabase/site values filled in (the 2 Cloudflare ones are optional)
- [ ] `git check-ignore .env.local` prints `.env.local`
- [ ] Cloudflare account exists and you know your `workers.dev` subdomain
