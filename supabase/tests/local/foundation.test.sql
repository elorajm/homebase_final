-- Foundation migration tests. For local verification only.
--
-- Run after auth-stub.sql and the migration, against a throwaway database.
-- Each check runs as the `authenticated` role with the JWT subject set, so
-- row-level security and column grants are exercised exactly as a client would
-- hit them. Failed assertions stop the run because of ON_ERROR_STOP.

\set ON_ERROR_STOP on

\set sam   '00000000-0000-4000-8000-00000000000a'
\set alex  '00000000-0000-4000-8000-00000000000b'
\set riley '00000000-0000-4000-8000-00000000000c'
\set dana  '00000000-0000-4000-8000-00000000000d'

-- ---------------------------------------------------------------------------
-- Setup as the database owner: users are created by the auth service on
-- Supabase. The insert fires the profile trigger.
-- ---------------------------------------------------------------------------

insert into auth.users (id, email, raw_user_meta_data) values
  (:'sam', 'sam@example.com', '{"display_name": "  Sam Rivera  "}'),
  (:'alex', 'alex@example.com', '{}'),
  (:'riley', 'riley@example.com', '{"display_name": "Riley"}');

do $$
begin
  assert (select display_name from public.profiles where id = '00000000-0000-4000-8000-00000000000a') = 'Sam Rivera',
    'display name should be trimmed from sign-up metadata';
  assert (select display_name from public.profiles where id = '00000000-0000-4000-8000-00000000000b') = 'Household member',
    'missing display name should fall back to a neutral default';
  raise notice 'PASS profile creation from sign-up metadata';
end $$;

-- ---------------------------------------------------------------------------
-- Household creation by the creator, as the authenticated role
-- ---------------------------------------------------------------------------

set role authenticated;
select set_config('request.jwt.claim.sub', :'sam', false);
select public.create_household('Rivera House', 'America/Denver', 'usd') as h1 \gset

select set_config('request.jwt.claim.sub', :'alex', false);
select public.create_household('Oak Street Duplex', 'America/Chicago', 'USD') as h2 \gset

do $$
begin
  assert (select count(*) from public.households) = 1, 'Alex should see only his household';
  assert (select count(*) from public.household_members) = 1, 'Alex should see only his membership';
  raise notice 'PASS creator becomes the only member of a new household';
end $$;

select set_config('request.jwt.claim.sub', :'sam', false);
do $$
begin
  assert (select role::text from public.household_members where user_id = '00000000-0000-4000-8000-00000000000a') = 'admin',
    'creator should be the admin';
  assert (select currency_code from public.households) = 'USD', 'currency should be normalized to upper case';
  assert (select count(*) from public.households) = 1, 'Sam should see only his household';
  raise notice 'PASS creator is admin and the currency is normalized';
end $$;

-- ---------------------------------------------------------------------------
-- Cross-household isolation
-- ---------------------------------------------------------------------------

select set_config('request.jwt.claim.sub', :'alex', false);
do $$
declare
  h1 uuid := (select id from public.households where name = 'Oak Street Duplex');
  other uuid;
  updated int;
begin
  select id into other from public.households where id <> h1;
  assert other is null, 'Alex should not see any household other than his own';

  -- Sam's household is invisible to Alex, so the update matches nothing.
  update public.households set name = 'Hijacked' where name = 'Rivera House';
  get diagnostics updated = row_count;
  assert updated = 0, 'updating another household should match no rows';

  begin
    insert into public.household_members (household_id, user_id, role)
    values ((select id from public.households where name = 'Oak Street Duplex'),
            '00000000-0000-4000-8000-00000000000a', 'admin');
    raise exception 'EXPECTED_DENIAL';
  exception when insufficient_privilege then
    null;
  end;

  begin
    insert into public.households (name) values ('Direct insert');
    raise exception 'EXPECTED_DENIAL';
  exception when insufficient_privilege then
    null;
  end;

  assert (select count(*) from public.profiles where id = '00000000-0000-4000-8000-00000000000a') = 0,
    'Alex should not see Sam, who shares no household with him';
  raise notice 'PASS cross-household reads, updates, and inserts are blocked';
end $$;

reset role;
do $$
begin
  assert (select name from public.households where id = (select id from public.households where name = 'Oak Street Duplex')) = 'Oak Street Duplex',
    'the owner view should show the household name unchanged';
  assert not exists (select 1 from public.households where name = 'Hijacked'), 'no household should have been renamed';
  assert not exists (select 1 from public.households where name = 'Direct insert'), 'no direct household insert should exist';
end $$;

-- ---------------------------------------------------------------------------
-- Housemates: a member joins (simulating a future invitation redemption)
-- ---------------------------------------------------------------------------

insert into public.household_members (household_id, user_id, role)
select id, '00000000-0000-4000-8000-00000000000c', 'member'
from public.households where name = 'Rivera House';

set role authenticated;
select set_config('request.jwt.claim.sub', :'riley', false);
do $$
declare
  updated int;
begin
  assert (select count(*) from public.households) = 1, 'Riley should see his household';
  assert (select count(*) from public.profiles where id = '00000000-0000-4000-8000-00000000000a') = 1,
    'Riley should see the profile of a housemate';
  assert (select count(*) from public.profiles where id = '00000000-0000-4000-8000-00000000000b') = 0,
    'Riley should not see a profile from a household he does not share';

  -- Members cannot promote themselves: the update matches no rows under RLS.
  update public.household_members set role = 'admin' where user_id = '00000000-0000-4000-8000-00000000000c';
  get diagnostics updated = row_count;
  assert updated = 0, 'a member must not be able to change roles';

  begin
    update public.household_members set user_id = '00000000-0000-4000-8000-00000000000b'
    where user_id = '00000000-0000-4000-8000-00000000000c';
    raise exception 'EXPECTED_DENIAL';
  exception when insufficient_privilege then
    null;
  end;

  begin
    update public.households set created_by = '00000000-0000-4000-8000-00000000000c';
    raise exception 'EXPECTED_DENIAL';
  exception when insufficient_privilege then
    null;
  end;

  begin
    update public.profiles set id = '00000000-0000-4000-8000-00000000000b'
    where id = '00000000-0000-4000-8000-00000000000c';
    raise exception 'EXPECTED_DENIAL';
  exception when insufficient_privilege then
    null;
  end;

  update public.profiles set display_name = 'Riley R.' where id = '00000000-0000-4000-8000-00000000000c';
  get diagnostics updated = row_count;
  assert updated = 1, 'users should be able to edit their own display name';
  raise notice 'PASS members cannot change roles, keys, or other users'' profiles';
end $$;

reset role;
do $$
begin
  assert (select role::text from public.household_members where user_id = '00000000-0000-4000-8000-00000000000c') = 'member',
    'Riley should still be a member';
end $$;

-- ---------------------------------------------------------------------------
-- Admin operations, and the last-admin rule
-- ---------------------------------------------------------------------------

set role authenticated;
select set_config('request.jwt.claim.sub', :'sam', false);
do $$
declare
  updated int;
begin
  update public.household_members set role = 'admin' where user_id = '00000000-0000-4000-8000-00000000000c';
  get diagnostics updated = row_count;
  assert updated = 1, 'an admin should be able to promote a member';

  begin
    update public.household_members set user_id = '00000000-0000-4000-8000-00000000000b'
    where user_id = '00000000-0000-4000-8000-00000000000c';
    raise exception 'EXPECTED_DENIAL';
  exception when insufficient_privilege then
    null;
  end;

  update public.households set name = 'Rivera House Updated';
  get diagnostics updated = row_count;
  assert updated = 1, 'an admin should be able to rename the household';
  raise notice 'PASS admins can manage roles and details, but not reassign membership keys';
end $$;

-- Riley is now an admin, so Sam is no longer the only one. Sam can step down.
do $$
declare
  updated int;
begin
  update public.household_members set role = 'member' where user_id = '00000000-0000-4000-8000-00000000000a';
  get diagnostics updated = row_count;
  assert updated = 1, 'an admin can step down while another admin remains';
end $$;

-- Riley is now the only admin, so he cannot demote or remove himself.
select set_config('request.jwt.claim.sub', :'riley', false);
do $$
begin
  begin
    update public.household_members set role = 'member' where user_id = '00000000-0000-4000-8000-00000000000c';
    raise exception 'EXPECTED_LAST_ADMIN_BLOCK';
  exception when sqlstate 'P0001' then
    assert sqlerrm = 'LAST_ADMIN_REQUIRED', 'the last-admin error should carry its code';
  end;

  begin
    delete from public.household_members where user_id = '00000000-0000-4000-8000-00000000000c';
    raise exception 'EXPECTED_LAST_ADMIN_BLOCK';
  exception when sqlstate 'P0001' then
    assert sqlerrm = 'LAST_ADMIN_REQUIRED', 'removing the last admin should be blocked';
  end;
  raise notice 'PASS the last admin cannot be demoted or removed';
end $$;

-- ---------------------------------------------------------------------------
-- Leaving a household, and deleting it, as an admin
-- ---------------------------------------------------------------------------

select set_config('request.jwt.claim.sub', :'sam', false);
do $$
declare
  deleted int;
begin
  -- Sam is a member now, so he can leave without touching the admin rule.
  delete from public.household_members where user_id = '00000000-0000-4000-8000-00000000000a';
  get diagnostics deleted = row_count;
  assert deleted = 1, 'a member should be able to leave';
end $$;

-- Riley, the only admin, deletes the household. Its membership rows cascade,
-- which the last-admin rule must allow.
select set_config('request.jwt.claim.sub', :'riley', false);
do $$
declare
  deleted int;
begin
  delete from public.households where name = 'Rivera House Updated';
  get diagnostics deleted = row_count;
  assert deleted = 1, 'the only admin should be able to delete the household';
  raise notice 'PASS leaving and deleting a household behave as designed';
end $$;

reset role;
do $$
begin
  assert (select count(*) from public.household_members where household_id = (
    select id from public.households where name = 'Oak Street Duplex')) = 1,
    'other households should be unaffected by the cascade';
end $$;

-- ---------------------------------------------------------------------------
-- Anonymous visitors have no access at all
-- ---------------------------------------------------------------------------

set role anon;
do $$
begin
  begin
    perform 1 from public.households;
    raise exception 'EXPECTED_DENIAL';
  exception when insufficient_privilege then
    null;
  end;

  begin
    perform public.create_household('Anonymous house');
    raise exception 'EXPECTED_DENIAL';
  exception when insufficient_privilege then
    null;
  end;
  raise notice 'PASS anonymous access is denied';
end $$;

-- ---------------------------------------------------------------------------
-- Input validation inside create_household
-- ---------------------------------------------------------------------------

set role authenticated;
select set_config('request.jwt.claim.sub', :'alex', false);
do $$
begin
  begin
    perform public.create_household('Valid name', 'Mars/Olympus', 'USD');
    raise exception 'EXPECTED_REJECTION';
  exception when invalid_parameter_value then
    assert sqlerrm = 'INVALID_TIME_ZONE', 'an unknown time zone should be rejected';
  end;

  begin
    perform public.create_household('   ', 'UTC', 'USD');
    raise exception 'EXPECTED_REJECTION';
  exception when invalid_parameter_value then
    assert sqlerrm = 'INVALID_NAME', 'a blank name should be rejected';
  end;

  begin
    perform public.create_household(repeat('x', 81), 'UTC', 'USD');
    raise exception 'EXPECTED_REJECTION';
  exception when invalid_parameter_value then
    assert sqlerrm = 'INVALID_NAME', 'a name over 80 characters should be rejected';
  end;

  begin
    perform public.create_household('Bad currency', 'UTC', 'US');
    raise exception 'EXPECTED_REJECTION';
  exception when check_violation then
    null;
  end;

  raise notice 'PASS create_household rejects invalid time zones, names, and currencies';
end $$;

select set_config('request.jwt.claim.sub', '', false);
do $$
begin
  begin
    perform public.create_household('No user', 'UTC', 'USD');
    raise exception 'EXPECTED_REJECTION';
  exception when sqlstate '28000' then
    null;
  end;
  raise notice 'PASS create_household requires a signed-in user';
end $$;

-- ---------------------------------------------------------------------------
-- Profile creation for a new sign-up with a long display name
-- ---------------------------------------------------------------------------

reset role;
insert into auth.users (id, email, raw_user_meta_data) values
  (:'dana', 'dana@example.com', jsonb_build_object('display_name', repeat('d', 60)));

do $$
begin
  assert (select length(display_name) from public.profiles where id = '00000000-0000-4000-8000-00000000000d') = 50,
    'display names should be limited to 50 characters';
  raise notice 'PASS long display names are truncated at sign-up';
end $$;

-- ---------------------------------------------------------------------------
-- Every application table has row-level security enabled
-- ---------------------------------------------------------------------------

do $$
begin
  assert (select count(*) from pg_class c
          join pg_namespace n on n.oid = c.relnamespace
          where n.nspname = 'public'
            and c.relname in ('profiles', 'households', 'household_members')
            and c.relrowsecurity) = 3,
    'row-level security must be enabled on every application table';
  raise notice 'PASS row-level security is enabled on all application tables';
end $$;

-- ---------------------------------------------------------------------------
-- Internal functions are not callable by clients
-- ---------------------------------------------------------------------------

set role authenticated;
select set_config('request.jwt.claim.sub', :'alex', false);
do $$
begin
  begin
    perform public.ensure_profile('00000000-0000-4000-8000-00000000000c');
    raise exception 'EXPECTED_DENIAL';
  exception when insufficient_privilege then
    null;
  end;

  begin
    perform public.guard_household_member();
    raise exception 'EXPECTED_DENIAL';
  exception when insufficient_privilege then
    null;
  end;

  raise notice 'PASS internal functions are not executable by clients';
end $$;
reset role;
