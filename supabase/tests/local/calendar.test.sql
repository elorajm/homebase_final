-- Calendar events tests. For local verification only.
--
-- Run after auth-stub.sql, every migration, foundation.test.sql, and points.test.sql, against a
-- throwaway database. The foundation tests leave Sam as admin of "Rivera House" (America/Denver)
-- with Alex and Riley as members, and Dana as a user with no household. Each check runs as the
-- `authenticated` role with the JWT subject set, so RLS and grants apply.

\set ON_ERROR_STOP on

\set sam   '00000000-0000-4000-8000-00000000000a'
\set alex  '00000000-0000-4000-8000-00000000000b'
\set riley '00000000-0000-4000-8000-00000000000c'
\set dana  '00000000-0000-4000-8000-00000000000d'

reset role;
select set_config('request.jwt.claim.sub', '', false);
set role authenticated;
select set_config('request.jwt.claim.sub', :'sam', false);
-- A fresh Denver household keeps the time zone checks below independent of earlier tests.
select public.create_household('Calendar House', 'America/Denver', 'USD') as h1 \gset
select code as invite_code from public.create_invitation(:'h1', 7, 2) \gset
select set_config('request.jwt.claim.sub', :'alex', false);
select public.redeem_invitation(:'invite_code');
reset role;
select set_config('request.jwt.claim.sub', '', false);
select set_config('test.h1', :'h1', false);

set role authenticated;
select set_config('request.jwt.claim.sub', :'sam', false);

-- ---------------------------------------------------------------------------
-- Time zone handling: local wall-clock times become the right instants, and come back
-- ---------------------------------------------------------------------------

select public.save_calendar_event(:'h1', '  Dentist for Alex ', '2026-07-01', false, '15:00', '15:45',
  'Bring the insurance card', 'Maple Dental', :'alex') as e_summer \gset
select public.save_calendar_event(:'h1', 'Winter checkup', '2026-01-15', false, '09:00', '09:30') as e_winter \gset
select public.save_calendar_event(:'h1', 'Late movie', '2026-07-04', false, '23:00', '01:00') as e_late \gset
select public.save_calendar_event(:'h1', 'Independence Day', '2026-07-04', true, null, null, 'Fireworks at dusk') as e_allday \gset
select set_config('test.e_summer', :'e_summer', false), set_config('test.e_winter', :'e_winter', false),
       set_config('test.e_late', :'e_late', false), set_config('test.e_allday', :'e_allday', false);

do $$
declare
  r record;
begin
  -- Denver is UTC-6 in July (MDT) and UTC-7 in January (MST).
  assert (select starts_at from public.calendar_events where id = current_setting('test.e_summer')::uuid)
    = '2026-07-01 21:00:00+00'::timestamptz, 'summer start should be 21:00 UTC';
  assert (select starts_at from public.calendar_events where id = current_setting('test.e_winter')::uuid)
    = '2026-01-15 16:00:00+00'::timestamptz, 'winter start should be 16:00 UTC';
  assert (select title from public.calendar_events where id = current_setting('test.e_summer')::uuid)
    = 'Dentist for Alex', 'title should be trimmed';

  select * into r from public.calendar_events_in_range(current_setting('test.h1')::uuid, '2026-07-01', '2026-07-01');
  assert r.start_time = '15:00' and r.end_time = '15:45' and r.all_day = false and r.ends_next_day = false
    and r.assignee_id = '00000000-0000-4000-8000-00000000000b', 'summer event should read back in Denver time';

  -- An end time before the start time means the event ends after midnight; it stays on its start date.
  select * into r from public.calendar_events_in_range(current_setting('test.h1')::uuid, '2026-07-04', '2026-07-04')
    where id = current_setting('test.e_late')::uuid;
  assert r.event_date = '2026-07-04' and r.start_time = '23:00' and r.end_time = '01:00' and r.ends_next_day,
    'late event should cross midnight and keep its start date';
  assert (select ends_at - starts_at from public.calendar_events where id = current_setting('test.e_late')::uuid)
    = interval '2 hours', 'late event should last two hours';
  assert not exists (
    select 1 from public.calendar_events_in_range(current_setting('test.h1')::uuid, '2026-07-05', '2026-07-05')
    where id = current_setting('test.e_late')::uuid
  ), 'late event should not appear on the next day';

  -- An all-day event covers local midnight to local midnight and has no clock times.
  select * into r from public.calendar_events_in_range(current_setting('test.h1')::uuid, '2026-07-04', '2026-07-04')
    where id = current_setting('test.e_allday')::uuid;
  assert r.all_day and r.start_time is null and r.end_time is null and r.ends_next_day = false,
    'all-day event should have no clock times';
  assert (select starts_at from public.calendar_events where id = current_setting('test.e_allday')::uuid)
    = '2026-07-04 06:00:00+00'::timestamptz, 'all-day start should be local midnight';
  assert (select ends_at from public.calendar_events where id = current_setting('test.e_allday')::uuid)
    = '2026-07-05 06:00:00+00'::timestamptz, 'all-day end should be the next local midnight';

  -- All-day events sort before timed events on the same day.
  select id into r from public.calendar_events_in_range(current_setting('test.h1')::uuid, '2026-07-04', '2026-07-04') limit 1;
  assert r.id = current_setting('test.e_allday')::uuid, 'all-day event should come first';
  raise notice 'PASS time zone conversion, midnight crossing, and all-day events';
end $$;

-- Validation: a timed event needs both times, and a title is required.
do $$
begin
  begin
    perform public.save_calendar_event(current_setting('test.h1')::uuid, 'No times', '2026-07-01', false, null, null);
    raise exception 'timed event without times should fail';
  exception when others then
    assert sqlerrm = 'VALIDATION_FAILED', 'expected VALIDATION_FAILED, got ' || sqlerrm;
  end;
  begin
    perform public.save_calendar_event(current_setting('test.h1')::uuid, '   ', '2026-07-01', true);
    raise exception 'blank title should fail';
  exception when others then
    assert sqlerrm = 'VALIDATION_FAILED', 'expected VALIDATION_FAILED, got ' || sqlerrm;
  end;
  raise notice 'PASS event validation';
end $$;

-- ---------------------------------------------------------------------------
-- Permissions: members read and create; only the creator or an admin changes or deletes
-- ---------------------------------------------------------------------------

select set_config('request.jwt.claim.sub', :'alex', false);
select public.save_calendar_event(:'h1', 'Alex''s study group', '2026-07-02', false, '18:00', '20:00') as e_alex \gset
select set_config('test.e_alex', :'e_alex', false);

do $$
begin
  assert (select count(*) from public.calendar_events_in_range(current_setting('test.h1')::uuid, '2026-07-01', '2026-07-31')) = 4,
    'member should see every household event in July';
  -- Alex did not create the dentist event and is not an admin.
  begin
    perform public.save_calendar_event(current_setting('test.h1')::uuid, 'Hijacked', '2026-07-01', true,
      null, null, null, null, null, current_setting('test.e_summer')::uuid);
    raise exception 'member should not edit another member''s event';
  exception when others then
    assert sqlerrm = 'FORBIDDEN', 'expected FORBIDDEN, got ' || sqlerrm;
  end;
  delete from public.calendar_events where id = current_setting('test.e_summer')::uuid;
  assert exists (select 1 from public.calendar_events where id = current_setting('test.e_summer')::uuid),
    'member delete of another member''s event should affect no rows';
  -- A member cannot forge created_by on a direct insert.
  begin
    insert into public.calendar_events (household_id, title, event_date, all_day, starts_at, ends_at, created_by)
    values (current_setting('test.h1')::uuid, 'Forged', '2026-07-09', true, '2026-07-09', '2026-07-10',
      '00000000-0000-4000-8000-00000000000a');
    raise exception 'insert with another creator should fail';
  exception when insufficient_privilege then null;
  end;
  -- The creator can edit their own event.
  perform public.save_calendar_event(current_setting('test.h1')::uuid, 'Study group (moved)', '2026-07-03', false,
    '18:00', '20:00', null, null, null, current_setting('test.e_alex')::uuid);
  assert (select event_date from public.calendar_events where id = current_setting('test.e_alex')::uuid) = '2026-07-03',
    'creator should be able to move their event';
  raise notice 'PASS member permissions';
end $$;

-- An admin can edit and delete any member's event.
select set_config('request.jwt.claim.sub', :'sam', false);
do $$
begin
  perform public.save_calendar_event(current_setting('test.h1')::uuid, 'Study group (admin edit)', '2026-07-03', false,
    '19:00', '21:00', null, null, '00000000-0000-4000-8000-00000000000b', current_setting('test.e_alex')::uuid);
  assert (select title from public.calendar_events where id = current_setting('test.e_alex')::uuid) = 'Study group (admin edit)',
    'admin should edit a member''s event';
  delete from public.calendar_events where id = current_setting('test.e_alex')::uuid;
  assert not exists (select 1 from public.calendar_events where id = current_setting('test.e_alex')::uuid),
    'admin should delete a member''s event';
  raise notice 'PASS admin permissions';
end $$;

-- A non-member sees nothing and cannot create.
select set_config('request.jwt.claim.sub', :'dana', false);
do $$
begin
  assert (select count(*) from public.calendar_events_in_range(current_setting('test.h1')::uuid, '2026-01-01', '2026-12-31')) = 0,
    'non-member should see no events';
  assert (select count(*) from public.calendar_events where household_id = current_setting('test.h1')::uuid) = 0,
    'non-member should see no rows';
  begin
    perform public.save_calendar_event(current_setting('test.h1')::uuid, 'Intruder', '2026-07-01', true);
    raise exception 'non-member should not create events';
  exception when others then
    assert sqlerrm = 'NOT_FOUND', 'expected NOT_FOUND, got ' || sqlerrm;
  end;
  raise notice 'PASS non-member isolation';
end $$;

-- ---------------------------------------------------------------------------
-- Task occurrences: recurring chores expand onto their dates, with completion state
-- ---------------------------------------------------------------------------

select set_config('request.jwt.claim.sub', :'sam', false);
insert into public.tasks (household_id, title, due_date, recurrence, points_value, assignee_id, created_by)
values (:'h1', 'Daily dishes', '2020-01-01', 'daily', 1, :'sam', :'sam') returning id as t_daily \gset
insert into public.tasks (household_id, title, due_date, recurrence, points_value, created_by)
values (:'h1', 'Weekly bins', '2020-01-02', 'weekly', 2, :'sam') returning id as t_weekly \gset
insert into public.tasks (household_id, title, due_date, recurrence, points_value, created_by)
values (:'h1', 'One-off repair', '2020-01-03', 'none', 5, :'sam') returning id as t_once \gset
insert into public.tasks (household_id, title, due_date, recurrence, points_value, created_by)
values (:'h1', 'Archived chore', '2020-01-01', 'daily', 1, :'sam') returning id as t_archived \gset
update public.tasks set archived_at = now() where id = :'t_archived';
select public.complete_task_occurrence(:'h1', :'t_daily', '2020-01-02');
select set_config('test.t_daily', :'t_daily', false), set_config('test.t_weekly', :'t_weekly', false),
       set_config('test.t_once', :'t_once', false), set_config('test.t_archived', :'t_archived', false);

do $$
declare
  v_rows record;
begin
  -- 2020-01-01 to 2020-01-10: daily gives 10, weekly gives 2 (Jan 2 and Jan 9), once gives 1.
  assert (select count(*) from public.task_occurrences(current_setting('test.h1')::uuid, '2020-01-01', '2020-01-10')
          where task_id = current_setting('test.t_daily')::uuid) = 10, 'daily task should occur every day';
  assert (select array_agg(occurrence_date order by occurrence_date)
          from public.task_occurrences(current_setting('test.h1')::uuid, '2020-01-01', '2020-01-10')
          where task_id = current_setting('test.t_weekly')::uuid) = array['2020-01-02', '2020-01-09']::date[],
    'weekly task should occur on its weekday';
  assert (select count(*) from public.task_occurrences(current_setting('test.h1')::uuid, '2020-01-01', '2020-01-10')
          where task_id = current_setting('test.t_once')::uuid) = 1, 'one-off task should occur once';
  assert (select count(*) from public.task_occurrences(current_setting('test.h1')::uuid, '2020-01-01', '2020-01-10')
          where task_id = current_setting('test.t_archived')::uuid) = 0, 'archived tasks should not appear';
  -- A range that starts after the anchor still finds the next occurrences.
  assert (select min(occurrence_date) from public.task_occurrences(current_setting('test.h1')::uuid, '2020-01-05', '2020-01-06')
          where task_id = current_setting('test.t_daily')::uuid) = '2020-01-05', 'expansion should start inside the range';
  -- Completion state follows task_completions.
  assert (select completed from public.task_occurrences(current_setting('test.h1')::uuid, '2020-01-02', '2020-01-02')
          where task_id = current_setting('test.t_daily')::uuid), 'completed occurrence should be marked done';
  assert not (select completed from public.task_occurrences(current_setting('test.h1')::uuid, '2020-01-03', '2020-01-03')
          where task_id = current_setting('test.t_daily')::uuid), 'open occurrence should not be marked done';
  -- Ranges are bounded.
  begin
    perform public.task_occurrences(current_setting('test.h1')::uuid, '2020-01-01', '2021-01-01');
    raise exception 'ranges longer than 120 days should be rejected';
  exception when others then
    assert sqlerrm = 'VALIDATION_FAILED', 'expected VALIDATION_FAILED, got ' || sqlerrm;
  end;
  raise notice 'PASS task occurrences';
end $$;

-- A non-member gets no occurrences.
select set_config('request.jwt.claim.sub', :'dana', false);
do $$
begin
  assert (select count(*) from public.task_occurrences(current_setting('test.h1')::uuid, '2020-01-01', '2020-01-10')) = 0,
    'non-member should see no task occurrences';
  raise notice 'PASS task occurrence isolation';
end $$;

reset role;
select set_config('request.jwt.claim.sub', '', false);
