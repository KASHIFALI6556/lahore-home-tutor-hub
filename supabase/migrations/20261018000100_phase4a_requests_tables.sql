-- =============================================================================
-- PHASE 4, file 1/3: tuition requests, responses, notifications (tables + security)
-- Safe to re-run (idempotent). Run in a NEW query, then run files 2 and 3.
--
-- Design rules (learned the hard way in Phase 3):
--  * Parents and teachers get NO direct write access to these tables.
--    Every change goes through a SECURITY DEFINER function (file 2) that checks who
--    is calling and what state the request is in.
--  * Row policies never query the table they protect (that causes error 42P17).
--  * Private contact data lives in its own table, apart from the data used for matching.
-- =============================================================================

-- ---------------------------------------------------------------- helpers
create or replace function public.is_parent()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles where id = (select auth.uid()) and role = 'parent'
  );
$$;

revoke all on function public.is_parent() from public, anon;
grant execute on function public.is_parent() to authenticated;

-- Best-effort check used to keep phone numbers, emails and links out of free-text fields.
-- (src/lib/requests/rules.ts has the same rule.)
create or replace function public.looks_like_contact_info(p text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(
    p ~* '(@|https?:|www\.|wa\.me|t\.me)'
    or p ~ '(\+?92|0)[ -]?[0-9]{2,3}[ -]?[0-9]{7,8}',
    false
  );
$$;


-- ---------------------------------------------------------------- tuition_requests
-- Data used for MATCHING only. No student name, address or phone number is stored here.
create table if not exists public.tuition_requests (
  id                      uuid primary key default gen_random_uuid(),
  reference               text not null unique default (
                            'LHT-' || to_char(now() at time zone 'utc', 'YYMM') || '-' ||
                            upper(substr(md5(random()::text || clock_timestamp()::text), 1, 6))
                          ),
  parent_id               uuid not null references public.profiles (id) on delete cascade,
  idempotency_key         uuid,
  class_or_grade          text not null,
  curriculum              text not null,
  subjects                text[] not null,
  learning_goals          text,
  preferred_mode          text not null,
  preferred_areas         text[] not null default '{}',
  preferred_days          text[] not null,
  preferred_time_slots    text[] not null,
  budget_min              integer,
  budget_max              integer not null,
  budget_basis            text not null,
  preferred_tutor_gender  text,
  additional_requirements text,
  status                  text not null default 'submitted',
  selected_teacher_id     uuid references public.teacher_profiles (id) on delete set null,
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now(),

  constraint request_class_format      check (class_or_grade ~ '^[a-z0-9-]{1,30}$'),
  constraint request_curriculum_format check (curriculum ~ '^[a-z0-9-]{1,30}$'),
  constraint request_subjects_valid    check (cardinality(subjects) between 1 and 8 and array_to_string(subjects, ',') ~ '^[a-z0-9,-]+$'),
  constraint request_goals_len         check (learning_goals is null or char_length(learning_goals) <= 500),
  constraint request_extra_len         check (additional_requirements is null or char_length(additional_requirements) <= 500),
  constraint request_mode_valid        check (preferred_mode in ('home', 'online', 'either')),
  constraint request_areas_valid       check (
    cardinality(preferred_areas) <= 5
    and array_to_string(preferred_areas, ',') ~ '^[a-z0-9,-]*$'
    and (preferred_mode = 'online' or cardinality(preferred_areas) >= 1)
  ),
  constraint request_days_valid        check (cardinality(preferred_days) >= 1 and preferred_days <@ array['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun']::text[]),
  constraint request_times_valid       check (cardinality(preferred_time_slots) >= 1 and preferred_time_slots <@ array['morning', 'afternoon', 'evening']::text[]),
  constraint request_budget_range      check (budget_max between 100 and 500000 and (budget_min is null or budget_min between 100 and budget_max)),
  constraint request_basis_valid       check (budget_basis in ('per_hour', 'per_class', 'per_month')),
  constraint request_gender_valid      check (preferred_tutor_gender is null or preferred_tutor_gender in ('female', 'male')),
  constraint request_status_valid      check (status in ('submitted', 'responses_received', 'tutor_selected', 'confirmed', 'completed', 'cancelled')),
  constraint request_idempotency_unique unique (parent_id, idempotency_key)
);

create index if not exists tuition_requests_parent_idx   on public.tuition_requests (parent_id, created_at desc);
create index if not exists tuition_requests_status_idx   on public.tuition_requests (status);
create index if not exists tuition_requests_selected_idx on public.tuition_requests (selected_teacher_id);
create index if not exists tuition_requests_subjects_gin on public.tuition_requests using gin (subjects);

drop trigger if exists tuition_requests_set_updated_at on public.tuition_requests;
create trigger tuition_requests_set_updated_at
  before update on public.tuition_requests
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------- tuition_request_private
-- Student name, school, parent contact and address. Never shown to tutors browsing requests.
-- A tutor sees it only after the parent chose them AND they both confirmed (see get_confirmed_contact).
create table if not exists public.tuition_request_private (
  request_id          uuid primary key references public.tuition_requests (id) on delete cascade,
  parent_id           uuid not null references public.profiles (id) on delete cascade,
  student_display_name text not null,
  school_name         text,
  parent_name         text not null,
  contact_phone       text not null,
  contact_method      text not null,
  address             text,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),
  constraint private_student_len check (char_length(student_display_name) between 1 and 40),
  constraint private_school_len  check (school_name is null or char_length(school_name) <= 100),
  constraint private_parent_len  check (char_length(parent_name) between 2 and 100),
  constraint private_phone_fmt   check (contact_phone ~ '^\+?[0-9]{10,15}$'),
  constraint private_method_valid check (contact_method in ('phone', 'whatsapp', 'email')),
  constraint private_address_len check (address is null or char_length(address) <= 300)
);
create index if not exists tuition_request_private_parent_idx on public.tuition_request_private (parent_id);

drop trigger if exists tuition_request_private_set_updated_at on public.tuition_request_private;
create trigger tuition_request_private_set_updated_at
  before update on public.tuition_request_private
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------- tuition_request_responses
-- One row per (request, tutor): the unique constraint is what stops duplicate responses.
create table if not exists public.tuition_request_responses (
  id            uuid primary key default gen_random_uuid(),
  request_id    uuid not null references public.tuition_requests (id) on delete cascade,
  teacher_id    uuid not null references public.teacher_profiles (id) on delete cascade,
  initiated_by  text not null,
  status        text not null,
  message       text,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint response_initiator_valid check (initiated_by in ('teacher', 'parent')),
  constraint response_status_valid    check (status in ('invited', 'interested', 'declined', 'withdrawn', 'selected', 'not_selected')),
  constraint response_message_len     check (message is null or char_length(message) <= 300),
  constraint response_unique          unique (request_id, teacher_id)
);
create index if not exists tuition_request_responses_teacher_idx on public.tuition_request_responses (teacher_id, status);

drop trigger if exists tuition_request_responses_set_updated_at on public.tuition_request_responses;
create trigger tuition_request_responses_set_updated_at
  before update on public.tuition_request_responses
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------- notifications (in-app only)
create table if not exists public.notifications (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references public.profiles (id) on delete cascade,
  type        text not null,
  title       text not null,
  body        text,
  link        text,
  read_at     timestamptz,
  created_at  timestamptz not null default now(),
  constraint notification_type_fmt  check (type ~ '^[a-z_]{1,40}$'),
  constraint notification_title_len check (char_length(title) between 1 and 120),
  constraint notification_body_len  check (body is null or char_length(body) <= 400),
  constraint notification_link_fmt  check (link is null or link ~ '^/[A-Za-z0-9/_-]{0,150}$')
);
create index if not exists notifications_user_idx   on public.notifications (user_id, created_at desc);
create index if not exists notifications_unread_idx on public.notifications (user_id) where read_at is null;

-- Writes an in-app notification. Internal: only other functions call it.
-- (Defined after the notifications table: a SQL function is checked against its table when created.)
create or replace function public.notify_user(p_user uuid, p_type text, p_title text, p_body text, p_link text)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.notifications (user_id, type, title, body, link)
  values (p_user, p_type, p_title, p_body, p_link);
$$;

revoke all on function public.notify_user(uuid, text, text, text, text) from public, anon, authenticated;

-- ---------------------------------------------------------------- privileges + RLS
alter table public.tuition_requests          enable row level security;
alter table public.tuition_request_private   enable row level security;
alter table public.tuition_request_responses enable row level security;
alter table public.notifications             enable row level security;

revoke all on public.tuition_requests          from anon, authenticated;
revoke all on public.tuition_request_private   from anon, authenticated;
revoke all on public.tuition_request_responses from anon, authenticated;
revoke all on public.notifications             from anon, authenticated;

-- READ ONLY for logged-in users (policies below decide which rows). No insert/update/delete.
-- selected_teacher_id (the tutor's internal id) is deliberately NOT readable by users.
grant select (
  id, reference, parent_id, idempotency_key, class_or_grade, curriculum, subjects, learning_goals,
  preferred_mode, preferred_areas, preferred_days, preferred_time_slots, budget_min, budget_max,
  budget_basis, preferred_tutor_gender, additional_requirements, status, created_at, updated_at
) on public.tuition_requests to authenticated;
grant select on public.tuition_request_private   to authenticated;
grant select on public.tuition_request_responses to authenticated;
grant select on public.notifications             to authenticated;
grant update (read_at) on public.notifications   to authenticated;

drop policy if exists requests_select_own   on public.tuition_requests;
drop policy if exists requests_select_admin on public.tuition_requests;
create policy requests_select_own on public.tuition_requests
  for select to authenticated using (parent_id = (select auth.uid()));
create policy requests_select_admin on public.tuition_requests
  for select to authenticated using (public.is_admin());

drop policy if exists private_select_own   on public.tuition_request_private;
drop policy if exists private_select_admin on public.tuition_request_private;
create policy private_select_own on public.tuition_request_private
  for select to authenticated using (parent_id = (select auth.uid()));
create policy private_select_admin on public.tuition_request_private
  for select to authenticated using (public.is_admin());

-- Responses: ONLY admins can read the table directly. Parents and tutors use the
-- functions in file 2, which return only what each side is allowed to see.
drop policy if exists responses_select_admin on public.tuition_request_responses;
create policy responses_select_admin on public.tuition_request_responses
  for select to authenticated using (public.is_admin());

drop policy if exists notifications_select_own on public.notifications;
drop policy if exists notifications_update_own on public.notifications;
create policy notifications_select_own on public.notifications
  for select to authenticated using (user_id = (select auth.uid()));
create policy notifications_update_own on public.notifications
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));
