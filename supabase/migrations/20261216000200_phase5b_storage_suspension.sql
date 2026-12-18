-- =============================================================================
-- PHASE 5, file 2/2: suspended accounts cannot upload files
-- Run AFTER 20261216000100_phase5_admin.sql. Safe to re-run (idempotent).
--
-- Phase 5 blocks suspended accounts from changing any table, but Storage uploads
-- are checked by the storage policies from Phase 3, which did not know about
-- suspension. Without this file a suspended tutor could still upload pictures
-- into the PUBLIC avatars bucket (reachable by direct link) or into the private
-- documents bucket. This file adds "account is active" to both upload rules.
-- Everything else in those rules is unchanged.
-- =============================================================================

do $guard$
begin
  if to_regclass('public.admin_audit_log') is null then
    raise exception 'Run 20261216000100_phase5_admin.sql first. Nothing was changed.';
  end if;
end $guard$;

-- True when the caller's own account is active (not suspended).
create or replace function public.my_account_is_active()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and account_status = 'active'
  );
$$;

revoke all on function public.my_account_is_active() from public, anon;
grant execute on function public.my_account_is_active() to authenticated;

drop policy if exists "avatars_insert_own" on storage.objects;
create policy "avatars_insert_own" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'teacher-avatars'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and public.is_teacher()
    and public.my_account_is_active()
  );

drop policy if exists "verification_docs_insert_own" on storage.objects;
create policy "verification_docs_insert_own" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'teacher-verification-documents'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and public.is_teacher()
    and public.teacher_can_edit_submission()
    and public.my_account_is_active()
  );

notify pgrst, 'reload schema';
