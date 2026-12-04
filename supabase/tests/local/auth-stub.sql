-- Local stub of the Supabase `auth` schema. For local verification only.
--
-- Supabase provides this schema, `auth.users`, `auth.uid()`, and the `anon`
-- and `authenticated` roles. This file recreates just enough of them to run
-- the foundation migration and its tests on a throwaway local PostgreSQL
-- cluster. Never run it against a hosted Supabase project.

create role anon nologin;
create role authenticated nologin;
grant usage on schema public to anon, authenticated;

create schema auth;

-- Supabase installs pgcrypto in the `extensions` schema. The points migration uses its
-- digest() and gen_random_bytes() for invitation codes.
create schema extensions;
create extension pgcrypto with schema extensions;
grant usage on schema extensions to anon, authenticated;

create table auth.users (
  id uuid primary key,
  email text,
  raw_user_meta_data jsonb not null default '{}'::jsonb
);

-- Supabase reads the signed-in user from the JWT claims the request sets.
create function auth.uid()
returns uuid
language sql
stable
as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid;
$$;

-- Supabase's default privileges grant tables to these roles. The migration
-- revokes them explicitly, and the tests check that the revokes hold.
alter default privileges in schema public grant all on tables to anon, authenticated;
alter default privileges in schema public grant all on functions to anon, authenticated;

-- Supabase lets every API role call auth.uid(), which the calendar functions (security invoker)
-- and the RLS policies use.
grant usage on schema auth to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
