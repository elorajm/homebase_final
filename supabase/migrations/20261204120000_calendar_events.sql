-- Calendar events (docs/database.md section 4.10, section 8.4, and ADR 006).
--
-- Additive: creates the calendar_events table, its policies, the functions that convert
-- between the household's local time and UTC, the task occurrence expansion used by the
-- calendar, and the real-time publication for the tables the calendar and dashboard show.
-- Nothing here changes an existing table or an earlier migration.

-- ---------------------------------------------------------------------------
-- Table
-- ---------------------------------------------------------------------------

create table public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  description text check (description is null or char_length(description) <= 2000),
  location text check (location is null or char_length(location) <= 120),
  -- The calendar day the event belongs to, in the household's time zone. For a timed event this
  -- is the local date of starts_at; an event that runs past midnight stays on the day it began.
  event_date date not null,
  all_day boolean not null default false,
  -- Absolute instants. For an all-day event they are local midnight and the next local midnight.
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  -- Optional member the event is for. Cleared when that member leaves the household.
  assignee_id uuid,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at),
  unique (id, household_id),
  foreign key (household_id, assignee_id)
    references public.household_members (household_id, user_id)
    on delete set null (assignee_id)
);

create index calendar_events_household_date_idx on public.calendar_events (household_id, event_date);
create index calendar_events_household_start_idx on public.calendar_events (household_id, starts_at);

create trigger calendar_events_set_updated_at
  before update on public.calendar_events
  for each row execute function public.set_updated_at();

-- Real-time DELETE payloads carry only the replica identity. FULL lets subscribers filter
-- deletes by household_id and lets Realtime apply RLS to them.
alter table public.calendar_events replica identity full;

-- ---------------------------------------------------------------------------
-- Saving an event: converts the household's local date and times to instants
--
-- Runs with the caller's rights, so the policies below decide who may insert or update.
-- An end time at or before the start time means the event ends on the following day.
-- ---------------------------------------------------------------------------

create or replace function public.save_calendar_event(
  p_household_id uuid,
  p_title text,
  p_date date,
  p_all_day boolean,
  p_start_time time default null,
  p_end_time time default null,
  p_description text default null,
  p_location text default null,
  p_assignee_id uuid default null,
  p_event_id uuid default null
)
returns uuid
language plpgsql
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_zone text;
  v_starts timestamptz;
  v_ends timestamptz;
  v_id uuid;
begin
  if v_user_id is null then
    raise exception 'UNAUTHENTICATED' using errcode = '28000';
  end if;
  -- Row-level security hides households the caller does not belong to.
  select h.time_zone into v_zone from public.households as h where h.id = p_household_id;
  if v_zone is null then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;
  if p_date is null or p_title is null or char_length(btrim(p_title)) < 1 then
    raise exception 'VALIDATION_FAILED' using errcode = '22023';
  end if;

  if p_all_day then
    v_starts := p_date::timestamp at time zone v_zone;
    v_ends := (p_date + 1)::timestamp at time zone v_zone;
  else
    if p_start_time is null or p_end_time is null then
      raise exception 'VALIDATION_FAILED' using errcode = '22023';
    end if;
    v_starts := (p_date + p_start_time) at time zone v_zone;
    if p_end_time > p_start_time then
      v_ends := (p_date + p_end_time) at time zone v_zone;
    else
      v_ends := (p_date + 1 + p_end_time) at time zone v_zone;
    end if;
  end if;

  if p_event_id is null then
    insert into public.calendar_events (
      household_id, title, description, location, event_date, all_day,
      starts_at, ends_at, assignee_id, created_by
    )
    values (
      p_household_id,
      btrim(p_title),
      nullif(btrim(coalesce(p_description, '')), ''),
      nullif(btrim(coalesce(p_location, '')), ''),
      p_date,
      p_all_day,
      v_starts,
      v_ends,
      p_assignee_id,
      v_user_id
    )
    returning public.calendar_events.id into v_id;
  else
    update public.calendar_events as e
    set title = btrim(p_title),
        description = nullif(btrim(coalesce(p_description, '')), ''),
        location = nullif(btrim(coalesce(p_location, '')), ''),
        event_date = p_date,
        all_day = p_all_day,
        starts_at = v_starts,
        ends_at = v_ends,
        assignee_id = p_assignee_id
    where e.id = p_event_id and e.household_id = p_household_id
    returning e.id into v_id;
    -- The update policy hides events the caller may not change, so zero rows means forbidden.
    if v_id is null then
      raise exception 'FORBIDDEN' using errcode = '42501';
    end if;
  end if;
  return v_id;
end;
$$;

-- ---------------------------------------------------------------------------
-- Reading events: local date and clock times in the household's time zone
-- ---------------------------------------------------------------------------

create or replace function public.calendar_events_in_range(
  p_household_id uuid,
  p_from date,
  p_to date
)
returns table (
  id uuid,
  household_id uuid,
  title text,
  description text,
  location text,
  event_date date,
  all_day boolean,
  start_time text,
  end_time text,
  ends_next_day boolean,
  assignee_id uuid,
  created_by uuid
)
language sql
stable
set search_path = ''
as $$
  select
    e.id,
    e.household_id,
    e.title,
    e.description,
    e.location,
    e.event_date,
    e.all_day,
    case when e.all_day then null else to_char(e.starts_at at time zone h.time_zone, 'HH24:MI') end,
    case when e.all_day then null else to_char(e.ends_at at time zone h.time_zone, 'HH24:MI') end,
    (not e.all_day) and (e.ends_at at time zone h.time_zone)::date > e.event_date,
    e.assignee_id,
    e.created_by
  from public.calendar_events as e
  join public.households as h on h.id = e.household_id
  where e.household_id = p_household_id
    and e.event_date between p_from and p_to
  order by e.event_date, e.all_day desc, e.starts_at, e.title;
$$;

-- ---------------------------------------------------------------------------
-- Chores on the calendar: every occurrence of every open task in a date range
--
-- Recurring tasks are expanded with the same schedule rules as task_cards (section 8), so
-- the calendar shows each occurrence on its date, done or not. Runs with the caller's
-- rights, so RLS on tasks and task_completions applies.
-- ---------------------------------------------------------------------------

create or replace function public.task_occurrences(
  p_household_id uuid,
  p_from date,
  p_to date
)
returns table (
  task_id uuid,
  title text,
  occurrence_date date,
  completed boolean,
  assignee_id uuid,
  points_value integer,
  recurrence public.task_recurrence
)
language plpgsql
stable
set search_path = ''
as $$
declare
  v_task record;
  v_date date;
  v_steps integer;
begin
  if p_from is null or p_to is null or p_to < p_from or p_to - p_from > 120 then
    raise exception 'VALIDATION_FAILED' using errcode = '22023';
  end if;

  for v_task in
    select t.*
    from public.tasks as t
    where t.household_id = p_household_id
      and t.archived_at is null
    order by t.due_date, t.title
  loop
    v_date := public.next_task_occurrence(v_task.due_date, v_task.recurrence, p_from);
    v_steps := 0;
    while v_date is not null and v_date <= p_to and v_steps < 366 loop
      task_id := v_task.id;
      title := v_task.title;
      occurrence_date := v_date;
      assignee_id := v_task.assignee_id;
      points_value := v_task.points_value;
      recurrence := v_task.recurrence;
      completed := exists (
        select 1 from public.task_completions as tc
        where tc.task_id = v_task.id
          and tc.occurrence_date = v_date
          and tc.reopened_at is null
      );
      return next;
      exit when v_task.recurrence = 'none';
      v_date := public.next_task_occurrence(v_task.due_date, v_task.recurrence, v_date + 1);
      v_steps := v_steps + 1;
    end loop;
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- Row-level security: members read; members create their own; creator or admin changes
-- ---------------------------------------------------------------------------

alter table public.calendar_events enable row level security;

create policy calendar_events_select_members
  on public.calendar_events for select
  to authenticated
  using (public.is_household_member(household_id));

create policy calendar_events_insert_members
  on public.calendar_events for insert
  to authenticated
  with check (
    public.is_household_member(household_id)
    and created_by = (select auth.uid())
  );

create policy calendar_events_update_creator_or_admin
  on public.calendar_events for update
  to authenticated
  using (
    public.is_household_member(household_id)
    and (created_by = (select auth.uid()) or public.is_household_admin(household_id))
  )
  with check (public.is_household_member(household_id));

create policy calendar_events_delete_creator_or_admin
  on public.calendar_events for delete
  to authenticated
  using (
    public.is_household_member(household_id)
    and (created_by = (select auth.uid()) or public.is_household_admin(household_id))
  );

-- ---------------------------------------------------------------------------
-- Grants
-- ---------------------------------------------------------------------------

revoke all on public.calendar_events from anon, authenticated;
grant select, delete on public.calendar_events to authenticated;
grant insert (household_id, title, description, location, event_date, all_day, starts_at,
  ends_at, assignee_id, created_by) on public.calendar_events to authenticated;
grant update (title, description, location, event_date, all_day, starts_at, ends_at,
  assignee_id) on public.calendar_events to authenticated;

revoke all on function public.save_calendar_event(uuid, text, date, boolean, time, time, text, text, uuid, uuid) from public, anon;
revoke all on function public.calendar_events_in_range(uuid, date, date) from public, anon;
revoke all on function public.task_occurrences(uuid, date, date) from public, anon;
grant execute on function public.save_calendar_event(uuid, text, date, boolean, time, time, text, text, uuid, uuid) to authenticated;
grant execute on function public.calendar_events_in_range(uuid, date, date) to authenticated;
grant execute on function public.task_occurrences(uuid, date, date) to authenticated;

-- ---------------------------------------------------------------------------
-- Real-time: publish the tables the calendar and dashboard subscribe to
--
-- Supabase creates the `supabase_realtime` publication; a plain local cluster has none, so
-- the block is a no-op there. Subscribers still only receive rows their RLS policies allow.
-- ---------------------------------------------------------------------------

do $$
declare
  v_table text;
begin
  if not exists (select 1 from pg_catalog.pg_publication where pubname = 'supabase_realtime') then
    return;
  end if;
  foreach v_table in array array['calendar_events', 'tasks', 'task_completions', 'point_transactions'] loop
    if not exists (
      select 1 from pg_catalog.pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = v_table
    ) then
      execute format('alter publication supabase_realtime add table public.%I', v_table);
    end if;
  end loop;
end;
$$;
