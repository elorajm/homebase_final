# HomeBase Deployment and Quality Plan

> **Status: ready to deploy on Render.** The application builds with `@sveltejs/adapter-node` and runs as a Render Node.js Web Service ([ADR 007](adrs/007-render-node-adapter.md)). Section 2 lists the exact service settings. No Render service has been created yet, and no performance or accessibility measurements have been taken; those items are marked **planned**.

## 1. Current state

| Item                                                                                    | Status              | Notes                                                                                                                                                                                                                                         |
| --------------------------------------------------------------------------------------- | ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Application: route groups, shell, and every signed-in page                              | Implemented         | Dashboard, tasks, calendar, leaderboard, household, and profile read and write the `homebase-dev` database. Groceries and expenses are previews on sample data.                                                                               |
| Authentication: sign in, create account with email confirmation, reset password, logout | Implemented         | Supabase Auth with verified sessions and protected `(app)` routes. A production build without configuration answers 503 (ADR 005).                                                                                                            |
| `@sveltejs/adapter-node` passed to `sveltekit()` in `vite.config.ts`                    | Implemented         | The project has no `svelte.config.js`. `npm run build` writes a Node server to `build/`; `npm start` runs `node build`. `render.yaml` records the service.                                                                                    |
| Production build (`npm run build`) and server smoke test                                | Implemented         | Passes on Windows without special permissions (the Node adapter creates no symlinks). The built server was started with `PORT=10000` and answered as expected; see [setup.md, section 10.5](setup.md#105-verified-results-2026-12-04-render). |
| Vitest configuration (`server` and `client` projects)                                   | Implemented         | See [setup.md, section 10.3](setup.md#103-verified-results-2026-12-03) for the current counts.                                                                                                                                                |
| Playwright configuration and end-to-end tests                                           | Implemented         | Sample-preview and connected modes. See [setup.md, section 10.3](setup.md#103-verified-results-2026-12-03).                                                                                                                                   |
| Type checking (`svelte-check`), ESLint, and Prettier                                    | Implemented         | 0 errors and 0 warnings, 0 ESLint problems, and Prettier passes.                                                                                                                                                                              |
| Render Web Service linked to the GitHub repository                                      | Ready to create     | Settings in section 2.1 and `render.yaml`. No service exists yet.                                                                                                                                                                             |
| Environment variables on Render                                                         | Ready to enter      | See section 2.3.                                                                                                                                                                                                                              |
| Supabase development and production projects                                            | Development exists  | `homebase-dev` with all three migrations applied. The first Render deployment points at it; a separate production project is planned (section 3).                                                                                             |
| GitHub Actions workflow (`.github/workflows/`)                                          | Planned             | The `.github` directory does not exist yet.                                                                                                                                                                                                   |
| Lighthouse CI                                                                           | Planned             | No Lighthouse configuration exists yet.                                                                                                                                                                                                       |
| Automated accessibility checks                                                          | Planned             | No accessibility testing package is installed.                                                                                                                                                                                                |
| Database and RLS tests                                                                  | Implemented locally | `supabase/tests/local/run-local-checks.sh`; see section 5.                                                                                                                                                                                    |

## 2. Render deployment

### 2.1 Web Service settings

Create one **Web Service** in the Render dashboard from the GitHub repository `elorajm/homebase_final`, or apply `render.yaml` as a Blueprint. Enter exactly these values:

| Setting           | Value                                                                |
| ----------------- | -------------------------------------------------------------------- |
| Repository        | `https://github.com/elorajm/homebase_final`                          |
| Branch            | `main`                                                               |
| Root directory    | leave empty                                                          |
| Runtime           | Node                                                                 |
| Build command     | `npm ci && npm run build`                                            |
| Start command     | `npm start` (runs `node build`)                                      |
| Health check path | `/login`                                                             |
| Instance type     | Free is enough for the course project; it sleeps after idle time     |
| Region            | Oregon (US West), the closest to the Supabase project in `us-west-2` |
| Auto-deploy       | On commit to `main`                                                  |

Render assigns the port through `PORT` and the adapter binds to `0.0.0.0` by default, so no port or host setting is needed. Node 22.19.0 is pinned by `.node-version` and `NODE_VERSION` in `render.yaml`; the application needs 22.17 or later.

After the first deploy, note the service URL (`https://<service-name>.onrender.com`) in this document and add it to Supabase as described in section 3.2.

### 2.2 Environments

| Environment | Trigger                              | Supabase project                               | Purpose                       |
| ----------- | ------------------------------------ | ---------------------------------------------- | ----------------------------- |
| Local       | `npm run dev` on a developer machine | Local Supabase stack, or development project   | Day-to-day work               |
| Production  | Push to `main`                       | `homebase-dev` now; a production project later | Users of the live application |

Render can build pull-request previews when enabled on the service; they are off until the team wants them. A preview must use the development project's variables, never production data.

### 2.3 Environment variables

Enter these under the service's **Environment** tab. Use the same names as in [setup.md, section 7](setup.md#7-environment-variables). Values come from the Supabase dashboard and are never committed.

| Variable                          | Value                                                           | Notes                                                                                                                                            |
| --------------------------------- | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| `PUBLIC_SUPABASE_URL`             | The project URL, such as `https://<ref>.supabase.co`            | Public. Required; without it the server answers 503.                                                                                             |
| `PUBLIC_SUPABASE_PUBLISHABLE_KEY` | The publishable key, starting with `sb_publishable_`            | Public. Safe only because RLS is enabled. Required.                                                                                              |
| `ORIGIN`                          | The service's public URL, `https://<service-name>.onrender.com` | Required by the Node adapter behind Render's proxy, so redirects and email links use the public address. Add a custom domain here later instead. |
| `NODE_VERSION`                    | `22.19.0`                                                       | Optional when `.node-version` is present; `render.yaml` sets it anyway.                                                                          |
| `HOMEBASE_SAMPLE_PREVIEW`         | **Do not set**                                                  | Setting it would serve sample data from production. Leave it out entirely.                                                                       |

The application reads no secret key and no database password. Do not add `SUPABASE_SERVICE_ROLE_KEY` or a database URL to the service; nothing uses them, and a leak would bypass RLS.

Rules:

- Do not commit values to the repository or put them in documentation.
- `ORIGIN` must match the URL people use, including the scheme. Change it when a custom domain is added.
- Changing any variable triggers a redeploy on Render.

### 2.4 Rollback

Render keeps previous deploys, and any successful one can be redeployed from the **Events** tab. Database changes are not rolled back this way. Migrations move forward, so a bad schema change is fixed with a new migration (see section 3.3).

## 3. Supabase configuration

### 3.1 Projects and keys

- Create separate development and production projects. Never point a local `.env` at the production project.
- The publishable key is public. The secret key bypasses RLS, so it stays out of client code, `PUBLIC_` variables, logs, and documentation. The app never reads it.
- Keep the database password in a password manager. Do not store it in the repository.

### 3.2 Authentication settings

| Setting            | Planned value                                                                                                                         |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| Site URL           | `https://<service-name>.onrender.com` once the service exists (the confirmation and recovery emails link to it)                       |
| Redirect URLs      | `http://localhost:5173/auth/confirm` and `https://<service-name>.onrender.com/auth/confirm`; add preview URLs if previews are enabled |
| Email confirmation | Enabled                                                                                                                               |
| Anonymous sign-ins | Disabled. Every feature requires a signed-in user.                                                                                    |
| Password policy    | Minimum length set by the team, with leaked-password checks if the plan supports them                                                 |

Confirm each setting in the dashboard and record the decision here when it is made. Do not copy dashboard screenshots containing project keys into the documentation.

### 3.3 Schema changes

- Every schema change is a migration file in `supabase/migrations/`, applied in order.
- Changes are made locally first, tested, then applied to the development project, then to production.
- Applied migrations are never edited. A correction is a new migration.
- Before a migration reaches production, the team checks that RLS is still enabled on every table in the `public` schema.

### 3.4 Realtime

Migration `20261204120000_calendar_events.sql` adds `calendar_events`, `tasks`, `task_completions`, and `point_transactions` to the `supabase_realtime` publication. Realtime respects RLS, so the publication does not expose any extra data; this was confirmed with a two-session live test (setup.md section 10.4). Browsers connect to Supabase Realtime directly, so the Render service sleeping does not interrupt live updates.

### 3.5 Free-tier and plan limits

The team is using the Supabase free tier during development. Check the current Supabase pricing and limits before relying on any of the following:

- Storage, bandwidth, and monthly active user limits.
- Whether projects are paused after a period without activity. A paused project must be restored before the application works again.
- Backup and point-in-time recovery availability, which may require a paid plan.

The limits change over time, so they are not recorded here. See [ADR 002](adrs/002-supabase.md) for the trade-offs.

## 4. GitHub Actions CI/CD (planned)

The workflow will live in `.github/workflows/ci.yml`. The following job list is the plan, not a committed file.

| Job          | Trigger                                            | Steps                                                                                                                                                                                                                                            | Blocks merge |
| ------------ | -------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------ |
| `verify`     | Pull requests, and pushes to `main`                | Check out code. Set up Node.js 22. Run `npm ci`. Run `npm run check`. Run `npm run lint`. Run `npm run test:unit -- --run`. Run `npm run build`. Install Chromium with `npx playwright install --with-deps chromium`. Run `npx playwright test`. | Yes          |
| `lighthouse` | Pull requests, after a preview deployment is ready | Run Lighthouse CI against the preview URL and record the scores. See section 6.                                                                                                                                                                  | Planned      |
| `database`   | Pull requests that change `supabase/`              | Start the local Supabase stack, apply migrations, and run the database tests described in [database.md, section 12](database.md#12-migrations-and-verification-planned).                                                                         | Planned      |

Notes:

- The `verify` job runs `npx playwright test` directly instead of `npm run test:e2e`. The script's `playwright install` step is already covered by `--with-deps`, so running it twice would waste time.
- Render's Git integration deploys `main`. The workflow does not deploy by itself.
- Branch protection on `main` should require the `verify` job to pass before merging.
- Secrets needed by CI, such as Supabase test credentials, are stored as GitHub Actions secrets and are never printed in logs.

## 5. Testing strategy

| Layer                  | Tool                                             | Scope                            | Current state                                                                                                                                                                                                                                                     | Planned coverage                                                          |
| ---------------------- | ------------------------------------------------ | -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Type checking          | `svelte-check`                                   | All Svelte and TypeScript files  | Implemented. 0 errors and 0 warnings.                                                                                                                                                                                                                             | Keep it passing on every pull request                                     |
| Formatting and linting | Prettier and ESLint                              | All files                        | Implemented. Both pass.                                                                                                                                                                                                                                           | Zero errors before merge                                                  |
| Unit tests             | Vitest, `server` project (Node.js)               | `src/**/*.{test,spec}.ts`        | Implemented: domain logic, invitation codes, recurrence dates, permissions, mock-data integrity, navigation, authentication validation, configuration and the production guard. Counts are in [setup.md, section 10.3](setup.md#103-verified-results-2026-12-03). | Keep every new rule covered                                               |
| Component tests        | Vitest browser mode with `vitest-browser-svelte` | `src/**/*.svelte.{test,spec}.ts` | Implemented: mobile navigation, task filters, task form validation, and the sign-in, registration, and password-reset forms.                                                                                                                                      | Remaining feature components in loading, empty, success, and error states |
| End-to-end tests       | Playwright                                       | `src/**/*.e2e.ts`                | Implemented in two modes: the sample preview (every page, desktop and mobile navigation, authentication pages) and connected mode against `.env` (redirects and validation).                                                                                      | Signed-in browser flows once a seeded test account and a mail sink exist  |
| Database and RLS tests | SQL checks on a throwaway local cluster          | `supabase/tests/`                | Implemented: `run-local-checks.sh` applies all three migrations and runs the foundation, points, and calendar tests. A live run against `homebase-dev` on 2026-12-03 covered isolation, duplicate completion, reversal, and the last-admin guard (setup.md 10.3). | Run in CI on pull requests that change `supabase/`                        |

Coverage thresholds have not been set. The team should decide on them after the first authentication and feature tests exist, and this document will be updated then.

## 6. Performance targets

| Target                         | Value                                                                                         | Status                 |
| ------------------------------ | --------------------------------------------------------------------------------------------- | ---------------------- |
| Lighthouse performance score   | Above 90 for the key pages (login, dashboard) on mobile emulation                             | Planned. Not measured. |
| Lighthouse accessibility score | Reported on each run, and treated as a regression signal alongside the WCAG work in section 7 | Planned. Not measured. |

Rules for the performance targets:

- A Lighthouse score is a lab measurement. It is not a guarantee for real users, so the team should also watch field data when it becomes available.
- Scores are recorded in pull request comments or in the CI log, along with the commit they came from. A number without a commit is not useful.
- Until the lighthouse job exists, no score should be reported in a presentation or README as achieved.

## 7. Accessibility (WCAG 2.1 AA)

The target is conformance with WCAG 2.1 Level AA for every screen. The team will check these areas during development:

| Area              | Requirement                                                                                                                       |
| ----------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Structure         | Semantic HTML: one `h1` per page, real headings in order, landmarks for navigation and main content                               |
| Keyboard          | Every action is reachable and usable with a keyboard. No keyboard traps. Focus order follows the visual order.                    |
| Focus             | Visible focus indicator on every interactive element. Focus is moved to the first error after a failed submit.                    |
| Contrast          | Body text at least 4.5:1 against its background. Large text and essential graphics at least 3:1.                                  |
| Forms             | Every input has a programmatic label. Errors are linked to their fields and described in text, not color alone.                   |
| Dynamic updates   | Real-time changes and status messages (for example, "Task completed") are announced through live regions, without stealing focus. |
| Motion            | Animations respect `prefers-reduced-motion`.                                                                                      |
| Responsive layout | Content reflows at narrow widths without horizontal scrolling and without loss of information.                                    |
| Touch targets     | Interactive controls are large enough to tap comfortably on mobile devices.                                                       |

Tools planned for this work:

- Automated checks with an accessibility engine (for example, axe) run from Playwright tests. The package is not installed yet.
- Manual checks with a keyboard and at least one screen reader before each milestone demonstration.

Automated tools find only part of WCAG. A passing automated check does not mean the requirement is fully met.

## 8. Release checklist

Before a release to production:

1. The `verify` job passes on the release commit.
2. The Render deploy has been tested by hand on desktop and mobile widths.
3. Any new migration has been applied to the Supabase project and checked for RLS coverage.
4. New environment variables have been added to the Render service.
5. Supabase Auth Site URL and redirect URLs include the Render URL, and `ORIGIN` matches it.
6. The lighthouse results for the key pages are recorded, and any score below 90 has a noted reason.
7. This document, [setup.md](setup.md), and [api.md](api.md) have been updated to match the code.
