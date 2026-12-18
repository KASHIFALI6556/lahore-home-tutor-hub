-- =============================================================================
-- 5/5  Create profile rows automatically when someone signs up
-- Safe to re-run (idempotent).
--
-- SECURITY NOTE: the signup form sends `role` in user metadata, and a malicious
-- client can send anything there. This trigger therefore accepts ONLY
-- 'teacher'; everything else (including 'admin') becomes 'parent'.
-- Admins are created manually (see supabase/manual-admin-tasks.sql).
-- Bad optional values are dropped (set to null) instead of failing the signup.
-- =============================================================================

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  meta    jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  v_role  public.user_role :=
            case when meta ->> 'role' = 'teacher'
                 then 'teacher'::public.user_role
                 else 'parent'::public.user_role end;
  v_name  text := nullif(left(btrim(coalesce(meta ->> 'full_name', '')), 100), '');
  v_phone text := nullif(btrim(coalesce(meta ->> 'phone', '')), '');
  v_area  text := nullif(btrim(coalesce(meta ->> 'area', '')), '');
begin
  if v_name  is not null and char_length(v_name) < 2          then v_name  := null; end if;
  if v_phone is not null and v_phone !~ '^\+?[0-9]{10,15}$'   then v_phone := null; end if;
  if v_area  is not null and v_area  !~ '^[a-z0-9-]{1,60}$'   then v_area  := null; end if;

  insert into public.profiles (id, role, full_name, email, phone, terms_accepted_at)
  values (
    new.id, v_role, v_name, new.email, v_phone,
    case when meta ->> 'terms_accepted' = 'true' then now() end
  );

  if v_role = 'teacher' then
    insert into public.teacher_profiles (id, slug, display_name, area)
    values (
      new.id,
      'tutor-' || substr(replace(new.id::text, '-', ''), 1, 16),
      left(v_name, 60),
      v_area
    );
  else
    insert into public.parent_profiles (id, area) values (new.id, v_area);
  end if;

  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Keep profiles.email in sync when a user changes their email.
create or replace function public.handle_user_email_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles set email = new.email where id = new.id;
  return new;
end;
$$;

revoke all on function public.handle_user_email_change() from public, anon, authenticated;

drop trigger if exists on_auth_user_email_changed on auth.users;
create trigger on_auth_user_email_changed
  after update of email on auth.users
  for each row
  when (old.email is distinct from new.email)
  execute function public.handle_user_email_change();
