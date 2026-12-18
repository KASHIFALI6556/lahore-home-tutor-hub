# Phase 4 setup: parent portal, tuition requests, matching, notifications, contact and founder

Phases 1 to 3 must already be working. No new environment variables and no new npm packages are needed.

## 1. Run the three SQL files (SQL Editor), IN ORDER, EACH IN A NEW QUERY

| Order | File (in `supabase/migrations/`) | What it does |
|---|---|---|
| 1 | `20261018000100_phase4a_requests_tables.sql` | Tables for requests, private contact data, tutor responses and notifications, plus their security rules |
| 2 | `20261018000200_phase4b_matching_and_workflow.sql` | Matching rules and every action (create, invite, select, confirm, cancel...) |
| 3 | `20261018000300_phase4c_contact_messages.sql` | Contact Us messages with spam limits |

Copy a whole file, paste, **Run**, wait for "Success", then do the next. All three are safe to run again.
Run them in order: file 2 needs the tables from file 1.

### Check it worked
```sql
select 'table tuition_requests' as item, (to_regclass('public.tuition_requests') is not null) as ok
union all select 'table tuition_request_private', (to_regclass('public.tuition_request_private') is not null)
union all select 'table tuition_request_responses', (to_regclass('public.tuition_request_responses') is not null)
union all select 'table notifications', (to_regclass('public.notifications') is not null)
union all select 'table contact_messages', (to_regclass('public.contact_messages') is not null)
union all select 'function create_tuition_request', exists (select 1 from pg_proc where proname = 'create_tuition_request')
union all select 'function parent_request_action', exists (select 1 from pg_proc where proname = 'parent_request_action')
union all select 'function teacher_response_action', exists (select 1 from pg_proc where proname = 'teacher_response_action')
union all select 'function list_opportunities', exists (select 1 from pg_proc where proname = 'list_opportunities')
union all select 'function match_tutors_for_request', exists (select 1 from pg_proc where proname = 'match_tutors_for_request')
union all select 'function get_confirmed_contact', exists (select 1 from pg_proc where proname = 'get_confirmed_contact');
```
Every line must say `true`.

## 2. Add your founder photograph

1. Save your photo as **`kashif-ali-founder.jpg`** (exactly this name, lowercase).
2. Put it in the folder **`public/images/`** of the project, so the full path is
   `public/images/kashif-ali-founder.jpg`. (The folder already exists and has a `README.txt`.)
3. Portrait photo, about 1200 x 1500 pixels, under 500 KB, face clearly visible.
4. Restart `npm run dev` and refresh `/contact`. For the live site, redeploy.

Until the file exists, the Contact page shows a neutral "Photo coming soon" box. No stock or generated portrait is ever used.

The founder section uses the site name from `src/lib/site.ts` (currently **"Lahore Home Tutor Hub"**). To use "Lahore Home Tuition Hub" instead, change `name` in that file; it updates everywhere.

## 3. Run and test

```bash
npm test
npm run typecheck
npm run lint
npm run build
npm run dev
```

### Try the whole journey (about 20 minutes)
You need: a **parent** account, an **approved tutor** account (from Phase 3) and your **admin** account. Use separate browser windows or private windows.

1. **Parent**: `/dashboard/parent` shows zeros. Click **Create a tuition request** and fill the 4 steps. Pick values your approved tutor actually teaches (their subjects, class, curriculum, mode and a budget at or above their fee), and days/times they listed.
   Try on purpose: leave a required field empty (inline error), type a phone number in the "goals" box (must be refused), click Submit twice quickly (only one request must be created).
2. After submitting you land on the request page with a **reference number** (like `LHT-2611-AB12CD`) and a notification "Request submitted".
3. The page lists **Tutors that match**, with a score out of 100 and a "Why this tutor matches" explanation. Your tutor should appear. Open **View profile**.
4. **Tutor**: `/dashboard/teacher` now shows **Tuition opportunities**. Open it: the request is there with class, subjects, general area, budget and times, and **no** student name, address or phone.
5. Click **I'm interested** (add a short note without phone numbers). Click it again is impossible (no duplicate).
6. **Parent**: refresh. Status is **Tutors responded**, you have a notification, and the tutor appears under **Tutor responses**. Click **Select this tutor**. Status becomes **Tutor selected**. Nothing is shared yet.
7. **Tutor**: the opportunity now offers **Confirm tuition**. Click it. Status becomes **Confirmed**.
8. Now, and only now, the parent sees the tutor's name and phone, and the tutor sees the parent's name, phone, student name and address (if given).
9. **Parent**: **Mark as completed** (or **Cancel request** to test cancelling). Both sides get a notification.
10. **Admin**: `/admin/requests` lists the request. `/admin/messages` lists Contact Us messages.
11. **Contact page**: send a message while logged out. You should see "Message sent". Send the same text again: it must say it was already received. In `/admin/messages` mark it as read.

## 4. Verify the security rules (SQL Editor)

Each test ends with a deliberate red error that carries the result, and changes nothing.
Run them after you have created at least one request.

**Test A: a tutor cannot read parent requests (expect 0, 0, 0)**
```sql
do $$
declare uid uuid; a int; b int; c int;
begin
  select id into uid from public.profiles where role = 'teacher' order by created_at limit 1;
  if uid is null then raise exception 'No teacher account found'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into a from public.tuition_requests;
  select count(*) into b from public.tuition_request_private;
  select count(*) into c from public.tuition_request_responses;
  raise exception 'RESULT: requests=%, private=%, responses=% (all must be 0)', a, b, c;
end $$;
```

**Test B: a parent cannot change a request directly (expect PASS)**
```sql
do $$
declare uid uuid; msg text;
begin
  select id into uid from public.profiles where role = 'parent' order by created_at limit 1;
  if uid is null then raise exception 'No parent account found'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    update public.tuition_requests set status = 'confirmed' where parent_id = uid;
    msg := 'FAIL: a parent changed a request status directly';
  exception when others then
    msg := 'PASS: blocked with: ' || sqlerrm;
  end;
  raise exception '%', msg;
end $$;
```

**Test C: a parent cannot read which tutor id was selected (expect PASS)**
```sql
do $$
declare uid uuid; msg text;
begin
  select id into uid from public.profiles where role = 'parent' order by created_at limit 1;
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    perform selected_teacher_id from public.tuition_requests limit 1;
    msg := 'FAIL: selected_teacher_id is readable';
  exception when others then
    msg := 'PASS: blocked with: ' || sqlerrm;
  end;
  raise exception '%', msg;
end $$;
```

**Test D: a tutor cannot create a request (expect PASS ... Only parent accounts)**
```sql
do $$
declare uid uuid; msg text;
begin
  select id into uid from public.profiles where role = 'teacher' order by created_at limit 1;
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    perform public.create_tuition_request(null, '{}'::jsonb);
    msg := 'FAIL: a tutor created a request';
  exception when others then
    msg := 'PASS: blocked with: ' || sqlerrm;
  end;
  raise exception '%', msg;
end $$;
```

**Test E: a parent cannot see opportunities (expect PASS ... Only approved tutors)**
```sql
do $$
declare uid uuid; msg text;
begin
  select id into uid from public.profiles where role = 'parent' order by created_at limit 1;
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    perform public.list_opportunities();
    msg := 'FAIL: a parent listed opportunities';
  exception when others then
    msg := 'PASS: blocked with: ' || sqlerrm;
  end;
  raise exception '%', msg;
end $$;
```

**Test F: what a tutor receives about a request (must contain NO name, phone, email, address, school)**
```sql
do $$
declare uid uuid; keys text;
begin
  select id into uid from public.teacher_profiles where verification_status = 'approved' limit 1;
  if uid is null then raise exception 'No approved tutor found'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select string_agg(distinct k, ', ') into keys
  from (select jsonb_object_keys(x) k from jsonb_array_elements(public.list_opportunities()) x) t;
  raise exception 'KEYS an opportunity contains: %', coalesce(keys, '(no opportunities yet)');
end $$;
```
Expected keys: budget_basis, budget_max, budget_min, class, areas, created_at, curriculum, days, extra, flags, goals, id, initiated_by, mode, my_status, reference, selected_me, status, subjects, times.

**Test G: what a parent receives about a matching tutor (must contain NO phone, email, gender, id)**
```sql
do $$
declare uid uuid; rid uuid; keys text;
begin
  select parent_id, id into uid, rid from public.tuition_requests order by created_at desc limit 1;
  if rid is null then raise exception 'Create a request first'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select string_agg(distinct k, ', ') into keys
  from (select jsonb_object_keys(x) k from jsonb_array_elements(public.match_tutors_for_request(rid)) x) t;
  raise exception 'KEYS a match contains: %', coalesce(keys, '(no matching tutors yet)');
end $$;
```
Expected keys: avatar_path, display_name, experience_years, fee_amount, fee_basis, flags, highest_qualification, response_status, slug. And `flags` itself holds only yes/no facts.

**Test H: logged-out visitors cannot read messages or requests (expect PASS)**
```sql
do $$
declare msg text;
begin
  set local role anon;
  begin
    perform count(*) from public.contact_messages;
    msg := 'FAIL: anonymous read of contact_messages';
  exception when others then
    msg := 'PASS: blocked with: ' || sqlerrm;
  end;
  raise exception '%', msg;
end $$;
```

**Test I: a visitor CAN send a message (expect PASS: insert allowed)**
```sql
do $$
declare msg text;
begin
  set local role anon;
  begin
    insert into public.contact_messages (name, email, topic, message)
    values ('Security Test', 'security-test@example.com', 'Other enquiry', 'This is a rollback test message.');
    msg := 'PASS: insert allowed (and rolled back)';
  exception when others then
    msg := 'FAIL: ' || sqlerrm;
  end;
  raise exception '%', msg;
end $$;
```

## 5. What Phase 4 does NOT include

- Editing a request after submitting. To change one, use **Start a new request from this one** and cancel the old request.
- Email, SMS or WhatsApp alerts. Notifications are inside the website only.
- Payments or the placement fee. Admins cannot yet confirm, reassign or complete a request on someone's behalf.
- Chat between parent and tutor. After both confirm, they contact each other with the shared phone numbers.
- CAPTCHA on the Contact form. It uses a hidden honeypot field and database limits (3 messages per email per hour, 100 per hour for the whole site, no identical repeats within a day).
- The "no phone numbers in descriptions" check is a best-effort filter. It catches Pakistani mobile numbers, emails and links, but a determined person can still disguise a number.
