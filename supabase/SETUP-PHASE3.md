# Phase 3 setup: teacher onboarding, documents and verification

Phase 1 and Phase 2 must already be working (Phase 2 SQL run, an admin account created).
No new environment variables and no new npm packages are needed.

## 1. Run the three SQL files (SQL Editor), IN ORDER, EACH IN A NEW QUERY

Open each file from `supabase/migrations/`, copy everything, paste, **Run**. Wait for "Success" before the next one.

| Order | File | What it does |
|---|---|---|
| 1 | `20261017000100_phase3a_status_values.sql` | Adds the new review statuses. **Run alone.** |
| 2 | `20261017000200_phase3b_teacher_onboarding.sql` | New columns and tables, security rules, review functions, updated public view |
| 3 | `20261017000300_phase3c_storage.sql` | Creates the two Storage buckets and their access rules |
| 4 | `20261017000400_phase3d_fix_policy_recursion.sql` | **Only if you ran an earlier copy of file 2.** Fixes error `42P17 infinite recursion detected in policy` when adding a qualification or document. Harmless if run anyway. |

Why three files: Postgres will not let a new status value be used in the same step that creates it, so file 1 must finish first.
All three are safe to run again.

If file 2 says `unsafe use of new value "submitted" of enum type`, file 1 did not finish. Run file 1 alone, then file 2 again.

### Check it worked
- **Table Editor**: new tables `teacher_qualifications`, `teacher_documents`, `teacher_review_events`, each with **RLS enabled**.
- **Storage**: two buckets.
  - `teacher-avatars` shows **Public**.
  - `teacher-verification-documents` shows **Private** (no "Public" label). If it says Public, switch it to private immediately.
- Your Phase 2 test tutor (if you approved one) keeps working and stays approved.

### If file 3 fails with a permission error
Some projects do not allow SQL on the `storage` schema. Do it by hand instead:
1. Storage -> **New bucket** -> name `teacher-avatars`, **Public bucket ON**, file size limit `2 MB`, allowed types `image/jpeg, image/png, image/webp`.
2. Storage -> **New bucket** -> name `teacher-verification-documents`, **Public bucket OFF**, file size limit `5 MB`, allowed types `image/jpeg, image/png, image/webp, application/pdf`.
3. Storage -> **Policies**, and create the 7 policies exactly as written in file 3 (same names, same expressions).
Then tell me, and I will help.

## 2. Install and run

```bash
npm install     # nothing new, but safe
npm test        # now runs 3 test files
npm run typecheck
npm run lint
npm run build
npm run dev
```

## 3. How the flow works

1. A teacher registers (`/register?role=teacher`) and logs in. Dashboard shows status **Draft**.
2. **Continue onboarding** opens a 5-step form. Each step saves as a draft (**Save draft** or **Save and continue**).
   - Step 1 personal info and profile photo
   - Step 2 qualifications (several allowed)
   - Step 3 teaching experience
   - Step 4 tuition preferences, availability and fee
   - Step 5 documents and **Submit for review**
3. Required to submit: profile photo, introduction (50+ characters), at least one qualification, subjects/classes/curriculum, mode and availability, a fee, **CNIC front, CNIC back and one degree/education certificate**. Teaching certificates and experience letters are optional.
4. Submitting locks the application (status **Submitted**). The teacher cannot edit while it is reviewed.
5. An admin opens **/admin -> Review applications**, reads the application, opens the private documents (links last 5 minutes), then:
   - **Start review** (submitted -> under review)
   - **Approve** (profile becomes public)
   - **Request changes** or **Reject** (note of at least 10 characters; the teacher sees it)
6. After "changes requested" or "rejected" the teacher edits and submits again.
7. Approved teachers appear on `/find-a-tutor` and their profile page. If an approved teacher edits public details, the profile goes back to **Changes requested** and disappears from listings until re-approved.

What is public: display name, photo, introduction, qualifications (title, institution, year), experience, subjects, classes, curriculum, mode, areas, and the fee **only if the teacher ticks "show my fee"**.
What is never public: CNIC and all documents, phone, email, full legal name, gender, availability, travel distance, review notes.

## 4. Test it yourself (about 15 minutes)

You need: your admin account, and one tutor account (you can reuse the one from Phase 2).

1. Log in as the **tutor** -> `/dashboard/teacher`. If the account was approved in Phase 2 by SQL, first reset it so you can test the whole flow (SQL Editor):
   ```sql
   update public.teacher_profiles set verification_status = 'draft'
   where id = (select id from public.profiles where email = lower('TUTOR-EMAIL@example.com'));
   ```
2. Complete steps 1 to 5. Try these on purpose:
   - upload a `.txt` or `.exe` renamed to `.jpg` -> must be refused
   - upload a file over the size limit -> must be refused with the limit shown
   - leave a required field empty -> inline error under that field
   - type something, then click another step -> "unsaved changes" confirmation
3. Upload CNIC front, CNIC back, a degree (any real photo or PDF you own; do not use someone else's documents).
4. Step 5 -> **Submit for review**. Dashboard shows **Submitted**; the forms are now read-only.
5. Log in as the **admin** (use a private window) -> `/admin/teachers`. Open the application, open a document link, then try **Reject** with a short note: the app must ask for at least 10 characters.
6. Choose **Request changes** with a proper note. As the tutor, refresh: status **Changes requested** and the note is shown. Fix something, submit again.
7. As admin: **Start review**, then **Approve**.
8. Open `/find-a-tutor` while logged out: the tutor now appears with the photo (the page can take up to 5 minutes on the home page; search is immediate).

## 5. Verify the security rules (SQL Editor)

Each test ends with a deliberate red error that carries the result, and changes nothing. `PASS` is what you want.

**Test A: a parent cannot see any teacher data (expect 0, 0, 0, 0)**
```sql
do $$
declare uid uuid; a int; b int; c int; d int;
begin
  select id into uid from public.profiles where role = 'parent' order by created_at limit 1;
  if uid is null then raise exception 'No parent account found'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
  select count(*) into a from public.teacher_profiles;
  select count(*) into b from public.teacher_documents;
  select count(*) into c from public.teacher_qualifications;
  select count(*) into d from public.teacher_review_events;
  raise exception 'RESULT: teacher_profiles=%, documents=%, qualifications=%, events=% (all must be 0)', a, b, c, d;
end $$;
```

**Test B: a teacher cannot approve themselves (expect PASS)**
```sql
do $$
declare uid uuid; msg text;
begin
  select id into uid from public.profiles where role = 'teacher' order by created_at limit 1;
  if uid is null then raise exception 'No teacher account found'; end if;
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    update public.teacher_profiles set verification_status = 'approved' where id = uid;
    msg := 'FAIL: a teacher changed their own status';
  exception when others then
    msg := 'PASS: blocked with: ' || sqlerrm;
  end;
  raise exception '%', msg;
end $$;
```

**Test C: a non-admin cannot use the review function (expect PASS ... Administrator access required)**
```sql
do $$
declare uid uuid; msg text;
begin
  select id into uid from public.profiles where role <> 'admin' order by created_at limit 1;
  perform set_config('request.jwt.claims', json_build_object('sub', uid, 'role', 'authenticated')::text, true);
  set local role authenticated;
  begin
    perform public.admin_review_teacher(uid, 'approve', null);
    msg := 'FAIL: a non-admin ran the review function';
  exception when others then
    msg := 'PASS: blocked with: ' || sqlerrm;
  end;
  raise exception '%', msg;
end $$;
```

**Test D: logged-out visitors cannot read documents or review data (expect PASS)**
```sql
do $$
declare msg text;
begin
  set local role anon;
  begin
    perform count(*) from public.teacher_documents;
    msg := 'FAIL: anonymous read of teacher_documents';
  exception when others then
    msg := 'PASS: blocked with: ' || sqlerrm;
  end;
  raise exception '%', msg;
end $$;
```

**Test E: the documents bucket is private (expect: teacher-verification-documents = false)**
```sql
select id, public, file_size_limit, allowed_mime_types from storage.buckets
where id in ('teacher-avatars', 'teacher-verification-documents');
```
`teacher-avatars` must be `true`, `teacher-verification-documents` must be `false`.

**Test F: the public view shows only safe columns**
```sql
select column_name from information_schema.columns
where table_schema = 'public' and table_name = 'public_tutor_profiles' order by ordinal_position;
```
The list must NOT contain: id, email, phone, gender, available_days, rejection_reason, reviewed_by, submitted_at.

## 6. Known limits of Phase 3

- File type and size are enforced by Storage, and the app also checks the first bytes of each file. Files are not scanned for viruses.
- Approved teachers cannot add or remove documents and qualifications (they are locked after approval). Corrections need an admin to request changes first.
- No email or in-app notification is sent when a decision is made; the teacher sees it on the dashboard.
- Photos are not resized or stripped of metadata. Ask teachers not to upload photos with location data, or add an image-processing step later.
- Admin screens approve and reject one application at a time; bulk tools, search and reviewer assignment are Phase 5.
- No payments or parent bookings (later phases).
