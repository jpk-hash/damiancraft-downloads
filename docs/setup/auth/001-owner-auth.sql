-- Run with the database owner's migration connection, never in the browser.
-- Empty by default: registering first never grants administrative access.
begin;
create schema if not exists webgames_private;
revoke all on schema webgames_private from public, anon, authenticated;
create table if not exists webgames_private.portal_owner (
  singleton boolean primary key default true check (singleton),
  user_id uuid not null unique references auth.users(id) on delete restrict
);
alter table webgames_private.portal_owner enable row level security;
revoke all on webgames_private.portal_owner from public, anon, authenticated;

create or replace function public.is_portal_admin()
returns boolean language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from webgames_private.portal_owner o
    join auth.users u on u.id = o.user_id
    where o.singleton and o.user_id = auth.uid()
      and u.email_confirmed_at is not null
  );
$$;
revoke all on function public.is_portal_admin() from public, anon;
grant execute on function public.is_portal_admin() to authenticated;

create or replace function public.portal_admin_overview()
returns jsonb language plpgsql stable security definer set search_path = ''
as $$
begin
  if not public.is_portal_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  return jsonb_build_object(
    'registered_accounts', (select count(*) from auth.users),
    'verified_accounts', (select count(*) from auth.users where email_confirmed_at is not null)
  );
end;
$$;
revoke all on function public.portal_admin_overview() from public, anon;
grant execute on function public.portal_admin_overview() to authenticated;
commit;
