# HomeBase

HomeBase is a household management web application. Household members share chores, grocery lists, a calendar, and expenses in one place. Completed chores earn points, and each household has a leaderboard built from those points.

HomeBase is the final project for WDD 430, developed by a two-person team.

> **Project status: accounts, households, tasks, points, the leaderboard, and the calendar run on Supabase.** Sign-in, registration with email confirmation, households with roles and invitation codes, tasks with recurring schedules, automatic points, and the leaderboard are implemented against the `homebase-dev` Supabase project and verified end to end (docs/setup.md, section 10.3). Grocery lists and expenses are still interface previews on sample data. The calendar and dashboard receive other members' changes live.

## Features

| Area        | Capability                                                                                                | Status                           |
| ----------- | --------------------------------------------------------------------------------------------------------- | -------------------------------- |
| Accounts    | Registration with email confirmation, login, logout, password reset, and profile editing on Supabase Auth | Implemented                      |
| Households  | Shared households with administrator and member roles, editing, switching, and deletion                   | Implemented                      |
| Invitations | Expiring, use-limited, revocable invitation codes, stored only as hashes                                  | Implemented                      |
| Tasks       | Shared chores with assignment, due dates, priorities, recurring schedules, point values, and archiving    | Implemented                      |
| Points      | Automatic points for valid completions, awarded once per occurrence and reversed when reopened            | Implemented                      |
| Leaderboard | A ranking for each household, derived from the append-only point ledger                                   | Implemented                      |
| Dashboard   | Responsive interface with loading, empty, success, and error states, refreshed after every change         | Implemented                      |
| Groceries   | Shared grocery lists with items and purchased status                                                      | Interface preview on sample data |
| Calendar    | Shared household events alongside task deadlines                                                          | Interface preview on sample data |
| Expenses    | Categorized household expenses with monthly summaries                                                     | Interface preview on sample data |
| Real-time   | Live updates for the calendar and the dashboard                                                           | Implemented (Supabase Realtime)  |

## Current status

| Area                                                                                                                        | Status                                                                                                     |
| --------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| SvelteKit project with strict TypeScript and Tailwind CSS (forms plugin)                                                    | Implemented                                                                                                |
| Application shell with desktop sidebar, mobile navigation drawer, household switcher, and profile menu                      | Implemented; the switcher stores the active household in the profile                                       |
| Authentication on Supabase Auth: sign in, create account, email confirmation, reset password, logout, verified sessions     | Implemented and tested against `homebase-dev`                                                              |
| Route protection: every `(app)` page requires a verified session when Supabase is configured                                | Implemented                                                                                                |
| Database: two migrations (profiles, households, memberships; invitations, tasks, completions, point ledger), RLS, functions | Applied to `homebase-dev`; remote history lists `20261120120000` and `20261203120000`                      |
| Dashboard, Tasks & Chores, Leaderboard, Household Settings, and Profile pages                                               | Backed by the database                                                                                     |
| Grocery Lists, Calendar, and Expenses pages                                                                                 | Interface on sample data; changes last until the page reloads                                              |
| Production safety: a production build without a valid Supabase configuration refuses to serve                               | Implemented (`src/hooks.server.ts`); the sample preview needs `HOMEBASE_SAMPLE_PREVIEW=1` on purpose       |
| ESLint, Prettier, Vitest (server and browser projects), Playwright end-to-end tests, and local SQL checks                   | Implemented                                                                                                |
| Node adapter (`@sveltejs/adapter-node`) in `vite.config.ts`, `render.yaml`, and `npm start`                                 | Implemented; ready for a Render Web Service (docs/deployment.md section 2)                                 |
| Real-time synchronization                                                                                                   | Not implemented                                                                                            |
| Production deployment on Render and GitHub Actions CI                                                                       | Render settings documented; service not yet created. CI planned ([docs/deployment.md](docs/deployment.md)) |

## Pages

The signed-in application is in the `(app)` route group and uses the sidebar shell. Route groups do not appear in URLs. With Supabase configured, every page in this group requires a signed-in user.

| URL            | Page               | Notes                                                                                                    |
| -------------- | ------------------ | -------------------------------------------------------------------------------------------------------- |
| `/`            | Redirects          | Sends visitors to `/dashboard`                                                                           |
| `/dashboard`   | Dashboard          | Welcome message, chore statistics, today's and upcoming chores, leaderboard preview, and recent activity |
| `/tasks`       | Tasks & Chores     | Filters for All, Mine, Upcoming, and Completed; create, edit, archive, complete, and reopen              |
| `/groceries`   | Grocery Lists      | Items grouped by category; Add an item form (sample data)                                                |
| `/calendar`    | Calendar           | Monthly view, task deadlines, event details, and Add an event form (sample data)                         |
| `/expenses`    | Expenses           | Monthly summary, category breakdown, history, and Log an expense form (sample data)                      |
| `/leaderboard` | Leaderboard        | Ranking with progress, recent completions, and how points work                                           |
| `/household`   | Household Settings | Create or join a household; details, members and roles, invitation codes with revoke, leave, and delete  |
| `/profile`     | Profile            | Display name, time zone, households, and sign out                                                        |

The public authentication pages are in the `(auth)` route group and use a centered layout without the sidebar.

| URL                | Page                  | Notes                                                              |
| ------------------ | --------------------- | ------------------------------------------------------------------ |
| `/login`           | Sign in               | Email, password, forgot-password link, and registration link       |
| `/register`        | Create account        | Full name, email, password, and confirmation; sends a confirmation |
| `/forgot-password` | Reset password        | Sends a recovery email                                             |
| `/reset-password`  | Choose a new password | Opened from the recovery email                                     |
| `/auth/confirm`    | Email link handler    | Verifies the token hash on the server and signs the visitor in     |

Every form validates its input. Without a Supabase configuration, the forms report that their action is not connected, and none of them claims that an account was created or an email was sent.

## Technology stack

| Layer                    | Technology                                        | Status                        |
| ------------------------ | ------------------------------------------------- | ----------------------------- |
| Application framework    | SvelteKit 3.4.0                                   | Installed                     |
| UI                       | Svelte 5.58.0 (runes mode)                        | Installed                     |
| Language                 | TypeScript 6.0.3 in strict mode                   | Installed                     |
| Styling                  | Tailwind CSS 4.3.5 with `@tailwindcss/forms`      | Installed                     |
| Icons                    | `@lucide/svelte` 1.76.0                           | Installed                     |
| Build tool               | Vite 8.3.8                                        | Installed                     |
| Hosting adapter          | `@sveltejs/adapter-node` 6.0.6                    | Installed; Render Web Service |
| Database                 | Supabase PostgreSQL                               | In use (`homebase-dev`)       |
| Authentication           | Supabase Auth                                     | In use                        |
| Authorization            | Row Level Security and security definer functions | In use                        |
| Real-time updates        | Supabase Realtime                                 | Not implemented               |
| Unit and component tests | Vitest 5.1.1 with the Playwright browser provider | Installed                     |
| End-to-end tests         | Playwright 1.65.1                                 | Installed                     |
| Linting and formatting   | ESLint 10.15.0 and Prettier 3.10.1                | Installed                     |
| CI/CD                    | GitHub Actions                                    | Planned                       |

Versions are the ones installed in `node_modules` when this document was last updated.

## Project structure

```text
homebase_final/
├── docs/                          Project documentation
│   ├── adrs/                      Architecture decision records
│   ├── api.md                     API design (reference; the app uses PostgREST and database functions instead)
│   ├── database.md                Schema, RLS policies, and functions
│   ├── deployment.md              Deployment, CI, and quality plan
│   ├── setup.md                   Local setup, Supabase setup, scripts, and verification results
│   └── system.md                  System architecture and security model
├── src/
│   ├── app.d.ts                   Global SvelteKit type declarations
│   ├── app.html                   HTML shell
│   ├── env.ts                     Environment variable declarations and validation
│   ├── hooks.server.ts            Supabase client per request, session reader, production configuration guard
│   ├── lib/                       Shared code, imported through the #lib alias
│   │   ├── assets/                Static assets (favicon)
│   │   ├── auth/                  Authentication types, validation, messages, and the Supabase provider
│   │   ├── components/
│   │   │   ├── auth/              Sign-in, registration, and password-reset forms and the auth card
│   │   │   ├── shell/             Sidebar, mobile navigation, household switcher, profile menu
│   │   │   ├── ui/                Buttons, cards, badges, form fields, dialogs, and shared styles
│   │   │   ├── tasks/             Task cards, filters, and the task form
│   │   │   ├── groceries/         Grocery groups and the Add an item form
│   │   │   ├── calendar/          Month calendar, event cards, and the Add an event form
│   │   │   ├── expenses/          Category breakdown, expense history, and the Log an expense form
│   │   │   ├── leaderboard/       Ranking cards
│   │   │   └── household/         Household forms, member list, invitation panel, join form
│   │   ├── data/                  Data source interfaces, the Supabase sources, and the sample-data sources
│   │   ├── domain/                Pure logic: dates, money, tasks, points, households, invitations
│   │   ├── mock/                  Typed sample data used by the preview
│   │   ├── server/                Server-only modules: Supabase server client, session verification, route guards
│   │   ├── supabase/              Configuration validation, browser client, generated database types
│   │   ├── navigation.ts          Primary navigation items and current-page matching
│   │   └── routes.ts              Typed route IDs for the (app) and (auth) groups
│   └── routes/
│       ├── +layout.svelte         Root layout: global stylesheet and favicon only
│       ├── +layout.ts             Supabase client and data sources for the current request
│       ├── +page.ts               Redirect from / to /dashboard
│       ├── layout.css             Tailwind theme, design tokens, and base styles
│       ├── (app)/                 Signed-in application (sidebar shell, protected)
│       ├── (auth)/                Public authentication pages (centered layout)
│       ├── auth/confirm/          Email confirmation and recovery link handler
│       ├── navigation.e2e.ts      End-to-end tests for every page and the navigation
│       ├── auth.e2e.ts            End-to-end tests for the authentication pages
│       ├── connected.e2e.ts       End-to-end tests that run against a configured Supabase project
│       └── page.svelte.e2e.ts     Smoke test for the home page
├── supabase/
│   ├── migrations/                Database migrations, applied to homebase-dev
│   └── tests/                     SQL checks and the local-cluster runner
├── static/                        Files served unchanged (robots.txt)
├── eslint.config.js
├── package.json
├── playwright.config.ts
├── prettier.config.js
├── tsconfig.json
└── vite.config.ts
```

The following directories are planned and do not exist yet:

| Path                 | Purpose                                                   |
| -------------------- | --------------------------------------------------------- |
| `.github/workflows/` | GitHub Actions pipeline described in `docs/deployment.md` |

## Getting started

Requirements: Node.js 22.17 or later. The full setup, including the Supabase project, environment variables, and troubleshooting, is in [docs/setup.md](docs/setup.md).

```sh
npm install
cp .env.example .env   # fill in the Supabase URL and publishable key
npm run dev
```

Open the local address printed in the terminal (typically `http://localhost:5173`). With Supabase configured you land on the sign-in page. Without the two variables, development mode shows the sample-data preview; a production build does not.

## Scripts

| Command             | What it does                                                              |
| ------------------- | ------------------------------------------------------------------------- |
| `npm run dev`       | Starts the development server                                             |
| `npm run build`     | Creates the production Node server in `build/`                            |
| `npm start`         | Runs the production server (`node build`); reads `PORT`, `HOST`, `ORIGIN` |
| `npm run preview`   | Serves the production build locally                                       |
| `npm run check`     | Syncs generated SvelteKit types and runs `svelte-check`                   |
| `npm run lint`      | Checks Prettier formatting and runs ESLint                                |
| `npm run format`    | Formats the project with Prettier                                         |
| `npm run test:unit` | Runs Vitest (watch mode by default; add `-- --run` for a single run)      |
| `npm run test:e2e`  | Installs Playwright browsers and runs the end-to-end tests                |
| `npm test`          | Runs the unit tests once, then the end-to-end tests                       |

## Documentation

| Document                                                                                                 | Contents                                                                                      |
| -------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| [docs/setup.md](docs/setup.md)                                                                           | Prerequisites, installation, environment variables, Supabase setup, testing, verified results |
| [docs/system.md](docs/system.md)                                                                         | Architecture, route groups, request flows, security boundaries, and role permissions          |
| [docs/api.md](docs/api.md)                                                                               | API design reference; the shipped app uses PostgREST and database functions instead           |
| [docs/database.md](docs/database.md)                                                                     | PostgreSQL schema, constraints, RLS policies, and functions                                   |
| [docs/deployment.md](docs/deployment.md)                                                                 | Render deployment settings, Supabase, GitHub Actions, testing, and accessibility plans        |
| [docs/adrs/001-sveltekit.md](docs/adrs/001-sveltekit.md)                                                 | Decision to use SvelteKit                                                                     |
| [docs/adrs/002-supabase.md](docs/adrs/002-supabase.md)                                                   | Decision to use Supabase PostgreSQL and Supabase Auth                                         |
| [docs/adrs/003-points-and-invitations.md](docs/adrs/003-points-and-invitations.md)                       | Decisions for automatic points and invitation codes                                           |
| [docs/adrs/004-route-groups-and-auth-preparation.md](docs/adrs/004-route-groups-and-auth-preparation.md) | Route groups, typed route IDs, and the authentication seam                                    |
| [docs/adrs/005-production-configuration-guard.md](docs/adrs/005-production-configuration-guard.md)       | Why a production build refuses to serve sample data                                           |
