# ADR 006: Calendar events, local time, and real-time updates

- **Status:** Accepted
- **Date:** 2026-12-04
- **Deciders:** HomeBase team
- **Related:** [ADR 002: Supabase](002-supabase.md), [ADR 003: Points and invitations](003-points-and-invitations.md), [Database design, sections 4.10 and 8.4](../database.md), [System architecture, section 4.4](../system.md#44-real-time-updates)

## Context

The calendar shows household events and chores together. Chores already have a schedule (an anchor due date and a recurrence) and a completion ledger, so the calendar must show the same occurrences the task list shows, on their dates, without storing them twice. Events need dates, optional start and end times, all-day events, and an optional member they are for. Members live in one household time zone (stored on the household), but their browsers may be anywhere, and an event can run past midnight. Other members should see changes without refreshing.

## Decision

**Storage.** `calendar_events` stores absolute instants (`starts_at`, `ends_at` as `timestamptz`), an `all_day` flag, and `event_date`, the calendar day in the household's time zone. An event that runs past local midnight keeps the day it began. An all-day event is stored as local midnight to the next local midnight, so it occupies exactly one local day whatever the browser's zone.

**Conversion happens in the database.** `save_calendar_event` takes the household's local date and clock times and converts them with PostgreSQL's `AT TIME ZONE` and the household's `time_zone`, including daylight-saving changes. `calendar_events_in_range` returns the local date and `HH:MM` strings the same way. The browser never converts times, so a member in another zone sees the household's times, not their own.

**Midnight.** An end time at or before the start time means the event ends the next day. The form shows a hint, the function adds a day, and the read function reports `ends_next_day` so the card can say so.

**Chores are derived, not copied.** `task_occurrences` expands every open task's schedule inside a date range (at most 120 days) with the same rules as `task_cards`, and marks each occurrence done from `task_completions`. The calendar and the dashboard call it; nothing about a chore is stored in the calendar table.

**Permissions.** Any member reads and adds events. Only the creator or an admin changes or deletes one. The functions run with the caller's rights, so the row-level security policies decide, and a client cannot forge `created_by`.

**Real-time.** The published tables are `calendar_events`, `tasks`, `task_completions`, and `point_transactions`. `calendar_events` uses `REPLICA IDENTITY FULL` so deletes carry `household_id` and pass the subscriber's policy check. A page subscribes with `subscribeToHousehold` (`src/lib/supabase/realtime.ts`), filtered by household, and reruns its SvelteKit load after a short debounce instead of patching rows in place. Refetching keeps derived views (occurrences, points, statistics) consistent, and the loads are small.

**Navigation state in the URL.** The calendar keeps the selected date and view (`month`, `week`, `day`) in the query string. Moving between months reloads only that range, the back button works, and a real-time change can rerun the load without losing the person's place.

## Alternatives considered

- **Convert times in the browser.** Rejected: JavaScript has no built-in zone arithmetic for arbitrary IANA zones without a library, and every member would need the same rules. PostgreSQL already has them.
- **Store only local date and times.** Rejected: timed events would have no absolute instant for reminders or cross-zone display later, and midnight-crossing events would need special cases everywhere.
- **Materialise chore occurrences into the calendar table.** Rejected: it duplicates the schedule and the completion state, and both already change through the task functions.
- **Patch rows from the real-time payload.** Rejected for now: payloads do not include derived values (local times, occurrence completion), and a refetch is cheap for a household's month.

## Consequences

- Changing a household's time zone leaves `event_date` where it was for events already saved; timed events keep their instants. This is documented and acceptable for a rare change.
- The local SQL checks need `auth.uid()` callable by the API roles, as it is on Supabase; `supabase/tests/local/auth-stub.sql` grants it.
- The dashboard and the calendar both subscribe; a member with both open receives two small reloads per change.
