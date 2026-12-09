# 0024: Run scheduled jobs in a separate jobs Worker

**Status:** Accepted

Amended 2026-12-09: the rule that a migration works with the code already running is 0028's, which superseded 0011 ([0028](0028-reylo-d1.md)).

## Context

Accounts leave rows behind that nobody needs: an email challenge nobody completed keeps the address it was sent to, and a session past its expiry keeps its row until someone signs out. Both should go on a schedule, not wait for a request that may never come. The stats pipeline ([0007](0007-analytics-engine-stats.md), #39) will need a daily job too, and the redirect Worker ([0006](0006-redirect-worker.md)) will be the repository's second plain Worker beside the app.

The app is one Worker built by OpenNext from the Next.js app ([0008](0008-app-subdomain-same-app.md)). OpenNext generates its entry (`.open-next/worker.js`), which handles `fetch` only. A Worker gets a cron trigger from its config and runs its `scheduled` handler.

## Decision

- **Scheduled jobs run in their own Worker,** `kode-jobs`, from `wrangler.jobs.jsonc` with its entry in `workers/jobs.ts`. It is a plain Worker, not Next.js: no routes, no `workers.dev` URL and no `fetch` handler, only cron triggers.
- **It lives in this repository and deploys from the same commit,** after the infrastructure, the migrations and the app, in the same deploy job. It binds the app's resources under the same names and ids, and the deploy job checks those ids against `tofu output` as it does the app's.
- **Its entry is a composition root,** as a route in `src/app/` is: each run builds a container from that run's bindings and runs the slices' commands. The rules stay in the slices: a job is a `Command` in a slice's `application/`, logging its one line ([0017](0017-logging.md)), with its count of rows when it has one.
- **A run runs every job, even when one fails,** then fails itself if any did, so the cron's status shows it and the failed command's log line says which.
- The first jobs, daily at 03:00 UTC, delete the email challenges made more than a day ago and the sessions past their expiry.

## Alternatives considered

- **A custom entry around OpenNext's worker,** adding a `scheduled` handler to the app. One Worker and one deploy, but every run starts the whole app bundle, a failing job shares the site's isolates and deploys, and the entry wraps a file OpenNext generates and may change.
- **Cleaning up on each request,** deleting old rows as sign-ins happen. No new Worker, but rows wait for the next request, which may be days away, and every request pays for work that has nothing to do with it.
- **A separate repository for the Worker.** Fully independent, but it would duplicate the slices' code or need a package of them, and its deploys would drift from the migrations they rely on.

## Consequences

- A failing or slow job never touches a request to the site or the dashboard, and the app's bundle carries no job code.
- The repository has a second Worker to keep in step: its config (the same compatibility date and flags, the same binding ids), its types (`cloudflare-jobs-env.d.ts`, from `bun run cf-typegen`), a local command (`bun run dev:jobs`) and a deploy step. The redirect Worker and the stats job reuse this setup.
- The two Workers deploy one after the other, so for a moment the jobs Worker may run the previous commit's code against the new schema: like the app, it must work with the migrations already applied ([0028](0028-reylo-d1.md)).
- Locally, the jobs Worker uses the same D1 copy in `.wrangler/state` as `bun run dev`, because both configs sit in the repository root and share the database id.
