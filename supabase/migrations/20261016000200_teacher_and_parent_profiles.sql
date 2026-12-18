-- =============================================================================
-- 2/5  teacher_profiles + parent_profiles
-- Safe to re-run (idempotent).
-- =============================================================================

-- SAFETY STOP (added during the pre-launch review): Phase 3 and later replaced the objects in
-- this file with newer versions. Running it again would break or weaken them, so it refuses.
do $guard$
begin
  if to_regclass('public.teacher_qualifications') is not null then
    raise exception 'STOP: Phase 3 or later is already installed, so this Phase 2 file must not be run again. Nothing was changed.';
  end if;
end $guard$;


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
