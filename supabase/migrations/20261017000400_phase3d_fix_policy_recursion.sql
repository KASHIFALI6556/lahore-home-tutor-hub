-- =============================================================================
-- PHASE 3, file 4/4: FIX for "infinite recursion detected in policy" (error 42P17)
-- Run this if you already ran the first version of file 2 and saw that error when
-- adding a qualification or uploading a document. Safe to run more than once.
-- (If you run the corrected file 2 instead, you do not need this file.)
-- =============================================================================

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

drop policy if exists qualifications_insert_own on public.teacher_qualifications;
create policy qualifications_insert_own on public.teacher_qualifications
  for insert to authenticated
  with check (
    teacher_id = (select auth.uid())
    and public.teacher_can_edit_submission()
    and public.my_qualification_count() < 10
  );

drop policy if exists documents_insert_own on public.teacher_documents;
create policy documents_insert_own on public.teacher_documents
  for insert to authenticated
  with check (
    teacher_id = (select auth.uid())
    and public.teacher_can_edit_submission()
    and public.my_document_count() < 15
  );

notify pgrst, 'reload schema';
