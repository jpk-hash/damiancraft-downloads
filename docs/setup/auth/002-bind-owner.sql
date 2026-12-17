-- Run privately after the owner has registered AND verified their email.
-- Replace the email placeholder in the query before executing. Do not publish the real email.
-- A normal account, user_metadata, browser storage or first signup cannot run this.
begin;
do $$
declare
  owner_id uuid;
begin
  select id into strict owner_id from auth.users
    where lower(email) = lower('OWNER_VERIFIED_EMAIL')
      and email_confirmed_at is not null;
  if exists (select 1 from webgames_private.portal_owner where user_id <> owner_id) then
    raise exception 'An owner is already bound; explicit database-owner rotation is required';
  end if;
  insert into webgames_private.portal_owner(singleton, user_id)
    values (true, owner_id) on conflict (singleton) do nothing;
end;
$$;
commit;
