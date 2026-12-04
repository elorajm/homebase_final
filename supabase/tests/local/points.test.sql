-- Tasks, completions, points, and invitations tests. For local verification only.
--
-- Run after auth-stub.sql, every migration, and foundation.test.sql, against a throwaway
-- database. The foundation tests leave Sam as admin of "Rivera House" (:h1) with Alex and
-- Riley as members, and Dana as a user with no household. Each check runs as the
-- `authenticated` role with the JWT subject set, so RLS and grants apply.

\set ON_ERROR_STOP on

\set sam   '00000000-0000-4000-8000-00000000000a'
\set alex  '00000000-0000-4000-8000-00000000000b'
\set riley '00000000-0000-4000-8000-00000000000c'
\set dana  '00000000-0000-4000-8000-00000000000d'

reset role;
select set_config('request.jwt.claim.sub', '', false);
insert into auth.users (id, email, raw_user_meta_data)
values ('00000000-0000-4000-8000-00000000000d', 'dana@example.com', '{"display_name": "Dana"}')
on conflict (id) do nothing;

-- A fresh household with a UTC time zone keeps "today" predictable in the checks below.
set role authenticated;
select set_config('request.jwt.claim.sub', :'sam', false);
select public.create_household('Points House', 'UTC', 'USD') as ph \gset
select (now() at time zone 'UTC')::date as today \gset
-- psql does not interpolate variables inside dollar-quoted blocks, so stash them as settings.
select set_config('test.ph', :'ph', false), set_config('test.today', :'today'::text, false);

-- ---------------------------------------------------------------------------
-- Invitations: created by an admin, redeemed once per person, generic failures
-- ---------------------------------------------------------------------------

select code as invite_code from public.create_invitation(:'ph', 7, 2) \gset
select set_config('test.code', :'invite_code', false);

do $$
begin
  assert (select count(*) from public.invitations where household_id = current_setting('test.ph')::uuid) = 1,
    'admin should see the invitation they created';
  begin
    perform (select code_hash from public.invitations where household_id = current_setting('test.ph')::uuid);
    raise exception 'the code hash column must not be readable';
  exception when insufficient_privilege then null;
  end;
  raise notice 'PASS invitation created and hash hidden';
end $$;

-- A member (not admin) cannot create or list invitations.
select set_config('request.jwt.claim.sub', :'dana', false);
do $$
begin
  begin
    perform public.create_invitation(current_setting('test.ph')::uuid, 7, 1);
    raise exception 'non-admin should not create invitations';
  exception when others then
    assert sqlerrm = 'FORBIDDEN', 'expected FORBIDDEN, got ' || sqlerrm;
  end;
  raise notice 'PASS non-admin cannot create invitations';
end $$;

-- Dana joins with the code in a different format.
select public.redeem_invitation(lower(replace(:'invite_code', '-', ' '))) as joined \gset
select set_config('test.joined', :'joined', false);
do $$
begin
  assert current_setting('test.joined')::uuid = current_setting('test.ph')::uuid, 'redeem should return the household id';
  assert (select role from public.household_members where household_id = current_setting('test.ph')::uuid and user_id = '00000000-0000-4000-8000-00000000000d') = 'member',
    'redeemed invitations grant the member role';
  begin
    perform public.redeem_invitation(current_setting('test.code'));
    raise exception 'second redemption by the same person should fail';
  exception when others then
    assert sqlerrm = 'ALREADY_MEMBER', 'expected ALREADY_MEMBER, got ' || sqlerrm;
  end;
  begin
    perform public.redeem_invitation('ZZZZ-ZZZZ-ZZZZ-ZZZZ');
    raise exception 'unknown code should fail';
  exception when others then
    assert sqlerrm = 'INVITATION_INVALID', 'expected INVITATION_INVALID, got ' || sqlerrm;
  end;
  raise notice 'PASS invitation redemption and generic failures';
end $$;

-- Riley uses the second and last use; a third person is refused.
select set_config('request.jwt.claim.sub', :'riley', false);
select public.redeem_invitation(:'invite_code');
select set_config('request.jwt.claim.sub', :'alex', false);
do $$
begin
  begin
    perform public.redeem_invitation(current_setting('test.code'));
    raise exception 'exhausted code should fail';
  exception when others then
    assert sqlerrm = 'INVITATION_INVALID', 'expected INVITATION_INVALID, got ' || sqlerrm;
  end;
  raise notice 'PASS exhausted code is refused';
end $$;

-- Admin revokes through the column grant; the row stays for audit.
select set_config('request.jwt.claim.sub', :'sam', false);
update public.invitations set revoked_at = now(), revoked_by = :'sam' where household_id = :'ph';
do $$
begin
  assert (select revoked_at from public.invitations where household_id = current_setting('test.ph')::uuid) is not null,
    'admin should be able to revoke';
  begin
    delete from public.invitations where household_id = current_setting('test.ph')::uuid;
  exception when insufficient_privilege then null;
  end;
  assert (select count(*) from public.invitations where household_id = current_setting('test.ph')::uuid) = 1,
    'invitations are never deleted by clients';
  raise notice 'PASS revoke keeps the row';
end $$;

-- ---------------------------------------------------------------------------
-- Tasks: admins write, members read, non-members see nothing
-- ---------------------------------------------------------------------------

insert into public.tasks (household_id, title, assignee_id, points_value, due_date, recurrence, created_by)
values (:'ph', 'Take out recycling', :'dana', 10, :'today'::date - 14, 'weekly', :'sam')
returning id as weekly_task \gset
select set_config('test.weekly', :'weekly_task', false);

insert into public.tasks (household_id, title, assignee_id, points_value, due_date, recurrence, created_by)
values (:'ph', 'Fix the gate', :'dana', 20, :'today'::date + 3, 'none', :'sam')
returning id as future_task \gset
select set_config('test.future', :'future_task', false);

insert into public.tasks (household_id, title, assignee_id, points_value, due_date, recurrence, created_by)
values (:'ph', 'Water plants', null, 5, :'today'::date, 'none', :'sam')
returning id as unassigned_task \gset
select set_config('test.unassigned', :'unassigned_task', false);

do $$
begin
  begin
    insert into public.tasks (household_id, title, due_date, created_by)
    values (current_setting('test.ph')::uuid, 'Forged author', current_date, '00000000-0000-4000-8000-00000000000d');
    raise exception 'created_by must be the caller';
  exception when insufficient_privilege or check_violation then null;
  end;
  begin
    insert into public.tasks (household_id, title, assignee_id, due_date, created_by)
    values (current_setting('test.ph')::uuid, 'Outsider assignee', '00000000-0000-4000-8000-00000000000b', current_date, '00000000-0000-4000-8000-00000000000a');
    raise exception 'assignee must be a member of the household';
  exception when foreign_key_violation then null;
  end;
  raise notice 'PASS task insert rules';
end $$;

-- Dana (member) cannot create or edit tasks, but can read them.
select set_config('request.jwt.claim.sub', :'dana', false);
do $$
begin
  begin
    insert into public.tasks (household_id, title, due_date, created_by)
    values (current_setting('test.ph')::uuid, 'Member task', current_date, '00000000-0000-4000-8000-00000000000d');
    raise exception 'members should not create tasks';
  exception when insufficient_privilege then null;
  end;
  update public.tasks set title = 'Renamed' where id = current_setting('test.weekly')::uuid;
  assert (select title from public.tasks where id = current_setting('test.weekly')::uuid) = 'Take out recycling',
    'member updates must not apply';
  assert (select count(*) from public.tasks where household_id = current_setting('test.ph')::uuid) = 3,
    'members read every task of the household';
  raise notice 'PASS member task permissions';
end $$;

-- Alex is not a member of Points House and sees nothing.
select set_config('request.jwt.claim.sub', :'alex', false);
do $$
begin
  assert (select count(*) from public.tasks where household_id = current_setting('test.ph')::uuid) = 0,
    'non-members must not see tasks';
  assert (select count(*) from public.task_cards(current_setting('test.ph')::uuid)) = 0,
    'non-members must not see task cards';
  begin
    perform public.complete_task_occurrence(current_setting('test.ph')::uuid, current_setting('test.weekly')::uuid, current_setting('test.today')::date);
    raise exception 'non-member should not complete tasks';
  exception when others then
    assert sqlerrm = 'NOT_FOUND', 'expected NOT_FOUND, got ' || sqlerrm;
  end;
  raise notice 'PASS household isolation';
end $$;

-- ---------------------------------------------------------------------------
-- Schedule rules and task cards
-- ---------------------------------------------------------------------------

select set_config('request.jwt.claim.sub', :'dana', false);
do $$
declare
  anchor date := current_setting('test.today')::date - 14;
begin
  assert public.is_task_occurrence(anchor, 'weekly', anchor + 7), 'weekly occurrence on +7';
  assert not public.is_task_occurrence(anchor, 'weekly', anchor + 8), 'no weekly occurrence on +8';
  assert not public.is_task_occurrence(anchor, 'daily', anchor - 1), 'never before the anchor';
  assert public.is_task_occurrence('2026-01-31', 'monthly', '2026-02-28'), 'monthly clamps to month end';
  assert not public.is_task_occurrence('2026-01-31', 'monthly', '2026-02-27'), 'monthly clamp is exact';
  assert public.next_task_occurrence('2026-01-31', 'monthly', '2026-02-01') = '2026-02-28',
    'next monthly after anchor clamps';
  assert public.next_task_occurrence('2026-01-31', 'monthly', '2026-03-01') = '2026-03-31',
    'next monthly in a long month';
  assert public.next_task_occurrence(anchor, 'none', anchor + 1) is null, 'one-time tasks end';
  assert (select occurrence_date from public.task_cards(current_setting('test.ph')::uuid, current_setting('test.weekly')::uuid)) = anchor,
    'the earliest open occurrence (the anchor, overdue) is shown first';
  assert (select completed from public.task_cards(current_setting('test.ph')::uuid, current_setting('test.future')::uuid)) = false
     and (select occurrence_date from public.task_cards(current_setting('test.ph')::uuid, current_setting('test.future')::uuid)) = current_setting('test.today')::date + 3,
    'future one-time task shows its due date';
  raise notice 'PASS schedule rules and cards';
end $$;

-- ---------------------------------------------------------------------------
-- Completion: assignee earns once; duplicates and future dates are refused
-- ---------------------------------------------------------------------------

do $$
declare
  anchor date := current_setting('test.today')::date - 14;
  r record;
begin
  select * into r from public.complete_task_occurrence(current_setting('test.ph')::uuid, current_setting('test.weekly')::uuid, anchor);
  assert r.points_awarded = 10 and r.assignee_id = '00000000-0000-4000-8000-00000000000d'::uuid, 'assignee earns the points';

  begin
    perform public.complete_task_occurrence(current_setting('test.ph')::uuid, current_setting('test.weekly')::uuid, anchor);
    raise exception 'second completion should fail';
  exception when others then
    assert sqlerrm = 'ALREADY_COMPLETED', 'expected ALREADY_COMPLETED, got ' || sqlerrm;
  end;
  assert (select count(*) from public.point_transactions where household_id = current_setting('test.ph')::uuid) = 1,
    'exactly one award after a duplicate attempt';

  begin
    perform public.complete_task_occurrence(current_setting('test.ph')::uuid, current_setting('test.weekly')::uuid, anchor + 1);
    raise exception 'off-schedule date should fail';
  exception when others then
    assert sqlerrm = 'INVALID_OCCURRENCE', 'expected INVALID_OCCURRENCE, got ' || sqlerrm;
  end;

  begin
    perform public.complete_task_occurrence(current_setting('test.ph')::uuid, current_setting('test.future')::uuid, current_setting('test.today')::date + 3);
    raise exception 'future occurrence should fail';
  exception when others then
    assert sqlerrm = 'OCCURRENCE_IN_FUTURE', 'expected OCCURRENCE_IN_FUTURE, got ' || sqlerrm;
  end;

  -- After completing the anchor, the card moves to the next open occurrence (anchor + 7).
  assert (select occurrence_date from public.task_cards(current_setting('test.ph')::uuid, current_setting('test.weekly')::uuid)) = anchor + 7,
    'card advances to the next open occurrence';
  raise notice 'PASS completion awards once';
end $$;

-- Riley (member, not assignee) cannot complete Dana's task; Sam (admin) can.
select set_config('request.jwt.claim.sub', :'riley', false);
do $$
begin
  begin
    perform public.complete_task_occurrence(current_setting('test.ph')::uuid, current_setting('test.weekly')::uuid, current_setting('test.today')::date - 7);
    raise exception 'other members should not complete the task';
  exception when others then
    assert sqlerrm = 'FORBIDDEN', 'expected FORBIDDEN, got ' || sqlerrm;
  end;
  raise notice 'PASS non-assignee member is refused';
end $$;

select set_config('request.jwt.claim.sub', :'sam', false);
do $$
declare
  r record;
begin
  select * into r from public.complete_task_occurrence(current_setting('test.ph')::uuid, current_setting('test.weekly')::uuid, current_setting('test.today')::date - 7);
  assert r.points_awarded = 10 and r.assignee_id = '00000000-0000-4000-8000-00000000000d'::uuid,
    'admin completion still credits the assignee';
  select * into r from public.complete_task_occurrence(current_setting('test.ph')::uuid, current_setting('test.unassigned')::uuid, current_setting('test.today')::date);
  assert r.points_awarded = 0, 'unassigned tasks award nothing';
  assert (select completed from public.task_cards(current_setting('test.ph')::uuid, current_setting('test.unassigned')::uuid)) = true,
    'completed one-time task shows as done';
  raise notice 'PASS admin completion and zero-point completion';
end $$;

-- ---------------------------------------------------------------------------
-- Reopening reverses exactly once, using the amount that was awarded
-- ---------------------------------------------------------------------------

select set_config('request.jwt.claim.sub', :'dana', false);
update public.tasks set points_value = 99 where id = :'weekly_task'; -- member: silently no-op
select set_config('request.jwt.claim.sub', :'sam', false);
update public.tasks set points_value = 99 where id = :'weekly_task';
do $$
declare
  anchor date := current_setting('test.today')::date - 14;
  reversed integer;
begin
  reversed := public.reopen_task_occurrence(current_setting('test.ph')::uuid, current_setting('test.weekly')::uuid, anchor);
  assert reversed = 10, 'reversal uses the awarded amount, not the current points value';
  begin
    perform public.reopen_task_occurrence(current_setting('test.ph')::uuid, current_setting('test.weekly')::uuid, anchor);
    raise exception 'second reopen should fail';
  exception when others then
    assert sqlerrm = 'NOT_COMPLETED', 'expected NOT_COMPLETED, got ' || sqlerrm;
  end;
  assert (select coalesce(sum(amount), 0) from public.point_transactions
          where household_id = current_setting('test.ph')::uuid and user_id = '00000000-0000-4000-8000-00000000000d') = 10,
    'net points after award, award, reversal should be 10';
  assert (select count(*) from public.point_transactions where kind = 'reversal' and household_id = current_setting('test.ph')::uuid) = 1,
    'exactly one reversal row';
  -- The ledger view joins titles and respects RLS.
  assert (select count(*) from public.point_ledger where household_id = current_setting('test.ph')::uuid and task_title = 'Take out recycling') = 3,
    'ledger view shows the award, award, and reversal';
  -- Completing the reopened occurrence again creates a new award at the current value.
  perform public.complete_task_occurrence(current_setting('test.ph')::uuid, current_setting('test.weekly')::uuid, anchor);
  assert (select coalesce(sum(amount), 0) from public.point_transactions
          where household_id = current_setting('test.ph')::uuid and user_id = '00000000-0000-4000-8000-00000000000d') = 109,
    'a new completion earns a new award';
  raise notice 'PASS reopen reverses once';
end $$;

-- ---------------------------------------------------------------------------
-- The ledger is append-only for clients and the owner alike
-- ---------------------------------------------------------------------------

do $$
begin
  begin
    update public.point_transactions set amount = 1000 where household_id = current_setting('test.ph')::uuid;
  exception when insufficient_privilege then null;
  end;
  begin
    delete from public.point_transactions where household_id = current_setting('test.ph')::uuid;
  exception when insufficient_privilege then null;
  end;
  assert (select max(amount) from public.point_transactions where household_id = current_setting('test.ph')::uuid) = 99,
    'ledger rows must not change';
  raise notice 'PASS ledger immutability (client)';
end $$;

reset role;
do $$
begin
  begin
    delete from public.point_transactions where household_id = current_setting('test.ph')::uuid;
    raise exception 'owner delete without the household path should fail';
  exception when insufficient_privilege then null;
  end;
  raise notice 'PASS ledger immutability (owner)';
end $$;

-- ---------------------------------------------------------------------------
-- Archiving keeps history; deleting the household removes everything, admin only
-- ---------------------------------------------------------------------------

set role authenticated;
select set_config('request.jwt.claim.sub', :'sam', false);
update public.tasks set archived_at = now() where id = :'unassigned_task';
do $$
begin
  assert (select archived_at from public.task_cards(current_setting('test.ph')::uuid, current_setting('test.unassigned')::uuid)) is not null,
    'archived tasks stay readable with their history';
  assert (select count(*) from public.task_completions where task_id = current_setting('test.unassigned')::uuid) = 1,
    'archiving keeps completions';
  begin
    perform public.complete_task_occurrence(current_setting('test.ph')::uuid, current_setting('test.unassigned')::uuid, current_setting('test.today')::date);
    raise exception 'archived task should not be completable';
  exception when others then
    assert sqlerrm = 'NOT_FOUND', 'expected NOT_FOUND, got ' || sqlerrm;
  end;
  raise notice 'PASS archive keeps history';
end $$;

select set_config('request.jwt.claim.sub', :'dana', false);
do $$
begin
  begin
    perform public.delete_household(current_setting('test.ph')::uuid);
    raise exception 'member should not delete the household';
  exception when others then
    assert sqlerrm = 'FORBIDDEN', 'expected FORBIDDEN, got ' || sqlerrm;
  end;
  raise notice 'PASS member cannot delete household';
end $$;

select set_config('request.jwt.claim.sub', :'sam', false);
select public.delete_household(:'ph');
reset role;
do $$
begin
  assert (select count(*) from public.households where id = current_setting('test.ph')::uuid) = 0, 'household deleted';
  assert (select count(*) from public.point_transactions where household_id = current_setting('test.ph')::uuid) = 0,
    'ledger rows go with the household';
  assert (select count(*) from public.task_completions where household_id = current_setting('test.ph')::uuid) = 0,
    'completions go with the household';
  raise notice 'PASS household deletion cascades through the ledger';
end $$;
