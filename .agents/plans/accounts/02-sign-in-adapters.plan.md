<!-- Board: ./board.md -->

# Plan: Sign-in adapters

**Issue:** #11 (epic #10)

## Goal

Give the sign-in use cases their real adapters: accounts, sessions and email challenges in D1, and the sign-in emails, in Basque, through Cloudflare Email Sending from `no-reply@kode.eus`, and a daily job, in a Worker of its own, that deletes the challenges and sessions nobody needs any more.

## Behaviour

- **B1.** Accounts, sessions and email challenges written through the D1 stores read back as written, and the D1 stores answer every port call as the in-memory fakes do. — _proved by:_ `account-repository.contract.test.ts`, `session-repository.contract.test.ts` and `email-challenge-repository.contract.test.ts` in `src/accounts/infrastructure/__tests__/`, each run against the fake and D1
- **B2.** Two accounts can't share an email: saving a second account for an address that has one is refused, even when two arrive at once, and the repository reports it rather than throwing. — _proved by:_ `account-repository.contract.test.ts` › refuses a second account for an address that has one, and keeps the first; saves only one of two accounts for one address saved at once
- **B3.** Deleting an account deletes its sessions and its challenges with it. — _proved by:_ `src/shared/db/schema/__tests__/accounts.integration.test.ts` › delete an account's sessions and challenges along with it, and leave other accounts'
- **B4.** No column holds a link token, a code or a session id as given. — _proved by:_ `src/accounts/infrastructure/__tests__/stored-secrets.integration.test.ts` › hold no link token, code or session id as they were given
- **B5.** Each email kind (sign-up, sign-in, sign-in for an existing account, no account) is sent from `no-reply@kode.eus` with the sender name "KODE", in Basque, as plain text and simple HTML, with no images, tracking pixels or rewritten links. — _proved by:_ `src/accounts/infrastructure/ui/emails/__tests__/render-email.test.ts` › "gives a $message.kind email its subject", "keeps the $kind email free of images, remote styles and scripts"; the sender and its name: `email-sender.contract.test.ts`
- **B6.** The code appears in the body only; the link in the email is the one the use case built, unchanged. — _proved by:_ `src/accounts/infrastructure/ui/emails/__tests__/render-email.test.ts` › "puts the $kind email's code in the body only, never the subject or preview", "puts the $kind email's link on the app origin, unchanged", "refuses a link that isn't a path on the app origin: %s"
- **B7.** An email the provider refuses (suppressed recipient, daily limit, unverified recipient on the free plan) answers the use case as a failure it can report, without leaking the provider's error to the page; the provider's error code is logged, and the address isn't. — _proved by:_ `src/accounts/infrastructure/__tests__/email-sender.contract.test.ts` › "answers a send the provider refuses as failed, with an error code and no address" (the fake and the local simulator); `src/accounts/infrastructure/__tests__/cloudflare-email-sender.test.ts` › "answers the provider's %s as a failure with that code", "answers %s as E_UNKNOWN, never with the error's text"; the log line: plan 01's `request-sign-in.acceptance.test.ts` › "logs the command and the provider's error code, and no address, token or code"
- **B8.** Every email ends with the line saying that whoever didn't ask for it can ignore it. — _proved by:_ `src/accounts/infrastructure/ui/emails/__tests__/render-email.test.ts` › "ends the $kind email, in both parts, with the line to ignore it"
- **B9.** The Worker can send only from `no-reply@kode.eus`: the binding refuses any other sender. — _proved by:_ review of `wrangler.jsonc` (`allowed_sender_addresses`)
- **B10.** Once a day, every challenge made more than a day ago is deleted, with the address it held (a completed one is already gone). — _proved by:_ `src/accounts/application/__tests__/delete-expired-challenges.acceptance.test.ts` › "deletes the challenges made more than a day ago, address and all, and keeps the newer ones"; the D1 delete: `email-challenge-repository.contract.test.ts` › "deletes the challenges expired by an instant, says how many, and keeps the others"
- **B11.** Once a day, every session past its expiry is deleted; live sessions stay. — _proved by:_ `src/accounts/application/__tests__/delete-expired-sessions.acceptance.test.ts` › "deletes the sessions past their expiry, and keeps the live ones"; the D1 delete: `session-repository.contract.test.ts` › "deletes the sessions expired by an instant, says how many, and keeps the live ones"
- **B12.** The daily job runs in its own Worker: a failure there never touches a request to the site or the dashboard. — _proved by:_ `workers/__tests__/jobs.integration.test.ts` › "deletes day-old challenges and expired sessions on its daily cron, and keeps the rest", and review
- **B13.** Each daily run leaves one log line per table, `accounts.delete_expired_challenges` and `accounts.delete_expired_sessions`, each with how many rows it deleted as its `count`. — _proved by:_ "logs one line with how many it deleted" in both acceptance tests; `src/shared/observability/application/__tests__/run-command.test.ts` › "carries the result's count into the line, when it has one"

## Context

### Sources

- [brief.md](brief.md), [01-sign-in-core.plan.md](01-sign-in-core.plan.md) (Contracts: the ports, the records).
- [0009](../../../docs/decisions/0009-cloudflare-email-sending.md) and [docs/research/email-provider-for-sign-in-links.md](../../../docs/research/email-provider-for-sign-in-links.md): the `send_email` binding, `env.EMAIL.send({ to, from, subject, html, text })`, its error codes, the local simulator, "Email preview".
- [0011](../../../docs/decisions/0011-drizzle-d1.md): conventions, one migration folder, additive migrations, never `wrangler d1 migrations`.

### Key files

| Area       | Files                                                                                                                                                                                                                                                                     |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Schema     | [src/shared/db/schema/index.ts](../../../src/shared/db/schema/index.ts) (re-exports, replacing `export {}`), [src/shared/db/schema/columns.ts](../../../src/shared/db/schema/columns.ts) (`primaryId`, `timestamps`, `belongsTo`), new `src/shared/db/schema/accounts.ts` |
| Migrations | [drizzle.config.ts](../../../drizzle.config.ts), `migrations/` (`bun run db:generate`)                                                                                                                                                                                    |
| Test D1    | `startLocalD1` from `@/shared/db/__testing__` ([src/shared/db/\_\_testing\_\_/local-d1.ts](../../../src/shared/db/__testing__/local-d1.ts))                                                                                                                               |
| Bindings   | [wrangler.jsonc](../../../wrangler.jsonc), `cloudflare-env.d.ts` (`bun run cf-typegen` with no `.open-next/`), `getCloudflareContext()` from `@opennextjs/cloudflare` (no code reads bindings yet)                                                                        |
| Copy       | [messages/eu.json](../../../messages/eu.json), [AGENTS.md](../../../AGENTS.md) (Copy: key prefixes)                                                                                                                                                                       |
| Ops docs   | [docs/DEPLOYMENT.md](../../../docs/DEPLOYMENT.md) (One-time setup), [docs/FOOTGUNS.md](../../../docs/FOOTGUNS.md) (`cf-typegen`, `d1 migrations`)                                                                                                                         |

### Contracts

- **D1 tables** (one migration, `src/shared/db/schema/accounts.ts`): `accounts` (`id`, `email` unique, timestamps); `sessions` (`id`, `account_id` belongs to `accounts`, `id_hash` unique, `signed_in_at`, `last_used_at`, `expires_at`, timestamps); `email_challenges` (`id`, `purpose`, `account_id` nullable with `ON DELETE CASCADE`, `email` unique (one live challenge per address, [0020](../../../docs/decisions/0020-immutable-aggregates-and-repositories.md)), `token_hash` unique, `code_hmac`, `guesses` (`countGuess` increments it in one `UPDATE … RETURNING`, so parallel codes each get their own count), `expires_at`, timestamps; no `used_at`: a completed challenge is deleted). The nullable owner can't use `belongsTo`, which is `notNull()`: declare it with `text(...).references(..., { onDelete: "cascade" })` and say why in a comment.
- **Adapters** (`src/accounts/infrastructure/`): `d1-account-repository.ts`, `d1-session-repository.ts`, `d1-email-challenge-repository.ts`, each implementing its abstract-class port with a Drizzle client over `drizzle-orm/d1`, taking the `D1Database` binding in its constructor (`new D1AccountRepository(env.DB)`), and mapping rows to aggregates through `restore` and back.
- **Wiring** ([0022](../../../docs/decisions/0022-command-query-classes-and-diod.md)): `diod@^4.1.0`; `src/accounts/infrastructure/register-accounts.ts` exports `registerAccounts(builder, env)`, which registers the use cases with `withDependencies` and the adapters holding bindings or secrets with `useFactory`/`useInstance`; a composition root builds one container per request or job run with `build({ autowire: false })`; `register-accounts.integration.test.ts` builds the production container.
- **Bindings:** `send_email` as `EMAIL` in `wrangler.jsonc`, with `allowed_sender_addresses: ["no-reply@kode.eus"]` (never `allowed_destination_addresses`: the test addresses are personal and the repo is public); the Worker secret `CHALLENGE_SECRET` (the HMAC key for codes), set with `wrangler secret put` in production and in `.dev.vars` locally, with a `.dev.vars.example` template. Never read or write `.dev.vars` itself: the user fills it in.
- **Copy:** messages prefixed `email_` (a new prefix: add it to the list in `AGENTS.md`), one complete message per sentence, with `{code}` and `{link}` as parameters.
- **Test suites** (in `src/accounts/infrastructure/__tests__/`, [0023](../../../docs/decisions/0023-test-folders.md)): `account-repository.contract.test.ts` (including a second account with the same email, refused), `session-repository.contract.test.ts`, `email-challenge-repository.contract.test.ts` (fake and D1), and `email-sender.contract.test.ts` if the binding's local simulator runs under `getPlatformProxy()`.
- **Jobs Worker** (phase 3): `kode-jobs`, a plain Worker (not Next.js) from `wrangler.jobs.jsonc`, entry `workers/jobs.ts`, binding the same D1 as `DB`, with a cron trigger `0 3 * * *` (daily, 03:00 UTC) running two commands from a container built per run: `DeleteExpiredChallenges` (`src/accounts/application/delete-expired-challenges.ts`) and `DeleteExpiredSessions` (`delete-expired-sessions.ts`). Each calls `deleteExpiredBy(instant)` on its repository, which deletes the rows whose expiry is at or before `instant` and answers how many, and answers that number as its result's `count`, which `runCommand` logs (open question 9). Challenges pass `now − 1 day + CHALLENGE_LIFETIME_MS`, which is "made more than a day ago", and sessions pass `now`: by expiry, not `created_at`, which is written from the wall clock and which the fakes don't hold (open question 8). Deployed from the same commit, after the migrations and the app. The redirect Worker ([0006](../../../docs/decisions/0006-redirect-worker.md)) and the stats job (#39) reuse this setup.
- **Decision record (jobs Worker):** run scheduled jobs in a separate jobs Worker (phase 3).

### Dependencies

- Plan 01: the ports, fakes and aggregates (after its phase 3b).
- Plan 01b: the ports as abstract classes and the use cases as classes, which the adapters and the registration build on.
- The user: onboard `kode.eus` in Email Sending, switch "Email preview" off, verify the destination addresses used for testing, and set `CHALLENGE_SECRET` (phase 2's sign-off).

## Open questions and risks

| #   | Question or risk                                                                                                                                                                                                                                               | Source   | Affects  | Status                                                                                                                                                                                                                                                                                                                                       |
| --- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Whether the OpenTofu Cloudflare provider can onboard an Email Sending domain and turn previews off. If it can, it belongs in `infra/` ([0012](../../../docs/decisions/0012-opentofu-infrastructure.md)); if not, it's a dashboard step in `DEPLOYMENT.md`.     | Planning | Phase 2  | Resolved: provider 5.29 has `cloudflare_email_sending_subdomain` (`name`, `zone_id`, `preview_enabled`), so the sending domain and "Email preview" off go in `infra/email.tf`; verifying test addresses stays a dashboard step, since they are personal                                                                                      |
| 2   | Where the email copy lives                                                                                                                                                                                                                                     | Planning | Phase 2  | Resolved: lint keeps messages out of `domain/` and `application/` only, and `AGENTS.md` puts them in `infrastructure/ui/`, so the renderer lives in `src/accounts/infrastructure/ui/emails/`                                                                                                                                                 |
| 3   | Whether the `send_email` binding's local simulator works under `getPlatformProxy()` in Vitest. If not, the real half of the email contract is checked by hand on `bun run preview`.                                                                            | Planning | Phase 2  | Resolved: it does. `getPlatformProxy()` on a test config (`__testing__/wrangler.email.jsonc`) sends, and refuses a destination outside `allowed_destination_addresses` with a plain `Error` whose message holds the address and which has no `code`                                                                                          |
| 4   | Sending to real users                                                                                                                                                                                                                                          | Brief    | —        | Deferred: needs the Workers Paid plan; testing uses verified destination addresses                                                                                                                                                                                                                                                           |
| 5   | A new Email Sending account starts with a small daily quota ([0009](../../../docs/decisions/0009-cloudflare-email-sending.md)); past it, sign-ins fail with `E_DAILY_LIMIT_EXCEEDED`, shown as "send failed". Ask Cloudflare for more before opening the beta. | 0009     | The beta | Open                                                                                                                                                                                                                                                                                                                                         |
| 6   | Whether `workers/jobs.ts` can import through the `@/` aliases when Wrangler bundles it (esbuild reads `tsconfig.json` paths), and whether `tsconfig.json` and the lint cover a folder outside `src/`. If not, move the entry under `src/` and say why.         | Planning | Phase 3  | Resolved: yes. Wrangler's bundler resolves `@/` from `tsconfig.json` (`wrangler deploy --dry-run -c wrangler.jobs.jsonc` builds it), `tsc` and oxlint already cover `**/*.ts`, and Vitest now includes `workers/**/*.test.ts`. `workers/**` gets the `__testing__` lint rule, and its tests may import any slice, as a composition root's do |
| 7   | The jobs Worker under `wrangler dev` must use the same local D1 as `bun run dev` (`.wrangler/state`): check the persistence path, and pass `--persist-to` if they differ.                                                                                      | Planning | Phase 3  | Resolved: they match. Both configs sit in the repo root, so both persist to `.wrangler/state`, and D1's local file is named after the shared `database_id`: `bun run dev:jobs` and `/__scheduled` ran both jobs on the migrated database `bun run dev` uses, with no `--persist-to`                                                          |
| 8   | `created_at` is written from the wall clock, not the use case's `Clock`, and the fakes don't hold it, so `deleteCreatedBefore` can't be tested against the fake clock                                                                                          | Phase 3  | Phase 3  | Resolved: both repositories delete by expiry, `deleteExpiredBy(instant)`; challenges pass `now − 1 day + CHALLENGE_LIFETIME_MS`                                                                                                                                                                                                              |
| 9   | B13's one line with two counts doesn't fit the closed `LogEntry`, which has a single `count`, nor `runCommand`, which logged only the status                                                                                                                   | Phase 3  | Phase 3  | Resolved: two commands, `DeleteExpiredChallenges` and `DeleteExpiredSessions`, each logging one line with its `count`, which `runCommand` copies from the result; one failing doesn't stop the other                                                                                                                                         |

## Phase 1: Store accounts, sessions and challenges in D1 ✅

**Description:** The three tables in one migration and the D1 repositories behind the plan 01 ports, proved against the fakes by contract tests.

**Outside-in TDD checklist:**

- [x] Contract test (B1, B2, B4): `account-repository.contract.test.ts`, `session-repository.contract.test.ts` and `email-challenge-repository.contract.test.ts`, each run against the fake and the D1 repository on `startLocalD1()`
- [x] Integration test (B3): deleting an account in D1 deletes its sessions and challenges

**To-do:**

- [x] `src/shared/db/schema/accounts.ts` with the three tables; re-export it from `src/shared/db/schema/index.ts` and drop the `export {}` and its disable comment
- [x] `bun run db:generate` and commit the migration; read the SQL: it only adds
- [x] The three D1 repositories in `src/accounts/infrastructure/`
- [x] `bun add diod@^4.1.0`; `registerAccounts(builder, env)` with what exists so far, and `register-accounts.integration.test.ts` building the container on `startLocalD1()`; later phases add their adapters to it
- [x] Re-run the plan 01 acceptance tests: they use the fakes and must not change

**Verify:**

- [x] The project's checks pass for what this phase touched (see `execute-plan`).
- [x] `bun run db:migrate` applies the migration to the local D1.

## Phase 2: Send sign-in emails through Cloudflare ✅

> Sign-off: the user reviews screenshots of the four emails, HTML at a phone and a desktop width and the plain text, verifies their test addresses and sets `CHALLENGE_SECRET` in production and in `.dev.vars`. No page calls the use cases before plan 03, so receiving each kind on a verified address from `bun run preview` moves to plan 03's sign-off.

**Description:** The `EmailSender` adapter over the `send_email` binding, the Basque emails, and the setup steps for the domain and the secret.

**Outside-in TDD checklist:**

- [x] Unit test (B5, B6, B8): the email renderer, for each kind: subject, text and HTML, the code only in the body, the link's path put on the configured app origin (`http://app.localhost:3000` gives `http://app.localhost:3000/hasi-saioa/egiaztatu?token=…`), no `<img>`, the closing line
- [x] Contract test (B7): `email-sender.contract.test.ts`, the fake and the Cloudflare adapter, including a refused send (risk 3)

**To-do:**

- [x] `send_email` binding `EMAIL` in [wrangler.jsonc](../../../wrangler.jsonc), with a comment, the `APP_ORIGIN` var (`https://app.kode.eus`, overridden in `.dev.vars` locally) and `CHALLENGE_SECRET` under `secrets.required`, so a deploy fails while it is unset; `bun run cf-typegen` (now `--strict-vars=false`, since `.dev.vars` overrides the var) with no `.open-next/` on disk
- [x] `src/accounts/infrastructure/ui/emails/`: the renderer for the four kinds, reading the `email_…` messages (copy confirmed with the user); a branded HTML part built from the design tokens (table layout, inline styles, system fonts, no images or web fonts, a button with the URL under it, a hidden preheader without the code) and a plain-text part
- [x] `src/accounts/infrastructure/cloudflare-email-sender.ts`: takes the app origin in its constructor and puts the message's link path on it (the use cases send paths: plan 01b, risk 1); read the origin from the Worker's config, never a request's host, the way `next.config.ts` derives it for host routing; sends from `no-reply@kode.eus` as "KODE", and maps the binding's errors (`E_RECIPIENT_SUPPRESSED`, `E_DAILY_LIMIT_EXCEEDED`…) to the port's failure, logging the code through the shared `Logger` port (B7). Done: the adapter answers the code and `sendChallenge` logs it, as it already did; a thrown error's message can hold the address, so only a well-formed `E_…` code passes, anything else is `E_UNKNOWN`
- [x] `.dev.vars.example` with `CHALLENGE_SECRET=` and how to make one; [docs/DEPLOYMENT.md](../../../docs/DEPLOYMENT.md) One-time setup: onboard the sending domain, "Email preview" off, verified test addresses until the Workers Paid plan, `wrangler secret put CHALLENGE_SECRET` (or `infra/`, per risk 1). Done: the sending domain and "Email preview" off are `infra/email.tf`; the token's Email Sending permission name is still to confirm in the dashboard
- [x] Add the `email_` prefix to the key prefixes in [AGENTS.md](../../../AGENTS.md)

**Verify:**

- [x] The project's checks pass for what this phase touched (see `execute-plan`).
- [x] Each kind, as the renderer writes it, reads well in HTML at a phone and a desktop width and as plain text (screenshots for the user).

## Phase 3: Clean up old rows daily in a jobs Worker

> Sign-off: accept the jobs Worker decision record, and see the first scheduled run delete old rows in production (the Worker's logs).

**Description:** The project's first scheduled job and its second Worker: a small `kode-jobs` Worker with a daily cron that deletes day-old challenges and expired sessions. It builds the setup a second Worker needs (config, types, local command, deploy step, binding check), which the redirect Worker and the stats job will reuse. About 13 files, most of them config and docs that belong together.

**Outside-in TDD checklist:**

- [x] Unit test (B13): `runCommand` copies the result's `count` into its line
- [x] Acceptance tests (B10, B11, B13): `delete-expired-challenges.acceptance.test.ts` and `delete-expired-sessions.acceptance.test.ts` in `src/accounts/application/__tests__/`, with the fakes and the fake clock: a challenge 23 and 25 hours old, a session just before and after its expiry, and the count each logs
- [x] Contract test: `deleteExpiredBy` in the challenge and session repository contract tests, fake and D1
- [x] Integration test (B12): `workers/__tests__/jobs.integration.test.ts` starts the jobs Worker from `wrangler.jobs.jsonc` on Wrangler's `createTestHarness`, fires its cron, and checks the old rows are gone from its local D1, the live ones stay, and both lines were logged (the harness runs what `wrangler dev --test-scheduled` would, inside Vitest)

**To-do:**

- [ ] `docs/decisions/<next number>-jobs-worker.md`: scheduled jobs run in a separate Worker, in this repo, deployed from the same commit; alternatives: a custom entry around OpenNext's worker (every run starts the app's bundle, a failing job shares the site's isolates) and cleaning up on each request (rows wait for the next request); add it to the README
- [x] `runCommand` and `Command` log the result's `count`, when it has one
- [x] `DeleteExpiredChallenges` and `DeleteExpiredSessions`, `Command`s registered in `registerAccounts`, and `deleteExpiredBy` on both repositories and fakes
- [x] `workers/jobs.ts` (risk 6): `scheduled()` builds a container from its `env` and runs both commands, each logging its count (B13); no `fetch` handler
- [x] `wrangler.jobs.jsonc`: `kode-jobs`, `workers_dev: false`, the same compatibility date and flags, `DB` with the same database id, `triggers.crons`, observability; its types with `wrangler types -c wrangler.jobs.jsonc` into their own file (mind the `cf-typegen` footgun in [docs/FOOTGUNS.md](../../../docs/FOOTGUNS.md))
- [x] `package.json`: `dev:jobs` (`wrangler dev -c wrangler.jobs.jsonc --test-scheduled`, risk 7) and `deploy:jobs`
- [ ] [.github/workflows/ci.yml](../../../.github/workflows/ci.yml): deploy the jobs Worker after the app; [scripts/check-binding-ids.mts](../../../scripts/check-binding-ids.mts) checks `wrangler.jobs.jsonc` too
- [ ] Docs: [docs/ARCHITECTURE.md](../../../docs/ARCHITECTURE.md) (Where the code is today, Components), [docs/DEPLOYMENT.md](../../../docs/DEPLOYMENT.md), and the worktree table in [AGENTS.md](../../../AGENTS.md) (the jobs Worker's command and port)

**Verify:**

- [ ] The project's checks pass for what this phase touched (see `execute-plan`).
- [ ] `bun run dev:jobs` and `/__scheduled` delete old rows locally.

## Next step

Phase 3: clean up old rows daily in a jobs Worker. Settle open questions 6 and 7 first; its decision record waits for the owner's acceptance. Before phase 2's pull request merges, the owner sets `CHALLENGE_SECRET` with `wrangler secret put` (the deploy fails without it) and gives the deploy token the Email Sending permission. Run `/execute-plan .agents/plans/accounts`.
