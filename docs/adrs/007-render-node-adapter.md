# ADR 007: Deploy on Render with the Node adapter

- **Status:** Accepted
- **Date:** 2026-12-04
- **Deciders:** HomeBase team
- **Related:** [ADR 001: SvelteKit](001-sveltekit.md) (partly superseded: the adapter changed), [ADR 005: Production configuration guard](005-production-configuration-guard.md), [Deployment, section 2](../deployment.md#2-render-deployment)

## Context

ADR 001 chose `@sveltejs/adapter-vercel`. No Vercel deployment was ever created, and the team decided to host on Render as a Node.js Web Service instead. Render runs a long-lived Node process behind a reverse proxy, assigns the port through `PORT`, and expects the process to bind to `0.0.0.0`. The application depends on knowing its public origin: the Supabase auth provider builds email redirect links from `page.url.origin`, and the route guards redirect by URL.

The Vercel adapter also created directory symlinks during the build, which failed on Windows without Developer Mode (setup.md section 10.1).

## Decision

- Use `@sveltejs/adapter-node` (`adapter({ out: 'build' })` in `vite.config.ts`). `npm run build` writes a self-contained server to `build/`, and `npm start` runs `node build`.
- The server reads `PORT` (Render sets it), `HOST` (defaults to `0.0.0.0`), and `ORIGIN` from the environment. `ORIGIN` is set to the service's public URL so that `url.origin`, redirects, and confirmation links are correct behind Render's proxy. Without it the adapter would see `http://localhost:<port>`.
- `render.yaml` records the service definition (Node runtime, `npm ci && npm run build`, `npm start`, health check on `/login`, Node 22.19.0, and the three environment variable names without values). The same values can be entered by hand in the dashboard.
- `HOMEBASE_SAMPLE_PREVIEW` is never set on Render. With the two Supabase variables missing the server answers 503 (ADR 005), so a misconfigured service fails visibly.
- Everything else is unchanged: Supabase SSR cookies are set by `hooks.server.ts` on the response, protected routes are checked per request, the browser client connects to Supabase directly for data and Realtime, and the server uses the publishable key only.

## Alternatives considered

- **Keep Vercel.** Rejected by the team's hosting decision; also removes the Windows symlink problem.
- **`adapter-auto`.** Rejected: it would pick an adapter by environment and could silently choose a different target on a developer machine.
- **Docker image on Render.** Rejected as unnecessary: Render's Node runtime runs `node build` directly, and a Dockerfile would be one more thing to keep in step with the Node version.

## Consequences

- Local production checks are now `npm run build` then `PORT=10000 ORIGIN=http://localhost:10000 npm start`, with the two Supabase variables in the environment. The build no longer needs symlink permission on Windows.
- Render's free plan spins the service down after idle time; the first request after that is slow. Realtime subscriptions are browser-to-Supabase, so they are unaffected by the server sleeping.
- Preview deployments are not automatic. Render can build pull-request previews if enabled later; until then, `main` is the only deployed branch.
