-- =============================================================================
-- PHASE 5: admin dashboard, account suspension, activity log, request history, reports
-- Run AFTER all Phase 2, 3 and 4 files. ONE file. Safe to re-run (idempotent).
--
-- What this adds
--  1. profiles.account_status (active | suspended) + who/when/why
--  2. A database guard: a suspended person cannot change anything (requests, responses,
--     profile, documents), whatever the browser sends
--  3. Suspended tutors disappear from public listings and matching; suspended parents'
--     open requests are hidden from tutors
--  4. admin_audit_log: append-only record of admin actions (nobody can edit it from the app)
--  5. tuition_request_events: who changed a request's status, and when (every change)
--  6. Admin-only functions for the dashboard, searches, reports and request decisions
--
-- Rules kept from earlier phases
--  * Nothing here grants a user any new direct write access to a table.
--  * Every admin function checks is_admin() itself. Hiding pages is NOT the security.
--  * There is still no way to become an admin from the website (see manual-admin-tasks.sql).
--  * Row policies never query the table they protect (that causes error 42P17).
-- =============================================================================

-- ============================================================ 1. account status
alter table public.profiles
  add column if not exists account_status    text not null default 'active',
  add column if not exists suspended_at      timestamptz,
  add column if not exists suspended_by      uuid references public.profiles (id) on delete set null,
  add column if not exists suspension_reason text;

alter table public.profiles drop constraint if exists profiles_account_status_valid;
alter table public.profiles add constraint profiles_account_status_valid
  check (account_status in ('active', 'suspended'));

alter table public.profiles drop constraint if exists profiles_suspension_reason_len;
alter table public.profiles add constraint profiles_suspension_reason_len
  check (suspension_reason is null or char_length(suspension_reason) <= 500);

alter table public.profiles drop constraint if exists profiles_suspension_consistent;
alter table public.profiles add constraint profiles_suspension_consistent
  check ((account_status = 'suspended') = (suspended_at is not null));

create index if not exists profiles_account_status_idx on public.profiles (account_status) where account_status <> 'active';
create index if not exists profiles_created_idx on public.profiles (created_at desc);
create index if not exists profiles_suspended_by_idx on public.profiles (suspended_by);

-- Same guard as Phase 2, plus the new columns. (Users also have no UPDATE grant on them.)
create or replace function public.protect_profile_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user = 'authenticated' then
    if new.id                is distinct from old.id
    or new.role              is distinct from old.role
    or new.email             is distinct from old.email
    or new.terms_accepted_at is distinct from old.terms_accepted_at
    or new.created_at        is distinct from old.created_at
    or new.account_status    is distinct from old.account_status
    or new.suspended_at      is distinct from old.suspended_at
    or new.suspended_by      is distinct from old.suspended_by
    or new.suspension_reason is distinct from old.suspension_reason then
      raise exception 'These profile fields cannot be changed.' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.protect_profile_columns() from public, anon, authenticated;

-- Internal helper (other SECURITY DEFINER functions only).
create or replace function public.account_is_active(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce((select p.account_status = 'active' from public.profiles p where p.id = p_user), false);
$$;

revoke all on function public.account_is_active(uuid) from public, anon, authenticated;

-- ============================================================ 2. suspended people cannot change data
-- Fires on every write. If the person making the change (auth.uid()) is suspended, it stops.
-- Admin actions, the signup trigger and the SQL Editor are unaffected (their caller is not suspended).
create or replace function public.block_suspended_actor()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is not null and exists (
    select 1 from public.profiles where id = uid and account_status = 'suspended'
  ) then
    raise exception 'Your account is suspended. Please contact us if you think this is a mistake.' using errcode = '42501';
  end if;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

revoke all on function public.block_suspended_actor() from public, anon, authenticated;

drop trigger if exists zz_block_suspended on public.profiles;
create trigger zz_block_suspended before update on public.profiles
  for each row execute function public.block_suspended_actor();

drop trigger if exists zz_block_suspended on public.parent_profiles;
create trigger zz_block_suspended before update on public.parent_profiles
  for each row execute function public.block_suspended_actor();

drop trigger if exists zz_block_suspended on public.teacher_profiles;
create trigger zz_block_suspended before update on public.teacher_profiles
  for each row execute function public.block_suspended_actor();

drop trigger if exists zz_block_suspended on public.teacher_qualifications;
create trigger zz_block_suspended before insert or delete on public.teacher_qualifications
  for each row execute function public.block_suspended_actor();

drop trigger if exists zz_block_suspended on public.teacher_documents;
create trigger zz_block_suspended before insert or delete on public.teacher_documents
  for each row execute function public.block_suspended_actor();

drop trigger if exists zz_block_suspended on public.tuition_requests;
create trigger zz_block_suspended before insert or update on public.tuition_requests
  for each row execute function public.block_suspended_actor();

drop trigger if exists zz_block_suspended on public.tuition_request_private;
create trigger zz_block_suspended before insert or update on public.tuition_request_private
  for each row execute function public.block_suspended_actor();

drop trigger if exists zz_block_suspended on public.tuition_request_responses;
create trigger zz_block_suspended before insert or update on public.tuition_request_responses
  for each row execute function public.block_suspended_actor();

-- ============================================================ 3. suspended tutors are not listed or matched
-- Public listing: approved AND active. Same columns, same order as Phase 3 (required by
-- `create or replace view`). The check is an inline subquery, so visitors need no extra rights.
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
where tp.verification_status = 'approved'
  and exists (select 1 from public.profiles p where p.id = tp.id and p.account_status = 'active');

revoke all on public.public_tutor_profiles from public, anon, authenticated;
grant select on public.public_tutor_profiles to anon, authenticated;

-- Matching (Phase 4) + two new conditions: the tutor AND the parent must be active.
-- This one change covers: matching tutors, invitations, "I'm interested", and opportunities.
create or replace function public.match_flags(r public.tuition_requests, t public.teacher_profiles)
returns jsonb
language sql
stable
set search_path = ''
as $$
  select jsonb_build_object(
    'eligible',
        (select count(*) from unnest(r.subjects) as s(x) where x = any (t.subjects)) > 0
        and r.class_or_grade = any (t.classes)
        and r.curriculum = any (t.curricula)
        and (r.preferred_mode = 'either' or r.preferred_mode = any (t.modes))
        and (r.preferred_tutor_gender is null or t.gender = r.preferred_tutor_gender)
        and public.account_is_active(t.id)
        and public.account_is_active(r.parent_id),
    'subjects_matched', (select count(*) from unnest(r.subjects) as s(x) where x = any (t.subjects)),
    'subjects_total', cardinality(r.subjects),
    'area', case
              when r.preferred_mode = 'online' or not ('home' = any (t.modes)) then null
              else r.preferred_areas && (case when t.area is null then t.teaching_areas else t.teaching_areas || t.area end)
            end,
    'budget', case
                when t.fee_amount is null or t.fee_basis is null or t.fee_basis <> r.budget_basis then null
                else t.fee_amount <= r.budget_max
              end,
    'days', r.preferred_days && t.available_days,
    'times', r.preferred_time_slots && t.available_times
  );
$$;

revoke all on function public.match_flags(public.tuition_requests, public.teacher_profiles) from public, anon, authenticated;

-- Parent's list of responses (Phase 4) + hide suspended tutors.
create or replace function public.get_request_responses(p_request uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  r public.tuition_requests;
begin
  select * into r from public.tuition_requests
  where id = p_request and (parent_id = (select auth.uid()) or public.is_admin());
  if r.id is null then
    raise exception 'Request not found.';
  end if;

  return coalesce((
    select jsonb_agg(
      jsonb_build_object(
        'slug', tp.slug,
        'display_name', tp.display_name,
        'avatar_path', tp.avatar_path,
        'experience_years', tp.experience_years,
        'highest_qualification', tp.highest_qualification,
        'fee_amount', case when tp.show_fee then tp.fee_amount end,
        'fee_basis', case when tp.show_fee then tp.fee_basis end,
        'status', resp.status,
        'initiated_by', resp.initiated_by,
        'message', resp.message,
        'updated_at', resp.updated_at,
        'flags', public.match_flags(r, tp)
      )
      order by resp.updated_at desc
    )
    from public.tuition_request_responses resp
    join public.teacher_profiles tp on tp.id = resp.teacher_id
    where resp.request_id = r.id
      and tp.verification_status = 'approved'
      and public.account_is_active(tp.id)
  ), '[]'::jsonb);
end;
$$;

-- Tutor opportunities (Phase 4) + a suspended tutor gets nothing.
create or replace function public.list_opportunities()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  t public.teacher_profiles;
begin
  select * into t from public.teacher_profiles
  where id = (select auth.uid()) and verification_status = 'approved';
  if t.id is null then
    raise exception 'Only approved tutors can view opportunities.' using errcode = '42501';
  end if;
  if not public.account_is_active(t.id) then
    raise exception 'Your account is suspended. Please contact us if you think this is a mistake.' using errcode = '42501';
  end if;

  return coalesce((
    select jsonb_agg(x.item order by x.created_at desc)
    from (
      select
        q.created_at,
        jsonb_build_object(
          'id', q.id,
          'reference', q.reference,
          'class', q.class_or_grade,
          'curriculum', q.curriculum,
          'subjects', q.subjects,
          'mode', q.preferred_mode,
          'areas', q.preferred_areas,
          'days', q.preferred_days,
          'times', q.preferred_time_slots,
          'budget_min', q.budget_min,
          'budget_max', q.budget_max,
          'budget_basis', q.budget_basis,
          'goals', q.learning_goals,
          'extra', q.additional_requirements,
          'created_at', q.created_at,
          'status', q.status,
          'my_status', resp.status,
          'initiated_by', resp.initiated_by,
          'selected_me', (q.selected_teacher_id = t.id),
          'flags', public.match_flags(q, t)
        ) as item
      from public.tuition_requests q
      left join public.tuition_request_responses resp
        on resp.request_id = q.id and resp.teacher_id = t.id
      where (q.status in ('submitted', 'responses_received')
             and coalesce((public.match_flags(q, t) ->> 'eligible')::boolean, false))
         or (resp.id is not null and q.status in ('submitted', 'responses_received', 'tutor_selected', 'confirmed'))
      limit 100
    ) x
  ), '[]'::jsonb);
end;
$$;

-- Contact details after confirmation (Phase 4) + a suspended person cannot read them.
create or replace function public.get_confirmed_contact(p_request uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  r public.tuition_requests;
  p public.tuition_request_private;
  t public.teacher_profiles;
begin
  if uid is null then
    raise exception 'Please log in again.' using errcode = '42501';
  end if;
  if not public.account_is_active(uid) then
    raise exception 'Your account is suspended. Please contact us if you think this is a mistake.' using errcode = '42501';
  end if;
  select * into r from public.tuition_requests where id = p_request;
  if r.id is null then
    raise exception 'Request not found.';
  end if;
  if r.status not in ('confirmed', 'completed') or r.selected_teacher_id is null then
    raise exception 'Contact details are shared only after the parent and the tutor both confirm.';
  end if;

  if uid = r.parent_id then
    select * into t from public.teacher_profiles where id = r.selected_teacher_id;
    return jsonb_build_object(
      'view', 'parent',
      'tutor_name', t.display_name,
      'tutor_phone', (select pr.phone from public.profiles pr where pr.id = r.selected_teacher_id)
    );
  elsif uid = r.selected_teacher_id then
    select * into t from public.teacher_profiles where id = uid and verification_status = 'approved';
    if t.id is null then
      raise exception 'Only approved tutors can view this.' using errcode = '42501';
    end if;
    select * into p from public.tuition_request_private where request_id = r.id;
    return jsonb_build_object(
      'view', 'tutor',
      'parent_name', p.parent_name,
      'phone', p.contact_phone,
      'contact_method', p.contact_method,
      'address', p.address,
      'student_name', p.student_display_name,
      'school', p.school_name
    );
  end if;
  raise exception 'You are not allowed to view this.' using errcode = '42501';
end;
$$;

revoke all on function public.get_request_responses(uuid) from public, anon;
revoke all on function public.list_opportunities() from public, anon;
revoke all on function public.get_confirmed_contact(uuid) from public, anon;
grant execute on function public.get_request_responses(uuid) to authenticated;
grant execute on function public.list_opportunities() to authenticated;
grant execute on function public.get_confirmed_contact(uuid) to authenticated;

-- ============================================================ 4. admin activity log (append only)
create table if not exists public.admin_audit_log (
  id            bigint generated always as identity primary key,
  actor_id      uuid references public.profiles (id) on delete set null,
  action        text not null,
  target_type   text not null,
  target_id     uuid,
  target_label  text,
  summary       text not null,
  details       jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now(),
  constraint audit_action_fmt      check (action ~ '^[a-z_]{3,60}$'),
  constraint audit_target_valid    check (target_type in ('teacher', 'user', 'request', 'message', 'system')),
  constraint audit_label_len       check (target_label is null or char_length(target_label) <= 120),
  constraint audit_summary_len     check (char_length(summary) between 1 and 300),
  constraint audit_details_object  check (jsonb_typeof(details) = 'object' and pg_column_size(details) <= 4000)
);
create index if not exists admin_audit_log_created_idx on public.admin_audit_log (created_at desc);
create index if not exists admin_audit_log_actor_idx   on public.admin_audit_log (actor_id);
create index if not exists admin_audit_log_target_idx  on public.admin_audit_log (target_id);
create index if not exists admin_audit_log_action_idx  on public.admin_audit_log (action);

-- Records cannot be edited. The ONLY update allowed is the automatic one that clears actor_id
-- when an admin account is deleted (foreign key ON DELETE SET NULL). Deleting rows is refused
-- for app users; the project owner can still clean up old rows in the SQL Editor.
create or replace function public.protect_audit_log()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' then
    if new.actor_id is null and old.actor_id is not null
       and (to_jsonb(new) - 'actor_id') = (to_jsonb(old) - 'actor_id') then
      return new;
    end if;
    raise exception 'Activity log records cannot be changed.' using errcode = '42501';
  end if;
  if current_user in ('authenticated', 'anon') then
    raise exception 'Activity log records cannot be deleted.' using errcode = '42501';
  end if;
  return old;
end;
$$;

revoke all on function public.protect_audit_log() from public, anon, authenticated;

drop trigger if exists admin_audit_log_protect on public.admin_audit_log;
create trigger admin_audit_log_protect
  before update or delete on public.admin_audit_log
  for each row execute function public.protect_audit_log();

alter table public.admin_audit_log enable row level security;
revoke all on public.admin_audit_log from anon, authenticated;
grant select on public.admin_audit_log to authenticated;

drop policy if exists audit_select_admin on public.admin_audit_log;
create policy audit_select_admin on public.admin_audit_log
  for select to authenticated using (public.is_admin());

-- Internal: writes one log row as the current caller. Never callable from the API.
create or replace function public.log_admin_action(
  p_action text, p_target_type text, p_target_id uuid, p_target_label text, p_summary text, p_details jsonb default '{}'::jsonb
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.admin_audit_log (actor_id, action, target_type, target_id, target_label, summary, details)
  values (
    (select auth.uid()), p_action, p_target_type, p_target_id,
    left(nullif(btrim(coalesce(p_target_label, '')), ''), 120),
    left(p_summary, 300),
    coalesce(p_details, '{}'::jsonb)
  );
$$;

revoke all on function public.log_admin_action(text, text, uuid, text, text, jsonb) from public, anon, authenticated;

-- Teacher review decisions (made through Phase 3's admin_review_teacher) are logged automatically.
create or replace function public.audit_teacher_review_event()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_label text;
begin
  if new.actor_id is null or new.actor_id = new.teacher_id then
    return null; -- the teacher's own "submit", not an admin action
  end if;
  select coalesce(tp.display_name, pr.full_name) into v_label
  from public.teacher_profiles tp join public.profiles pr on pr.id = tp.id
  where tp.id = new.teacher_id;

  perform public.log_admin_action(
    case new.to_status::text
      when 'approved' then 'teacher_approved'
      when 'rejected' then 'teacher_rejected'
      when 'resubmission_required' then 'teacher_changes_requested'
      when 'under_review' then 'teacher_review_started'
      else 'teacher_status_changed'
    end,
    'teacher', new.teacher_id, v_label,
    'Teacher application: ' || replace(coalesce(new.from_status::text, 'none'), '_', ' ') || ' → ' || replace(new.to_status::text, '_', ' '),
    jsonb_strip_nulls(jsonb_build_object('from', new.from_status, 'to', new.to_status, 'note', new.note))
  );
  return null;
end;
$$;

revoke all on function public.audit_teacher_review_event() from public, anon, authenticated;

drop trigger if exists teacher_review_events_audit on public.teacher_review_events;
create trigger teacher_review_events_audit
  after insert on public.teacher_review_events
  for each row execute function public.audit_teacher_review_event();

-- Contact message status changes (admins update the table directly, as in Phase 4) are logged.
create or replace function public.audit_contact_message_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status is distinct from old.status and (select auth.uid()) is not null then
    perform public.log_admin_action(
      'message_status_changed', 'message', new.id,
      'Message of ' || to_char(new.created_at at time zone 'Asia/Karachi', 'DD Mon YYYY'),
      'Contact message: ' || old.status || ' → ' || new.status,
      jsonb_build_object('from', old.status, 'to', new.status)
    );
  end if;
  return null;
end;
$$;

revoke all on function public.audit_contact_message_status() from public, anon, authenticated;

drop trigger if exists contact_messages_audit on public.contact_messages;
create trigger contact_messages_audit
  after update of status on public.contact_messages
  for each row execute function public.audit_contact_message_status();

-- ============================================================ 5. request status history
create table if not exists public.tuition_request_events (
  id           bigint generated always as identity primary key,
  request_id   uuid not null references public.tuition_requests (id) on delete cascade,
  from_status  text,
  to_status    text not null,
  actor_id     uuid references public.profiles (id) on delete set null,
  actor_role   text not null,
  note         text,
  created_at   timestamptz not null default now(),
  constraint request_event_role_valid check (actor_role in ('parent', 'teacher', 'admin', 'system')),
  constraint request_event_note_len   check (note is null or char_length(note) <= 500)
);
create index if not exists tuition_request_events_request_idx on public.tuition_request_events (request_id, created_at desc);
create index if not exists tuition_request_events_actor_idx   on public.tuition_request_events (actor_id);

-- Every insert and every status change of a request writes one history row, whoever made it.
-- Admin functions pass a note through the transaction-local setting `app.request_note`.
create or replace function public.record_request_status()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  v_role text;
begin
  if tg_op = 'UPDATE' and new.status is not distinct from old.status then
    return null;
  end if;
  select role::text into v_role from public.profiles where id = uid;
  insert into public.tuition_request_events (request_id, from_status, to_status, actor_id, actor_role, note)
  values (
    new.id,
    case when tg_op = 'UPDATE' then old.status end,
    new.status,
    uid,
    coalesce(v_role, 'system'),
    left(nullif(current_setting('app.request_note', true), ''), 500)
  );
  return null;
end;
$$;

revoke all on function public.record_request_status() from public, anon, authenticated;

drop trigger if exists tuition_requests_record_status on public.tuition_requests;
create trigger tuition_requests_record_status
  after insert or update of status on public.tuition_requests
  for each row execute function public.record_request_status();

-- Requests created before this file get a starting history (only once).
insert into public.tuition_request_events (request_id, from_status, to_status, actor_id, actor_role, note, created_at)
select r.id, null, 'submitted', r.parent_id, 'parent', 'Request created.', r.created_at
from public.tuition_requests r
where not exists (select 1 from public.tuition_request_events e where e.request_id = r.id);

insert into public.tuition_request_events (request_id, from_status, to_status, actor_id, actor_role, note, created_at)
select r.id, 'submitted', r.status, null, 'system', 'Status before change history was recorded.', r.updated_at
from public.tuition_requests r
where r.status <> 'submitted'
  and (select count(*) from public.tuition_request_events e where e.request_id = r.id) = 1;

alter table public.tuition_request_events enable row level security;
revoke all on public.tuition_request_events from anon, authenticated;
grant select on public.tuition_request_events to authenticated;

drop policy if exists request_events_select_admin on public.tuition_request_events;
create policy request_events_select_admin on public.tuition_request_events
  for select to authenticated using (public.is_admin());

-- ============================================================ 6. admin functions
-- Each one: (1) refuses anyone who is not an admin, (2) returns only what the page needs.

-- Builds a safe ILIKE pattern from what an admin typed (so % and _ are literal).
create or replace function public.admin_like(p text)
returns text
language sql
immutable
set search_path = ''
as $$
  select '%' || replace(replace(replace(left(btrim(coalesce(p, '')), 100), '\', '\\'), '%', '\%'), '_', '\_') || '%';
$$;

revoke all on function public.admin_like(text) from public, anon, authenticated;

create or replace function public.require_admin()
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
begin
  if uid is null or not public.is_admin() then
    raise exception 'Administrator access required.' using errcode = '42501';
  end if;
  return uid;
end;
$$;

revoke all on function public.require_admin() from public, anon, authenticated;

-- ---------------------------------------------------------------- overview numbers
create or replace function public.admin_dashboard_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform public.require_admin();
  return jsonb_build_object(
    'users', (select jsonb_build_object(
        'total', count(*),
        'parents', count(*) filter (where role = 'parent'),
        'teachers', count(*) filter (where role = 'teacher'),
        'admins', count(*) filter (where role = 'admin'),
        'suspended', count(*) filter (where account_status = 'suspended'),
        'new_7_days', count(*) filter (where created_at > now() - interval '7 days'),
        'new_30_days', count(*) filter (where created_at > now() - interval '30 days'))
      from public.profiles),
    'teachers_by_status', (select coalesce(jsonb_object_agg(s, n), '{}'::jsonb)
      from (select verification_status::text s, count(*) n from public.teacher_profiles group by 1) x),
    'teachers_suspended', (select count(*) from public.teacher_profiles tp join public.profiles p on p.id = tp.id
      where p.account_status = 'suspended'),
    'requests_by_status', (select coalesce(jsonb_object_agg(status, n), '{}'::jsonb)
      from (select status, count(*) n from public.tuition_requests group by 1) x),
    'requests_total', (select count(*) from public.tuition_requests),
    'requests_new_7_days', (select count(*) from public.tuition_requests where created_at > now() - interval '7 days'),
    'messages_by_status', (select coalesce(jsonb_object_agg(status, n), '{}'::jsonb)
      from (select status, count(*) n from public.contact_messages group by 1) x),
    'recent_users', (select coalesce(jsonb_agg(u order by u.created_at desc), '[]'::jsonb) from (
        select id, full_name, role, account_status, created_at from public.profiles order by created_at desc limit 8) u),
    'recent_requests', (select coalesce(jsonb_agg(q order by q.created_at desc), '[]'::jsonb) from (
        select id, reference, class_or_grade, curriculum, subjects, preferred_mode, status, created_at
        from public.tuition_requests order by created_at desc limit 8) q)
  );
end;
$$;

-- ---------------------------------------------------------------- reports
create or replace function public.admin_report_stats(p_months integer default 12)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  n integer := least(greatest(coalesce(p_months, 12), 3), 24);
  first_month date := (date_trunc('month', now() at time zone 'Asia/Karachi') - make_interval(months => n - 1))::date;
begin
  perform public.require_admin();
  return jsonb_build_object(
    'months', n,
    'by_month', (
      select jsonb_agg(jsonb_build_object(
          'month', to_char(m, 'YYYY-MM'),
          'parents',  (select count(*) from public.profiles p where p.role = 'parent'
                        and date_trunc('month', p.created_at at time zone 'Asia/Karachi') = m),
          'teachers', (select count(*) from public.profiles p where p.role = 'teacher'
                        and date_trunc('month', p.created_at at time zone 'Asia/Karachi') = m),
          'requests', (select count(*) from public.tuition_requests r
                        where date_trunc('month', r.created_at at time zone 'Asia/Karachi') = m)
        ) order by m)
      from generate_series(first_month::timestamp, date_trunc('month', now() at time zone 'Asia/Karachi'), interval '1 month') m
    ),
    'verification', (select coalesce(jsonb_object_agg(s, c), '{}'::jsonb)
      from (select verification_status::text s, count(*) c from public.teacher_profiles group by 1) x),
    'request_status', (select coalesce(jsonb_object_agg(status, c), '{}'::jsonb)
      from (select status, count(*) c from public.tuition_requests group by 1) x),
    'request_modes', (select coalesce(jsonb_object_agg(preferred_mode, c), '{}'::jsonb)
      from (select preferred_mode, count(*) c from public.tuition_requests group by 1) x),
    'top_subjects', (select coalesce(jsonb_agg(jsonb_build_object('id', s, 'count', c) order by c desc, s), '[]'::jsonb)
      from (select s, count(*) c from public.tuition_requests, unnest(subjects) s group by s order by count(*) desc, s limit 12) x),
    'top_areas', (select coalesce(jsonb_agg(jsonb_build_object('id', a, 'count', c) order by c desc, a), '[]'::jsonb)
      from (select a, count(*) c from public.tuition_requests, unnest(preferred_areas) a group by a order by count(*) desc, a limit 12) x),
    'top_classes', (select coalesce(jsonb_agg(jsonb_build_object('id', k, 'count', c) order by c desc, k), '[]'::jsonb)
      from (select class_or_grade k, count(*) c from public.tuition_requests group by 1 order by count(*) desc, 1 limit 12) x)
  );
end;
$$;

-- ---------------------------------------------------------------- users list
create or replace function public.admin_list_users(
  p_search text default null, p_role text default null, p_status text default null,
  p_sort text default 'newest', p_limit integer default 25, p_offset integer default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  lim integer := least(greatest(coalesce(p_limit, 25), 1), 100);
  off integer := greatest(coalesce(p_offset, 0), 0);
  pat text := case when btrim(coalesce(p_search, '')) = '' then null else public.admin_like(p_search) end;
  result jsonb;
begin
  perform public.require_admin();
  with base as (
    select p.*
    from public.profiles p
    where (p_role is null or p.role::text = p_role)
      and (p_status is null or p.account_status = p_status)
      and (pat is null or p.full_name ilike pat or p.email ilike pat or p.phone ilike pat)
  )
  select jsonb_build_object(
    'total', (select count(*) from base),
    'rows', coalesce((
      select jsonb_agg(x.item order by x.ord)
      from (
        select row_number() over (order by
                 case when p_sort = 'oldest' then b.created_at end asc,
                 case when p_sort = 'name' then lower(coalesce(b.full_name, b.email)) end asc,
                 b.created_at desc) as ord,
               jsonb_build_object(
                 'id', b.id, 'full_name', b.full_name, 'email', b.email, 'phone', b.phone,
                 'role', b.role, 'account_status', b.account_status, 'created_at', b.created_at,
                 'last_sign_in_at', (select u.last_sign_in_at from auth.users u where u.id = b.id),
                 'teacher_status', (select tp.verification_status from public.teacher_profiles tp where tp.id = b.id),
                 'request_count', (select count(*) from public.tuition_requests r where r.parent_id = b.id)
               ) as item
        from base b
        order by ord
        limit lim offset off
      ) x
    ), '[]'::jsonb)
  ) into result;
  return result;
end;
$$;

-- ---------------------------------------------------------------- teachers list
create or replace function public.admin_list_teachers(
  p_search text default null, p_status text default 'queue', p_account text default null,
  p_sort text default 'queue', p_limit integer default 25, p_offset integer default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  lim integer := least(greatest(coalesce(p_limit, 25), 1), 100);
  off integer := greatest(coalesce(p_offset, 0), 0);
  term text := btrim(coalesce(p_search, ''));
  pat text := case when term = '' then null else public.admin_like(term) end;
  pat_id text := case when term = '' then null else public.admin_like(regexp_replace(lower(term), '\s+', '-', 'g')) end;
  result jsonb;
begin
  perform public.require_admin();
  with base as (
    select tp.*, p.full_name, p.email, p.phone, p.account_status, p.created_at as joined_at
    from public.teacher_profiles tp
    join public.profiles p on p.id = tp.id
    where (
        coalesce(p_status, 'queue') = 'all'
        or (coalesce(p_status, 'queue') = 'queue' and tp.verification_status in ('submitted', 'under_review'))
        or tp.verification_status::text = p_status
      )
      and (p_account is null or p.account_status = p_account)
      and (pat is null
        or p.full_name ilike pat or tp.display_name ilike pat or p.email ilike pat or p.phone ilike pat
        or tp.area ilike pat_id
        or array_to_string(tp.subjects || tp.teaching_areas || tp.classes || tp.curricula, ' ') ilike pat_id
        or exists (select 1 from public.teacher_qualifications q where q.teacher_id = tp.id
                   and (q.title ilike pat or q.institution ilike pat or q.field_of_study ilike pat)))
  )
  select jsonb_build_object(
    'total', (select count(*) from base),
    'rows', coalesce((
      select jsonb_agg(x.item order by x.ord)
      from (
        select row_number() over (order by
                 case when coalesce(p_sort, 'queue') = 'queue' then b.submitted_at end asc nulls last,
                 case when p_sort = 'name' then lower(coalesce(b.full_name, b.display_name, b.email)) end asc,
                 case when p_sort = 'oldest' then b.joined_at end asc,
                 b.joined_at desc) as ord,
               jsonb_build_object(
                 'id', b.id, 'full_name', b.full_name, 'display_name', b.display_name, 'email', b.email,
                 'phone', b.phone, 'slug', b.slug, 'verification_status', b.verification_status,
                 'account_status', b.account_status, 'subjects', b.subjects, 'area', b.area,
                 'experience_years', b.experience_years, 'submitted_at', b.submitted_at,
                 'reviewed_at', b.reviewed_at, 'created_at', b.joined_at
               ) as item
        from base b
        order by ord
        limit lim offset off
      ) x
    ), '[]'::jsonb)
  ) into result;
  return result;
end;
$$;

-- ---------------------------------------------------------------- requests list
create or replace function public.admin_list_requests(
  p_search text default null, p_status text default null, p_mode text default null,
  p_sort text default 'newest', p_limit integer default 25, p_offset integer default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  lim integer := least(greatest(coalesce(p_limit, 25), 1), 100);
  off integer := greatest(coalesce(p_offset, 0), 0);
  term text := btrim(coalesce(p_search, ''));
  pat text := case when term = '' then null else public.admin_like(term) end;
  pat_id text := case when term = '' then null else public.admin_like(regexp_replace(lower(term), '\s+', '-', 'g')) end;
  result jsonb;
begin
  perform public.require_admin();
  with base as (
    select r.*, pv.parent_name
    from public.tuition_requests r
    left join public.tuition_request_private pv on pv.request_id = r.id
    where (p_status is null
           or (p_status = 'active' and r.status in ('submitted', 'responses_received', 'tutor_selected', 'confirmed'))
           or r.status = p_status)
      and (p_mode is null or r.preferred_mode = p_mode)
      and (pat is null
        or r.reference ilike pat or pv.parent_name ilike pat or pv.student_display_name ilike pat
        or r.class_or_grade ilike pat_id or r.curriculum ilike pat_id
        or array_to_string(r.subjects || r.preferred_areas, ' ') ilike pat_id)
  )
  select jsonb_build_object(
    'total', (select count(*) from base),
    'rows', coalesce((
      select jsonb_agg(x.item order by x.ord)
      from (
        select row_number() over (order by
                 case when p_sort = 'oldest' then b.created_at end asc,
                 case when p_sort = 'updated' then b.updated_at end desc,
                 b.created_at desc) as ord,
               jsonb_build_object(
                 'id', b.id, 'reference', b.reference, 'parent_id', b.parent_id, 'parent_name', b.parent_name,
                 'class_or_grade', b.class_or_grade, 'curriculum', b.curriculum, 'subjects', b.subjects,
                 'preferred_mode', b.preferred_mode, 'preferred_areas', b.preferred_areas,
                 'preferred_days', b.preferred_days, 'preferred_time_slots', b.preferred_time_slots,
                 'budget_min', b.budget_min, 'budget_max', b.budget_max, 'budget_basis', b.budget_basis,
                 'status', b.status, 'created_at', b.created_at, 'updated_at', b.updated_at,
                 'interested_count', (select count(*) from public.tuition_request_responses x
                                      where x.request_id = b.id and x.status in ('interested', 'selected'))
               ) as item
        from base b
        order by ord
        limit lim offset off
      ) x
    ), '[]'::jsonb)
  ) into result;
  return result;
end;
$$;

-- ---------------------------------------------------------------- one request, in full (support view)
create or replace function public.admin_get_request(p_request uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  r public.tuition_requests;
begin
  perform public.require_admin();
  select * into r from public.tuition_requests where id = p_request;
  if r.id is null then
    return null;
  end if;
  return jsonb_build_object(
    'request', to_jsonb(r) - 'idempotency_key',
    'private', (select to_jsonb(pv) - 'parent_id' from public.tuition_request_private pv where pv.request_id = r.id),
    'parent', (select jsonb_build_object('id', p.id, 'full_name', p.full_name, 'email', p.email, 'account_status', p.account_status)
               from public.profiles p where p.id = r.parent_id),
    'selected_teacher', (select jsonb_build_object('id', tp.id, 'display_name', tp.display_name, 'slug', tp.slug,
                                                   'verification_status', tp.verification_status, 'account_status', p.account_status)
                         from public.teacher_profiles tp join public.profiles p on p.id = tp.id
                         where tp.id = r.selected_teacher_id),
    'responses', coalesce((
      select jsonb_agg(jsonb_build_object(
          'teacher_id', tp.id, 'display_name', coalesce(tp.display_name, p.full_name), 'slug', tp.slug,
          'verification_status', tp.verification_status, 'account_status', p.account_status,
          'status', resp.status, 'initiated_by', resp.initiated_by, 'message', resp.message,
          'created_at', resp.created_at, 'updated_at', resp.updated_at,
          'flags', public.match_flags(r, tp)
        ) order by resp.updated_at desc)
      from public.tuition_request_responses resp
      join public.teacher_profiles tp on tp.id = resp.teacher_id
      join public.profiles p on p.id = tp.id
      where resp.request_id = r.id
    ), '[]'::jsonb),
    'events', coalesce((
      select jsonb_agg(jsonb_build_object(
          'id', e.id, 'from_status', e.from_status, 'to_status', e.to_status, 'actor_role', e.actor_role,
          'actor_name', (select coalesce(p.full_name, p.email) from public.profiles p where p.id = e.actor_id),
          'note', e.note, 'created_at', e.created_at
        ) order by e.created_at desc, e.id desc)
      from public.tuition_request_events e
      where e.request_id = r.id
    ), '[]'::jsonb)
  );
end;
$$;

-- ---------------------------------------------------------------- admin decisions on a request
-- Actions and the only states they work from (everything else is refused):
--   confirm          tutor_selected -> confirmed   (after the admin has spoken to the tutor)
--   reset_selection  tutor_selected -> responses_received / submitted
--   complete         confirmed      -> completed
--   cancel           submitted | responses_received | tutor_selected | confirmed -> cancelled
-- A tutor is never assigned automatically: "confirm" only works for the tutor the parent selected.
create or replace function public.admin_request_action(p_request uuid, p_action text, p_note text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := public.require_admin();
  r public.tuition_requests;
  note text := nullif(btrim(coalesce(p_note, '')), '');
  nxt text;
  t_ok boolean;
  parent_link text;
  tutor_link text := '/dashboard/teacher/opportunities';
begin
  if note is not null and char_length(note) > 500 then
    raise exception 'Please keep the note under 500 characters.';
  end if;
  if p_action in ('confirm', 'reset_selection', 'cancel') and (note is null or char_length(note) < 10) then
    raise exception 'Please write a short reason (at least 10 characters). It is kept in the request history.';
  end if;

  select * into r from public.tuition_requests where id = p_request for update;
  if r.id is null then
    raise exception 'Request not found.';
  end if;
  parent_link := '/dashboard/parent/requests/' || r.id::text;
  perform set_config('app.request_note', coalesce('Admin: ' || note, 'Admin action.'), true);

  if p_action = 'confirm' then
    if r.status <> 'tutor_selected' or r.selected_teacher_id is null then
      raise exception 'Only a request with a selected tutor can be confirmed.';
    end if;
    select (tp.verification_status = 'approved' and public.account_is_active(tp.id)) into t_ok
    from public.teacher_profiles tp where tp.id = r.selected_teacher_id;
    if not coalesce(t_ok, false) then
      raise exception 'The selected tutor is not approved and active. Reset the selection instead.';
    end if;
    if not exists (select 1 from public.tuition_request_responses
                   where request_id = r.id and teacher_id = r.selected_teacher_id and status = 'selected') then
      raise exception 'The selected tutor''s response is missing. Reset the selection instead.';
    end if;
    nxt := 'confirmed';
    update public.tuition_requests set status = nxt where id = r.id;
    update public.tuition_request_responses set status = 'not_selected'
    where request_id = r.id and teacher_id <> r.selected_teacher_id and status in ('invited', 'interested');
    perform public.notify_user(r.parent_id, 'request_confirmed', 'Tuition confirmed',
      'Our team confirmed request ' || r.reference || ' with your selected tutor. You can now see each other''s contact details.', parent_link);
    perform public.notify_user(r.selected_teacher_id, 'request_confirmed', 'Tuition confirmed',
      'Our team confirmed request ' || r.reference || ' for you. The parent''s contact details are now visible.', tutor_link);

  elsif p_action = 'reset_selection' then
    if r.status <> 'tutor_selected' then
      raise exception 'There is no selected tutor to reset.';
    end if;
    update public.tuition_request_responses set status = 'interested'
    where request_id = r.id and teacher_id = r.selected_teacher_id and status = 'selected';
    nxt := case when exists (select 1 from public.tuition_request_responses
                             where request_id = r.id and status = 'interested')
                then 'responses_received' else 'submitted' end;
    update public.tuition_requests set status = nxt, selected_teacher_id = null where id = r.id;
    perform public.notify_user(r.parent_id, 'selection_reset', 'Please choose a tutor again',
      'Our team reset the tutor selection for request ' || r.reference || '. Please review the tutors again.', parent_link);
    if r.selected_teacher_id is not null then
      perform public.notify_user(r.selected_teacher_id, 'selection_removed', 'Selection changed',
        'The selection for request ' || r.reference || ' was reset by our team.', tutor_link);
    end if;

  elsif p_action = 'complete' then
    if r.status <> 'confirmed' then
      raise exception 'Only a confirmed arrangement can be marked as completed.';
    end if;
    nxt := 'completed';
    update public.tuition_requests set status = nxt where id = r.id;
    perform public.notify_user(r.parent_id, 'request_completed', 'Arrangement completed',
      'Request ' || r.reference || ' was marked as completed by our team.', parent_link);
    if r.selected_teacher_id is not null then
      perform public.notify_user(r.selected_teacher_id, 'request_completed', 'Arrangement completed',
        'Request ' || r.reference || ' was marked as completed by our team.', tutor_link);
    end if;

  elsif p_action = 'cancel' then
    if r.status not in ('submitted', 'responses_received', 'tutor_selected', 'confirmed') then
      raise exception 'This request can no longer be cancelled.';
    end if;
    nxt := 'cancelled';
    update public.tuition_request_responses set status = 'not_selected'
    where request_id = r.id and status in ('invited', 'interested', 'selected');
    update public.tuition_requests set status = nxt where id = r.id;
    perform public.notify_user(r.parent_id, 'request_cancelled', 'Request cancelled',
      'Request ' || r.reference || ' was cancelled by our team. Contact us if you have questions.', parent_link);
    if r.selected_teacher_id is not null then
      perform public.notify_user(r.selected_teacher_id, 'request_cancelled', 'Request cancelled',
        'Request ' || r.reference || ' was cancelled by our team.', tutor_link);
    end if;

  else
    raise exception 'Unknown action.';
  end if;

  perform public.log_admin_action(
    'request_' || p_action, 'request', r.id, r.reference,
    'Request ' || r.reference || ': ' || replace(r.status, '_', ' ') || ' → ' || replace(nxt, '_', ' '),
    jsonb_strip_nulls(jsonb_build_object('from', r.status, 'to', nxt, 'note', note))
  );
  perform set_config('app.request_note', '', true);
  return jsonb_build_object('from', r.status, 'to', nxt);
end;
$$;

-- ---------------------------------------------------------------- suspend / reactivate an account
create or replace function public.admin_set_account_status(p_user uuid, p_status text, p_reason text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := public.require_admin();
  target public.profiles;
  reason text := nullif(btrim(coalesce(p_reason, '')), '');
  rec record;
  n_withdrawn integer := 0;
  n_reset integer := 0;
  n_confirmed integer := 0;
  n_open_requests integer := 0;
begin
  if p_user = uid then
    raise exception 'You cannot change your own account status.';
  end if;
  if p_status not in ('active', 'suspended') then
    raise exception 'Unknown status.';
  end if;
  select * into target from public.profiles where id = p_user for update;
  if target.id is null then
    raise exception 'Account not found.';
  end if;
  if target.role = 'admin' then
    raise exception 'Administrator accounts can only be changed by the project owner in the Supabase SQL Editor.';
  end if;
  if target.account_status = p_status then
    raise exception 'This account is already %.', p_status;
  end if;

  if p_status = 'suspended' then
    if reason is null or char_length(reason) < 10 or char_length(reason) > 500 then
      raise exception 'Please give a reason between 10 and 500 characters. The person will see it.';
    end if;
    update public.profiles
    set account_status = 'suspended', suspended_at = now(), suspended_by = uid, suspension_reason = reason
    where id = p_user;

    if target.role = 'teacher' then
      perform set_config('app.request_note', 'Admin: the selected tutor''s account was suspended.', true);
      -- Selected but not yet confirmed: undo the selection so the parent can choose again.
      for rec in
        select r.id, r.parent_id, r.reference from public.tuition_requests r
        where r.selected_teacher_id = p_user and r.status = 'tutor_selected'
      loop
        update public.tuition_request_responses set status = 'withdrawn'
        where request_id = rec.id and teacher_id = p_user;
        update public.tuition_requests
        set selected_teacher_id = null,
            status = case when exists (select 1 from public.tuition_request_responses
                                       where request_id = rec.id and status = 'interested')
                          then 'responses_received' else 'submitted' end
        where id = rec.id;
        perform public.notify_user(rec.parent_id, 'tutor_unavailable', 'Selected tutor unavailable',
          'The tutor you selected for request ' || rec.reference || ' is no longer available. Please choose another tutor.',
          '/dashboard/parent/requests/' || rec.id::text);
        n_reset := n_reset + 1;
      end loop;

      -- Open invitations and interest on open requests are withdrawn.
      for rec in
        select resp.id as response_id, r.id, r.parent_id, r.reference, resp.status as response_status
        from public.tuition_request_responses resp
        join public.tuition_requests r on r.id = resp.request_id
        where resp.teacher_id = p_user and resp.status in ('invited', 'interested')
          and r.status in ('submitted', 'responses_received')
      loop
        update public.tuition_request_responses set status = 'withdrawn' where id = rec.response_id;
        update public.tuition_requests set status = 'submitted'
        where id = rec.id and status = 'responses_received'
          and not exists (select 1 from public.tuition_request_responses
                          where request_id = rec.id and status = 'interested');
        if rec.response_status = 'interested' then
          perform public.notify_user(rec.parent_id, 'response_withdrawn', 'A tutor is no longer available',
            'A tutor who responded to request ' || rec.reference || ' is no longer available.',
            '/dashboard/parent/requests/' || rec.id::text);
        end if;
        n_withdrawn := n_withdrawn + 1;
      end loop;
      perform set_config('app.request_note', '', true);

      select count(*) into n_confirmed from public.tuition_requests
      where selected_teacher_id = p_user and status = 'confirmed';
    else
      select count(*) into n_open_requests from public.tuition_requests
      where parent_id = p_user and status in ('submitted', 'responses_received', 'tutor_selected', 'confirmed');
    end if;

    perform public.log_admin_action('account_suspended', 'user', p_user,
      coalesce(target.full_name, 'Unnamed account'),
      'Suspended a ' || target.role::text || ' account',
      jsonb_build_object('role', target.role, 'reason', reason, 'responses_withdrawn', n_withdrawn,
                         'selections_undone', n_reset, 'confirmed_arrangements', n_confirmed,
                         'open_requests_hidden', n_open_requests));
  else
    update public.profiles
    set account_status = 'active', suspended_at = null, suspended_by = null, suspension_reason = null
    where id = p_user;
    perform public.notify_user(p_user, 'account_reactivated', 'Account reactivated',
      'Your account is active again.', null);
    perform public.log_admin_action('account_reactivated', 'user', p_user,
      coalesce(target.full_name, 'Unnamed account'),
      'Reactivated a ' || target.role::text || ' account',
      jsonb_strip_nulls(jsonb_build_object('role', target.role, 'note', reason)));
  end if;

  return jsonb_build_object('status', p_status, 'responses_withdrawn', n_withdrawn, 'selections_undone', n_reset,
                            'confirmed_arrangements', n_confirmed, 'open_requests_hidden', n_open_requests);
end;
$$;

-- ---------------------------------------------------------------- one user, in full
create or replace function public.admin_get_user(p_user uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  p public.profiles;
begin
  perform public.require_admin();
  select * into p from public.profiles where id = p_user;
  if p.id is null then
    return null;
  end if;
  return jsonb_build_object(
    'profile', jsonb_build_object(
      'id', p.id, 'full_name', p.full_name, 'email', p.email, 'phone', p.phone, 'role', p.role,
      'account_status', p.account_status, 'suspended_at', p.suspended_at, 'suspension_reason', p.suspension_reason,
      'suspended_by_name', (select coalesce(a.full_name, a.email) from public.profiles a where a.id = p.suspended_by),
      'terms_accepted_at', p.terms_accepted_at, 'created_at', p.created_at, 'updated_at', p.updated_at,
      'last_sign_in_at', (select u.last_sign_in_at from auth.users u where u.id = p.id),
      'parent_area', (select pp.area from public.parent_profiles pp where pp.id = p.id)
    ),
    'teacher', (select jsonb_build_object('slug', tp.slug, 'display_name', tp.display_name,
                                          'verification_status', tp.verification_status, 'submitted_at', tp.submitted_at)
                from public.teacher_profiles tp where tp.id = p.id),
    'requests', coalesce((
      select jsonb_agg(jsonb_build_object('id', r.id, 'reference', r.reference, 'status', r.status,
                                          'class_or_grade', r.class_or_grade, 'subjects', r.subjects, 'created_at', r.created_at)
                       order by r.created_at desc)
      from public.tuition_requests r where r.parent_id = p.id
    ), '[]'::jsonb),
    'responses', coalesce((
      select jsonb_agg(jsonb_build_object('request_id', r.id, 'reference', r.reference, 'request_status', r.status,
                                          'status', resp.status, 'initiated_by', resp.initiated_by, 'updated_at', resp.updated_at)
                       order by resp.updated_at desc)
      from public.tuition_request_responses resp join public.tuition_requests r on r.id = resp.request_id
      where resp.teacher_id = p.id
    ), '[]'::jsonb),
    'activity', coalesce((
      select jsonb_agg(a order by a.at desc) from (
        select e.created_at as at, 'Request ' || r.reference || ': ' || coalesce(e.from_status, 'new') || ' → ' || e.to_status as what
        from public.tuition_request_events e join public.tuition_requests r on r.id = e.request_id
        where e.actor_id = p.id
        union all
        select ev.created_at, 'Teacher application: ' || coalesce(ev.from_status::text, 'none') || ' → ' || ev.to_status::text
        from public.teacher_review_events ev where ev.teacher_id = p.id
        order by 1 desc limit 15
      ) a
    ), '[]'::jsonb),
    'impact', jsonb_build_object(
      'requests', (select count(*) from public.tuition_requests where parent_id = p.id),
      'active_requests', (select count(*) from public.tuition_requests where parent_id = p.id
                          and status in ('submitted', 'responses_received', 'tutor_selected', 'confirmed')),
      'responses', (select count(*) from public.tuition_request_responses where teacher_id = p.id),
      'confirmed_as_tutor', (select count(*) from public.tuition_requests where selected_teacher_id = p.id
                             and status in ('tutor_selected', 'confirmed')),
      'documents', (select count(*) from public.teacher_documents where teacher_id = p.id),
      'qualifications', (select count(*) from public.teacher_qualifications where teacher_id = p.id),
      'notifications', (select count(*) from public.notifications where user_id = p.id)
    )
  );
end;
$$;

-- ---------------------------------------------------------------- contact messages list
create or replace function public.admin_list_messages(
  p_search text default null, p_status text default null, p_limit integer default 25, p_offset integer default 0
)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  lim integer := least(greatest(coalesce(p_limit, 25), 1), 100);
  off integer := greatest(coalesce(p_offset, 0), 0);
  pat text := case when btrim(coalesce(p_search, '')) = '' then null else public.admin_like(p_search) end;
  result jsonb;
begin
  perform public.require_admin();
  with base as (
    select m.* from public.contact_messages m
    where (p_status is null or m.status = p_status)
      and (pat is null or m.name ilike pat or m.email ilike pat or m.message ilike pat or m.topic ilike pat)
  )
  select jsonb_build_object(
    'total', (select count(*) from base),
    'rows', coalesce((
      select jsonb_agg(to_jsonb(x) order by x.created_at desc)
      from (select id, name, email, topic, message, status, created_at from base order by created_at desc limit lim offset off) x
    ), '[]'::jsonb)
  ) into result;
  return result;
end;
$$;

-- ---------------------------------------------------------------- who may call what
revoke all on function public.admin_dashboard_stats() from public, anon;
revoke all on function public.admin_report_stats(integer) from public, anon;
revoke all on function public.admin_list_users(text, text, text, text, integer, integer) from public, anon;
revoke all on function public.admin_list_teachers(text, text, text, text, integer, integer) from public, anon;
revoke all on function public.admin_list_requests(text, text, text, text, integer, integer) from public, anon;
revoke all on function public.admin_get_request(uuid) from public, anon;
revoke all on function public.admin_request_action(uuid, text, text) from public, anon;
revoke all on function public.admin_set_account_status(uuid, text, text) from public, anon;
revoke all on function public.admin_get_user(uuid) from public, anon;
revoke all on function public.admin_list_messages(text, text, integer, integer) from public, anon;

-- Logged-in users may CALL them; each function refuses anyone who is not an admin.
grant execute on function public.admin_dashboard_stats() to authenticated;
grant execute on function public.admin_report_stats(integer) to authenticated;
grant execute on function public.admin_list_users(text, text, text, text, integer, integer) to authenticated;
grant execute on function public.admin_list_teachers(text, text, text, text, integer, integer) to authenticated;
grant execute on function public.admin_list_requests(text, text, text, text, integer, integer) to authenticated;
grant execute on function public.admin_get_request(uuid) to authenticated;
grant execute on function public.admin_request_action(uuid, text, text) to authenticated;
grant execute on function public.admin_set_account_status(uuid, text, text) to authenticated;
grant execute on function public.admin_get_user(uuid) to authenticated;
grant execute on function public.admin_list_messages(text, text, integer, integer) to authenticated;

notify pgrst, 'reload schema';
