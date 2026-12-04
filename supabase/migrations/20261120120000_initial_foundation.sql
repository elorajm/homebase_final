-- HomeBase initial foundation: profiles, households, and household membership.
--
-- Design source: docs/database.md (sections 4.1 to 4.3, 6, 10, and 11).
--
-- Supabase environment assumptions:
--   * The `auth` schema, `auth.users`, `auth.uid()`, and the `anon` and
--     `authenticated` roles are provided by Supabase.
--   * This migration runs as the database owner (`postgres` on Supabase).
--     Table owners bypass row-level security unless a table forces it, so the
--     security definer helpers below can read membership rows without the
--     policies that call them running again. That avoids recursive policies.
--
-- Security model:
--   * Row-level security is enabled on every table in this migration.
--   * Clients never insert household or membership rows directly. The
--     `create_household` function creates a household and its first admin in
--     one transaction.
--   * Clients can update only the columns they need, through column grants.
--   * A trigger keeps every household's admin role filled and stops membership
--     keys from being changed.

-- ---------------------------------------------------------------------------
-- Enumerations
-- ---------------------------------------------------------------------------

create type public.household_role as enum ('admin', 'member');

-- ---------------------------------------------------------------------------
-- Shared trigger: keep updated_at current
-- ---------------------------------------------------------------------------

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 50),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.households (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  time_zone text not null default 'UTC' check (char_length(time_zone) between 1 and 64),
  currency_code char(3) not null default 'USD' check (currency_code ~ '^[A-Z]{3}$'),
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.household_members (
  household_id uuid not null references public.households (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role public.household_role not null default 'member',
  joined_at timestamptz not null default now(),
  primary key (household_id, user_id)
);

create index households_created_by_idx on public.households (created_by);
create index household_members_user_id_idx on public.household_members (user_id);

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create trigger households_set_updated_at
  before update on public.households
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Membership helpers
--
-- These are security definer so policies can ask "is this user a member?"
-- without the membership table's own policies calling back into them. They
-- use an empty search_path and fully qualified names, so they cannot be
-- redirected to other objects.
-- ---------------------------------------------------------------------------

create or replace function public.is_household_member(p_household_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.household_members as hm
    where hm.household_id = p_household_id
      and hm.user_id = (select auth.uid())
  );
$$;

create or replace function public.is_household_admin(p_household_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.household_members as hm
    where hm.household_id = p_household_id
      and hm.user_id = (select auth.uid())
      and hm.role = 'admin'
  );
$$;

-- True when the signed-in user and `p_user_id` belong to a common household.
create or replace function public.shares_household_with(p_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.household_members as mine
    join public.household_members as theirs
      on theirs.household_id = mine.household_id
    where mine.user_id = (select auth.uid())
      and theirs.user_id = p_user_id
  );
$$;

revoke all on function public.is_household_member(uuid) from public, anon;
revoke all on function public.is_household_admin(uuid) from public, anon;
revoke all on function public.shares_household_with(uuid) from public, anon;
grant execute on function public.is_household_member(uuid) to authenticated;
grant execute on function public.is_household_admin(uuid) to authenticated;
grant execute on function public.shares_household_with(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- Safe profile creation for new users
-- ---------------------------------------------------------------------------

-- Creates a profile for a user if one does not exist. The display name comes
-- from sign-up metadata, is trimmed, is limited to 50 characters, and falls
-- back to a neutral default. Runs with owner rights so the profile row can be
-- written before the new user has any grants.
create or replace function public.ensure_profile(p_user_id uuid)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.profiles (id, display_name)
  select
    u.id,
    left(coalesce(nullif(btrim(u.raw_user_meta_data ->> 'display_name'), ''), 'Household member'), 50)
  from auth.users as u
  where u.id = p_user_id
  on conflict (id) do nothing;
$$;

revoke all on function public.ensure_profile(uuid) from public, anon, authenticated;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform public.ensure_profile(new.id);
  return new;
end;
$$;

revoke all on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Membership guard: stable keys and at least one admin per household
-- ---------------------------------------------------------------------------

create or replace function public.guard_household_member()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE' and (
    new.household_id <> old.household_id or new.user_id <> old.user_id
  ) then
    raise exception 'MEMBERSHIP_KEYS_IMMUTABLE' using errcode = '42501';
  end if;

  if (tg_op = 'DELETE' and old.role = 'admin')
     or (tg_op = 'UPDATE' and old.role = 'admin' and new.role <> 'admin') then
    -- Lock the household row so two concurrent demotions cannot both see
    -- another admin and leave the household without one. When the household
    -- itself is being deleted, the row is gone and the cascade is allowed.
    perform 1 from public.households as h where h.id = old.household_id for update;
    if found and not exists (
      select 1
      from public.household_members as hm
      where hm.household_id = old.household_id
        and hm.role = 'admin'
        and hm.user_id <> old.user_id
    ) then
      raise exception 'LAST_ADMIN_REQUIRED' using errcode = 'P0001';
    end if;
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create trigger household_members_guard
  before update or delete on public.household_members
  for each row execute function public.guard_household_member();

-- ---------------------------------------------------------------------------
-- Household creation: the creator becomes the first admin, atomically
-- ---------------------------------------------------------------------------

create or replace function public.create_household(
  p_name text,
  p_time_zone text default 'UTC',
  p_currency_code text default 'USD'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user_id uuid := (select auth.uid());
  v_name text := btrim(p_name);
  v_household_id uuid;
begin
  if v_user_id is null then
    raise exception 'UNAUTHENTICATED' using errcode = '28000';
  end if;

  if char_length(v_name) < 1 or char_length(v_name) > 80 then
    raise exception 'INVALID_NAME' using errcode = '22023';
  end if;

  if not exists (
    select 1 from pg_catalog.pg_timezone_names as tz where tz.name = p_time_zone
  ) then
    raise exception 'INVALID_TIME_ZONE' using errcode = '22023';
  end if;

  perform public.ensure_profile(v_user_id);

  insert into public.households (name, time_zone, currency_code, created_by)
  values (v_name, p_time_zone, upper(p_currency_code), v_user_id)
  returning id into v_household_id;

  insert into public.household_members (household_id, user_id, role)
  values (v_household_id, v_user_id, 'admin');

  return v_household_id;
end;
$$;

revoke all on function public.create_household(text, text, text) from public, anon;
grant execute on function public.create_household(text, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.households enable row level security;
alter table public.household_members enable row level security;

-- profiles: a user sees their own profile and profiles of housemates.
-- Only the user can change their own profile. Inserts come from the trigger.
create policy profiles_select_self_or_housemate
  on public.profiles for select
  to authenticated
  using (
    id = (select auth.uid())
    or public.shares_household_with(id)
  );

create policy profiles_update_own
  on public.profiles for update
  to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- households: members read; admins update and delete. Creation goes through
-- create_household, so there is no insert policy.
create policy households_select_members
  on public.households for select
  to authenticated
  using (public.is_household_member(id));

create policy households_update_admins
  on public.households for update
  to authenticated
  using (public.is_household_admin(id))
  with check (public.is_household_admin(id));

create policy households_delete_admins
  on public.households for delete
  to authenticated
  using (public.is_household_admin(id));

-- household_members: members read the roster. Admins change roles and remove
-- members. A member can remove their own membership (leave). There is no
-- insert policy, so people join only through functions.
create policy household_members_select_members
  on public.household_members for select
  to authenticated
  using (public.is_household_member(household_id));

create policy household_members_update_admins
  on public.household_members for update
  to authenticated
  using (public.is_household_admin(household_id))
  with check (public.is_household_admin(household_id));

create policy household_members_delete_admin_or_self
  on public.household_members for delete
  to authenticated
  using (
    public.is_household_admin(household_id)
    or user_id = (select auth.uid())
  );

-- ---------------------------------------------------------------------------
-- Privileges: deny by default, then grant only what each role needs
-- ---------------------------------------------------------------------------

revoke all on public.profiles, public.households, public.household_members
  from anon, authenticated;

grant select on public.profiles, public.households, public.household_members
  to authenticated;

-- Column grants keep identity columns immutable from the client.
grant update (display_name) on public.profiles to authenticated;
grant update (name, time_zone, currency_code) on public.households to authenticated;
grant update (role) on public.household_members to authenticated;

grant delete on public.households to authenticated;
grant delete on public.household_members to authenticated;

-- Trigger functions are never called directly, so no role needs execute on them.
revoke all on function public.set_updated_at() from public, anon, authenticated;
revoke all on function public.guard_household_member() from public, anon, authenticated;
