# HomeBase System Architecture

> **Status: implemented and verified against the hosted project.** The frontend, Supabase Auth integration, two migrations (profiles and households; tasks, completions, points, and invitations), row-level security, and Supabase-backed data sources for the dashboard, tasks, leaderboard, household, and profile pages are built, applied to `homebase-dev`, and verified end to end (docs/setup.md section 10.3). Real-time synchronization and JSON API routes are not implemented; writes go through PostgREST and security definer functions. Grocery lists, the calendar, and expenses remain interface previews on sample data.

## 1. Overview

HomeBase is a full-stack SvelteKit application. The browser renders pages and sends requests to SvelteKit. SvelteKit verifies the user's Supabase session and sends data requests to Supabase PostgreSQL using that user's JWT. PostgreSQL Row Level Security (RLS) decides which rows the user can read or change. Supabase Realtime pushes row changes to subscribed browsers.

Three principles shape the design:

1. **Household isolation.** Every household-owned row stores a `household_id`, and every access rule checks membership in that household.
2. **Server-side authority.** Changes go through SvelteKit API routes, which validate input and check roles before touching the database. RLS is the final check, not the only one.
3. **Database-enforced integrity.** Point awards, completions, reversals, and invitation redemption run as database functions and use constraints, so race conditions cannot create duplicate awards or duplicate memberships.

## 2. Components

The table shows the current state of each component. The frontend is built and uses sample data. The backend is planned.

| Component         | Responsibility                                                                    | Technology                           | Status                                                                                                                                           |
| ----------------- | --------------------------------------------------------------------------------- | ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Browser UI        | Pages, forms, dashboard, and navigation                                           | Svelte 5, Tailwind CSS, Lucide icons | Implemented; reads and writes through `src/lib/data/` sources                                                                                    |
| Real-time client  | Subscriptions to shared tables                                                    | Supabase JS client                   | Implemented for calendar and dashboard                                                                                                           |
| SvelteKit server  | Session handling, page `load` functions, JSON API routes, validation, role checks | SvelteKit 3, TypeScript              | Hooks, session verification, typed data sources, and page loads are implemented. No JSON API routes; writes use PostgREST and database functions |
| Hosting           | Runs the SvelteKit server as Vercel functions                                     | Vercel, `@sveltejs/adapter-vercel`   | Adapter installed and building; not deployed                                                                                                     |
| Supabase Auth     | Account creation, login, sessions, and JWT issuance                               | Supabase Auth                        | Implemented: `src/lib/auth/supabase-provider.ts`, with the placeholder used only when no configuration is present                                |
| PostgreSQL        | System of record, constraints, and business functions                             | Supabase PostgreSQL                  | Implemented in `supabase/migrations/` (two migrations)                                                                                           |
| RLS policies      | Row-level access rules for every exposed table                                    | PostgreSQL policies                  | Implemented and checked by `supabase/tests/local/`                                                                                               |
| Supabase Realtime | Broadcasts row changes that the subscriber is allowed to read                     | Supabase Realtime (Postgres Changes) | Implemented                                                                                                                                      |

### 2.1 Frontend route structure

SvelteKit route groups organize the frontend without changing its URLs. A group name in parentheses does not appear in the path.

| Route group | Layout                                                                    | URLs                                                                                                     |
| ----------- | ------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| _(none)_    | `src/routes/+layout.svelte`: global stylesheet and favicon only           | Applies to every page                                                                                    |
| `(app)`     | `(app)/+layout.svelte`: sidebar shell, with sample data from `+layout.ts` | `/dashboard`, `/tasks`, `/groceries`, `/calendar`, `/expenses`, `/leaderboard`, `/household`, `/profile` |
| `(auth)`    | `(auth)/+layout.svelte`: centered public layout, without the sidebar      | `/login`, `/register`, `/forgot-password`                                                                |

`src/routes/+page.ts` redirects `/` to `/dashboard`.

Typed links use route IDs, which include the group segment. For example, `resolve('/(app)/tasks')` produces `/tasks`. The types for these IDs live in `src/lib/routes.ts`, where `AppRoute` and `AuthRoute` are defined. `publicPathname()` converts a route ID into its public URL. The navigation tests check that every public URL is unchanged.

### 2.2 Authentication seam

The forms depend on an `AuthProvider` interface, not on Supabase directly, so the sample preview and the real integration share the same components.

| Module                              | Purpose                                                                                                                                                                           |
| ----------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/auth/types.ts`             | `AuthUser`, `Profile`, `AuthResult`, the sign-in and registration inputs, and the `AuthProvider` interface                                                                        |
| `src/lib/auth/validation.ts`        | Client-side validation for email, passwords, confirmation, and names. These checks shape messages and are not authorization                                                       |
| `src/lib/auth/messages.ts`          | Wording for each result. Messages state what did not happen, and never claim that an account was created or an email sent                                                         |
| `src/lib/auth/provider.ts`          | `placeholderAuthProvider`, used only without a Supabase configuration. It returns `not-connected` for every action and never reports a signed-in user                             |
| `src/lib/auth/supabase-provider.ts` | The Supabase implementation: password sign-in, registration with email confirmation, recovery emails, password updates, and sign-out                                              |
| `src/lib/server/`                   | Server-only: the request-scoped Supabase client, verified session reads (`getUser`, never the cookie alone), and the route guards used by the `(app)` and `(auth)` layouts        |
| `src/routes/auth/confirm/`          | Verifies the token hash from confirmation and recovery emails on the server, then redirects                                                                                       |
| `src/lib/components/auth/`          | The sign-in, registration, and password-reset forms and their card. Each form accepts a `provider` prop, so the Supabase implementation can be injected without changing the form |

With Supabase configured, `src/hooks.server.ts` builds a Supabase client from the request cookies, and the `(app)` layout redirects anyone without a verified session to `/login`. Without configuration, development serves the sample preview with the placeholder provider and no authorization; a production build refuses to serve instead (section 5).

### 2.3 Data access

- Every signed-in page reads through a data-source seam. `src/lib/data/*.ts` define the interfaces (`DashboardSource`, `HouseholdSource`, `TaskSource`, `LeaderboardSource`, `ProfileSource`) and result types, `src/lib/data/supabase/` implements them against the database, and `src/lib/data/mock-*.ts` implement them against the in-memory sample state. `src/lib/data/index.ts` chooses the Supabase sources whenever a client exists; the sample sources are used only when none does. Pages and components are identical in both modes.
- The Supabase sources run as the signed-in user. Reads go through PostgREST under row-level security. Writes that must be atomic or privileged (creating a household, creating and redeeming invitations, completing and reopening an occurrence, deleting a household) call security definer functions, which check `auth.uid()` and membership themselves. Database errors are mapped to typed `HouseholdError` and `TaskError` values in `src/lib/data/supabase/errors.ts`; raw SQL text never reaches the page.
- Household management covers details, membership and roles, invitations, joining, switching, leaving, and deletion. The active household is stored in the profile, so switching in the sidebar changes every page and survives a new session. The page shows the admin and member views, the last-admin guard, and the typed-name confirmation for deletion.
- Tasks, completions, and the leaderboard share one ledger. `complete_task_occurrence` records one active completion per occurrence and one award per completion; `reopen_task_occurrence` writes one reversal per award. Repeating a completion cannot award points twice. Admins manage tasks; members can mark only the tasks assigned to them; recurring occurrences can be completed only on their date in the household's time zone. The dashboard's chore toggles go through the same functions, and the leaderboard reads the same ledger, so statistics stay in step. After each change the page invalidates its load, so the dashboard, task list, leaderboard, and shell refetch together.
- The calendar reads through the same seam (`CalendarSource`). Events are stored in `calendar_events`; the database converts the household's local dates and times to instants and back (`save_calendar_event`, `calendar_events_in_range`), so a member's browser time zone never moves an event. Chores appear on their dates through `task_occurrences`, which expands recurring schedules with the same rules as the task list. Any member adds events; only the creator or an admin edits or deletes one. The selected date and view (month, week, day) live in the URL. See [ADR 006](adrs/006-calendar-and-realtime.md).
- Grocery lists and expenses still read typed sample data in `src/lib/mock/`. Their forms change only the screen they are on and say so.

## 3. Architecture diagram

```mermaid
flowchart LR
    subgraph Browser
        UI["Svelte pages and components"]
        RT["Supabase JS client<br/>real-time subscriptions"]
    end

    subgraph Vercel ["SvelteKit server on Vercel"]
        HOOKS["hooks.server.ts<br/>session validation"]
        LOAD["Page load functions<br/>+page.server.ts"]
        API["API routes<br/>+server.ts"]
    end

    subgraph Supabase
        AUTH["Supabase Auth<br/>JWT issuance"]
        subgraph DB ["PostgreSQL"]
            TABLES["Tables, enums, constraints"]
            FUNCS["Security definer functions<br/>complete, reopen, redeem"]
            RLS["Row Level Security policies"]
        end
        REALTIME["Realtime<br/>Postgres Changes"]
    end

    UI -->|"HTTPS with session cookie"| HOOKS
    HOOKS --> LOAD
    HOOKS --> API
    UI -->|"JSON requests"| API
    HOOKS -->|"getUser()"| AUTH
    LOAD -->|"user JWT"| RLS
    API -->|"user JWT"| RLS
    API -->|"RPC"| FUNCS
    RLS --> TABLES
    FUNCS --> TABLES
    TABLES -->|"replication changes"| REALTIME
    REALTIME -->|"events the user can read"| RT
```

Two paths reach the database. Ordinary reads run through page loads or direct queries and rely on RLS. Writes that need business rules, such as completing a task or redeeming an invitation, go through API routes and then into database functions. The browser never receives a service-role key.

## 4. Request flows

### 4.1 Server-rendered page load

1. The browser requests a protected page with its Supabase session cookies.
2. `hooks.server.ts` (planned) creates a Supabase server client from the request cookies.
3. The hook verifies the user with `supabase.auth.getUser()`. It does not trust `getSession()` alone, because that reads cookie contents without contacting Supabase Auth.
4. If there is no valid user, the request redirects to the login page.
5. The page's `load` function queries the database as the user. RLS limits the rows returned.
6. The page renders with the data it received, or with an empty or error state.

### 4.2 Mutation through an API route

1. The client sends a JSON request to a route under `/api`.
2. The handler checks the session (401 if missing), parses and validates the body (400 if invalid), and checks the caller's household role (403 if insufficient).
3. The handler performs a table write or calls a database function with the user's JWT.
4. RLS evaluates the statement. A denied write returns 403. A row the user cannot see returns 404.
5. The handler returns the documented response shape. See [api.md](api.md).

### 4.3 Task completion

```mermaid
sequenceDiagram
    actor Member
    participant Browser
    participant API as SvelteKit API
    participant DB as PostgreSQL

    Member->>Browser: Select Complete on a task occurrence
    Browser->>API: POST /api/households/:householdId/tasks/:taskId/completions
    API->>API: Verify session, validate body
    API->>DB: RPC complete_task_occurrence with user JWT
    DB->>DB: Check membership, assignee or admin role
    DB->>DB: Check schedule and that the date is not in the future
    DB->>DB: Insert task_completions row
    DB->>DB: Insert award row in point_transactions
    DB-->>API: Completion and points awarded
    API-->>Browser: 201 Created
    DB-->>Browser: Real-time events to subscribers
```

The completion row and the award row are written in one transaction. If either write fails, neither is kept. The detailed rules are in [database.md](database.md#7-atomic-point-transactions).

### 4.4 Real-time updates

Implemented for the calendar and the dashboard (`src/lib/supabase/realtime.ts`, [ADR 006](adrs/006-calendar-and-realtime.md)).

1. A signed-in page calls `subscribeToHousehold(client, householdId, tables, onChange)`, which opens one Realtime channel with a `postgres_changes` listener per table, filtered by `household_id`. The filter is a convenience. RLS is what enforces access: Realtime checks each change against the subscriber's SELECT policies before sending it.
2. When a change arrives, the page waits a short debounce (changes come in bursts, such as a completion plus its point award) and reruns its SvelteKit load through `invalidate`. Refetching, rather than patching rows in place, keeps derived values (chore occurrences, local times, points, statistics) consistent.
3. `DELETE` payloads carry only the replica identity, so `calendar_events` uses `REPLICA IDENTITY FULL`; the page refetches anyway.
4. The channel's status is reported to the page, which shows a note when live updates are unavailable so the person knows to refresh.

Tables published for real-time updates are `calendar_events`, `tasks`, `task_completions`, and `point_transactions`. The calendar subscribes to the first three; the dashboard to all four.

### 4.5 Invitation redemption

1. The user submits a code to `POST /api/invitations/redeem`.
2. The server normalizes the code (uppercase, without separators) and computes its HMAC-SHA-256 with a server-only secret.
3. The server calls the `redeem_invitation` function with the hash. The plaintext code never reaches the database.
4. The function locks the matching invitation row, checks that it is not revoked, not expired, and not used up, then adds the caller as a `member` and increments `use_count`. All of this happens in one transaction.
5. The response returns the household. Invalid codes return one generic error, so a caller cannot tell an expired code from an unknown one.

## 5. Security boundaries

| Boundary                              | Trust level                | Controls                                                                                                                                                                                                                                                                                                                                                                                                     |
| ------------------------------------- | -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Browser and SvelteKit server          | Untrusted client           | HTTPS only. Session cookies are set by `@supabase/ssr` as `HttpOnly`, `Secure` in production, and `SameSite=Lax`; responses that write them carry no-store cache headers. Input validation runs in the domain layer before any database call. A production build without a valid Supabase configuration answers 503 rather than serving sample data ([ADR 005](adrs/005-production-configuration-guard.md)). |
| SvelteKit server and Supabase Auth    | Verified session           | Hooks, session verification, typed data sources, and page loads are implemented. No JSON API routes; writes use PostgREST and database functions                                                                                                                                                                                                                                                             |
| SvelteKit server and PostgreSQL       | Authenticated user context | Hooks, session verification, typed data sources, and page loads are implemented. No JSON API routes; writes use PostgREST and database functions                                                                                                                                                                                                                                                             |
| Client code and secrets               | Public                     | Only variables prefixed `PUBLIC_` reach the browser, and they are validated at startup. The publishable key is public by design because RLS protects the data. The secret key and the invitation secret are server-only. SvelteKit blocks imports of `$lib/server` from client code.                                                                                                                         |
| Security definer functions and tables | Privileged                 | Each function checks `auth.uid()` and household membership itself, sets `search_path = ''`, and is executable only by `authenticated`.                                                                                                                                                                                                                                                                       |
| Realtime and subscribers              | Untrusted                  | Subscribers receive only rows that their RLS SELECT policies allow. This must be verified during implementation.                                                                                                                                                                                                                                                                                             |

The service-role key bypasses RLS. It must never appear in client code, `PUBLIC_` variables, or logs. The request path does not need it. See [setup.md](setup.md#7-environment-variables).

## 6. Role permissions

HomeBase has two household roles, `admin` and `member`. A user who is not a member of a household has no access to that household's data.

| Capability                                                                         | Admin                  | Member                           | Non-member |
| ---------------------------------------------------------------------------------- | ---------------------- | -------------------------------- | ---------- |
| View household details, members, tasks, groceries, calendar, expenses, leaderboard | Yes                    | Yes                              | No (404)   |
| Rename household, change time zone or currency                                     | Yes                    | No                               | No         |
| Create and revoke invitation codes                                                 | Yes                    | No                               | No         |
| Change a member's role                                                             | Yes                    | No                               | No         |
| Remove a member                                                                    | Yes                    | No                               | No         |
| Leave a household                                                                  | Yes, unless last admin | Yes                              | No         |
| Create, edit, assign, set points for, and archive tasks                            | Yes                    | No                               | No         |
| Complete or reopen a task occurrence                                               | Yes, any task          | Yes, only tasks assigned to self | No         |
| Create, edit, and delete grocery lists and items                                   | Yes                    | Yes                              | No         |
| Create calendar events and expenses                                                | Yes                    | Yes                              | No         |
| Edit or delete a calendar event or expense                                         | Yes, any               | Yes, own only                    | No         |

Rules that apply across the table:

- A non-member gets **404** for any household resource, so the API does not reveal whether a household exists.
- A member who lacks the required role gets **403**.
- Task fields that affect points (`pointsValue`, `assigneeId`, and `recurrence`) are admin-only. Members cannot raise their own points.
- Points are awarded only to the assignee, never to whoever clicked Complete. See [ADR 003](adrs/003-points-and-invitations.md).

## 7. Error handling

Errors are handled in layers. Each layer returns the same JSON error envelope described in [api.md](api.md#3-error-format).

| Layer                         | Failure                                          | HTTP | Code                                         |
| ----------------------------- | ------------------------------------------------ | ---- | -------------------------------------------- |
| Session check                 | No valid session                                 | 401  | `UNAUTHENTICATED`                            |
| Input validation              | Missing or malformed field                       | 400  | `VALIDATION_FAILED`                          |
| Route role check              | Member calls an admin-only route                 | 403  | `FORBIDDEN`                                  |
| Membership or RLS             | Non-member, or row hidden by RLS                 | 404  | `NOT_FOUND`                                  |
| Database function rule        | Occurrence not scheduled, or after today         | 422  | `INVALID_OCCURRENCE`, `OCCURRENCE_IN_FUTURE` |
| Database unique constraint    | Second active completion for an occurrence       | 409  | `ALREADY_COMPLETED`                          |
| Database function state check | Reopen a completion that is not active           | 409  | `NOT_COMPLETED`                              |
| Database function rule        | Would remove the last admin                      | 409  | `LAST_ADMIN_REQUIRED`                        |
| RLS insert or update denial   | Write not allowed for this role (SQLSTATE 42501) | 403  | `FORBIDDEN`                                  |
| Rate limiting                 | Too many requests                                | 429  | `RATE_LIMITED`                               |
| Anything unexpected           | Unhandled exception                              | 500  | `INTERNAL_ERROR`                             |

Implementation rules:

- Validation runs in the route before any database call, so most bad input never reaches PostgreSQL.
- Database errors are translated by SQLSTATE and by custom error codes raised inside functions. Raw SQL messages are never returned to the client.
- The `handleError` hook logs unexpected errors on the server and returns a generic message. SvelteKit's default already does this in production: the browser receives the status and `Internal Error`, never a stack trace or SQL text. The root `+error.svelte` renders that status with the shared error state component.
- Page `load` functions use `error()` from `@sveltejs/kit` for not-found and forbidden states, so the error page shows the correct status.
- Every list view in the UI needs loading, empty, success, and error states. Errors show a message and a retry action, not a blank screen.

## 8. Known limitations

- **Grocery lists and expenses are not persisted.** Those two pages read sample data in `src/lib/mock/`, and changes last only until the page is reloaded. Accounts, households, invitations, tasks, points, the leaderboard, profiles, and calendar events are persisted in Supabase.
- **Email confirmation on new accounts is rate limited.** Supabase's built-in email service sends only a few messages per hour, so registration tests must be spaced out or use a custom SMTP provider.
- **Real-time updates cover the calendar and the dashboard.** The task list, leaderboard, and household pages refetch after the person's own changes and on navigation, not on other members' changes.
- **One Supabase project per environment.** Development, preview, and production each need their own project. Data is not shared between them.
- **Invitation codes are hashed with SHA-256 inside the database**, not with the keyed HMAC described in [database.md](database.md#9-invitation-storage-and-redemption). Codes are 16 characters from a 32-symbol alphabet, expire, have a use limit, and can be revoked, so a database read alone does not yield usable codes, but a keyed hash remains the stronger design.
- **Recurrence is intentionally simple.** Only daily, weekly, and monthly schedules are supported, without custom intervals. See [database.md](database.md#8-recurring-task-occurrences).
- **Single currency per household**, and time zones are stored per household rather than per user.
- **No offline mode, email notifications, or push notifications** in the first version.
- **Trust within a household.** Points rely on the honesty of household members. The safeguards in [ADR 003](adrs/003-points-and-invitations.md) prevent accidental and casual abuse, not determined fraud by an admin.
