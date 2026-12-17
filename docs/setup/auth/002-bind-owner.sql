-- Run privately as database owner. Replace the email placeholder in the query.
-- The address is reserved now; the UUID is bound only after verified signup.
begin;
do $$
declare
  owner_email text := lower('OWNER_VERIFIED_EMAIL');
  owner_id uuid;
begin
  if exists(select 1 from webgames_private.portal_owner_reservation where lower(email) <> owner_email)
    or exists(select 1 from webgames_private.portal_owner o join auth.users u on u.id=o.user_id where lower(u.email) <> owner_email) then
    raise exception 'An owner is already bound or reserved; explicit database-owner rotation is required';
  end if;
  insert into webgames_private.portal_owner_reservation(singleton,email)
    values(true,owner_email) on conflict(singleton) do nothing;
  select id into owner_id from auth.users
    where lower(email)=owner_email and email_confirmed_at is not null;
  if owner_id is not null then
    insert into webgames_private.portal_owner(singleton,user_id)
      values(true,owner_id) on conflict(singleton) do nothing;
  end if;
end;
$$;
commit;
