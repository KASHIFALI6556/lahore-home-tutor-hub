-- =============================================================================
-- 1/5  Roles + profiles
-- Safe to re-run (idempotent).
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


do $$ begin
  create type public.user_role as enum ('parent', 'teacher', 'admin');
exception when duplicate_object then null;
end $$;

-- Generic updated_at maintenance trigger.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- One row per auth user. Created ONLY by the signup trigger (migration 5),
-- never by the client.
create table if not exists public.profiles (
  id                 uuid primary key references auth.users (id) on delete cascade,
  role               public.user_role not null default 'parent',
  full_name          text,
  email              text,
  phone              text,
  terms_accepted_at  timestamptz,
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now(),
  constraint profiles_full_name_len   check (full_name is null or char_length(full_name) between 2 and 100),
  constraint profiles_email_len       check (email is null or char_length(email) <= 254),
  constraint profiles_phone_format    check (phone is null or phone ~ '^\+?[0-9]{10,15}$')
);

create index if not exists profiles_role_idx on public.profiles (role);

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- Admin check used by RLS policies. SECURITY DEFINER so that reading `profiles`
-- inside a policy on `profiles` does not recurse. It only ever answers about the
-- CALLER (auth.uid()), so it leaks nothing about other users.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- Defence in depth: even if a policy or grant is later loosened by mistake,
-- a logged-in API user can never change identity/role columns.
-- Only trusted contexts (SQL Editor as postgres, service_role) can.
create or replace function public.protect_profile_columns()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if current_user = 'authenticated' then
    if new.id               is distinct from old.id
    or new.role             is distinct from old.role
    or new.email            is distinct from old.email
    or new.terms_accepted_at is distinct from old.terms_accepted_at
    or new.created_at       is distinct from old.created_at then
      raise exception 'These profile fields cannot be changed.' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function public.protect_profile_columns() from public, anon, authenticated;

drop trigger if exists profiles_protect_columns on public.profiles;
create trigger profiles_protect_columns
  before update on public.profiles
  for each row execute function public.protect_profile_columns();
