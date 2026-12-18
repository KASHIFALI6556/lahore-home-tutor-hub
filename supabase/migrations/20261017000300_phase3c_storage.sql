-- =============================================================================
-- PHASE 3, file 3/3: Storage buckets and access rules
-- Run AFTER file 2, in a NEW query. Safe to re-run.
--
--  teacher-avatars                  PUBLIC  (profile photos shown on tutor pages)
--  teacher-verification-documents   PRIVATE (CNIC, degrees, certificates)
--
-- File layout:  <teacher user id>/...   so a policy can check the first folder.
-- Size and type limits are enforced by Storage itself, not just by the browser.
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('teacher-avatars', 'teacher-avatars', true, 2097152,
     array['image/jpeg', 'image/png', 'image/webp']),
  ('teacher-verification-documents', 'teacher-verification-documents', false, 5242880,
     array['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "avatars_insert_own"  on storage.objects;
drop policy if exists "avatars_select_own"  on storage.objects;
drop policy if exists "avatars_delete_own"  on storage.objects;
drop policy if exists "verification_docs_insert_own"  on storage.objects;
drop policy if exists "verification_docs_select_own"  on storage.objects;
drop policy if exists "verification_docs_select_admin" on storage.objects;
drop policy if exists "verification_docs_delete_own"  on storage.objects;

-- Avatars (public to READ through the public URL; only the teacher can write)
create policy "avatars_insert_own" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'teacher-avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and public.is_teacher()
  );
create policy "avatars_select_own" on storage.objects
  for select to authenticated
  using (bucket_id = 'teacher-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "avatars_delete_own" on storage.objects
  for delete to authenticated
  using (bucket_id = 'teacher-avatars' and (storage.foldername(name))[1] = (select auth.uid())::text);

-- Verification documents (private)
--  * a teacher can add / remove files only in their own folder, and only while their
--    application is editable (not while it is being reviewed)
--  * a teacher can read their own files; an admin can read everyone's (for review)
--  * nobody else, and never anonymous visitors
create policy "verification_docs_insert_own" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'teacher-verification-documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and public.is_teacher()
    and public.teacher_can_edit_submission()
  );
create policy "verification_docs_select_own" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'teacher-verification-documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
create policy "verification_docs_select_admin" on storage.objects
  for select to authenticated
  using (bucket_id = 'teacher-verification-documents' and public.is_admin());
create policy "verification_docs_delete_own" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'teacher-verification-documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and public.teacher_can_edit_submission()
  );
