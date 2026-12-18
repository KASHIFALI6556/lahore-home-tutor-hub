-- =============================================================================
-- PHASE 4, file 2/3: matching rules and the request workflow
-- Run AFTER file 1. Safe to re-run (idempotent).
--
-- Everything here is SECURITY DEFINER: the function checks WHO is calling and WHAT STATE the
-- request is in, then makes the change. Parents and tutors never write to the tables directly.
--
-- Request status flow:
--   submitted -> responses_received -> tutor_selected -> confirmed -> completed
--   (cancelled is reachable from every state except completed)
-- A request is NEVER confirmed just because a tutor showed interest: the parent must select
-- that tutor AND the tutor must confirm.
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


-- ---------------------------------------------------------------- matching rules
-- Yes/no facts about how well one tutor fits one request. Contains no private data
-- (tutor gender is used only to decide `eligible`, and is never returned).
-- The app turns these facts into a score and an explanation (src/lib/requests/rules.ts).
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
        and (r.preferred_tutor_gender is null or t.gender = r.preferred_tutor_gender),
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

-- ---------------------------------------------------------------- parent: matching tutors
-- Approved tutors only. Returns public-safe fields plus the match facts.
create or replace function public.match_tutors_for_request(p_request uuid)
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
  if r.status not in ('submitted', 'responses_received') then
    return '[]'::jsonb;
  end if;

  return coalesce((
    select jsonb_agg(m.item)
    from (
      select jsonb_build_object(
        'slug', tp.slug,
        'display_name', tp.display_name,
        'avatar_path', tp.avatar_path,
        'experience_years', tp.experience_years,
        'highest_qualification', tp.highest_qualification,
        'fee_amount', case when tp.show_fee then tp.fee_amount end,
        'fee_basis', case when tp.show_fee then tp.fee_basis end,
        'response_status', (select resp.status from public.tuition_request_responses resp
                            where resp.request_id = r.id and resp.teacher_id = tp.id),
        'flags', public.match_flags(r, tp)
      ) as item
      from public.teacher_profiles tp
      where tp.verification_status = 'approved'
        and coalesce((public.match_flags(r, tp) ->> 'eligible')::boolean, false)
      limit 200
    ) m
  ), '[]'::jsonb);
end;
$$;

-- ---------------------------------------------------------------- parent: responses to a request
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
  ), '[]'::jsonb);
end;
$$;

-- ---------------------------------------------------------------- parent: create a request
-- Creates the request and its private contact record together, or not at all.
-- p_key makes a double click or a retry safe: the same key returns the same request.
create or replace function public.create_tuition_request(p_key uuid, p_data jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  v_id uuid;
  v_ref text;
  v_mode text := p_data ->> 'mode';
  v_goals text := nullif(btrim(coalesce(p_data ->> 'goals', '')), '');
  v_extra text := nullif(btrim(coalesce(p_data ->> 'extra', '')), '');
  open_count integer;
begin
  if uid is null then
    raise exception 'Please log in again.' using errcode = '42501';
  end if;
  if not public.is_parent() then
    raise exception 'Only parent accounts can create tuition requests.' using errcode = '42501';
  end if;

  if p_key is not null then
    select r.id, r.reference into v_id, v_ref
    from public.tuition_requests r where r.parent_id = uid and r.idempotency_key = p_key;
    if v_id is not null then
      return jsonb_build_object('id', v_id, 'reference', v_ref, 'duplicate', true);
    end if;
  end if;

  select count(*) into open_count from public.tuition_requests
  where parent_id = uid and status in ('submitted', 'responses_received', 'tutor_selected');
  if open_count >= 10 then
    raise exception 'You already have 10 open requests. Please cancel or complete one first.';
  end if;

  if public.looks_like_contact_info(v_goals) or public.looks_like_contact_info(v_extra) then
    raise exception 'Please remove phone numbers, emails and links from the descriptions. Your contact details are shared only after you and the tutor both confirm.';
  end if;

  insert into public.tuition_requests (
    parent_id, idempotency_key, class_or_grade, curriculum, subjects, learning_goals,
    preferred_mode, preferred_areas, preferred_days, preferred_time_slots,
    budget_min, budget_max, budget_basis, preferred_tutor_gender, additional_requirements
  ) values (
    uid, p_key, p_data ->> 'class', p_data ->> 'curriculum',
    array(select jsonb_array_elements_text(p_data -> 'subjects')), v_goals,
    v_mode, array(select jsonb_array_elements_text(p_data -> 'areas')),
    array(select jsonb_array_elements_text(p_data -> 'days')),
    array(select jsonb_array_elements_text(p_data -> 'times')),
    nullif(p_data ->> 'budget_min', '')::integer, (p_data ->> 'budget_max')::integer,
    p_data ->> 'budget_basis', nullif(p_data ->> 'gender', ''), v_extra
  )
  returning id, reference into v_id, v_ref;

  insert into public.tuition_request_private (
    request_id, parent_id, student_display_name, school_name, parent_name, contact_phone, contact_method, address
  ) values (
    v_id, uid, btrim(p_data ->> 'student'), nullif(btrim(coalesce(p_data ->> 'school', '')), ''),
    btrim(p_data ->> 'parent_name'), btrim(p_data ->> 'phone'), p_data ->> 'contact_method',
    case when v_mode = 'online' then null else nullif(btrim(coalesce(p_data ->> 'address', '')), '') end
  );

  perform public.notify_user(uid, 'request_submitted', 'Request submitted',
    'Your tuition request ' || v_ref || ' is open. Suitable tutors can now respond.',
    '/dashboard/parent/requests/' || v_id::text);

  return jsonb_build_object('id', v_id, 'reference', v_ref, 'duplicate', false);
end;
$$;

-- ---------------------------------------------------------------- parent: invite / select / unselect / cancel / complete
create or replace function public.parent_request_action(p_request uuid, p_action text, p_slug text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  r public.tuition_requests;
  t public.teacher_profiles;
  resp public.tuition_request_responses;
  parent_link text;
begin
  if uid is null then
    raise exception 'Please log in again.' using errcode = '42501';
  end if;
  select * into r from public.tuition_requests where id = p_request and parent_id = uid for update;
  if r.id is null then
    raise exception 'Request not found.';
  end if;
  parent_link := '/dashboard/parent/requests/' || r.id::text;

  if p_action in ('invite', 'select') then
    select * into t from public.teacher_profiles where slug = p_slug and verification_status = 'approved';
    if t.id is null then
      raise exception 'Tutor not found.';
    end if;
  end if;

  if p_action = 'invite' then
    if r.status not in ('submitted', 'responses_received') then
      raise exception 'This request is not open for new tutors.';
    end if;
    if not coalesce((public.match_flags(r, t) ->> 'eligible')::boolean, false) then
      raise exception 'This tutor does not match your request.';
    end if;
    if (select count(*) from public.tuition_request_responses
        where request_id = r.id and initiated_by = 'parent') >= 10 then
      raise exception 'You can invite up to 10 tutors per request.';
    end if;
    insert into public.tuition_request_responses (request_id, teacher_id, initiated_by, status)
    values (r.id, t.id, 'parent', 'invited')
    on conflict (request_id, teacher_id) do nothing;
    if not found then
      raise exception 'You have already contacted this tutor about this request.';
    end if;
    perform public.notify_user(t.id, 'invitation', 'A parent invited you',
      'A parent would like you to consider request ' || r.reference || '. Open it to accept or decline.',
      '/dashboard/teacher/opportunities');

  elsif p_action = 'select' then
    if r.status <> 'responses_received' then
      raise exception 'You can select a tutor once a tutor has shown interest.';
    end if;
    select * into resp from public.tuition_request_responses
    where request_id = r.id and teacher_id = t.id for update;
    if resp.id is null or resp.status <> 'interested' then
      raise exception 'Only a tutor who has shown interest can be selected.';
    end if;
    update public.tuition_request_responses set status = 'selected' where id = resp.id;
    update public.tuition_requests set status = 'tutor_selected', selected_teacher_id = t.id where id = r.id;
    perform public.notify_user(t.id, 'tutor_selected', 'A parent selected you',
      'You were selected for request ' || r.reference || '. Please confirm if you can take it.',
      '/dashboard/teacher/opportunities');
    perform public.notify_user(uid, 'tutor_selected', 'Tutor selected',
      'You selected a tutor for ' || r.reference || '. We are waiting for the tutor to confirm.', parent_link);

  elsif p_action = 'unselect' then
    if r.status <> 'tutor_selected' or r.selected_teacher_id is null then
      raise exception 'There is no selected tutor to change.';
    end if;
    update public.tuition_request_responses set status = 'interested'
    where request_id = r.id and teacher_id = r.selected_teacher_id and status = 'selected';
    update public.tuition_requests set status = 'responses_received', selected_teacher_id = null where id = r.id;
    perform public.notify_user(r.selected_teacher_id, 'selection_removed', 'Selection changed',
      'The parent changed their choice for request ' || r.reference || '.', '/dashboard/teacher/opportunities');

  elsif p_action = 'cancel' then
    if r.status not in ('submitted', 'responses_received', 'tutor_selected', 'confirmed') then
      raise exception 'This request can no longer be cancelled.';
    end if;
    update public.tuition_request_responses set status = 'not_selected'
    where request_id = r.id and status in ('invited', 'interested', 'selected');
    update public.tuition_requests set status = 'cancelled' where id = r.id;
    if r.selected_teacher_id is not null then
      perform public.notify_user(r.selected_teacher_id, 'request_cancelled', 'Request cancelled',
        'The parent cancelled request ' || r.reference || '.', '/dashboard/teacher/opportunities');
    end if;
    perform public.notify_user(uid, 'request_cancelled', 'Request cancelled',
      'You cancelled request ' || r.reference || '.', parent_link);

  elsif p_action = 'complete' then
    if r.status <> 'confirmed' then
      raise exception 'Only a confirmed arrangement can be marked as completed.';
    end if;
    update public.tuition_requests set status = 'completed' where id = r.id;
    if r.selected_teacher_id is not null then
      perform public.notify_user(r.selected_teacher_id, 'request_completed', 'Arrangement completed',
        'The parent marked request ' || r.reference || ' as completed.', '/dashboard/teacher/opportunities');
    end if;

  else
    raise exception 'Unknown action.';
  end if;
end;
$$;

-- ---------------------------------------------------------------- tutor: opportunities
-- Only what a tutor needs to decide whether to respond. No student name, school, address,
-- phone or email. Only approved tutors; only requests that match their profile (or that
-- they already answered).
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

-- ---------------------------------------------------------------- tutor: interested / withdraw / decline / confirm
create or replace function public.teacher_response_action(p_request uuid, p_action text, p_message text default null)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  t public.teacher_profiles;
  r public.tuition_requests;
  resp public.tuition_request_responses;
  msg text := nullif(btrim(coalesce(p_message, '')), '');
  parent_link text;
  prev text;
begin
  select * into t from public.teacher_profiles where id = uid and verification_status = 'approved';
  if t.id is null then
    raise exception 'Only approved tutors can respond to requests.' using errcode = '42501';
  end if;
  select * into r from public.tuition_requests where id = p_request for update;
  if r.id is null then
    raise exception 'Request not found.';
  end if;
  select * into resp from public.tuition_request_responses
  where request_id = r.id and teacher_id = t.id for update;
  parent_link := '/dashboard/parent/requests/' || r.id::text;

  if p_action = 'interested' then
    if msg is not null and (char_length(msg) > 300 or public.looks_like_contact_info(msg)) then
      raise exception 'Keep your message under 300 characters and do not include phone numbers, emails or links.';
    end if;
    if r.status not in ('submitted', 'responses_received') then
      raise exception 'This request is no longer open.';
    end if;
    if resp.id is null then
      if not coalesce((public.match_flags(r, t) ->> 'eligible')::boolean, false) then
        raise exception 'This request does not match your profile.';
      end if;
      insert into public.tuition_request_responses (request_id, teacher_id, initiated_by, status, message)
      values (r.id, t.id, 'teacher', 'interested', msg);
    elsif resp.status in ('invited', 'withdrawn', 'declined') then
      update public.tuition_request_responses
      set status = 'interested', message = coalesce(msg, message) where id = resp.id;
    else
      raise exception 'You have already responded to this request.';
    end if;
    if r.status = 'submitted' then
      update public.tuition_requests set status = 'responses_received' where id = r.id;
    end if;
    perform public.notify_user(r.parent_id, 'response_received', 'A tutor responded',
      'A suitable tutor is interested in request ' || r.reference || '. Open it to review.', parent_link);

  elsif p_action = 'withdraw' then
    if resp.id is null or resp.status not in ('interested', 'selected') then
      raise exception 'You have no active interest in this request.';
    end if;
    if r.status = 'confirmed' then
      raise exception 'This arrangement is confirmed. Please contact the parent or our team to change it.';
    end if;
    prev := resp.status;
    update public.tuition_request_responses set status = 'withdrawn' where id = resp.id;
    if prev = 'selected' then
      update public.tuition_requests
      set selected_teacher_id = null,
          status = case when exists (select 1 from public.tuition_request_responses
                                     where request_id = r.id and status = 'interested')
                        then 'responses_received' else 'submitted' end
      where id = r.id;
    elsif r.status = 'responses_received'
          and not exists (select 1 from public.tuition_request_responses
                          where request_id = r.id and status = 'interested') then
      update public.tuition_requests set status = 'submitted' where id = r.id;
    end if;
    perform public.notify_user(r.parent_id, 'response_withdrawn', 'A tutor withdrew',
      'A tutor withdrew from request ' || r.reference || '.', parent_link);

  elsif p_action = 'decline' then
    if resp.id is null or resp.status <> 'invited' then
      raise exception 'There is no invitation to decline.';
    end if;
    update public.tuition_request_responses set status = 'declined' where id = resp.id;
    perform public.notify_user(r.parent_id, 'invitation_declined', 'A tutor declined',
      'A tutor you invited cannot take request ' || r.reference || '.', parent_link);

  elsif p_action = 'confirm' then
    if resp.id is null or resp.status <> 'selected'
       or r.status <> 'tutor_selected' or r.selected_teacher_id is distinct from t.id then
      raise exception 'The parent has not selected you for this request.';
    end if;
    update public.tuition_requests set status = 'confirmed' where id = r.id;
    update public.tuition_request_responses set status = 'not_selected'
    where request_id = r.id and teacher_id <> t.id and status in ('invited', 'interested');
    perform public.notify_user(r.parent_id, 'request_confirmed', 'Tuition confirmed',
      'The tutor confirmed request ' || r.reference || '. You can now see each other''s contact details.', parent_link);

  else
    raise exception 'Unknown action.';
  end if;
end;
$$;

-- ---------------------------------------------------------------- contact details (only after BOTH confirmed)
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

-- ---------------------------------------------------------------- who may call what
revoke all on function public.match_tutors_for_request(uuid) from public, anon;
revoke all on function public.get_request_responses(uuid) from public, anon;
revoke all on function public.create_tuition_request(uuid, jsonb) from public, anon;
revoke all on function public.parent_request_action(uuid, text, text) from public, anon;
revoke all on function public.list_opportunities() from public, anon;
revoke all on function public.teacher_response_action(uuid, text, text) from public, anon;
revoke all on function public.get_confirmed_contact(uuid) from public, anon;

grant execute on function public.match_tutors_for_request(uuid) to authenticated;
grant execute on function public.get_request_responses(uuid) to authenticated;
grant execute on function public.create_tuition_request(uuid, jsonb) to authenticated;
grant execute on function public.parent_request_action(uuid, text, text) to authenticated;
grant execute on function public.list_opportunities() to authenticated;
grant execute on function public.teacher_response_action(uuid, text, text) to authenticated;
grant execute on function public.get_confirmed_contact(uuid) to authenticated;

notify pgrst, 'reload schema';
