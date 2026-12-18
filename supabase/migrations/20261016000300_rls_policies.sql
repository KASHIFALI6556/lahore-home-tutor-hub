-- =============================================================================
-- 3/5  Row Level Security + table privileges
-- Safe to re-run (idempotent).
--
-- Principles
--  * RLS is ON for every table. No policy = no access.
--  * `anon` (logged-out visitors) gets NO direct table access at all.
--  * Rows are created only by the signup trigger, so there is no INSERT grant.
--  * Nobody deletes via the API (rows go away when the auth user is deleted).
--  * Column-level UPDATE grants mean a user physically cannot write `role`.
-- =============================================================================

-- SAFETY STOP (added during the pre-launch review): Phase 3 and later replaced the objects in
-- this file with newer versions. Running it again would break or weaken them, so it refuses.
do $guard$
begin
  if to_regclass('public.teacher_qualifications') is not null then
    raise exception 'STOP: Phase 3 or later is already installed, so this Phase 2 file must not be run again. Nothing was changed.';
  end if;
end $guard$;


alter table public.profiles         enable row level security;
alter table public.teacher_profiles enable row level security;
alter table public.parent_profiles  enable row level security;

-- Start from a clean slate regardless of Supabase default privileges.
revoke all on public.profiles         from anon, authenticated;
revoke all on public.teacher_profiles from anon, authenticated;
revoke all on public.parent_profiles  from anon, authenticated;

-- ---------------------------------------------------------------- profiles
grant select on public.profiles to authenticated;
grant update (full_name, phone) on public.profiles to authenticated;   -- NOT role

drop policy if exists profiles_select_own   on public.profiles;
drop policy if exists profiles_select_admin on public.profiles;
drop policy if exists profiles_update_own   on public.profiles;

create policy profiles_select_own on public.profiles
  for select to authenticated
  using (id = (select auth.uid()));

create policy profiles_select_admin on public.profiles
  for select to authenticated
  using (public.is_admin());

create policy profiles_update_own on public.profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- --------------------------------------------------------- teacher_profiles
-- Full-table UPDATE grant is needed so an admin can set review columns; the
-- trigger `protect_teacher_profile_columns` stops non-admins touching them.
grant select, update on public.teacher_profiles to authenticated;

drop policy if exists teacher_select_own   on public.teacher_profiles;
drop policy if exists teacher_select_admin on public.teacher_profiles;
drop policy if exists teacher_update_own   on public.teacher_profiles;
drop policy if exists teacher_update_admin on public.teacher_profiles;

create policy teacher_select_own on public.teacher_profiles
  for select to authenticated
  using (id = (select auth.uid()));

create policy teacher_select_admin on public.teacher_profiles
  for select to authenticated
  using (public.is_admin());

create policy teacher_update_own on public.teacher_profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

create policy teacher_update_admin on public.teacher_profiles
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- ---------------------------------------------------------- parent_profiles
grant select, update (area) on public.parent_profiles to authenticated;

drop policy if exists parent_select_own   on public.parent_profiles;
drop policy if exists parent_select_admin on public.parent_profiles;
drop policy if exists parent_update_own   on public.parent_profiles;

create policy parent_select_own on public.parent_profiles
  for select to authenticated
  using (id = (select auth.uid()));

create policy parent_select_admin on public.parent_profiles
  for select to authenticated
  using (public.is_admin());

create policy parent_update_own on public.parent_profiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));
