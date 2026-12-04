# ADR 005: A production build refuses to serve sample data

- **Status:** Accepted
- **Date:** 2026-12-03
- **Deciders:** HomeBase team
- **Related:** [ADR 002: Supabase](002-supabase.md), [ADR 004: Route groups and the authentication seam](004-route-groups-and-auth-preparation.md), [Setup, section 7](../setup.md#7-environment-variables), [System architecture, section 5](../system.md#5-security-boundaries)

## Context

The application has two data modes behind one set of pages. With `PUBLIC_SUPABASE_URL` and `PUBLIC_SUPABASE_PUBLISHABLE_KEY` set, every signed-in page requires a verified session and reads and writes the database as that user. With both empty, the pages run on in-memory sample data with a placeholder sign-in provider that never signs anyone in. The sample mode exists so that a fresh clone runs without a Supabase project and so that the end-to-end tests can exercise every page without accounts or email.

Before this decision the mode was chosen only by whether the variables were present. A production deployment with a missing or mistyped variable would therefore start, show sample households to visitors, accept form input that was never saved, and leave the `(app)` pages open without authentication, with nothing but a server log line to show that anything was wrong.

## Decision

`src/hooks.server.ts` decides on every request whether the app may run (`sampleDataBlockReason` in `src/lib/sample-preview.ts`):

| Configuration          | Development (`vite dev`) | Production build                                   |
| ---------------------- | ------------------------ | -------------------------------------------------- |
| Valid                  | Supabase mode            | Supabase mode                                      |
| Both variables empty   | Sample preview           | HTTP 503 unless `HOMEBASE_SAMPLE_PREVIEW=1` is set |
| One empty or malformed | HTTP 503                 | HTTP 503                                           |

The 503 body names the variables that are missing or wrong and never includes a value. `HOMEBASE_SAMPLE_PREVIEW` is a server-only variable declared in `src/env.ts`. The Playwright configuration sets it for the sample-preview mode, because those tests run against a production build. It is documented as something never to set on a real deployment.

## Alternatives considered

- **Keep the implicit fallback and rely on the log line.** Rejected: the failure is silent for visitors and easy to miss on a hosting platform.
- **Remove the sample mode entirely.** Rejected: the end-to-end tests and first-run experience depend on it, and it costs nothing when a configuration is present.
- **Decide in the `(app)` layout instead of the hook.** Rejected: the public pages would still render with a placeholder provider, and the hook is the single place that already reads the configuration for every request.

## Consequences

- A misconfigured production deployment fails loudly and immediately, and the message says what to set.
- The sample preview still works in development with no setup, and the end-to-end tests keep their two modes.
- Running the sample preview from a production build now needs an explicit variable; `docs/setup.md` and `.env.example` describe it.
- `src/lib/sample-preview.spec.ts` covers the decision table above.
