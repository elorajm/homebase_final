# HomeBase Setup Guide

This guide gets a new developer from a fresh clone to a running copy of the application. It covers only what the repository supports today. Steps that depend on GitHub Actions are marked **planned**; Render deployment is described in docs/deployment.md.

> **Current state:** accounts, households, invitations, tasks, points, the leaderboard, the dashboard, and profiles run on the `homebase-dev` Supabase project. Both migrations are applied there, and the flows were verified end to end on 2026-12-03 (section 10.3). Grocery lists and expenses are still interface previews on sample data. In development the app runs on the sample preview when the two Supabase variables are empty; a production build refuses to serve in that case (section 7).

## 1. Prerequisites

| Requirement  | Version or detail          | Notes                                                                                                                              |
| ------------ | -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| Node.js      | 22.17 or later             | Set by `@sveltejs/kit` 3.4.0 (`engines.node >= 22.17`). Verified with v22.19.0.                                                    |
| npm          | Ships with Node.js         | Verified with npm 10.9.3. `.npmrc` sets `engine-strict=true`, so npm refuses to install on an older Node.js.                       |
| Git          | Any recent version         |                                                                                                                                    |
| Chromium     | Installed by Playwright    | Needed for browser component tests and end-to-end tests. See section 6.                                                            |
| Supabase CLI | Run through `npx supabase` | Needed to push migrations and regenerate types against the linked project. Docker is needed only for a local stack. See section 8. |

The dependencies declare these minimums, and Node.js 22.17 or later satisfies all of them:

| Package         | Installed version | Node.js requirement                   |
| --------------- | ----------------- | ------------------------------------- |
| `@sveltejs/kit` | 3.4.0             | `>=22.17`                             |
| `vite`          | 8.3.8             | `^20.19.0 \|\| >=22.12.0`             |
| `vitest`        | 5.1.1             | `^22.12.0 \|\| ^24.0.0 \|\| >=26.0.0` |
| `eslint`        | 10.15.0           | `^20.19.0 \|\| ^22.13.0 \|\| >=24`    |

Use the Node.js version your team has standardized on. If you already use `nvm` or `fnm`, select a 22.x release that is 22.17 or later.

## 2. Install the project

```sh
git clone <your-repository-url> homebase_final
cd homebase_final
npm install
```

Replace `<your-repository-url>` with the address of the team's GitHub repository.

`npm install` also runs the `prepare` script, which runs `svelte-kit sync`. That script generates the `.svelte-kit/` directory, which the TypeScript configuration and `svelte-check` need.

Do not commit `node_modules/`, `.svelte-kit/`, or `build/`. They are listed in `.gitignore`.

## 3. Run the development server

```sh
npm run dev
```

Open the address printed in the terminal. Vite usually serves the app at `http://localhost:5173`. The home page redirects to the dashboard, which shows sample household data. The public sign-in pages are at `/login`, `/register`, and `/forgot-password`.

Use `npm run dev -- --open` to open a browser tab automatically.

## 4. npm scripts

These are the scripts defined in `package.json`:

| Script        | Runs                                                         | Purpose                                                                                                                |
| ------------- | ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| `dev`         | `vite dev`                                                   | Development server with hot reload                                                                                     |
| `build`       | `vite build`                                                 | Production build. Uses `@sveltejs/adapter-node`, so a self-contained server goes to `build/`. Run it with `npm start`. |
| `preview`     | `vite preview`                                               | Serves the last production build locally                                                                               |
| `prepare`     | `svelte-kit sync \|\| echo ''`                               | Runs automatically after `npm install`                                                                                 |
| `check`       | `svelte-kit sync && svelte-check --tsconfig ./tsconfig.json` | Type checks the Svelte and TypeScript code                                                                             |
| `check:watch` | Same as `check`, with `--watch`                              | Type checks on every change                                                                                            |
| `lint`        | `prettier --check . && eslint .`                             | Verifies formatting, then runs ESLint                                                                                  |
| `format`      | `prettier --write .`                                         | Formats every file the Prettier configuration covers                                                                   |
| `test:unit`   | `vitest`                                                     | Vitest in watch mode. Add `-- --run` for a single run.                                                                 |
| `test:e2e`    | `playwright install && playwright test`                      | Installs browsers, builds the app, and runs `*.e2e.ts` tests                                                           |
| `test`        | `npm run test:unit -- --run && npm run test:e2e`             | Runs the unit tests once, then the end-to-end tests                                                                    |

`npm run format` changes files across the whole repository. Run `npm run lint` first to see what it would change.

## 5. Verify your setup

Run these commands in order after a fresh install:

```sh
npm run check
npm run lint
npm run test:unit -- --run
npm run build
```

Expected results on a correctly configured machine:

| Command                      | Expected result                                                                                                                               |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run check`              | `svelte-check found 0 errors and 0 warnings`                                                                                                  |
| `npm run lint`               | Prettier reports all files formatted, and ESLint reports no errors.                                                                           |
| `npm run test:unit -- --run` | Both Vitest projects pass: `server` (Node.js) and `client` (Chromium, which requires `npx playwright install chromium`).                      |
| `npm run build`              | Completes and logs `Using @sveltejs/adapter-node`. Then `PORT=10000 ORIGIN=http://localhost:10000 npm start` serves the build; open `/login`. |

## 6. Browser tests

The browser component tests and the end-to-end tests use Playwright's Chromium build. Install it once per machine:

```sh
npx playwright install chromium
```

`npm run test:e2e` runs `playwright install` automatically, which also downloads browsers, so it needs network access. On Linux CI runners, Playwright may also need system libraries. See [deployment.md](deployment.md#4-github-actions-cicd-planned).

The end-to-end configuration is in `playwright.config.ts`. It runs `npm run build && npm run preview` on port 4173 and matches files named `*.e2e.ts` or `*.e2e.js`. The current end-to-end tests are:

| File                            | What it checks                                                                                                                      |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `src/routes/navigation.e2e.ts`  | Every signed-in page returns 200 and shows its heading. Desktop and mobile navigation work.                                         |
| `src/routes/auth.e2e.ts`        | Each authentication page renders without the app sidebar. Links between them work. Forms report that their action is not connected. |
| `src/routes/page.svelte.e2e.ts` | The home page redirects to the dashboard and shows a visible heading.                                                               |

Vitest has two projects, defined in `vite.config.ts`:

| Project  | Environment                 | Files                                                                |
| -------- | --------------------------- | -------------------------------------------------------------------- |
| `server` | Node.js                     | `src/**/*.{test,spec}.{js,ts}` (not component specs)                 |
| `client` | Chromium through Playwright | `src/**/*.svelte.{test,spec}.{js,ts}`, excluding `src/lib/server/**` |

## 7. Environment variables

| Variable                          | Scope                        | Required          | Purpose                                                                                                                                               |
| --------------------------------- | ---------------------------- | ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `PUBLIC_SUPABASE_URL`             | Public (reaches the browser) | Only for Supabase | Project URL, such as `https://your-project-ref.supabase.co`. Use the project root only. Plain http is allowed only for a local Supabase stack.        |
| `PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public (reaches the browser) | Only for Supabase | Publishable key. It starts with `sb_publishable_`. It is safe in the browser, because row-level security limits what it can read and write.           |
| `HOMEBASE_SAMPLE_PREVIEW`         | Server only                  | No                | Set to `1` to serve the sample-data preview from a production build without Supabase. The end-to-end tests set it. Never set it on a real deployment. |

Rules:

- The variables are declared in `src/env.ts` and validated when the app starts. A malformed URL, or a secret key in the publishable-key slot, stops the app with a message that names the variable. The message never includes the value.
- Both variables empty means the sample-data preview runs with the placeholder sign-in provider, but only in development. A production build (`npm run build`, Render) answers every request with HTTP 503 and a message naming the missing variables, unless `HOMEBASE_SAMPLE_PREVIEW=1` requests the preview on purpose. One variable set and the other empty is an invalid configuration, which is refused in every mode. Production can therefore never fall back to sample data silently (`src/hooks.server.ts`, [ADR 005](adrs/005-production-configuration-guard.md)).
- Copy `.env.example` to `.env.local` and fill in the values. Git ignores `.env.local`, and it ignores `.env` and `.env.*` except `.env.example` and `.env.test`.
- Never put a secret key or a database password in a `PUBLIC_` variable, in `.env.example`, in documentation, or in a commit. The app never reads a secret key.
- On Render, set the same two variables plus `ORIGIN` (the service URL) on the Web Service (docs/deployment.md section 2.3). Never set `HOMEBASE_SAMPLE_PREVIEW` there.

Generate a value that the app does not use yet, such as an invitation secret, without extra tools (Node.js only):

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
```

## 8. Supabase setup

**Status:** implemented and verified against the `homebase-dev` project. The browser and server clients, session verification, the authentication provider, the email confirmation route, two migrations (foundation; tasks, points, and invitations), generated database types, and Supabase-backed data sources for the dashboard, tasks, leaderboard, household, and profile pages exist. Both migrations are applied to `homebase-dev` and pass the local SQL checks in step 11. Sign-in through the application and every household, task, and points flow were verified on 2026-12-03 (section 10.3).

The steps use Supabase's free tier. Dashboard labels can change, so search the dashboard for the names given here.

1. **Create a Supabase account** at supabase.com and choose the **Free** plan for the project.
2. **Create a project.** Use a name such as `homebase-dev` and choose a region near you. Set a database password and store it in a password manager. Do not store it in the repository or in `.env.local`.
3. **Wait for provisioning** to finish. This takes a few minutes.
4. **Copy the two values.** The project URL is under **Project Settings**, then **Data API**. The publishable key is under **Project Settings**, then **API Keys**. Create a publishable key if the project has none.
5. **Create `.env`** by copying `.env.example`. Replace the two placeholders with the values from step 4. Git ignores the file, so do not commit it.
6. **Configure the authentication URLs.** Under **Authentication**, then **URL Configuration**, set the Site URL to `http://localhost:5173`. Add `http://localhost:5173/auth/confirm` to the redirect URLs. Add the production URL later.
7. **Update the email templates.** Under **Authentication**, then **Email Templates**, make the confirmation and recovery links point at the app. Each link should go to `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=signup` for confirmation, or `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery` for password reset. Recovery links open the new-password page by default, so they need no `next` parameter. The app verifies the token on the server, so the link must carry the token hash and not a session token. The default Supabase templates use a different link format and will not work with this app.
8. **Keep email confirmation enabled**, under **Authentication**, then **Sign In / Providers**, then **Email**. The app expects a confirmation step after registration.
9. **Restore the project if it is paused, then apply the migrations.** Free-tier projects pause after a week without traffic, and a paused project does not resolve in DNS. In the Supabase dashboard open the `homebase-dev` project and choose **Restore project**; wait until the status is **Active**. Then run `npx supabase db push --remote --dry-run` to see what would be applied, and `npx supabase db push --remote` to apply it. The installed CLI targets the local Docker stack unless `--remote` is given. The CLI is already linked (`supabase/.temp/`, git-ignored); if a fresh checkout asks, run `npx supabase link` first. `npx supabase migration list --remote` should list `20261120120000`, `20261203120000`, and `20261204120000` in both columns, which is the state of `homebase-dev` today. After a new migration, regenerate the client types with `npx supabase gen types typescript --linked --schema public > src/lib/supabase/database.ts` and re-add the aliases at the end of that file, or run the generator against the local cluster as described in step 11.
10. **Test sign-up and sign-in.** Run `npm run dev`, open `/register`, and create a test account with an address you control. Confirm the email, then sign in at `/login`. Expected result: the confirmation email arrives, the link opens the app signed in, and the dashboard loads. Sign-in with an existing confirmed account was verified through the application on 2026-12-03. Supabase's built-in email service allows only a few messages per hour, so new-account confirmation tests must be spaced out or use a custom SMTP provider.

The automated end-to-end tests run in two modes. `npx playwright test` runs the sample preview, whatever `.env` contains. `HOMEBASE_E2E_CONNECTED=1 npx playwright test` uses the Supabase values in `.env`, and its checks cover redirects and validation only. Neither mode signs in, registers, or sends email.

Local database checks, which do not touch any project, need PostgreSQL 15 or later on this machine. Run `PG_BIN="<folder with initdb, pg_ctl, and psql>" bash supabase/tests/local/run-local-checks.sh`. It creates a throwaway cluster, applies every migration in order, runs the foundation, points, and calendar tests, and deletes the cluster. The same cluster technique works for `npx supabase gen types typescript --db-url postgresql://postgres@127.0.0.1:<port>/<db> --schema public` without Docker. Do not run the test file against a hosted project. It creates users in the `auth` schema.

Known gaps at this stage:

- Without a Supabase configuration, the `(app)` pages run the sample preview on in-memory data in development only. With one, every signed-in page requires a verified session and reads and writes the database as that user; there is no fallback to sample data, and a production build without configuration refuses to serve (section 7).
- Grocery lists and expenses are interface previews on sample data in every mode. Their forms change the screen only.
- Invitation codes are generated and hashed inside the database (`create_invitation`, SHA-256 of the normalized code). The keyed HMAC with a server-only secret described in docs/database.md section 9 is not in place yet; adding it means hashing in a server route and rotating existing codes.
- Real-time subscriptions cover the calendar and the dashboard. Other pages refresh their data after each change instead.

## 9. Code conventions

| Area       | Rule                                                                                            | Source                                                 |
| ---------- | ----------------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| Formatting | Tabs, single quotes, no trailing commas, print width 100. Tailwind classes are sorted.          | `prettier.config.js`                                   |
| Language   | Strict TypeScript. The `any` type is not allowed.                                               | `tsconfig.json`, `typescript-eslint` recommended rules |
| Linting    | ESLint with the type-checked TypeScript rules and Svelte rules.                                 | `eslint.config.js`                                     |
| Svelte     | Runes mode is forced for all project components.                                                | `vite.config.ts`                                       |
| Imports    | Shared code is imported through `#lib` (`src/lib`). Server-only code goes in `src/lib/server/`. | `package.json` imports field                           |
| Styling    | Tailwind CSS utility classes. The global stylesheet imports Tailwind and the forms plugin.      | `src/routes/layout.css`                                |

## 10. Known issues

Recorded during verification on 2026-11-20, on Windows 11 with Node.js v22.19.0.

| #   | Issue                                                                                                                                              | Status                                                                                                                     |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| 1   | `npm run build` failed on Windows with `EPERM: operation not permitted, symlink` while the project used `@sveltejs/adapter-vercel` (section 10.1). | Resolved on 2026-12-04 by moving to `@sveltejs/adapter-node`, which creates no symlinks. Section 10.1 is kept for history. |
| 2   | The client Vitest project and `npm run test:e2e` fail because Playwright's Chromium is not installed.                                              | Install it with `npx playwright install chromium`. Every new machine needs this step.                                      |
| 3   | The starter spec `src/lib/vitest-examples/Welcome.svelte.spec.ts` did not await `render`, which failed `@typescript-eslint/no-floating-promises`.  | Resolved. `render` returns a Promise, so the spec now awaits it.                                                           |

### 10.1 Windows symlink error during production build (historical)

This applied while the project used the Vercel adapter, which was replaced by `@sveltejs/adapter-node` on 2026-12-04 (ADR 007). `@sveltejs/adapter-vercel` 7.0.5 creates a directory symlink for every route that is not prerendered. It calls `fs.symlinkSync` without a type argument (see `node_modules/@sveltejs/adapter-vercel/index.js`). Windows allows symlink creation only when Developer Mode is on or the process is elevated.

Developer Mode is on the verification machine. Its registry value (`AllowDevelopmentWithoutDevLicense`) is `1`, and it was off in an earlier session. The change was made outside this project, and the project does not depend on it.

Options for a Windows machine where the build fails:

- **Turn on Developer Mode** (Settings, System, For developers). This is a system-wide setting, so the team should agree to it first.
- **Run the build from an elevated terminal.** This needs no persistent setting change, but it must be repeated for every build.
- **Build on Linux.** CI runners or WSL with Node.js 22.17 or later both work. Render builds on Linux, so a deployment was never affected by this issue.

The project does not contain a build workaround for this issue. A workaround that patches the adapter's file system calls would be fragile and would hide the cause. A local fallback that retried each failed directory symlink as a junction was tested during development and was not committed.

### 10.2 Verified results

Results from the verification run for this update:

- `npx prettier --check .`: all matched files use Prettier code style.
- `npx eslint .`: no problems.
- `svelte-check`: 0 errors and 0 warnings across 628 files.
- `vitest run`: 20 files and 63 tests passed (13 server files with 46 tests, and 7 browser files with 17 tests).
- `vite build`: passes with Developer Mode enabled.
- Playwright: 22 end-to-end tests passed, with no fallback loaded.

### 10.3 Verified results (2026-12-03)

Final verification on Windows 11 with Node.js v22.19.0, against the `homebase-dev` project with both migrations applied.

Automated checks:

- `svelte-check`: 0 errors. One pre-existing Svelte warning in `AddTaskForm.svelte` (`state_referenced_locally`), which is intentional: the form copies its initial values once.
- `prettier --check` and `eslint`: pass.
- `vitest run`: 33 files and 150 tests passed (server and browser projects).
- `vite build`: passes. On this machine the build occasionally fails with `EBUSY: unlink` under `.svelte-kit/output` while OneDrive is syncing the folder; rerunning the build passes.
- Playwright, sample preview: 24 passed, 5 skipped (connected-only tests).
- Playwright, connected (`HOMEBASE_E2E_CONNECTED=1`): 11 passed, 18 skipped (sample-only tests).
- Production guard: a production build started without the Supabase variables answers HTTP 503 with a message naming them; with `HOMEBASE_SAMPLE_PREVIEW=1` it serves the sample preview.
- Mobile layout (375 px): the household page has no horizontal page overflow; the invitation table scrolls inside its own wrapper.

Live verification against `homebase-dev`, run once through the real Supabase data sources (`src/lib/data/supabase/`) with three throwaway confirmed accounts that were deleted afterwards:

- Sign-in with the publishable key, profile row created by the sign-up trigger, display-name edit, sign-out, and a fresh sign-in that saw the same data.
- Household create, edit (name and currency), switch (stored in the profile), and delete; the active household survives a new session.
- Invitations: create, join with a valid code, rejection of a wrong code, of a used-up code (`max_uses` reached), and of a revoked code; admins see invitation history with `exhausted` and `revoked` statuses; members see none.
- Permissions: a member cannot edit the household, create invitations, change roles, create or archive tasks; an outsider cannot read the household; the last admin cannot demote themselves; removing a member revokes their access.
- Tasks: create, edit, assignment, a daily recurring task, completion with points awarded once, a second completion rejected (`ALREADY_COMPLETED`), reopen with the award reversed, completion again after reopening, archive hiding the task from the list while keeping it in history, and a completion attempt on an archived task rejected.
- Points and leaderboard: the ledger is append-only (award, reversal, award), the leaderboard ranks from the same ledger, and the dashboard's member points, completed count, and chore toggle agree with the task list.
- Signed-out access to the data sources is rejected by row-level security.

Fixed during this verification: deleting a household succeeded in the database but the page reported "could not be found", because `delete_household` returns nothing and the data source treated an empty result as missing (`src/lib/data/supabase/household-source.ts`).

Not verified in this run: registration with a new email address and the confirmation link, because Supabase's built-in email service is rate limited; this is scheduled for the next day. Sign-in through the application with an existing confirmed account was verified by hand before this run.

### 10.4 Verified results (2026-12-04, calendar)

Calendar and scheduling work, verified against `homebase-dev` after migration `20261204120000_calendar_events.sql` was applied (remote history lists all three migrations).

Automated checks:

- `svelte-check`: 0 errors. The same pre-existing `state_referenced_locally` warning in `AddTaskForm.svelte`.
- `prettier --check` and `eslint`: pass.
- `vitest run`: 35 files and 168 tests passed, including new specs for date navigation (`dates.spec.ts`), event validation, midnight handling, chore expansion and edit permissions (`calendar.spec.ts`), the mock calendar source (`data/calendar.spec.ts`), and the real-time helper (`supabase/realtime.spec.ts`).
- Local SQL checks (`run-local-checks.sh`): foundation, points, and the new `calendar.test.sql` pass. The calendar suite covers Denver summer and winter offsets, midnight crossing, all-day events, member versus admin permissions, non-member isolation, recurring expansion, archived exclusion, the completion flag, and the range limit.
- Playwright, sample preview: `navigation.e2e.ts` and the new `calendar.e2e.ts` (today highlighted, month, week, and day navigation through the URL, agenda for the selected day, adding an event, validation) pass: 17 tests.
- `vite build`: passes.

Live verification against `homebase-dev`, run once through the real data sources with two household sessions and one outsider (throwaway accounts, deleted afterwards):

- A timed event saved at 15:00 in a Denver household reads back as 15:00; an all-day event has no clock times; a 23:00 to 01:00 event stays on its start day and reports that it ends the next day.
- A daily chore created today appears on each of the next days in the calendar range, and its occurrence shows as done after completion.
- The dashboard lists the same upcoming events.
- A member cannot edit or delete the admin's event; the creator and the admin can; an outsider sees no events through the function or the table and cannot create one.
- Real-time: session B's subscription received session A's inserts, the completion, and the deletes without any refresh. The first attempt missed a ten-second window because the first write raced the subscription handshake; the pages tolerate this because their initial load already contains current data.

Not covered: real-time delivery to the task list, leaderboard, and household pages (they refetch after the person's own changes), and changing a household's time zone after events exist (stored local dates stay where they were; see ADR 006).

### 10.5 Verified results (2026-12-04, Render)

After replacing the Vercel adapter with `@sveltejs/adapter-node` (ADR 007):

- `svelte-check`: 0 errors. `prettier --check` and `eslint`: pass. `vite build`: passes on Windows without Developer Mode and writes `build/`.
- Production server smoke test: `PORT=10000 HOST=0.0.0.0 ORIGIN=http://localhost:10000 node build` with the two Supabase variables set logged `Listening on http://0.0.0.0:10000`. `/login` answered 200; `/dashboard` and `/calendar` answered 303 to `/login?redirectTo=…`; `/` answered 307 to `/dashboard`; an unknown path answered 404 with the app's error page.
- The same server without the Supabase variables answered 503 with the configuration message, so `HOMEBASE_SAMPLE_PREVIEW` is not needed and must stay unset on Render.
- Nothing in the authentication, cookie, route guard, data, or Realtime code changed: SSR cookies are still written by `hooks.server.ts`, and the browser still talks to Supabase directly for data and Realtime.
