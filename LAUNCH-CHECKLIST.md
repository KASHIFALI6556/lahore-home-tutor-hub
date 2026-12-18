# Launch checklist (do ALL of these before real users)

## 1. Testing settings that MUST be reversed

- [ ] **Supabase -> Authentication -> Sign In / Providers -> Email -> "Confirm email" = ON**
      (it was switched OFF for testing, so right now anyone can register with any email, even one they do not own)
- [ ] Delete test accounts: Supabase -> Authentication -> Users (deleting a user also removes their profile rows)
- [ ] Delete test files: Supabase -> Storage -> both buckets (test CNIC / degree / photo uploads)
- [ ] Make sure no test tutor is left approved: in SQL Editor run
      `select slug, display_name, verification_status from public.teacher_profiles;`
- [ ] Only YOUR admin account(s) have role admin:
      `select email, role from public.profiles where role = 'admin';`

## 2. Documents and privacy (Phase 3)

- [ ] Storage -> bucket `teacher-verification-documents` is **Private** (no "Public" label)
- [ ] Only `teacher-avatars` is Public
- [ ] Run security tests A to F in `supabase/SETUP-PHASE3.md` section 5 and confirm every result
- [ ] Decide who is allowed to be an admin: admins can open every tutor's CNIC. Keep the list short.
- [ ] Privacy policy lists what you collect (CNIC copy, qualification documents, photo, phone) and why. Have a lawyer in Pakistan review it.
- [ ] Decide how long you keep documents of rejected or inactive teachers, and how a teacher can ask for deletion.

## 2b. Requests, contact data and messages (Phase 4)

- [ ] Delete test tuition requests, notifications and contact messages (Table Editor, or delete the test parent users: their requests go with them)
- [ ] Run security tests A to I in `supabase/SETUP-PHASE4.md` section 4 and confirm every result
- [ ] Parents' phone numbers and addresses live in `tuition_request_private`. Only the parent, admins, and (after both confirm) the chosen tutor can see them. Keep the admin list short.
- [ ] The Privacy policy says: parent contact details are shared with a tutor only after both confirm, and tutor phone numbers are shared with the parent at that point. Have a lawyer review it.
- [ ] Decide how long you keep requests and contact messages, and how people ask for deletion.
- [ ] Notifications are in-app only. If you promise email/SMS/WhatsApp alerts anywhere, set up a provider first.
- [ ] Add `kashif-ali-founder.jpg` to `public/images/` and check the Contact page on a phone
- [ ] Consider adding CAPTCHA (for example Cloudflare Turnstile) to the Contact form before heavy traffic

## 2c. Admin dashboard (Phase 5)

- [ ] `20261216000100_phase5_admin.sql` was run and the check in `supabase/SETUP-PHASE5.md` section 1 shows all `true`
- [ ] `20261216000200_phase5b_storage_suspension.sql` was run (suspended tutors cannot upload files)
- [ ] Run security tests J to N in `supabase/SETUP-PHASE5.md` section 4 and confirm every result
- [ ] Your admin account uses a strong, unique password, and only your own account(s) are admin
- [ ] Decide when to suspend and when to delete an account, and how long you keep data (section 5 of the Phase 5 guide)
- [ ] Remove test entries? The activity log cannot be edited from the app. If you want a clean log at launch, run once in the SQL Editor: `delete from public.admin_audit_log;`

## 3. Email (needed for real parents and tutors)

- [ ] Set up **Custom SMTP** (Authentication -> SMTP Settings) with a provider such as Resend, Brevo or Amazon SES.
      The built-in Supabase email only allows about 2 emails an hour and only to your own team.
- [ ] Paste the `token_hash` email templates from `supabase/SETUP.md` (Confirm signup + Reset password),
      so links work on a phone and in any browser.
- [ ] Send yourself a test signup email and a test reset email on a phone.

## 4. URLs

- [ ] Supabase -> Authentication -> URL Configuration:
      Site URL = your real domain (for example `https://yourdomain.com`),
      Redirect URLs include `https://yourdomain.com/**` (keep `http://localhost:3000/**` only if you still develop locally)
- [ ] Hosting (for example Vercel) environment variables are set:
      `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
- [ ] `NEXT_PUBLIC_PREVIEW_MODE=false` (removes the preview bar and the demo tutors)

## 5. Content and legal

- [ ] Terms and Privacy pages reviewed by a lawyer in Pakistan (they are drafts)
- [ ] Real contact email / phone / WhatsApp set in the environment variables
- [ ] Password minimum length is 8 in Supabase (Email provider settings)

## 6. Final checks

- [ ] `npm run build` passes and `npm test` passes
- [ ] Register, verify email, log in, log out, forgot password: all work on the live site
- [ ] A tutor can finish onboarding with a phone camera photo (check upload works on mobile data)
- [ ] A parent cannot open `/admin`; a logged-out visitor cannot open `/dashboard`
- [ ] Never put a service_role / secret key in the project or in any NEXT_PUBLIC_ variable
