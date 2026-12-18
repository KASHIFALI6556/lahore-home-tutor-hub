-- =============================================================================
-- PHASE 4, file 3/3: Contact Us messages
-- Safe to re-run (idempotent).
--
--  * Anyone (logged in or not) can SEND a message.
--  * Nobody except an admin can READ messages. Visitors cannot read other people's messages.
--  * A database trigger limits how often the same email and the whole site can send.
-- =============================================================================

create table if not exists public.contact_messages (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  email       text not null,
  topic       text not null default 'Other enquiry',
  message     text not null,
  status      text not null default 'new',
  created_at  timestamptz not null default now(),
  constraint contact_name_len     check (char_length(name) between 2 and 100),
  constraint contact_email_fmt    check (char_length(email) <= 254 and email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]{2,}$'),
  constraint contact_topic_valid  check (topic in ('Parent', 'Tutor', 'Other enquiry')),
  constraint contact_message_len  check (char_length(message) between 10 and 2000),
  constraint contact_status_valid check (status in ('new', 'read', 'closed'))
);
create index if not exists contact_messages_created_idx on public.contact_messages (created_at desc);
create index if not exists contact_messages_email_idx   on public.contact_messages (lower(email), created_at desc);

create or replace function public.contact_rate_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select count(*) from public.contact_messages
      where lower(email) = lower(new.email) and created_at > now() - interval '1 hour') >= 3 then
    raise exception 'rate_limited';
  end if;
  if (select count(*) from public.contact_messages where created_at > now() - interval '1 hour') >= 100 then
    raise exception 'busy';
  end if;
  if exists (select 1 from public.contact_messages
             where lower(email) = lower(new.email) and message = new.message and created_at > now() - interval '1 day') then
    raise exception 'duplicate';
  end if;
  return new;
end;
$$;

revoke all on function public.contact_rate_limit() from public, anon, authenticated;

drop trigger if exists contact_messages_rate_limit on public.contact_messages;
create trigger contact_messages_rate_limit
  before insert on public.contact_messages
  for each row execute function public.contact_rate_limit();

alter table public.contact_messages enable row level security;
revoke all on public.contact_messages from anon, authenticated;
grant insert (name, email, topic, message) on public.contact_messages to anon, authenticated;
grant select on public.contact_messages to authenticated;
grant update (status) on public.contact_messages to authenticated;

drop policy if exists contact_insert_anyone  on public.contact_messages;
drop policy if exists contact_select_admin   on public.contact_messages;
drop policy if exists contact_update_admin   on public.contact_messages;

-- Intentionally open for INSERT only; the column grant above limits what can be written,
-- and the trigger above limits how often.
create policy contact_insert_anyone on public.contact_messages
  for insert to anon, authenticated with check (true);
create policy contact_select_admin on public.contact_messages
  for select to authenticated using (public.is_admin());
create policy contact_update_admin on public.contact_messages
  for update to authenticated using (public.is_admin()) with check (public.is_admin());
