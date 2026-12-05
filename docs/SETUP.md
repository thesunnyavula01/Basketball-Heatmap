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
- **Site URL**: `http://localhost:3000` for now. Change it to the Vercel production URL in Phase 7.
- **Redirect URLs**: add `http://localhost:3000/**`, and once Vercel exists, also `https://*.vercel.app/**`.

**Authentication → Email Templates** (optional): change the *Invite user* and *Reset password* wording to mention the team and app.

## 4. Fill in `.env.local`
`.env.local` is already in the project root, copied from `.env.example`. Paste in the values from steps 1–2. Leave `NEXT_PUBLIC_SITE_URL=http://localhost:3000`.

Check that it is ignored:
```powershell
git check-ignore .env.local
```
That command should print `.env.local`. If it prints nothing, **stop**. Don't commit until `.env.local` is ignored.

## 5. Create the Vercel project (can wait until the first deploy)
1. https://vercel.com/new → import `thesunnyavula01/Basketball-Heatmap`.
2. **Settings → Environment Variables**: add these four for **Production** and **Preview**:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY`
   - `NEXT_PUBLIC_SITE_URL`: your `https://<app>.vercel.app` URL
3. Do **not** add the three CLI-only variables (`SUPABASE_PROJECT_REF`, `SUPABASE_DB_PASSWORD`, `SUPABASE_ACCESS_TOKEN`).

## 6. Tools on your machine
- **Node.js 20 LTS or newer**: run `node -v` to check.
- **Supabase CLI** runs through `npx supabase ...` in Phase 2, so nothing extra needs installing.

## Phase 1 is done when
- [ ] Supabase project exists and public sign-ups are off
- [ ] `.env.local` has all 7 values filled in
- [ ] `git check-ignore .env.local` prints `.env.local`
- [ ] (Optional now) Vercel project imported with the 4 runtime variables
