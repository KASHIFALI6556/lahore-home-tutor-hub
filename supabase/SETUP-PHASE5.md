# Phase 5 setup: admin dashboard and platform management

Phases 1 to 4 must already be working. **No new environment variables and no new npm packages.**
The app never uses a service_role / secret key, in the browser or on the server.

## 0. One fix to Phase 4 (only if Phase 4 failed for you)

`20261018000100_phase4a_requests_tables.sql` created a function before the `notifications` table it uses,
which fails on a fresh database with `relation "public.notifications" does not exist`. The file is now in
the right order. If Phase 4 never ran successfully, run the three Phase 4 files again, in order, first.
If Phase 4 already works, you do not need to do anything.

Quick check (must say `true`):
```sql
select to_regclass('public.notifications') is not null and to_regclass('public.tuition_requests') is not null as phase4_ok;
```

## 1. Run the Phase 5 SQL files (SQL Editor)

| File (in `supabase/migrations/`) | What it does |
|---|---|
| `20261216000100_phase5_admin.sql` | Account suspension, activity log, request history, admin functions, reports |
| `20261216000200_phase5b_storage_suspension.sql` | Run second. Suspended tutors can no longer upload photos or documents |

Run the two files in order, each in a new query: copy the whole file, paste into **Supabase → SQL Editor → New query**, click **Run**, wait for "Success".
Both are safe to run again. The first does not delete or change existing data (it only adds columns, tables,
functions and a starting history row for requests that already exist).

**Do not re-run older files after Phase 5.** The older Phase 2, 3 and 4 files that Phase 5 improved now stop
with a `STOP: Phase 5 is already installed` (or `Phase 3 or later`) message and change nothing. This protects
you from accidentally bringing back the weaker versions. If you ever must re-run one, run both Phase 5 files again straight after.

### Check it worked
```sql
select 'column profiles.account_status' as item,
       exists (select 1 from information_schema.columns where table_schema='public' and table_name='profiles' and column_name='account_status') as ok
union all select 'table admin_audit_log', to_regclass('public.admin_audit_log') is not null
union all select 'table tuition_request_events', to_regclass('public.tuition_request_events') is not null
union all select 'function admin_dashboard_stats', exists (select 1 from pg_proc where proname = 'admin_dashboard_stats')
union all select 'function admin_set_account_status', exists (select 1 from pg_proc where proname = 'admin_set_account_status')
union all select 'function admin_request_action', exists (select 1 from pg_proc where proname = 'admin_request_action')
union all select 'function admin_report_stats', exists (select 1 from pg_proc where proname = 'admin_report_stats');
```
Every line must say `true`.

## 2. Create the first admin (safely)

There is **no admin sign-up page** and the website can never make anyone an admin. The only way is the
SQL Editor, which only the Supabase project owner can open.

1. Register normally on `/register` **as a parent** with the email you will use as admin. Use a strong,
   unique password.
2. Open the confirmation email and confirm it (or, while "Confirm email" is still OFF for testing, just log in once).
3. In the SQL Editor, run block 1 of `supabase/manual-admin-tasks.sql` with your email. It only promotes a
   **parent** account whose email is confirmed, and it returns exactly 1 row when it worked.
4. Log out and log in again. You land on `/admin`.

Never make a tutor account an admin (its tutor profile would stay behind). Keep the admin list short:
admins can open every tutor's CNIC and every parent's contact details. To remove admin rights, see the
same file. Admin accounts cannot be suspended from the dashboard; that is deliberate.

## 3. Run and test

```bash
npm install
npm test
npm run typecheck
npm run lint
npm run build
npm run dev
```

### Try every section (about 20 minutes)
Use your admin account, a parent account and an approved tutor account (separate private windows).

1. **Overview** `/admin`: numbers match your data. Every card opens the list behind it.
2. **Tutors** `/admin/teachers`: "Needs review" is the default. Search by a subject (e.g. `maths`), an area
   (`johar town`), a phone number or a university name. Open a tutor: documents open with 5-minute links.
   Approve or reject (reject needs a reason). The decision appears in **Activity log**.
3. **Users** `/admin/users`: filter by role and status. Open the parent: their requests are listed.
4. **Suspend** the tutor (reason at least 10 characters). Check that:
   - the tutor disappears from `/find-a-tutor` and from the parent's matches;
   - if the parent had selected this tutor, the request goes back to "Tutors responded" or "Open" and the parent is notified;
   - logging in as the tutor shows "Your account is suspended" with your reason;
   - the activity log shows "Account suspended".
   Then **Reactivate**.
5. **Requests** `/admin/requests`: search by reference, filter by status. Open a request: requirements, private
   details, tutor responses with match score, potential matches (read-only) and the **status history**
   showing who changed what and when. Try an action that is not allowed (it is not offered), then
   cancel a test request with a reason.
6. **Messages** `/admin/messages`: mark a message In progress, then Resolved.
7. **Reports** `/admin/reports`: switch between 6, 12 and 24 months.
8. **Settings** `/admin/settings`: change your name. Email and role cannot be changed.
9. As the **parent**, open `/admin`: you are sent to your own dashboard.
10. Resize the browser to phone width: the sidebar becomes a **Menu** button.

## 4. Verify the security rules (SQL Editor)

Like Phase 4, each test ends with a red error that carries the result and changes nothing.

**Test J: a parent cannot call admin functions (expect PASS)**
```sql
do $$
declare uid uuid; msg text;
begin
  select id into uid from public.profiles where role = 'parent' order by created_at limit 1;
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    perform public.admin_list_users();
    msg := 'FAIL: a parent listed users';
  exception when others then
    msg := 'PASS: blocked with: ' || sqlerrm;
  end;
  raise exception '%', msg;
end $$;
```

**Test K: a user cannot un-suspend or promote themselves (expect PASS)**
```sql
do $$
declare uid uuid; msg text;
begin
  select id into uid from public.profiles where role = 'parent' order by created_at limit 1;
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    update public.profiles set account_status = 'active', role = 'admin' where id = uid;
    msg := 'FAIL: a user changed their own status or role';
  exception when others then
    msg := 'PASS: blocked with: ' || sqlerrm;
  end;
  raise exception '%', msg;
end $$;
```

**Test L: nobody can read the activity log except admins (expect 0)**
```sql
do $$
declare uid uuid; n int;
begin
  select id into uid from public.profiles where role = 'teacher' order by created_at limit 1;
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into n from public.admin_audit_log;
  raise exception 'RESULT: a tutor sees % activity log rows (must be 0)', n;
end $$;
```

**Test M: even an admin cannot edit or delete the activity log from the app (expect PASS)**
```sql
do $$
declare uid uuid; msg text;
begin
  select id into uid from public.profiles where role = 'admin' order by created_at limit 1;
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    delete from public.admin_audit_log;
    msg := 'FAIL: the activity log could be deleted';
  exception when others then
    msg := 'PASS: blocked with: ' || sqlerrm;
  end;
  raise exception '%', msg;
end $$;
```

**Test N: visitors cannot see suspended tutors (expect 0)**
```sql
select count(*) as suspended_tutors_visible_publicly
from public.public_tutor_profiles v
join public.teacher_profiles tp on tp.slug = v.slug
join public.profiles p on p.id = tp.id
where p.account_status = 'suspended';
```

## 5. Deleting an account

Deleting cannot be undone, so there is no delete button. The user page in the admin dashboard shows
exactly what would be deleted. The safe process:

1. **Suspend** the account first (stops all activity, keeps the data).
2. In **Tuition requests**, cancel or complete any active arrangement involving the account, so the other
   side is notified. (The user page warns you if there are any.)
3. If it is a tutor: **Storage** → delete the folder named with the user's id in both
   `teacher-verification-documents` and `teacher-avatars`. Files are not deleted automatically.
4. **Authentication → Users** → find the email → delete the user.

What happens in the database when the user is deleted (existing relationships, unchanged):
- deleted with them: profile, parent/tutor profile, qualifications, document records, their tuition
  requests with the private contact details, their responses and notifications;
- kept: requests they were selected for (the selection is cleared), request history rows and the activity log
  (the person's id stays as a reference only; an admin's name is removed if the admin is deleted).

Decide and write down in your privacy policy how long you keep data, and handle deletion requests this way.

## 6. What Phase 5 does NOT include

- **Payments, commission, revenue or earnings.** None are tracked, so none are reported. (Later phase.)
- **Blocking sign-in itself.** A suspended person can still log in, but every page sends them to
  "Your account is suspended", and the database refuses every change they try. To stop sign-in completely,
  delete the user (section 5).
- **A suspended tutor can still upload a profile photo file** directly to Storage (they cannot attach it to
  their profile). Storage policies are unchanged from Phase 3.
- **Changing roles or creating admins from the dashboard.** Deliberately SQL Editor only.
- **Assigning a tutor to a request.** Admins can see potential matches, but only the parent selects; an admin can
  confirm for the selected tutor after speaking to them.
- **Email/SMS alerts to admins.** Waiting items show as badges in the sidebar and on the overview.
- **Admin pages are in English only.**
