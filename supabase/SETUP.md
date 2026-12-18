# Phase 2 setup: Supabase database + authentication

Everything below is done by you in the Supabase dashboard and your terminal.
The app never needs a service_role key or your database password.

## 1. Add the two public values to the app

Create a file named `.env.local` in the project root (it is git-ignored) with:

```
NEXT_PUBLIC_SITE_URL=http://localhost:3000
NEXT_PUBLIC_SUPABASE_URL=<your Project URL>
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<your sb_publishable_... key>
```

On Vercel, add the same variables under Project -> Settings -> Environment Variables
(and set `NEXT_PUBLIC_SITE_URL` to your real domain, for example `https://yourdomain.com`).

## 2. Create the database tables (SQL Editor)

1. Supabase dashboard -> **SQL Editor** -> **New query**.
2. Open `supabase/setup-all.sql`, copy everything, paste, click **Run**.
   (It is the five files in `supabase/migrations/` joined in order. You can instead run
   those five files one by one, in filename order. Running twice is safe.)
3. You should see "Success. No rows returned".
4. Check **Table Editor**: `profiles`, `teacher_profiles`, `parent_profiles` exist and each
   shows an **RLS enabled** badge.

## 3. Authentication settings (Dashboard -> Authentication)

**URL Configuration**
- Site URL: `http://localhost:3000` while developing, your real domain in production.
- Redirect URLs: add `http://localhost:3000/**` and `https://yourdomain.com/**`
  (add your Vercel preview URL pattern too if you use previews).

**Sign In / Providers -> Email**
- Email provider: enabled.
- **Confirm email: ON** (this is what makes email verification work).
- Minimum password length: 8 (the app also enforces this).

**Email Templates** (important: makes links work on any device/browser)
- *Confirm signup* -> set the body to:
  ```html
  <h2>Confirm your email</h2>
  <p>Welcome to Lahore Home Tutor Hub. Click to confirm your email address:</p>
  <p><a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=email&next=/dashboard">Confirm my email</a></p>
  ```
- *Reset Password* -> set the body to:
  ```html
  <h2>Reset your password</h2>
  <p><a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery&next=/reset-password">Choose a new password</a></p>
  <p>If you did not ask for this, you can ignore this email.</p>
  ```
  (If you leave the default templates, links still work but only in the same browser
  where the person signed up / requested the reset.)

**Email sending limits (important before real users)**
Supabase's built-in email sender is for testing only: it is heavily rate limited and may
only deliver to members of your Supabase organisation. For real parents and tutors set up
your own SMTP: Authentication -> **SMTP Settings** (any provider, e.g. Resend, Brevo, SES).

## 4. Create your first admin

There is deliberately no admin sign-up on the website.
1. Register normally at `/register` (as a parent) with your own email and verify it.
2. SQL Editor -> open `supabase/manual-admin-tasks.sql`, copy block **1**, put your email in,
   run it. It must return exactly 1 row with `role = admin`.
3. Log in again. You will land on `/admin`.

## 5. Install, test, build

```bash
npm install          # updates package-lock.json with the new Supabase packages
npm test             # unit tests (fees + auth validation)
npm run typecheck
npm run lint
npm run build
npm run dev          # http://localhost:3000
```
Commit the updated `package-lock.json`.

## 6. Manual test checklist

- [ ] Register as a parent -> "Check your email" message -> email arrives -> click link -> lands on `/dashboard/parent`.
- [ ] Log out (header) -> Log in again -> still logged in after a page refresh and after closing/reopening the tab.
- [ ] While logged out, open `/dashboard/parent` and `/admin` -> redirected to `/login`.
- [ ] Logged in as a parent, open `/admin` and `/dashboard/teacher` -> redirected to your own dashboard.
- [ ] Register as a tutor -> verify -> `/dashboard/teacher` shows "Profile not submitted".
- [ ] "Forgot your password?" -> email arrives -> link opens `/reset-password` -> new password works.
- [ ] Open `/find-a-tutor`: demo profiles show while no tutor is approved.
- [ ] Approve a real tutor (block 2 of `manual-admin-tasks.sql`) -> within 5 minutes the demo profiles are replaced by that tutor.

## 7. Verify the security rules yourself (SQL Editor)

Replace the two UUIDs with ids from `select id, email, role from public.profiles;`.
Everything runs inside a transaction that is rolled back, so nothing changes.

```sql
begin;
set local role authenticated;
select set_config('request.jwt.claims',
  json_build_object('sub', '<A-PARENT-UUID>', 'role', 'authenticated')::text, true);

-- 1. A parent must NOT be able to make themselves admin (expect: permission denied)
update public.profiles set role = 'admin' where id = '<A-PARENT-UUID>';
rollback;

begin;
set local role authenticated;
select set_config('request.jwt.claims',
  json_build_object('sub', '<A-PARENT-UUID>', 'role', 'authenticated')::text, true);
-- 2. A parent sees only their own profile (expect: 1 row)
select id, role from public.profiles;
rollback;

begin;
set local role anon;
-- 3. Logged-out visitors cannot read private tables (expect: permission denied)
select * from public.profiles;
rollback;

begin;
set local role anon;
-- 4. ...but can read the safe public view (expect: only approved tutors)
select * from public.public_tutor_profiles;
rollback;
```

## What is NOT in Phase 2

- Tutor profile editing, CNIC / qualification document upload and "submit for review".
- Admin approve / reject screens (approval is done by SQL for now).
- Parent tuition requests and the placement-fee workflow.
- A "resend verification email" button.
