# HomeBase Setup Guide

This guide gets a new developer from a fresh clone to a running copy of the application. It covers only what the repository supports today. Steps that depend on Supabase, Vercel, or GitHub Actions are marked **planned**.

> **Current state:** the repository runs a frontend preview. Every planned page is built on sample data, and the public sign-in pages are placeholders. There is no database connection, no real authentication, and no environment variables are required yet.

## 1. Prerequisites

| Requirement  | Version or detail       | Notes                                                                                                        |
| ------------ | ----------------------- | ------------------------------------------------------------------------------------------------------------ |
| Node.js      | 22.17 or later          | Set by `@sveltejs/kit` 3.4.0 (`engines.node >= 22.17`). Verified with v22.19.0.                              |
| npm          | Ships with Node.js      | Verified with npm 10.9.3. `.npmrc` sets `engine-strict=true`, so npm refuses to install on an older Node.js. |
| Git          | Any recent version      |                                                                                                              |
| Chromium     | Installed by Playwright | Needed for browser component tests and end-to-end tests. See section 6.                                      |
| Supabase CLI | **Planned**             | Needed for the local database stack. Requires Docker. See section 8.                                         |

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

Do not commit `node_modules/`, `.svelte-kit/`, `.vercel/`, or `build/`. They are listed in `.gitignore`.

## 3. Run the development server

```sh
npm run dev
```

Open the address printed in the terminal. Vite usually serves the app at `http://localhost:5173`. The home page redirects to the dashboard, which shows sample household data. The public sign-in pages are at `/login`, `/register`, and `/forgot-password`.

Use `npm run dev -- --open` to open a browser tab automatically.

## 4. npm scripts

These are the scripts defined in `package.json`:

| Script        | Runs                                                         | Purpose                                                                                |
| ------------- | ------------------------------------------------------------ | -------------------------------------------------------------------------------------- |
| `dev`         | `vite dev`                                                   | Development server with hot reload                                                     |
| `build`       | `vite build`                                                 | Production build. Uses `@sveltejs/adapter-vercel`, so output goes to `.vercel/output`. |
| `preview`     | `vite preview`                                               | Serves the last production build locally                                               |
| `prepare`     | `svelte-kit sync \|\| echo ''`                               | Runs automatically after `npm install`                                                 |
| `check`       | `svelte-kit sync && svelte-check --tsconfig ./tsconfig.json` | Type checks the Svelte and TypeScript code                                             |
| `check:watch` | Same as `check`, with `--watch`                              | Type checks on every change                                                            |
| `lint`        | `prettier --check . && eslint .`                             | Verifies formatting, then runs ESLint                                                  |
| `format`      | `prettier --write .`                                         | Formats every file the Prettier configuration covers                                   |
| `test:unit`   | `vitest`                                                     | Vitest in watch mode. Add `-- --run` for a single run.                                 |
| `test:e2e`    | `playwright install && playwright test`                      | Installs browsers, builds the app, and runs `*.e2e.ts` tests                           |
| `test`        | `npm run test:unit -- --run && npm run test:e2e`             | Runs the unit tests once, then the end-to-end tests                                    |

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

| Command                      | Expected result                                                                                                                  |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `npm run check`              | `svelte-check found 0 errors and 0 warnings`                                                                                     |
| `npm run lint`               | Prettier reports all files formatted, and ESLint reports no errors.                                                              |
| `npm run test:unit -- --run` | Both Vitest projects pass: `server` (Node.js) and `client` (Chromium, which requires `npx playwright install chromium`).         |
| `npm run build`              | Completes and logs `Using @sveltejs/adapter-vercel`. On Windows without symlink permission it fails with `EPERM` (section 10.1). |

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

| Variable                          | Scope                        | Required          | Purpose                                                                                                                                        |
| --------------------------------- | ---------------------------- | ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| `PUBLIC_SUPABASE_URL`             | Public (reaches the browser) | Only for Supabase | Project URL, such as `https://your-project-ref.supabase.co`. Use the project root only. Plain http is allowed only for a local Supabase stack. |
| `PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Public (reaches the browser) | Only for Supabase | Publishable key. It starts with `sb_publishable_`. It is safe in the browser, because row-level security limits what it can read and write.    |

Rules:

- The variables are declared in `src/env.ts` and validated when the app starts. A malformed URL, or a secret key in the publishable-key slot, stops the app with a message that names the variable. The message never includes the value.
- Both variables empty means the sample-data preview runs with the placeholder sign-in provider. One variable set and the other empty is reported as an invalid configuration.
- Copy `.env.example` to `.env.local` and fill in the values. Git ignores `.env.local`, and it ignores `.env` and `.env.*` except `.env.example` and `.env.test`.
- Never put a secret key or a database password in a `PUBLIC_` variable, in `.env.example`, in documentation, or in a commit. The app never reads a secret key.
- On Vercel, set the same two variables for each environment in the project settings. Use separate Supabase projects for preview and production.

Generate a value that the app does not use yet, such as an invitation secret, without extra tools (Node.js only):

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64'))"
```

## 8. Supabase setup

**Status:** implemented against the `homebase-dev` project. The browser and server clients, session verification, the authentication provider, the email confirmation route, two migrations (foundation; tasks, points, and invitations), generated database types, and Supabase-backed data sources for every signed-in page exist. Both migrations pass the local SQL checks in step 11. At the time of writing the free-tier project was **paused** (status INACTIVE), so the second migration has not yet been pushed and end-to-end sign-in has not been re-verified; follow steps 9 and 10 after restoring it.

The steps use Supabase's free tier. Dashboard labels can change, so search the dashboard for the names given here.

1. **Create a Supabase account** at supabase.com and choose the **Free** plan for the project.
2. **Create a project.** Use a name such as `homebase-dev` and choose a region near you. Set a database password and store it in a password manager. Do not store it in the repository or in `.env.local`.
3. **Wait for provisioning** to finish. This takes a few minutes.
4. **Copy the two values.** The project URL is under **Project Settings**, then **Data API**. The publishable key is under **Project Settings**, then **API Keys**. Create a publishable key if the project has none.
5. **Create `.env`** by copying `.env.example`. Replace the two placeholders with the values from step 4. Git ignores the file, so do not commit it.
6. **Configure the authentication URLs.** Under **Authentication**, then **URL Configuration**, set the Site URL to `http://localhost:5173`. Add `http://localhost:5173/auth/confirm` to the redirect URLs. Add the production URL later.
7. **Update the email templates.** Under **Authentication**, then **Email Templates**, make the confirmation and recovery links point at the app. Each link should go to `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=signup` for confirmation, or `{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery` for password reset. Recovery links open the new-password page by default, so they need no `next` parameter. The app verifies the token on the server, so the link must carry the token hash and not a session token. The default Supabase templates use a different link format and will not work with this app.
8. **Keep email confirmation enabled**, under **Authentication**, then **Sign In / Providers**, then **Email**. The app expects a confirmation step after registration.
9. **Restore the project if it is paused, then apply the migrations.** Free-tier projects pause after a week without traffic, and a paused project does not resolve in DNS. In the Supabase dashboard open the `homebase-dev` project and choose **Restore project**; wait until the status is **Active**. Then run `npx supabase db push` from the repository root. The CLI is already linked (`supabase/.temp/`, git-ignored); if a fresh checkout asks, run `npx supabase link` first. The remote history should list `20261120120000` and `20261203120000`. Afterwards regenerate the client types with `npx supabase gen types typescript --linked --schema public > src/lib/supabase/database.ts` and re-add the aliases at the end of that file, or run the generator against the local cluster as described in step 11.
10. **Test sign-up and sign-in.** Run `npm run dev`, open `/register`, and create a test account with an address you control. Confirm the email, then sign in at `/login`. Expected result: the confirmation email arrives, the link opens the app signed in, and the dashboard loads. Record what happens. Do not describe authentication as working until this has been done.

The automated end-to-end tests run in two modes. `npx playwright test` runs the sample preview, whatever `.env` contains. `HOMEBASE_E2E_CONNECTED=1 npx playwright test` uses the Supabase values in `.env`, and its checks cover redirects and validation only. Neither mode signs in, registers, or sends email.

Local database checks, which do not touch any project, need PostgreSQL 15 or later on this machine. Run `PG_BIN="<folder with initdb, pg_ctl, and psql>" bash supabase/tests/local/run-local-checks.sh`. It creates a throwaway cluster, applies every migration in order, runs the foundation and points tests, and deletes the cluster. The same cluster technique works for `npx supabase gen types typescript --db-url postgresql://postgres@127.0.0.1:<port>/<db> --schema public` without Docker. Do not run the test file against a hosted project. It creates users in the `auth` schema.

Known gaps at this stage:

- Without a Supabase configuration, the `(app)` pages run the sample preview on in-memory data. With one, every signed-in page requires a verified session and reads and writes the database as that user; there is no fallback to sample data.
- Invitation codes are generated and hashed inside the database (`create_invitation`, SHA-256 of the normalized code). The keyed HMAC with a server-only secret described in docs/database.md section 9 is not in place yet; adding it means hashing in a server route and rotating existing codes.
- Real-time subscriptions are not implemented. Pages refresh their data after each change instead.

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

| #   | Issue                                                                                                                                                       | Status                                                                                                                                                                    |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `npm run build` fails on Windows with `EPERM: operation not permitted, symlink` when Developer Mode is off and the terminal is not elevated (section 10.1). | Open for other machines. Developer Mode was enabled on the verification machine, outside this project, and the build passes there. The project does not add a workaround. |
| 2   | The client Vitest project and `npm run test:e2e` fail because Playwright's Chromium is not installed.                                                       | Install it with `npx playwright install chromium`. Every new machine needs this step.                                                                                     |
| 3   | The starter spec `src/lib/vitest-examples/Welcome.svelte.spec.ts` did not await `render`, which failed `@typescript-eslint/no-floating-promises`.           | Resolved. `render` returns a Promise, so the spec now awaits it.                                                                                                          |

### 10.1 Windows symlink error during production build

`@sveltejs/adapter-vercel` 7.0.5 creates a directory symlink for every route that is not prerendered. It calls `fs.symlinkSync` without a type argument (see `node_modules/@sveltejs/adapter-vercel/index.js`). Windows allows symlink creation only when Developer Mode is on or the process is elevated.

Developer Mode is on the verification machine. Its registry value (`AllowDevelopmentWithoutDevLicense`) is `1`, and it was off in an earlier session. The change was made outside this project, and the project does not depend on it.

Options for a Windows machine where the build fails:

- **Turn on Developer Mode** (Settings, System, For developers). This is a system-wide setting, so the team should agree to it first.
- **Run the build from an elevated terminal.** This needs no persistent setting change, but it must be repeated for every build.
- **Build on Linux.** CI runners or WSL with Node.js 22.17 or later both work. Vercel builds on Linux servers, so the production deployment is not affected by this issue.

The project does not contain a build workaround for this issue. A workaround that patches the adapter's file system calls would be fragile and would hide the cause. A local fallback that retried each failed directory symlink as a junction was tested during development and was not committed.

### 10.2 Verified results

Results from the verification run for this update:

- `npx prettier --check .`: all matched files use Prettier code style.
- `npx eslint .`: no problems.
- `svelte-check`: 0 errors and 0 warnings across 628 files.
- `vitest run`: 20 files and 63 tests passed (13 server files with 46 tests, and 7 browser files with 17 tests).
- `vite build`: passes with Developer Mode enabled.
- Playwright: 22 end-to-end tests passed, with no fallback loaded.
