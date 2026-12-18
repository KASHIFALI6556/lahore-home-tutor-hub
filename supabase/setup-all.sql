-- =============================================================================
-- ALL-IN-ONE SETUP. Paste this whole file into Supabase -> SQL Editor and click Run.
-- It is the five files in supabase/migrations, in order. Safe to run more than once.
-- =============================================================================

-- SAFETY STOP (added during the pre-launch review): Phase 3 and later replaced the objects in
-- this file with newer versions. Running it again would break or weaken them, so it refuses.
do $guard$
begin
  if to_regclass('public.teacher_qualifications') is not null then
    raise exception 'STOP: Phase 3 or later is already installed, so this Phase 2 file must not be run again. Nothing was changed.';
  end if;
end $guard$;


-- >>>>>>>>>> migrations/20261016000100_profiles.sql
-- =============================================================================
-- 1/5  Roles + profiles
-- Safe to re-run (idempotent).
-- =============================================================================

do $$ begin
  create type public.user_role as enum ('parent', 'teacher', 'admin');
exception when duplicate_object then null;
end $$;

-- Generic updated_at maintenance trigger.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- One row per auth user. Created ONLY by the signup trigger (migration 5),
-- never by the client.
create table if not exists public.profiles (
  id                 uuid primary key references auth.users (id) on delete cascade,
  role               public.user_role not null default 'parent',
  full_name          text,
  email              text,
  phone              text,
  terms_accepted_at  timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  constraint profiles_full_name_len   check (full_name is null or char_length(full_name) between 2 and 100),
  constraint profiles_email_len       check (email is null or char_length(email) <= 254),
  constraint profiles_phone_format    check (phone is null or phone ~ '^\+?[0-9]{10,15}$')
);

create index if not exists profiles_role_idx on public.profiles (role);

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Admin check used by RLS policies. SECURITY DEFINER so that reading `profiles`
-- inside a policy on `profiles` does not recurse. It only ever answers about the
-- CALLER (auth.uid()), so it leaks nothing about other users.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- Defence in depth: even if a policy or grant is later loosened by mistake,
-- a logged-in API user can never change identity/role columns.
-- Only trusted contexts (SQL Editor as postgres, service_role) can.
create or replace function public.protect_profile_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user = 'authenticated' then
    if new.id               is distinct from old.id
    or new.role             is distinct from old.role
    or new.email            is distinct from old.email
    or new.terms_accepted_at is distinct from old.terms_accepted_at
    or new.created_at       is distinct from old.created_at then
      raise exception 'These profile fields cannot be changed.' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.protect_profile_columns() from public, anon, authenticated;

drop trigger if exists profiles_protect_columns on public.profiles;
create trigger profiles_protect_columns
  before update on public.profiles
  for each row execute function public.protect_profile_columns();

-- >>>>>>>>>> migrations/20261016000200_teacher_and_parent_profiles.sql
-- =============================================================================
-- 2/5  teacher_profiles + parent_profiles
-- Safe to re-run (idempotent).
-- =============================================================================

do $$ begin
  create type public.verification_status as enum ('draft', 'pending', 'approved', 'rejected');
exception when duplicate_object then null;
end $$;

-- ---------------------------------------------------------------------------
-- teacher_profiles
-- Holds PUBLIC-SAFE teaching info only. No CNIC, documents or phone numbers:
-- phone lives in `profiles` (private). Document storage is a later phase.
-- A teacher is publicly listed only when verification_status = 'approved'.
-- ---------------------------------------------------------------------------
create table if not exists public.teacher_profiles (
  id                   uuid primary key references public.profiles (id) on delete cascade,
  slug                 text not null unique,
  display_name         text,
  bio                  text,
  experience_years     smallint,
  subjects             text[] not null default '{}',
  classes              text[] not null default '{}',
  curricula            text[] not null default '{}',
  modes                text[] not null default '{}',
  area                 text,
  verification_status  public.verification_status not null default 'draft',
  rejection_reason     text,
  reviewed_by          uuid references public.profiles (id) on delete set null,
  reviewed_at          timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),

  constraint teacher_slug_format      check (slug ~ '^[a-z0-9][a-z0-9-]{2,79}$'),
  constraint teacher_display_name_len check (display_name is null or char_length(display_name) between 2 and 60),
  constraint teacher_bio_len          check (bio is null or char_length(bio) <= 1500),
  constraint teacher_experience_range check (experience_years is null or experience_years between 0 and 60),
  constraint teacher_area_format      check (area is null or area ~ '^[a-z0-9-]{1,60}$'),
  constraint teacher_reason_len       check (rejection_reason is null or char_length(rejection_reason) <= 500),
  constraint teacher_subjects_size    check (cardinality(subjects)  <= 25),
  constraint teacher_classes_size     check (cardinality(classes)   <= 20),
  constraint teacher_curricula_size   check (cardinality(curricula) <= 10),
  constraint teacher_modes_valid      check (modes <@ array['home', 'online']::text[]),
  -- Array items must look like option ids (blocks junk / markup in public data).
  constraint teacher_subjects_ids     check (array_to_string(subjects,  ',') ~ '^[a-z0-9,-]*$'),
  constraint teacher_classes_ids      check (array_to_string(classes,   ',') ~ '^[a-z0-9,-]*$'),
  constraint teacher_curricula_ids    check (array_to_string(curricula, ',') ~ '^[a-z0-9,-]*$'),
  -- An approved profile must be complete, so public pages never show blanks.
  constraint teacher_approved_complete check (
    verification_status <> 'approved' or (
      display_name is not null and bio is not null and experience_years is not null
      and area is not null
      and cardinality(subjects) > 0 and cardinality(classes) > 0
      and cardinality(curricula) > 0 and cardinality(modes) > 0
    )
  )
);

create index if not exists teacher_profiles_status_idx    on public.teacher_profiles (verification_status);
create index if not exists teacher_profiles_area_idx      on public.teacher_profiles (area) where verification_status = 'approved';
create index if not exists teacher_profiles_subjects_gin  on public.teacher_profiles using gin (subjects);
create index if not exists teacher_profiles_classes_gin   on public.teacher_profiles using gin (classes);
create index if not exists teacher_profiles_curricula_gin on public.teacher_profiles using gin (curricula);
create index if not exists teacher_profiles_modes_gin     on public.teacher_profiles using gin (modes);
create index if not exists teacher_profiles_reviewed_by_idx on public.teacher_profiles (reviewed_by);

drop trigger if exists teacher_profiles_set_updated_at on public.teacher_profiles;
create trigger teacher_profiles_set_updated_at
  before update on public.teacher_profiles
  for each row execute function public.set_updated_at();

-- Who may change what (API users only; SQL Editor / service_role are trusted):
--  * nobody via the API: id, slug, created_at
--  * only an admin: verification_status, rejection_reason, reviewed_by, reviewed_at
--  * a teacher editing an APPROVED profile sends it back to 'pending' for re-review
--  * when an admin changes the status, reviewer + time are stamped automatically
create or replace function public.protect_teacher_profile_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user = 'authenticated' then
    if new.id         is distinct from old.id
    or new.slug       is distinct from old.slug
    or new.created_at is distinct from old.created_at then
      raise exception 'These profile fields cannot be changed.' using errcode = '42501';
    end if;

    if public.is_admin() then
      if new.verification_status is distinct from old.verification_status then
        new.reviewed_by := (select auth.uid());
        new.reviewed_at := now();
      end if;
    else
      if new.verification_status is distinct from old.verification_status
      or new.rejection_reason    is distinct from old.rejection_reason
      or new.reviewed_by         is distinct from old.reviewed_by
      or new.reviewed_at         is distinct from old.reviewed_at then
        raise exception 'Only an administrator can change review status.' using errcode = '42501';
      end if;

      if old.verification_status = 'approved' and (
           new.display_name     is distinct from old.display_name
        or new.bio              is distinct from old.bio
        or new.experience_years is distinct from old.experience_years
        or new.subjects         is distinct from old.subjects
        or new.classes          is distinct from old.classes
        or new.curricula        is distinct from old.curricula
        or new.modes            is distinct from old.modes
        or new.area             is distinct from old.area
      ) then
        new.verification_status := 'pending';
      end if;
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.protect_teacher_profile_columns() from public, anon, authenticated;

drop trigger if exists teacher_profiles_protect_columns on public.teacher_profiles;
create trigger teacher_profiles_protect_columns
  before update on public.teacher_profiles
  for each row execute function public.protect_teacher_profile_columns();

-- ---------------------------------------------------------------------------
-- parent_profiles  (private; never exposed publicly)
-- ---------------------------------------------------------------------------
create table if not exists public.parent_profiles (
  id          uuid primary key references public.profiles (id) on delete cascade,
  area        text,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  constraint parent_area_format check (area is null or area ~ '^[a-z0-9-]{1,60}$')
);

create index if not exists parent_profiles_area_idx on public.parent_profiles (area);

drop trigger if exists parent_profiles_set_updated_at on public.parent_profiles;
create trigger parent_profiles_set_updated_at
  before update on public.parent_profiles
  for each row execute function public.set_updated_at();

-- >>>>>>>>>> migrations/20261016000300_rls_policies.sql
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

-- >>>>>>>>>> migrations/20261016000400_public_tutor_view.sql
-- =============================================================================
-- 4/5  Public, safe tutor listing
-- Safe to re-run (idempotent).
--
-- This view is how logged-out visitors read tutors. It exposes ONLY approved
-- teachers and ONLY these columns. It deliberately has no id, email, phone,
-- review notes or reviewer.
--
-- It runs with the view owner's rights (the default), so it can read the
-- locked-down table. Supabase's linter may flag "security definer view"; that
-- is intentional here because the column list and WHERE clause are the
-- security boundary.
-- =============================================================================

create or replace view public.public_tutor_profiles as
select
  tp.slug,
  tp.display_name,
  tp.bio,
  tp.experience_years,
  tp.subjects,
  tp.classes,
  tp.curricula,
  tp.modes,
  tp.area
from public.teacher_profiles tp
where tp.verification_status = 'approved';

revoke all on public.public_tutor_profiles from public, anon, authenticated;
grant select on public.public_tutor_profiles to anon, authenticated;

-- >>>>>>>>>> migrations/20261016000500_signup_trigger.sql
-- =============================================================================
-- 5/5  Create profile rows automatically when someone signs up
-- Safe to re-run (idempotent).
--
-- SECURITY NOTE: the signup form sends `role` in user metadata, and a malicious
-- client can send anything there. This trigger therefore accepts ONLY
-- 'teacher'; everything else (including 'admin') becomes 'parent'.
-- Admins are created manually (see supabase/manual-admin-tasks.sql).
-- Bad optional values are dropped (set to null) instead of failing the signup.
-- =============================================================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  meta    jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_role  public.user_role :=
            case when meta ->> 'role' = 'teacher'
                 then 'teacher'::public.user_role
                 else 'parent'::public.user_role end;
  v_name  text := nullif(left(btrim(coalesce(meta ->> 'full_name', '')), 100), '');
  v_phone text := nullif(btrim(coalesce(meta ->> 'phone', '')), '');
  v_area  text := nullif(btrim(coalesce(meta ->> 'area', '')), '');
begin
  if v_name  is not null and char_length(v_name) < 2          then v_name  := null; end if;
  if v_phone is not null and v_phone !~ '^\+?[0-9]{10,15}$'   then v_phone := null; end if;
  if v_area  is not null and v_area  !~ '^[a-z0-9-]{1,60}$'   then v_area  := null; end if;

  insert into public.profiles (id, role, full_name, email, phone, terms_accepted_at)
  values (
    new.id, v_role, v_name, new.email, v_phone,
    case when meta ->> 'terms_accepted' = 'true' then now() end
  );

  if v_role = 'teacher' then
    insert into public.teacher_profiles (id, slug, display_name, area)
    values (
      new.id,
      'tutor-' || substr(replace(new.id::text, '-', ''), 1, 16),
      left(v_name, 60),
      v_area
    );
  else
    insert into public.parent_profiles (id, area) values (new.id, v_area);
  end if;

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Keep profiles.email in sync when a user changes their email.
create or replace function public.handle_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles set email = new.email where id = new.id;
  return new;
end;
$$;

revoke all on function public.handle_user_email_change() from public, anon, authenticated;

drop trigger if exists on_auth_user_email_changed on auth.users;
create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row
  when (old.email is distinct from new.email)
  execute function public.handle_user_email_change();
