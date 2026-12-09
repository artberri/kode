# Plan: Move the D1 layer from Drizzle to Reylo

## Goal

Replace Drizzle with Reylo in codegen mode, as [decision 0028](../../../docs/decisions/0028-reylo-d1.md) says: the schema in `reylo/schema.sql`, migrations written by Reylo Migrate and applied by Wrangler, and each slice's queries as typed `.sql` files. Every table the short-links epic adds is then born in the new layer.

## Behaviour

- **B1.** A fresh database gets the same tables, columns, indexes and foreign keys that the five Drizzle migrations give today. — _proved by:_ a one-off check in phase 1, comparing `pragma table_info`, `index_list`, `index_info` and `foreign_key_list` of every table (not committed; recorded in the phase's PR body)
- **B2.** A database Drizzle migrated, holding exactly the five known Drizzle migrations, is recorded as at `init`: Wrangler then applies nothing to it, its rows stay, and `__drizzle_migrations` is gone. — _proved by:_ `src/shared/db/__testing__/__tests__/d1-handover.integration.test.ts`, "records init on a database with the five Drizzle migrations, keeps its rows and drops Drizzle's history"
- **B3.** Running the handover a second time, or on a fresh database with no Drizzle history, changes nothing. A database whose Drizzle history isn't exactly the five known migrations isn't recorded, so the apply that follows fails on its first `CREATE TABLE` instead of guessing; its `__drizzle_migrations` is dropped all the same. — _proved by:_ `d1-handover.integration.test.ts`, "changes nothing when it runs a second time", "leaves a database with no Drizzle history with only an empty d1_migrations" and "records nothing on a database whose Drizzle history isn't the five known migrations"
- **B4.** The deploy job applies pending migrations with Wrangler after `tofu apply` and before either Worker deploys; a failed migration stops the deploy. — _proved by:_ manual, on phase 1's deploy (CI only)
- **B5.** Every table in `schema.sql` has `id`, `created_at` and `updated_at`, and every foreign key deletes with its owner (`ON DELETE CASCADE`). — _proved by:_ `src/shared/db/__tests__/schema-conventions.test.ts`, "gives $name an id, created_at and updated_at" and "deletes the rows of $name with their owner"
- **B6.** Every repository passes its existing contract tests, against the fake and D1, unchanged. — _proved by:_ `session-repository.contract.test.ts` and `email-request-log.contract.test.ts` in `src/accounts/infrastructure/__tests__/` (phase 2), `account-repository.contract.test.ts` and `email-challenge-repository.contract.test.ts` (phase 3)
- **B7.** A first save sets `created_at` and `updated_at` to the `Clock`'s instant; a later save of the same aggregate keeps `created_at` and moves `updated_at` to the new instant. An account's `created_at` is its own `createdAt`, which the domain keeps and which is the `Clock`'s instant when it is created. — _proved by:_ `src/accounts/infrastructure/__tests__/d1-timestamps.integration.test.ts`, "sets both on a session's first save, then moves only updated_at" , "sets both on an account's first save, then moves only updated_at" and "sets both on a challenge's first save, then moves only updated_at, also for a guess"
- **B8.** The daily jobs delete the same rows and log the same counts as before; from the end of phase 3 all three run on Reylo. — _proved by:_ `workers/__tests__/jobs.integration.test.ts`, "deletes day-old challenges and expired sessions on its daily cron, and keeps the rest" (two of three jobs on Reylo in phase 2, all three in phase 3)
- **B9.** A query naming a column that doesn't exist fails `bun run typecheck`. — _proved by:_ manual, once in phase 2 (a deliberate typo, reverted): `bun run typecheck` stopped at `find_session_by_id_hash.sql:3:7: no such column: id_hsh`, in its `queries` step

## Context

### Sources

- [brief.md](brief.md): the task and what was agreed while planning.
- [0028](../../../docs/decisions/0028-reylo-d1.md): the decision this plan carries out.
- [Research](../../../docs/research/reylo-instead-of-drizzle.md): the spike's findings, the tooling it needs, and the upstream answers.
- The spike worktree `../kode-reylo-spike` (`spike/reylo`): `.reylo.yaml`, `reylo/schema.sql`, `src/accounts/infrastructure/queries/sessions/*.sql` and `reylo-session-repository.ts` are a starting point, on Reylo 0.10.0.

### Key files

| Area                | Files                                                                                                                                                                                                                                                                                                                                                                                                      |
| ------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Drizzle schema      | [src/shared/db/schema/accounts.ts](../../../src/shared/db/schema/accounts.ts), [columns.ts](../../../src/shared/db/schema/columns.ts), [index.ts](../../../src/shared/db/schema/index.ts), [drizzle.config.ts](../../../drizzle.config.ts)                                                                                                                                                                 |
| Migrations          | [migrations/](../../../migrations/) (`0000_accounts` to `0004_terms_acceptance`, `meta/`), [scripts/db-migrate.mts](../../../scripts/db-migrate.mts)                                                                                                                                                                                                                                                       |
| Shared helpers      | [src/shared/db/excluded-columns.ts](../../../src/shared/db/excluded-columns.ts), [unique-violation.ts](../../../src/shared/db/unique-violation.ts), [uuidv7.ts](../../../src/shared/db/uuidv7.ts) (stays)                                                                                                                                                                                                  |
| Test helpers        | [src/shared/db/\_\_testing\_\_/local-d1.ts](../../../src/shared/db/__testing__/local-d1.ts), its `fixture/` (Drizzle schema, migrations, `drizzle.config.ts`), [local-d1.integration.test.ts](../../../src/shared/db/__testing__/__tests__/local-d1.integration.test.ts)                                                                                                                                   |
| Schema tests        | [src/shared/db/schema/\_\_tests\_\_/](../../../src/shared/db/schema/__tests__/): `accounts.integration`, `columns.integration`, `columns`                                                                                                                                                                                                                                                                  |
| D1 adapters         | [src/accounts/infrastructure/](../../../src/accounts/infrastructure/): `d1-account-repository.ts`, `d1-session-repository.ts`, `d1-email-challenge-repository.ts`, `d1-email-request-log.ts`, wired in `register-accounts.ts`                                                                                                                                                                              |
| Adapter tests       | `src/accounts/infrastructure/__tests__/`: the four contract tests, `stored-secrets.integration`, `register-accounts.integration`, and the migration-replay tests `terms-acceptance-migration.integration` and `drop-challenge-token-hash.integration`; backends in `__testing__/repository-backends.ts`                                                                                                    |
| Jobs Worker         | [workers/jobs.ts](../../../workers/jobs.ts), [workers/\_\_tests\_\_/jobs.integration.test.ts](../../../workers/__tests__/jobs.integration.test.ts) (runs Drizzle's `migrate`), [wrangler.jobs.jsonc](../../../wrangler.jobs.jsonc)                                                                                                                                                                         |
| Config and CI       | [wrangler.jsonc](../../../wrangler.jsonc) (`d1_databases`), [package.json](../../../package.json) scripts, [.oxlintrc.json](../../../.oxlintrc.json) `ignorePatterns`, [.gitignore](../../../.gitignore), [.github/workflows/ci.yml](../../../.github/workflows/ci.yml) ("Migrate the database" runs `drizzle-kit migrate`), [scripts/check-hosts.sh](../../../scripts/check-hosts.sh) (runs `db:migrate`) |
| Docs naming Drizzle | ARCHITECTURE, DEPLOYMENT, FOOTGUNS, PRE_PR_REVIEW; decisions 0012, 0013, 0020, 0024                                                                                                                                                                                                                                                                                                                        |

### Contracts

- **D1 schema:** unchanged. Same tables, columns, types, indexes (by name) and foreign keys as after `0004_terms_acceptance`.
- **Migration history:** Wrangler's `d1_migrations` table, on the local and the remote D1. Drizzle's `__drizzle_migrations` is dropped by the handover.
- **Deploy job:** "Migrate the database" runs the handover, then `wrangler d1 migrations apply DB --remote`, still after `tofu apply` and before the Worker deploys, with the same token.
- **Scripts:** `db:migrate` applies with Wrangler `--local`. A new script generates each slice's `infrastructure/queries/index.ts`; `dev`, `build`, `preview`, `deploy`, `deploy:jobs`, `lint`, `typecheck`, `test` and `qa` run it first, as they run `paraglide`. `db:generate` keeps its name and runs `reylo migrate new` instead of drizzle-kit.
- **Ports:** unchanged. `AccountRepository`, `SessionRepository`, `EmailChallengeRepository` and `EmailRequestLog` keep their members; only the D1 adapters' constructors gain `Clock`.
- **Test helpers:** `startLocalD1()` keeps its name and `binding`, and applies `reylo/migrations` through a new `applyMigrations(binding, folder?)` in `@/shared/db/__testing__`, which the jobs test calls on its own harness's binding; `startLocalD1`'s Drizzle `db` goes in phase 3.

## Open questions and risks

| #   | Question or risk                                                                                                                                                                                                                                                                                                                                                                                                         | Source     | Affects     | Status   |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ---------- | ----------- | -------- |
| 1   | Squash the five Drizzle migrations into one `init`, or carry them over one by one? Squash: 0028 hands over "the first migration", and the remote D1 holds no real data.                                                                                                                                                                                                                                                  | Planning   | Phase 1     | Resolved |
| 2   | Keep `__drizzle_migrations`? No: the handover drops it in the same run that records `init`, locally and remotely.                                                                                                                                                                                                                                                                                                        | User       | Phase 1     | Resolved |
| 3   | Timestamps from `Date.now()` (the spike) or `Clock`? `Clock`, as 0028 says; each D1 adapter's registration gains it.                                                                                                                                                                                                                                                                                                     | 0028       | Phases 2, 3 | Resolved |
| 4   | D1's `exec()` treats each line as a statement, so a migration file with multi-line statements can't go through it as is. `startLocalD1` splits each file into statements and runs them with `batch()`; check it on `init.sql`. Resolved: `exec()` fails on `init.sql`'s first line (`incomplete input`), and `applyMigrations` with `splitStatements` applies it; FOOTGUNS records the trap.                             | Planning   | Phase 1     | Resolved |
| 5   | Phase 1 changes the deploy job, which only runs on `main`. Its PR can't prove B4; after it merges, check the deploy log and the remote `d1_migrations` (`wrangler d1 execute kode --remote --command "select * from d1_migrations"`, run by the user). Phase 3 removes the handover only after that check. Resolved 2026-12-09: the remote `d1_migrations` lists `20261209131423_init.sql`, applied 2026-12-09 14:01:01. | 0014, 0028 | Phases 1, 3 | Resolved |
| 6   | Reylo's migration file names and Wrangler's order: Reylo Migrate writes `<timestamp>_<name>.sql`, and Wrangler sorts by the leading number, which a 14-digit timestamp keeps in order. Checked in Wrangler's source during the audit.                                                                                                                                                                                    | Spike      | Phase 1     | Resolved |
| 7   | Bundle size: re-measure the jobs Worker with `js.drivers: [d1]` on 0.11.0 and record it in the research doc. Resolved: 216.19 KiB (43.12 gzipped) on `main`, 282.05 KiB (60.96 gzipped) with both Reylo and Drizzle; dropping the other drivers saved only about 5 KiB. Phase 3 measures the net after Drizzle goes.                                                                                                     | Research   | Phase 2     | Resolved |
| 8   | The handover is plain SQL, so its `DROP` of `__drizzle_migrations` also runs when the guard refuses to record `init`. Accepted: such a database fails the apply loudly and needs a person anyway, and the remote D1 holds all five entries. A `.mts` script that drops only after recording was the alternative.                                                                                                         | Audit      | Phase 1     | Resolved |
| 9   | During phases 1 to 3 the Drizzle TypeScript schema and `schema.sql` both exist and could drift. B1 checks them once in phase 1; phase 3 deletes the TypeScript one.                                                                                                                                                                                                                                                      | Audit      | Phases 1-3  | Resolved |
| 10  | A local D1 that never runs `db:migrate` between phases 1 and 3 (the spike worktree, say) fails once the handover is gone. Phase 3's PR body says so, with the fix: delete `.wrangler/state/v3/d1`. Resolved: FOOTGUNS ("A local D1 from before Reylo fails `db:migrate`") and the phase 3 PR body say so.                                                                                                                | Audit      | Phase 3     | Resolved |

## Phase 1: Apply migrations with Wrangler, from a Reylo schema ✅

**Description:** Move the schema and migrations to Reylo and Wrangler, with the handover that records `init` on databases Drizzle migrated and drops Drizzle's history table. Drizzle's queries stay untouched, so the only risky change, how migrations reach the remote D1, ships and is checked alone. It touches about 30 files, over the usual 15, but most are deletions (Drizzle's 11 migration files, the fixture's config, two replay tests); the real changes stay under 15.

**Outside-in TDD checklist:**

- [x] One-off check (B1), first, while the Drizzle migrations still exist: a scratch test compares a fresh D1 with `init.sql` to one with the five Drizzle migrations through `pragma table_info`, `index_list`, `index_info` and `foreign_key_list` for every table, ignoring Drizzle's and Wrangler's own tables (not the `sql` text in `sqlite_master`: Drizzle quotes names with backticks, Reylo doesn't). It isn't committed; the PR body records that it passed.
- [x] Integration test (B2, B3): `src/shared/db/__testing__/__tests__/d1-handover.integration.test.ts`. A local D1 built from `init.sql`, plus a `__drizzle_migrations` (Drizzle's shape: `id`, `hash`, `created_at`) holding the five entries, with the newest `created_at` `1796772026399`: the handover records `init`, keeps a row inserted before it and drops `__drizzle_migrations`. A second run changes nothing; a fresh database with no `__drizzle_migrations` comes out unchanged except for an empty `d1_migrations`; one with four entries isn't recorded.
- [x] Unit test (B5): `src/shared/db/__tests__/schema-conventions.test.ts` reads `reylo/schema.sql` and checks every `create table` has `id`, `created_at` and `updated_at`, and every `references` has `on delete cascade`.
- [x] Integration test: `local-d1.integration.test.ts` still passes with `startLocalD1` applying `reylo/migrations`.

**To-do:**

- [x] Add `reylo` pinned at `0.11.0` (Reylo Migrate is its CLI) and `.reylo.yaml` with `direct_url: sqlite:./.reylo/dev.sqlite`; gitignore `/.reylo/`.
- [x] Write `reylo/schema.sql` from the five Drizzle migrations, with the same index names, and generate `reylo/migrations/<timestamp>_init.sql` with Reylo Migrate; commit `reylo/reylo.lock` if it writes one.
- [x] Set `"migrations_dir": "reylo/migrations"` on the `DB` binding in `wrangler.jsonc`, and refresh `cloudflare-env.d.ts` with `bun run cf-typegen` (no `.open-next/` on disk).
- [x] Write `scripts/d1-handover.sql`, plain SQL in this order: `create table if not exists __drizzle_migrations (id integer primary key, hash text not null, created_at numeric)`, Drizzle's own shape, so the statements after it can name the table on a database that never had it (SQLite resolves table names before it runs a statement, even inside a guard); create `d1_migrations` as Wrangler does if missing (`id integer primary key autoincrement`, `name text unique`, `applied_at timestamp default current_timestamp not null`); insert the `init` file name only when `__drizzle_migrations` holds exactly five rows whose newest `created_at` is `1796772026399` (`0004_terms_acceptance`) and `d1_migrations` doesn't list it yet; then `drop table __drizzle_migrations` (risk 8).
- [x] `db:migrate`: run the handover with `wrangler d1 execute DB --local --file scripts/d1-handover.sql`, then `wrangler d1 migrations apply DB --local`; delete `scripts/db-migrate.mts`. `dev`, `preview`, `dev:jobs` and `check-hosts.sh` keep calling `db:migrate`.
- [x] Add `applyMigrations(binding: D1Database, folder?: string)` to `src/shared/db/__testing__/` (exported from its `index.ts`): it applies a folder's `*.sql` (`reylo/migrations` by default) in name order, each file split into statements and run with `batch()` (risk 4). `startLocalD1` calls it, and its `migrationsFolder` option stays for the fixture. `workers/__tests__/jobs.integration.test.ts` calls it on its harness's `env.DB` instead of Drizzle's `migrate`.
- [x] Deploy job: "Migrate the database" runs `wrangler d1 execute DB --remote --file scripts/d1-handover.sql`, then `wrangler d1 migrations apply DB --remote`, with the same env; rewrite its comment.
- [x] Point `db:generate` at `reylo migrate new`. Remove `drizzle-kit`, `drizzle.config.ts`, `migrations/` and the fixture's `drizzle.config.ts` and `meta/`; delete `terms-acceptance-migration.integration.test.ts` and `drop-challenge-token-hash.integration.test.ts`, which replay Drizzle migrations that no longer exist.
- [x] Docs: DEPLOYMENT (the migrate step), FOOTGUNS (replace the "never Wrangler's `d1 migrations`" trap with the handover and the `exec()` line trap), PRE_PR_REVIEW (migrations come from `bun run db:generate`, now Reylo Migrate, and `migrations/` becomes `reylo/migrations/`), and amend 0012's mention of 0011.

**Verify:**

- [x] `bun run qa` passes with zero warnings.
- [x] `bun run db:migrate` on the existing local D1 records `init`, applies nothing and drops `__drizzle_migrations`; `bun run dev` signs in with an account made before the change.
- [x] `bun run check:hosts` passes.
- [ ] After merge, the user checks the deploy log and the remote `d1_migrations` (risk 5).

## Phase 2: Type queries with Reylo; port sessions and the email request log ✅

**Description:** Bring in Reylo's codegen and port the two adapters the spike proved: sessions and the email request log. Two of the jobs Worker's three daily jobs then run on Reylo (expired challenges follow in phase 3), and the bundle is measured again.

**Outside-in TDD checklist:**

- [x] Contract tests (B6): `session-repository.contract.test.ts` and `email-request-log.contract.test.ts`, unchanged, pass against the Reylo adapters.
- [x] Integration test (B7): `src/accounts/infrastructure/__tests__/d1-timestamps.integration.test.ts`, D1 only, since the contract suite also runs against fakes with no timestamp columns. `D1SessionRepository` saves a session at one `Clock` instant and again at a later one; `created_at` and `updated_at` read from the binding show the first save's instant twice, then the first and the second.
- [x] Integration test (B8): `jobs.integration.test.ts` passes unchanged in what it asserts, with two of its three jobs on Reylo.

**To-do:**

- [x] Add `scripts/generate-queries.sh` (Bash 3.2, `set -euo pipefail`): `reylo migrate dev`, then `reylo generate typescript` once per `src/*/infrastructure/queries/` folder into its `index.ts`, so no generated module crosses a slice. Add a `queries` script and run it before the steps that need it in `dev`, `build`, `preview`, `deploy`, `deploy:jobs`, `lint`, `typecheck`, `test`, `test:watch` and `qa`, and in `scripts/check-hosts.sh`, which runs `opennextjs-cloudflare build` directly rather than through `bun run build`.
- [x] Set `js.drivers: [d1]` in `.reylo.yaml`; gitignore and oxlint-ignore `src/*/infrastructure/queries/index.ts`.
- [x] Write `src/accounts/infrastructure/queries/sessions/*.sql` and `queries/email-requests/*.sql`: upserts with explicit `on conflict (id) do update set` that leaves `created_at` alone, and deletes that count with `returning 1 as deleted`.
- [x] Rewrite `D1SessionRepository` and `D1EmailRequestLog` on the queries: constructors take `(database: D1Database, clock: Clock)`, ids from `uuidv7()` where the aggregate has none, `Date` to milliseconds and back in the adapter, `conflict` from `.try()`'s `SQLITE_CONSTRAINT_UNIQUE`.
- [x] Wire `Clock` into their `useFactory` registrations in `register-accounts.ts`, which `registerAccountsJobs` shares with the jobs Worker (`workers/jobs.ts` already registers `Clock` and needs no change), and give `d1Repositories()` in `__testing__/repository-backends.ts` a `Clock` parameter, which reaches the contract tests and the jobs test.
- [x] Check B9 by hand: misspell a column in one query, see `bun run typecheck` fail at its line, revert.
- [x] Measure the jobs Worker with `wrangler deploy -c wrangler.jobs.jsonc --dry-run` against the spike's 207.7 KiB before Reylo, and record the result in the research doc (risk 7).

**Verify:**

- [x] `bun run qa` passes with zero warnings, from a clean checkout with no generated module on disk.
- [x] `bun run dev:jobs` and its `__scheduled` cron log the deleted counts.
- [x] `bun run check:hosts` passes.

## Phase 3: Port accounts and email challenges, and remove Drizzle ✅

**Description:** Port the last two adapters, remove Drizzle and its helpers, and remove the handover once phase 1's deploy has recorded `init` on the remote D1. After this phase no code or doc names Drizzle except the records it supersedes.

**Outside-in TDD checklist:**

- [x] Contract tests (B6): `account-repository.contract.test.ts` and `email-challenge-repository.contract.test.ts`, unchanged, pass against the Reylo adapters, including the parallel guesses counted with `update … returning`.
- [x] Integration test (B7): the same re-save case for `D1AccountRepository`, in `d1-timestamps.integration.test.ts`.
- [x] Integration tests: `stored-secrets.integration`, `register-accounts.integration`, `accounts.integration` and `local-d1.integration` pass on the binding instead of Drizzle (the last on a plain-SQL fixture once the Drizzle fixture schema goes). `accounts.integration` moved to `src/shared/db/__tests__/accounts-schema.integration.test.ts`, beside the schema conventions test, since `src/shared/db/schema/` is gone.

**To-do:**

- [x] Write `queries/accounts/*.sql` and `queries/email-challenges/*.sql`, and rewrite `D1AccountRepository` and `D1EmailChallengeRepository` as in phase 2, with `Clock` wired in.
- [x] Remove `drizzle-orm`, `src/shared/db/schema/` (with `columns.test.ts` and `columns.integration.test.ts`, whose rules B5 now checks), `excluded-columns.ts` and its test, `unique-violation.ts`, and the Drizzle fixture in `src/shared/db/__testing__/fixture/`; drop `db` from `LocalD1`.
- [x] Once the user has confirmed risk 5: remove `scripts/d1-handover.sql` and its two calls, and the handover test. The PR body tells anyone with a local D1 not migrated since phase 1 to delete `.wrangler/state/v3/d1` (risk 10).
- [x] Docs: ARCHITECTURE (the D1 paragraph and open decision 3 point at 0028), amend 0013 (`timestamp_ms` becomes integer milliseconds), 0020 (table definitions live in `reylo/schema.sql`) and 0024 (its mention of 0011), and grep for any `drizzle` left outside superseded records, the research doc and archived plans.

**Verify:**

- [x] `bun run qa` passes with zero warnings; `rg -i drizzle` finds only 0011, 0028, the research doc and `.agents/plans/done/`, plus 0011's entry in the decisions index and `scripts/factory/fixtures/foundations/board.md`, a test fixture copied from an archived board.
- [x] `bun run check:hosts` passes, and signing up, signing in and deleting an account work under `bun run preview` (a headless flow: sign up, sign out, sign in, delete; the account's and its challenges' rows are gone and the dashboard asks to sign in).

## Next step

Every phase is done, and the plan is archived. Open phase 3's pull request with `/deliver`.
