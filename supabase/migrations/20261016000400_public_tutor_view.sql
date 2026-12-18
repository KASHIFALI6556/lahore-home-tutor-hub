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

-- SAFETY STOP (added during the pre-launch review): Phase 3 and later replaced the objects in
-- this file with newer versions. Running it again would break or weaken them, so it refuses.
do $guard$
begin
  if to_regclass('public.teacher_qualifications') is not null then
    raise exception 'STOP: Phase 3 or later is already installed, so this Phase 2 file must not be run again. Nothing was changed.';
  end if;
end $guard$;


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
