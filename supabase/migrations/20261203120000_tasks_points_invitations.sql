-- HomeBase tasks, completions, points, and invitations.
--
-- Design source: docs/database.md (sections 4.4 to 4.7, 7, 8, 9, 10, and 11) and docs/api.md
-- (sections 5.4 to 5.6). Builds on 20261120120000_initial_foundation.sql.
--
-- Security model, continued from the foundation migration:
--   * Row-level security is enabled on every new table. Members read their household's
--     rows; admins write tasks and invitations; nobody writes completions or the points
--     ledger directly. Those rows are written only by the security definer functions here.
--   * Point awards are atomic with their completion, and the partial unique indexes make a
--     duplicate award or a second reversal impossible even if application code misbehaves.
--   * Invitation codes are generated in the database and stored only as a SHA-256 digest.
--     The plaintext is returned once, to the admin who created it.

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- Enumerations
-- ---------------------------------------------------------------------------

create type public.task_priority as enum ('low', 'medium', 'high');
create type public.task_recurrence as enum ('none', 'daily', 'weekly', 'monthly');
create type public.point_transaction_kind as enum ('award', 'reversal');

-- ---------------------------------------------------------------------------
-- Profiles: remember which household the person last looked at
-- ---------------------------------------------------------------------------

alter table public.profiles
  add column active_household_id uuid references public.households (id) on delete set null;

grant update (active_household_id) on public.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.invitations (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  code_hash text not null unique check (char_length(code_hash) = 64),
  max_uses integer not null default 1 check (max_uses between 1 and 20),
  use_count integer not null default 0 check (use_count between 0 and max_uses),
  expires_at timestamptz not null,
  revoked_at timestamptz,
  revoked_by uuid references public.profiles (id) on delete set null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  check (expires_at > created_at and expires_at <= created_at + interval '30 days')
);

create index invitations_household_id_idx on public.invitations (household_id);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 120),
  description text check (description is null or char_length(description) <= 2000),
  assignee_id uuid,
  priority public.task_priority not null default 'medium',
  points_value integer not null default 0 check (points_value between 0 and 100),
  recurrence public.task_recurrence not null default 'none',
  due_date date not null,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  unique (id, household_id),
  -- A task can only be assigned to a current member of the same household. When that
  -- member leaves, the assignment is cleared and the task stays.
  foreign key (household_id, assignee_id)
    references public.household_members (household_id, user_id)
    on delete set null (assignee_id)
);

create index tasks_household_id_idx on public.tasks (household_id);
create index tasks_assignee_idx on public.tasks (household_id, assignee_id);

create trigger tasks_set_updated_at
  before update on public.tasks
  for each row execute function public.set_updated_at();

create table public.task_completions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  task_id uuid not null,
  occurrence_date date not null,
  completed_by uuid references public.profiles (id) on delete set null,
  completed_at timestamptz not null default now(),
  reopened_by uuid references public.profiles (id) on delete set null,
  reopened_at timestamptz check (reopened_at is null or reopened_at >= completed_at),
  unique (id, household_id),
  -- NO ACTION (checked at statement end) rather than RESTRICT, so a household delete can
  -- cascade through tasks and completions in one statement. Tasks are archived, never
  -- deleted on their own.
  foreign key (task_id, household_id) references public.tasks (id, household_id)
);

-- At most one active completion per occurrence. This is the main guard against
-- duplicate awards: a second completion fails here before any points are written.
create unique index task_completions_active_occurrence_key
  on public.task_completions (task_id, occurrence_date)
  where reopened_at is null;

create index task_completions_household_idx on public.task_completions (household_id);

create table public.point_transactions (
  id uuid primary key default gen_random_uuid(),
  household_id uuid not null references public.households (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  completion_id uuid not null,
  kind public.point_transaction_kind not null,
  amount integer not null,
  reverses_transaction_id uuid references public.point_transactions (id),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  foreign key (completion_id, household_id) references public.task_completions (id, household_id),
  check ((kind = 'award' and amount > 0) or (kind = 'reversal' and amount < 0)),
  check ((kind = 'reversal') = (reverses_transaction_id is not null))
);

-- A completion produces at most one award, and an award is reversed at most once.
create unique index point_transactions_one_award_per_completion_key
  on public.point_transactions (completion_id)
  where kind = 'award';

create unique index point_transactions_one_reversal_per_award_key
  on public.point_transactions (reverses_transaction_id);

create index point_transactions_household_user_idx
  on public.point_transactions (household_id, user_id);

-- ---------------------------------------------------------------------------
-- Append-only ledger. Rows leave only when their household is deleted, which
-- goes through delete_household so the cascade can be allowed on purpose.
-- ---------------------------------------------------------------------------

create or replace function public.forbid_ledger_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'DELETE'
     and current_setting('homebase.allow_ledger_delete', true) = 'on' then
    return old;
  end if;
  raise exception 'LEDGER_IMMUTABLE' using errcode = '42501';
end;
$$;

create trigger point_transactions_forbid_mutation
  before update or delete on public.point_transactions
  for each row execute function public.forbid_ledger_mutation();

revoke all on function public.forbid_ledger_mutation() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- Ledger view with task titles, for the leaderboard and the activity feed.
-- security_invoker means the caller's row-level security applies to every table.
-- ---------------------------------------------------------------------------

create view public.point_ledger
with (security_invoker = true)
as
select
  pt.id,
  pt.household_id,
  pt.user_id,
  pt.kind,
  pt.amount,
  pt.completion_id,
  pt.reverses_transaction_id,
  pt.created_at,
  tc.task_id,
  tc.occurrence_date,
  t.title as task_title
from public.point_transactions as pt
join public.task_completions as tc on tc.id = pt.completion_id
join public.tasks as t on t.id = tc.task_id;

-- ---------------------------------------------------------------------------
-- Schedule rules (docs/database.md section 8), implemented once, in SQL
-- ---------------------------------------------------------------------------

-- The anchor's day of the month, clamped to the length of the month that starts on
-- `p_month_start`.
create or replace function public.clamp_day_in_month(p_month_start date, p_day integer)
returns date
language sql
immutable
set search_path = ''
as $$
  select p_month_start
    + (least(p_day, extract(day from (p_month_start + interval '1 month - 1 day'))::integer) - 1);
$$;

create or replace function public.is_task_occurrence(
  p_due_date date,
  p_recurrence public.task_recurrence,
  p_date date
)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select case
    when p_date < p_due_date then false
    when p_recurrence = 'none' then p_date = p_due_date
    when p_recurrence = 'daily' then true
    when p_recurrence = 'weekly' then (p_date - p_due_date) % 7 = 0
    when p_recurrence = 'monthly' then
      p_date = public.clamp_day_in_month(
        date_trunc('month', p_date)::date,
        extract(day from p_due_date)::integer
      )
    else false
  end;
$$;

-- The first scheduled occurrence on or after `p_from`, or null when the schedule has ended.
create or replace function public.next_task_occurrence(
  p_due_date date,
  p_recurrence public.task_recurrence,
  p_from date
)
returns date
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_month date;
  v_candidate date;
begin
  if p_from <= p_due_date then
    return p_due_date;
  end if;
  case p_recurrence
    when 'none' then
      return null;
    when 'daily' then
      return p_from;
    when 'weekly' then
      return p_due_date + (((p_from - p_due_date) + 6) / 7) * 7;
    when 'monthly' then
      v_month := date_trunc('month', p_from)::date;
      for i in 0..1 loop
        v_candidate := public.clamp_day_in_month(
          (v_month + (i || ' month')::interval)::date,
          extract(day from p_due_date)::integer
        );
        if v_candidate >= p_from then
          return v_candidate;
        end if;
      end loop;
      return null;
  end case;
end;
$$;

-- Today's date in the household's time zone, so completions line up with local days.
create or replace function public.household_today(p_household_id uuid)
returns date
language sql
stable
security definer
set search_path = ''
as $$
  select (now() at time zone h.time_zone)::date
  from public.households as h
  where h.id = p_household_id;
$$;

revoke all on function public.clamp_day_in_month(date, integer) from public, anon;
revoke all on function public.is_task_occurrence(date, public.task_recurrence, date) from public, anon;
revoke all on function public.next_task_occurrence(date, public.task_recurrence, date) from public, anon;
revoke all on function public.household_today(uuid) from public, anon;
grant execute on function public.clamp_day_in_month(date, integer) to authenticated;
grant execute on function public.is_task_occurrence(date, public.task_recurrence, date) to authenticated;
grant execute on function public.next_task_occurrence(date, public.task_recurrence, date) to authenticated;
grant execute on function public.household_today(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Task cards: each task with the occurrence the UI should show
--
-- The shown occurrence is the earliest open one up to today (overdue first). When every
-- occurrence up to today is done, a completion dated today shows as done; otherwise the
-- next future occurrence is shown. Runs with the caller's rights, so RLS applies.
-- ---------------------------------------------------------------------------

create or replace function public.task_cards(p_household_id uuid, p_task_id uuid default null)
returns table (
  id uuid,
  household_id uuid,
  title text,
  description text,
  assignee_id uuid,
  priority public.task_priority,
  points_value integer,
  recurrence public.task_recurrence,
  due_date date,
  archived_at timestamptz,
  created_at timestamptz,
  occurrence_date date,
  completed boolean
)
language plpgsql
stable
set search_path = ''
as $$
declare
  v_today date := public.household_today(p_household_id);
  v_task record;
  v_date date;
  v_open date;
  v_done_today boolean;
begin
  if v_today is null then
    return;
  end if;

  for v_task in
    select t.*
    from public.tasks as t
    where t.household_id = p_household_id
      and (p_task_id is null or t.id = p_task_id)
    order by t.due_date, t.title
  loop
    v_open := null;
    v_date := public.next_task_occurrence(
      v_task.due_date, v_task.recurrence, greatest(v_task.due_date, v_today - 365)
    );
    while v_date is not null and v_date <= v_today loop
      if not exists (
        select 1 from public.task_completions as tc
        where tc.task_id = v_task.id
          and tc.occurrence_date = v_date
          and tc.reopened_at is null
      ) then
        v_open := v_date;
        exit;
      end if;
      v_date := public.next_task_occurrence(v_task.due_date, v_task.recurrence, v_date + 1);
    end loop;

    id := v_task.id;
    household_id := v_task.household_id;
    title := v_task.title;
    description := v_task.description;
    assignee_id := v_task.assignee_id;
    priority := v_task.priority;
    points_value := v_task.points_value;
    recurrence := v_task.recurrence;
    due_date := v_task.due_date;
    archived_at := v_task.archived_at;
    created_at := v_task.created_at;

    if v_open is not null then
      occurrence_date := v_open;
      completed := false;
    elsif v_task.recurrence = 'none' then
      occurrence_date := v_task.due_date;
      completed := exists (
        select 1 from public.task_completions as tc
        where tc.task_id = v_task.id
          and tc.occurrence_date = v_task.due_date
          and tc.reopened_at is null
      );
    else
      v_done_today := exists (
        select 1 from public.task_completions as tc
        where tc.task_id = v_task.id
          and tc.occurrence_date = v_today
          and tc.reopened_at is null
      );
      if v_done_today then
        occurrence_date := v_today;
        completed := true;
      else
        occurrence_date := public.next_task_occurrence(
          v_task.due_date, v_task.recurrence, v_today + 1
        );
        completed := false;
      end if;
    end if;
    return next;
  end loop;
end;
$$;

revoke all on function public.task_cards(uuid, uuid) from public, anon;
grant execute on function public.task_cards(uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Completing an occurrence (docs/database.md section 7.1)
-- ---------------------------------------------------------------------------

create or replace function public.complete_task_occurrence(
  p_household_id uuid,
  p_task_id uuid,
  p_occurrence_date date
)
returns table (completion_id uuid, points_awarded integer, assignee_id uuid)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_task public.tasks%rowtype;
  v_completion_id uuid;
begin
  if v_user_id is null then
    raise exception 'UNAUTHENTICATED' using errcode = '28000';
  end if;

  -- Lock the task so points_value and assignee_id cannot change under this award.
  select t.* into v_task
  from public.tasks as t
  where t.id = p_task_id
    and t.household_id = p_household_id
    and t.archived_at is null
  for share;

  if not found or not public.is_household_member(p_household_id) then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;

  if v_task.assignee_id is distinct from v_user_id
     and not public.is_household_admin(p_household_id) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  if not public.is_task_occurrence(v_task.due_date, v_task.recurrence, p_occurrence_date) then
    raise exception 'INVALID_OCCURRENCE' using errcode = '22023';
  end if;

  if p_occurrence_date > public.household_today(p_household_id) then
    raise exception 'OCCURRENCE_IN_FUTURE' using errcode = '22023';
  end if;

  begin
    insert into public.task_completions (household_id, task_id, occurrence_date, completed_by)
    values (p_household_id, p_task_id, p_occurrence_date, v_user_id)
    returning public.task_completions.id into v_completion_id;
  exception
    when unique_violation then
      raise exception 'ALREADY_COMPLETED' using errcode = '23505';
  end;

  points_awarded := 0;
  assignee_id := v_task.assignee_id;
  if v_task.assignee_id is not null and v_task.points_value > 0 then
    insert into public.point_transactions
      (household_id, user_id, completion_id, kind, amount, created_by)
    values
      (p_household_id, v_task.assignee_id, v_completion_id, 'award', v_task.points_value, v_user_id);
    points_awarded := v_task.points_value;
  end if;

  completion_id := v_completion_id;
  return next;
end;
$$;

-- ---------------------------------------------------------------------------
-- Reopening an occurrence (docs/database.md section 7.2)
-- ---------------------------------------------------------------------------

create or replace function public.reopen_task_occurrence(
  p_household_id uuid,
  p_task_id uuid,
  p_occurrence_date date
)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_task public.tasks%rowtype;
  v_completion public.task_completions%rowtype;
  v_award public.point_transactions%rowtype;
begin
  if v_user_id is null then
    raise exception 'UNAUTHENTICATED' using errcode = '28000';
  end if;

  select t.* into v_task
  from public.tasks as t
  where t.id = p_task_id and t.household_id = p_household_id;

  if not found or not public.is_household_member(p_household_id) then
    raise exception 'NOT_FOUND' using errcode = 'P0002';
  end if;

  if v_task.assignee_id is distinct from v_user_id
     and not public.is_household_admin(p_household_id) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;

  select tc.* into v_completion
  from public.task_completions as tc
  where tc.task_id = p_task_id
    and tc.occurrence_date = p_occurrence_date
    and tc.reopened_at is null
  for update;

  if not found then
    raise exception 'NOT_COMPLETED' using errcode = 'P0002';
  end if;

  update public.task_completions
  set reopened_at = now(), reopened_by = v_user_id
  where public.task_completions.id = v_completion.id;

  select pt.* into v_award
  from public.point_transactions as pt
  where pt.completion_id = v_completion.id and pt.kind = 'award';

  if not found then
    return 0;
  end if;

  -- The unique index on reverses_transaction_id makes a second reversal impossible.
  insert into public.point_transactions
    (household_id, user_id, completion_id, kind, amount, reverses_transaction_id, created_by)
  values
    (p_household_id, v_award.user_id, v_completion.id, 'reversal', -v_award.amount, v_award.id, v_user_id);

  return v_award.amount;
end;
$$;

revoke all on function public.complete_task_occurrence(uuid, uuid, date) from public, anon;
revoke all on function public.reopen_task_occurrence(uuid, uuid, date) from public, anon;
grant execute on function public.complete_task_occurrence(uuid, uuid, date) to authenticated;
grant execute on function public.reopen_task_occurrence(uuid, uuid, date) to authenticated;

-- ---------------------------------------------------------------------------
-- Invitations (docs/database.md section 9)
-- ---------------------------------------------------------------------------

-- Upper-cases the code and removes spaces and hyphens, as the API documents.
create or replace function public.normalize_invitation_code(p_code text)
returns text
language sql
immutable
set search_path = ''
as $$
  select upper(regexp_replace(coalesce(p_code, ''), '[\s-]', '', 'g'));
$$;

create or replace function public.hash_invitation_code(p_code text)
returns text
language sql
immutable
set search_path = ''
as $$
  select encode(
    extensions.digest(convert_to(public.normalize_invitation_code(p_code), 'UTF8'), 'sha256'),
    'hex'
  );
$$;

revoke all on function public.normalize_invitation_code(text) from public, anon, authenticated;
revoke all on function public.hash_invitation_code(text) from public, anon, authenticated;

-- Creates a code for the household and returns the plaintext once. Admin only.
create or replace function public.create_invitation(
  p_household_id uuid,
  p_expires_in_days integer default 7,
  p_max_uses integer default 1
)
returns table (invitation_id uuid, code text, expires_at timestamptz)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_alphabet constant text := '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  v_bytes bytea;
  v_raw text := '';
  v_expires timestamptz;
begin
  if v_user_id is null then
    raise exception 'UNAUTHENTICATED' using errcode = '28000';
  end if;
  if not public.is_household_admin(p_household_id) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  if p_expires_in_days is null or p_expires_in_days < 1 or p_expires_in_days > 30
     or p_max_uses is null or p_max_uses < 1 or p_max_uses > 20 then
    raise exception 'VALIDATION_FAILED' using errcode = '22023';
  end if;

  -- 16 characters from a 32-character alphabet: 80 bits of entropy, no 0/O/1/I.
  v_bytes := extensions.gen_random_bytes(16);
  for i in 0..15 loop
    v_raw := v_raw || substr(v_alphabet, (get_byte(v_bytes, i) % 32) + 1, 1);
  end loop;
  v_expires := now() + make_interval(days => p_expires_in_days);

  insert into public.invitations (household_id, code_hash, max_uses, expires_at, created_by)
  values (p_household_id, public.hash_invitation_code(v_raw), p_max_uses, v_expires, v_user_id)
  returning public.invitations.id into invitation_id;

  code := substr(v_raw, 1, 4) || '-' || substr(v_raw, 5, 4) || '-'
       || substr(v_raw, 9, 4) || '-' || substr(v_raw, 13, 4);
  expires_at := v_expires;
  return next;
end;
$$;

-- Joins the caller to the household behind a code, as a member. One generic error covers
-- an unknown, revoked, expired, or used-up code, so callers cannot tell them apart.
create or replace function public.redeem_invitation(p_code text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_invitation public.invitations%rowtype;
begin
  if v_user_id is null then
    raise exception 'UNAUTHENTICATED' using errcode = '28000';
  end if;

  select i.* into v_invitation
  from public.invitations as i
  where i.code_hash = public.hash_invitation_code(p_code)
  for update;

  if not found
     or v_invitation.revoked_at is not null
     or v_invitation.expires_at <= now()
     or v_invitation.use_count >= v_invitation.max_uses then
    raise exception 'INVITATION_INVALID' using errcode = 'P0002';
  end if;

  if exists (
    select 1 from public.household_members as hm
    where hm.household_id = v_invitation.household_id and hm.user_id = v_user_id
  ) then
    raise exception 'ALREADY_MEMBER' using errcode = '23505';
  end if;

  perform public.ensure_profile(v_user_id);

  insert into public.household_members (household_id, user_id, role)
  values (v_invitation.household_id, v_user_id, 'member');

  update public.invitations
  set use_count = use_count + 1
  where public.invitations.id = v_invitation.id;

  return v_invitation.household_id;
end;
$$;

revoke all on function public.create_invitation(uuid, integer, integer) from public, anon;
revoke all on function public.redeem_invitation(text) from public, anon;
grant execute on function public.create_invitation(uuid, integer, integer) to authenticated;
grant execute on function public.redeem_invitation(text) to authenticated;

-- ---------------------------------------------------------------------------
-- Deleting a household: admin only, and the only path that removes ledger rows
-- ---------------------------------------------------------------------------

create or replace function public.delete_household(p_household_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'UNAUTHENTICATED' using errcode = '28000';
  end if;
  if not public.is_household_admin(p_household_id) then
    raise exception 'FORBIDDEN' using errcode = '42501';
  end if;
  perform set_config('homebase.allow_ledger_delete', 'on', true);
  delete from public.households where public.households.id = p_household_id;
end;
$$;

revoke all on function public.delete_household(uuid) from public, anon;
grant execute on function public.delete_household(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Row-level security (docs/database.md section 10)
-- ---------------------------------------------------------------------------

alter table public.invitations enable row level security;
alter table public.tasks enable row level security;
alter table public.task_completions enable row level security;
alter table public.point_transactions enable row level security;

create policy invitations_select_admins
  on public.invitations for select
  to authenticated
  using (public.is_household_admin(household_id));

-- Only revoked_at and revoked_by are granted for update, so this cannot change anything else.
create policy invitations_update_admins
  on public.invitations for update
  to authenticated
  using (public.is_household_admin(household_id))
  with check (public.is_household_admin(household_id));

create policy tasks_select_members
  on public.tasks for select
  to authenticated
  using (public.is_household_member(household_id));

create policy tasks_insert_admins
  on public.tasks for insert
  to authenticated
  with check (
    public.is_household_admin(household_id)
    and created_by = (select auth.uid())
  );

create policy tasks_update_admins
  on public.tasks for update
  to authenticated
  using (public.is_household_admin(household_id))
  with check (public.is_household_admin(household_id));

create policy task_completions_select_members
  on public.task_completions for select
  to authenticated
  using (public.is_household_member(household_id));

create policy point_transactions_select_members
  on public.point_transactions for select
  to authenticated
  using (public.is_household_member(household_id));

-- ---------------------------------------------------------------------------
-- Privileges: deny by default, then grant only what each role needs
-- ---------------------------------------------------------------------------

revoke all on public.invitations, public.tasks, public.task_completions,
  public.point_transactions, public.point_ledger
  from anon, authenticated;

grant select (id, household_id, max_uses, use_count, expires_at, revoked_at, created_at)
  on public.invitations to authenticated;
grant update (revoked_at, revoked_by) on public.invitations to authenticated;

grant select on public.tasks, public.task_completions, public.point_transactions,
  public.point_ledger to authenticated;
grant insert (household_id, title, description, assignee_id, priority, points_value,
  recurrence, due_date, created_by) on public.tasks to authenticated;
grant update (title, description, assignee_id, priority, points_value, recurrence,
  due_date, archived_at) on public.tasks to authenticated;
