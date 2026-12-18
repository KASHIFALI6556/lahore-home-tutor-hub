-- =============================================================================
-- MANUAL TASKS. Run these yourself in Supabase -> SQL Editor (as the project owner).
-- They are NOT migrations. Run one block at a time, after editing the values.
-- The SQL Editor runs as `postgres`, which is the only place an admin role can be
-- granted. The website itself can never create an admin.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1) Make an existing account an ADMIN.
--    First register that person on /register as a parent and verify the email,
--    then run this with their email address.
-- -----------------------------------------------------------------------------
-- Only a PARENT account whose email is confirmed can be promoted (never a tutor account).
update public.profiles p
set role = 'admin'
where p.email = lower('YOUR-EMAIL@example.com')
  and p.role = 'parent'
  and exists (select 1 from auth.users u where u.id = p.id and u.email_confirmed_at is not null)
returning p.id, p.email, p.role;
-- Expected: exactly 1 row. 0 rows means: wrong email, never signed up, email not confirmed yet,
-- or it is a tutor account (register a separate parent account for admin work).

-- To remove admin rights again:
-- update public.profiles set role = 'parent' where email = lower('YOUR-EMAIL@example.com') returning id, email, role;


-- -----------------------------------------------------------------------------
-- 2) OPTIONAL, TESTING ONLY. Since Phase 3 you normally approve tutors in the app
--    (/admin/teachers). Use this only to publish a quick test profile.
--    Approve a tutor so it shows up on the public pages.
--    Use a tutor account you registered yourself, and put in that person's REAL
--    details. Never approve a tutor whose identity and qualifications you have not
--    checked, and never invent credentials. Ids must match src/lib/reference.ts.
-- -----------------------------------------------------------------------------
update public.teacher_profiles
set display_name        = 'EDIT: name to show publicly',
    bio                 = 'EDIT: short, honest description of this tutor''s teaching experience.',
    experience_years    = 5,
    subjects            = array['mathematics', 'physics'],
    classes             = array['class-9', 'class-10'],
    curricula           = array['punjab-board'],
    modes               = array['home', 'online'],
    area                = 'johar-town',
    verification_status = 'approved',
    reviewed_at         = now()
where id = (select id from public.profiles where email = lower('TUTOR-EMAIL@example.com') and role = 'teacher')
returning slug, display_name, verification_status;

-- Take a tutor off the public pages again:
-- update public.teacher_profiles set verification_status = 'draft'
-- where id = (select id from public.profiles where email = lower('TUTOR-EMAIL@example.com')) returning slug, verification_status;


-- -----------------------------------------------------------------------------
-- 3) Checks
-- -----------------------------------------------------------------------------
-- Who has which role:
-- select email, role, account_status, created_at from public.profiles order by created_at desc;
-- Only admins (keep this list short):
-- select email, created_at from public.profiles where role = 'admin';
-- What logged-out visitors can see (must list only approved tutors, safe columns only):
-- select * from public.public_tutor_profiles;
