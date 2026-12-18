-- =============================================================================
-- PHASE 3, file 2/3: teacher onboarding schema, review workflow, security
-- Run AFTER file 1, in a NEW query. Safe to re-run (idempotent).
--
-- Review statuses: draft, submitted, under_review, approved, rejected,
-- resubmission_required. ('pending' from Phase 2 still exists in the enum because
-- Postgres cannot remove enum values; rows are migrated and a constraint forbids it.)
-- =============================================================================

-- SAFETY STOP (added during the pre-launch review): this older file redefines objects that
-- Phase 5 later replaced with stricter versions (for example: suspended tutors are hidden).
-- Running it again after Phase 5 would silently bring the weaker versions back, so it refuses.
do $guard$
begin
  if to_regclass('public.admin_audit_log') is not null then
    raise exception 'STOP: Phase 5 is already installed. Re-running this older file would undo Phase 5 security. Nothing was changed. If you really must re-run it, run 20261216000100_phase5_admin.sql again straight after.';
  end if;
end $guard$;


-- ---------------------------------------------------------------- 1. legacy data
update public.teacher_profiles set verification_status = 'submitted' where verification_status = 'pending';

alter table public.teacher_profiles drop constraint if exists teacher_status_not_legacy;
alter table public.teacher_profiles
  add constraint teacher_status_not_legacy check (verification_status <> 'pending');

-- ---------------------------------------------------------------- 2. new columns
alter table public.teacher_profiles
  add column if not exists city                   text not null default 'Lahore',
  add column if not exists gender                 text,
  add column if not exists avatar_path            text,
  add column if not exists highest_qualification  text,
  add column if not exists teaching_areas         text[] not null default '{}',
  add column if not exists teaching_approach      text,
  add column if not exists experience_description text,
  add column if not exists available_days         text[] not null default '{}',
  add column if not exists available_times        text[] not null default '{}',
  add column if not exists fee_amount             integer,
  add column if not exists fee_basis              text,
  add column if not exists show_fee               boolean not null default false,
  add column if not exists max_travel_km          smallint,
  add column if not exists submitted_at           timestamptz;

alter table public.teacher_profiles drop constraint if exists teacher_city_len;
alter table public.teacher_profiles add constraint teacher_city_len check (char_length(city) between 2 and 60);

alter table public.teacher_profiles drop constraint if exists teacher_gender_valid;
alter table public.teacher_profiles add constraint teacher_gender_valid
  check (gender is null or gender in ('female', 'male', 'prefer_not_to_say'));

alter table public.teacher_profiles drop constraint if exists teacher_avatar_path_valid;
alter table public.teacher_profiles add constraint teacher_avatar_path_valid
  check (avatar_path is null or (
    avatar_path like id::text || '/%'
    and avatar_path ~ '^[0-9a-f-]{36}/[a-z0-9-]{8,64}\.(jpg|png|webp)$'
  ));

alter table public.teacher_profiles drop constraint if exists teacher_highest_qualification_valid;
alter table public.teacher_profiles add constraint teacher_highest_qualification_valid
  check (highest_qualification is null or highest_qualification in
    ('matric', 'intermediate', 'bachelors', 'masters', 'mphil', 'phd', 'diploma', 'other'));

alter table public.teacher_profiles drop constraint if exists teacher_teaching_areas_valid;
alter table public.teacher_profiles add constraint teacher_teaching_areas_valid
  check (cardinality(teaching_areas) <= 20 and array_to_string(teaching_areas, ',') ~ '^[a-z0-9,-]*$');

alter table public.teacher_profiles drop constraint if exists teacher_approach_len;
alter table public.teacher_profiles add constraint teacher_approach_len
  check (teaching_approach is null or char_length(teaching_approach) <= 800);

alter table public.teacher_profiles drop constraint if exists teacher_experience_desc_len;
alter table public.teacher_profiles add constraint teacher_experience_desc_len
  check (experience_description is null or char_length(experience_description) <= 1000);

alter table public.teacher_profiles drop constraint if exists teacher_days_valid;
alter table public.teacher_profiles add constraint teacher_days_valid
  check (available_days <@ array['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']::text[]);

alter table public.teacher_profiles drop constraint if exists teacher_times_valid;
alter table public.teacher_profiles add constraint teacher_times_valid
  check (available_times <@ array['morning', 'afternoon', 'evening']::text[]);

alter table public.teacher_profiles drop constraint if exists teacher_fee_range;
alter table public.teacher_profiles add constraint teacher_fee_range
  check (fee_amount is null or fee_amount between 100 and 500000);

alter table public.teacher_profiles drop constraint if exists teacher_fee_basis_valid;
alter table public.teacher_profiles add constraint teacher_fee_basis_valid
  check (fee_basis is null or fee_basis in ('per_hour', 'per_class', 'per_month'));

alter table public.teacher_profiles drop constraint if exists teacher_fee_pair;
alter table public.teacher_profiles add constraint teacher_fee_pair
  check ((fee_amount is null) = (fee_basis is null));

alter table public.teacher_profiles drop constraint if exists teacher_travel_range;
alter table public.teacher_profiles add constraint teacher_travel_range
  check (max_travel_km is null or max_travel_km between 1 and 50);

-- ---------------------------------------------------------------- 3. new tables
create table if not exists public.teacher_qualifications (
  id               uuid primary key default gen_random_uuid(),
  teacher_id       uuid not null references public.teacher_profiles (id) on delete cascade,
  level            text not null,
  title            text not null,
  institution      text not null,
  field_of_study   text,
  graduation_year  smallint,
  created_at       timestamptz not null default now(),
  constraint qualification_level_valid check (level in
    ('matric', 'intermediate', 'bachelors', 'masters', 'mphil', 'phd', 'diploma', 'certificate', 'other')),
  constraint qualification_title_len       check (char_length(title) between 2 and 120),
  constraint qualification_institution_len check (char_length(institution) between 2 and 120),
  constraint qualification_field_len       check (field_of_study is null or char_length(field_of_study) <= 120),
  constraint qualification_year_range      check (graduation_year is null or graduation_year between 1960 and 2100)
);
create index if not exists teacher_qualifications_teacher_idx on public.teacher_qualifications (teacher_id);

-- Private verification documents. The FILES live in the private Storage bucket
-- `teacher-verification-documents`; this table only records what was uploaded.
create table if not exists public.teacher_documents (
  id             uuid primary key default gen_random_uuid(),
  teacher_id     uuid not null references public.teacher_profiles (id) on delete cascade,
  doc_type       text not null,
  storage_path   text not null unique,
  original_name  text not null,
  mime_type      text not null,
  size_bytes     integer not null,
  created_at     timestamptz not null default now(),
  constraint document_type_valid check (doc_type in
    ('cnic_front', 'cnic_back', 'degree', 'teaching_certificate', 'experience_letter')),
  constraint document_name_len  check (char_length(original_name) between 1 and 150),
  constraint document_mime_valid check (mime_type in ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')),
  constraint document_size_range check (size_bytes > 0 and size_bytes <= 5242880),
  constraint document_path_owner check (storage_path like teacher_id::text || '/' || doc_type || '/%'),
  constraint document_path_shape check (
    storage_path ~ '^[0-9a-f-]{36}/(cnic_front|cnic_back|degree|teaching_certificate|experience_letter)/[a-z0-9-]{8,64}\.(jpg|png|webp|pdf)$'
  )
);
create index if not exists teacher_documents_teacher_idx on public.teacher_documents (teacher_id);
-- Only one CNIC front and one CNIC back per teacher.
create unique index if not exists teacher_documents_single_cnic
  on public.teacher_documents (teacher_id, doc_type) where doc_type in ('cnic_front', 'cnic_back');

-- Audit trail of every review decision. Written ONLY by the functions below.
create table if not exists public.teacher_review_events (
  id           bigint generated always as identity primary key,
  teacher_id   uuid not null references public.teacher_profiles (id) on delete cascade,
  from_status  public.verification_status,
  to_status    public.verification_status not null,
  actor_id     uuid references public.profiles (id) on delete set null,
  note         text,
  created_at   timestamptz not null default now(),
  constraint review_event_note_len check (note is null or char_length(note) <= 500)
);
create index if not exists teacher_review_events_teacher_idx on public.teacher_review_events (teacher_id, created_at desc);
create index if not exists teacher_review_events_actor_idx   on public.teacher_review_events (actor_id);

-- ---------------------------------------------------------------- 4. helpers
create or replace function public.is_teacher()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles where id = (select auth.uid()) and role = 'teacher'
  );
$$;

-- True while the caller's application can still be edited (documents, qualifications).
create or replace function public.teacher_can_edit_submission()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.teacher_profiles
    where id = (select auth.uid())
      and verification_status in ('draft', 'rejected', 'resubmission_required')
  );
$$;

-- Row counters used by the insert limits below. They must be SECURITY DEFINER functions:
-- counting the same table inside its own policy makes Postgres fail with
-- "infinite recursion detected in policy" (error 42P17).
create or replace function public.my_qualification_count()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer from public.teacher_qualifications where teacher_id = (select auth.uid());
$$;

create or replace function public.my_document_count()
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer from public.teacher_documents where teacher_id = (select auth.uid());
$$;

revoke all on function public.my_qualification_count() from public, anon;
revoke all on function public.my_document_count() from public, anon;
grant execute on function public.my_qualification_count() to authenticated;
grant execute on function public.my_document_count() to authenticated;

revoke all on function public.is_teacher() from public, anon;
revoke all on function public.teacher_can_edit_submission() from public, anon;
grant execute on function public.is_teacher() to authenticated;
grant execute on function public.teacher_can_edit_submission() to authenticated;

-- ---------------------------------------------------------------- 5. guard trigger
-- Replaces the Phase 2 version. For API users (role `authenticated`, admins included):
--  * id, slug, created_at never change
--  * review fields never change directly (use the functions in section 8)
--  * no edits while the application is submitted / under review
--  * editing PUBLIC fields of an approved profile sends it back to review
-- SQL Editor (postgres), service_role and the SECURITY DEFINER functions are not affected.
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

    if new.verification_status is distinct from old.verification_status
    or new.rejection_reason    is distinct from old.rejection_reason
    or new.reviewed_by         is distinct from old.reviewed_by
    or new.reviewed_at         is distinct from old.reviewed_at
    or new.submitted_at        is distinct from old.submitted_at then
      raise exception 'Review fields are managed by the review process.' using errcode = '42501';
    end if;

    if old.verification_status in ('submitted', 'under_review') then
      raise exception 'Your profile is being reviewed and cannot be edited right now.' using errcode = '42501';
    end if;

    if old.verification_status = 'approved' and (
         new.display_name           is distinct from old.display_name
      or new.bio                    is distinct from old.bio
      or new.experience_years       is distinct from old.experience_years
      or new.subjects               is distinct from old.subjects
      or new.classes                is distinct from old.classes
      or new.curricula              is distinct from old.curricula
      or new.modes                  is distinct from old.modes
      or new.area                   is distinct from old.area
      or new.teaching_areas         is distinct from old.teaching_areas
      or new.avatar_path            is distinct from old.avatar_path
      or new.highest_qualification  is distinct from old.highest_qualification
      or new.teaching_approach      is distinct from old.teaching_approach
      or new.experience_description is distinct from old.experience_description
    ) then
      new.verification_status := 'resubmission_required';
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

-- ---------------------------------------------------------------- 6. privileges + RLS
alter table public.teacher_qualifications enable row level security;
alter table public.teacher_documents      enable row level security;
alter table public.teacher_review_events  enable row level security;

revoke all on public.teacher_qualifications from anon, authenticated;
revoke all on public.teacher_documents      from anon, authenticated;
revoke all on public.teacher_review_events  from anon, authenticated;

-- teacher_profiles: teachers may write ONLY these columns. Review columns are not listed,
-- so even a direct API call cannot touch them (permission denied).
revoke update on public.teacher_profiles from authenticated;
grant update (
  display_name, bio, experience_years, subjects, classes, curricula, modes, area,
  city, gender, avatar_path, highest_qualification, teaching_areas, teaching_approach,
  experience_description, available_days, available_times, fee_amount, fee_basis,
  show_fee, max_travel_km
) on public.teacher_profiles to authenticated;

-- Admins no longer edit teacher rows directly; they use admin_review_teacher().
drop policy if exists teacher_update_admin on public.teacher_profiles;

grant select, insert, delete on public.teacher_qualifications to authenticated;
grant select, insert, delete on public.teacher_documents      to authenticated;
grant select                 on public.teacher_review_events  to authenticated;

-- qualifications
drop policy if exists qualifications_select_own   on public.teacher_qualifications;
drop policy if exists qualifications_select_admin on public.teacher_qualifications;
drop policy if exists qualifications_insert_own   on public.teacher_qualifications;
drop policy if exists qualifications_delete_own   on public.teacher_qualifications;

create policy qualifications_select_own on public.teacher_qualifications
  for select to authenticated using (teacher_id = (select auth.uid()));
create policy qualifications_select_admin on public.teacher_qualifications
  for select to authenticated using (public.is_admin());
create policy qualifications_insert_own on public.teacher_qualifications
  for insert to authenticated
  with check (
    teacher_id = (select auth.uid())
    and public.teacher_can_edit_submission()
    and public.my_qualification_count() < 10
  );
create policy qualifications_delete_own on public.teacher_qualifications
  for delete to authenticated
  using (teacher_id = (select auth.uid()) and public.teacher_can_edit_submission());

-- documents (rows only; file access is controlled by the Storage policies in file 3)
drop policy if exists documents_select_own   on public.teacher_documents;
drop policy if exists documents_select_admin on public.teacher_documents;
drop policy if exists documents_insert_own   on public.teacher_documents;
drop policy if exists documents_delete_own   on public.teacher_documents;

create policy documents_select_own on public.teacher_documents
  for select to authenticated using (teacher_id = (select auth.uid()));
create policy documents_select_admin on public.teacher_documents
  for select to authenticated using (public.is_admin());
create policy documents_insert_own on public.teacher_documents
  for insert to authenticated
  with check (
    teacher_id = (select auth.uid())
    and public.teacher_can_edit_submission()
    and public.my_document_count() < 15
  );
create policy documents_delete_own on public.teacher_documents
  for delete to authenticated
  using (teacher_id = (select auth.uid()) and public.teacher_can_edit_submission());

-- review events (read only)
drop policy if exists review_events_select_own   on public.teacher_review_events;
drop policy if exists review_events_select_admin on public.teacher_review_events;

create policy review_events_select_own on public.teacher_review_events
  for select to authenticated using (teacher_id = (select auth.uid()));
create policy review_events_select_admin on public.teacher_review_events
  for select to authenticated using (public.is_admin());

-- ---------------------------------------------------------------- 7. public listing view
-- Approved tutors only, safe columns only. Fee shows only if the teacher chose to show it.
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
  tp.area,
  tp.avatar_path,
  tp.highest_qualification,
  tp.teaching_areas,
  tp.teaching_approach,
  tp.experience_description,
  case when tp.show_fee then tp.fee_amount end as fee_amount,
  case when tp.show_fee then tp.fee_basis  end as fee_basis,
  (
    select coalesce(
      jsonb_agg(
        jsonb_build_object(
          'level', q.level,
          'title', q.title,
          'institution', q.institution,
          'field', q.field_of_study,
          'year', q.graduation_year
        )
        order by q.graduation_year desc nulls last, q.created_at
      ),
      '[]'::jsonb
    )
    from public.teacher_qualifications q
    where q.teacher_id = tp.id
  ) as qualifications
from public.teacher_profiles tp
where tp.verification_status = 'approved';

revoke all on public.public_tutor_profiles from public, anon, authenticated;
grant select on public.public_tutor_profiles to anon, authenticated;

-- ---------------------------------------------------------------- 8. review workflow
-- What a teacher must have before submitting. Single source of truth for the database;
-- the app shows the same list (src/lib/teacher/rules.ts) so people see it before pressing submit.
create or replace function public.teacher_submission_problems(p_teacher uuid)
returns text[]
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  tp public.teacher_profiles;
  pr public.profiles;
  problems text[] := '{}';
begin
  select * into tp from public.teacher_profiles where id = p_teacher;
  select * into pr from public.profiles where id = p_teacher;
  if tp.id is null then
    return array['Teacher profile not found.'];
  end if;

  if pr.full_name is null then problems := array_append(problems, 'Add your full name.'); end if;
  if pr.phone is null then problems := array_append(problems, 'Add your mobile number.'); end if;
  if tp.display_name is null then problems := array_append(problems, 'Add the name to show on your public profile.'); end if;
  if tp.avatar_path is null then problems := array_append(problems, 'Upload a profile photo.'); end if;
  if tp.area is null then problems := array_append(problems, 'Choose your main area in Lahore.'); end if;
  if char_length(btrim(coalesce(tp.bio, ''))) < 50 then
    problems := array_append(problems, 'Write a short introduction (at least 50 characters).');
  end if;

  if tp.highest_qualification is null then problems := array_append(problems, 'Choose your highest qualification.'); end if;
  if not exists (select 1 from public.teacher_qualifications where teacher_id = p_teacher) then
    problems := array_append(problems, 'Add at least one qualification.');
  end if;

  if tp.experience_years is null then problems := array_append(problems, 'Enter your total teaching experience.'); end if;
  if cardinality(tp.subjects) = 0 then problems := array_append(problems, 'Choose at least one subject.'); end if;
  if cardinality(tp.classes) = 0 then problems := array_append(problems, 'Choose at least one class.'); end if;
  if cardinality(tp.curricula) = 0 then problems := array_append(problems, 'Choose at least one curriculum or board.'); end if;

  if cardinality(tp.modes) = 0 then
    problems := array_append(problems, 'Choose home tuition, online tuition or both.');
  elsif 'home' = any (tp.modes) and cardinality(tp.teaching_areas) = 0 then
    problems := array_append(problems, 'Choose at least one area where you can teach at home.');
  end if;
  if cardinality(tp.available_days) = 0 then problems := array_append(problems, 'Choose at least one day you are available.'); end if;
  if cardinality(tp.available_times) = 0 then problems := array_append(problems, 'Choose at least one time of day.'); end if;
  if tp.fee_amount is null or tp.fee_basis is null then
    problems := array_append(problems, 'Enter your expected fee and how it is charged.');
  end if;

  if not exists (select 1 from public.teacher_documents where teacher_id = p_teacher and doc_type = 'cnic_front') then
    problems := array_append(problems, 'Upload the front of your CNIC.');
  end if;
  if not exists (select 1 from public.teacher_documents where teacher_id = p_teacher and doc_type = 'cnic_back') then
    problems := array_append(problems, 'Upload the back of your CNIC.');
  end if;
  if not exists (select 1 from public.teacher_documents where teacher_id = p_teacher and doc_type = 'degree') then
    problems := array_append(problems, 'Upload at least one degree or education certificate.');
  end if;

  return problems;
end;
$$;

revoke all on function public.teacher_submission_problems(uuid) from public, anon, authenticated;

-- Teacher presses "Submit for review".
create or replace function public.submit_teacher_profile()
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  cur public.verification_status;
  problems text[];
begin
  if uid is null then
    raise exception 'Please log in again.' using errcode = '42501';
  end if;

  select verification_status into cur from public.teacher_profiles where id = uid for update;
  if cur is null then
    raise exception 'Teacher profile not found.';
  end if;
  if cur not in ('draft', 'rejected', 'resubmission_required') then
    raise exception 'This profile cannot be submitted right now.';
  end if;

  problems := public.teacher_submission_problems(uid);
  if cardinality(problems) > 0 then
    raise exception 'Profile incomplete: %', array_to_string(problems, ' ');
  end if;

  update public.teacher_profiles
  set verification_status = 'submitted', submitted_at = now(), rejection_reason = null
  where id = uid;

  insert into public.teacher_review_events (teacher_id, from_status, to_status, actor_id)
  values (uid, cur, 'submitted', uid);
end;
$$;

-- Admin decision. Actions: start_review | approve | reject | request_resubmission.
create or replace function public.admin_review_teacher(p_teacher uuid, p_action text, p_note text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  cur public.verification_status;
  nxt public.verification_status;
  note text := nullif(btrim(coalesce(p_note, '')), '');
begin
  if uid is null or not public.is_admin() then
    raise exception 'Administrator access required.' using errcode = '42501';
  end if;
  if p_teacher = uid then
    raise exception 'You cannot review your own application.';
  end if;
  if note is not null and char_length(note) > 500 then
    raise exception 'Please keep the note under 500 characters.';
  end if;

  select verification_status into cur from public.teacher_profiles where id = p_teacher for update;
  if cur is null then
    raise exception 'Teacher profile not found.';
  end if;

  if p_action = 'start_review' then
    if cur <> 'submitted' then raise exception 'Only a submitted application can be moved to review.'; end if;
    nxt := 'under_review';
  elsif p_action = 'approve' then
    if cur not in ('submitted', 'under_review') then raise exception 'Only a submitted application can be approved.'; end if;
    nxt := 'approved';
  elsif p_action = 'reject' then
    if cur not in ('submitted', 'under_review', 'approved') then raise exception 'This application cannot be rejected now.'; end if;
    if note is null or char_length(note) < 10 then raise exception 'Please give a reason of at least 10 characters.'; end if;
    nxt := 'rejected';
  elsif p_action = 'request_resubmission' then
    if cur not in ('submitted', 'under_review', 'approved') then raise exception 'Changes cannot be requested now.'; end if;
    if note is null or char_length(note) < 10 then raise exception 'Please say what to fix (at least 10 characters).'; end if;
    nxt := 'resubmission_required';
  else
    raise exception 'Unknown action.';
  end if;

  update public.teacher_profiles
  set verification_status = nxt,
      reviewed_by = uid,
      reviewed_at = now(),
      rejection_reason = case when nxt in ('rejected', 'resubmission_required') then note else null end
  where id = p_teacher;

  insert into public.teacher_review_events (teacher_id, from_status, to_status, actor_id, note)
  values (p_teacher, cur, nxt, uid, note);
end;
$$;

revoke all on function public.submit_teacher_profile() from public, anon;
revoke all on function public.admin_review_teacher(uuid, text, text) from public, anon;
grant execute on function public.submit_teacher_profile() to authenticated;
grant execute on function public.admin_review_teacher(uuid, text, text) to authenticated;
