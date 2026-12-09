# Research: Reylo instead of Drizzle for D1

**Date:** 2026-12-04
**Status:** Adopted: the owner accepted [0028](../decisions/0028-reylo-d1.md) on 2026-12-09, superseding [0011](../decisions/0011-drizzle-d1.md). Put on hold on 2026-12-04, and updated on 2026-12-09 with the maintainer's answers to the three issues raised upstream.

## Summary

Reylo types raw `.sql` query files from a live dev database, and its CLI (Reylo Migrate) writes migrations from a `schema.sql`. For this project it would replace Drizzle's TypeScript schema and query builder with SQL files, and drizzle-kit's migrations with Wrangler's. Switching now is cheap: one migration, three repositories and a handful of helpers, all behind ports with contract tests.

A spike on 2026-12-04 ported `D1SessionRepository` to Reylo's codegen mode, and it passed every check this project runs: the contract tests against D1, the type check, the type-aware lint, and the jobs Worker test on `workerd` (see [Spike results](#spike-results-2026-12-04)). Of the two gaps on D1, Reylo 0.11.0 (2026-12-08) closes one: queries can now be bound and run together in one atomic D1 batch, typed both ways. The other stays by design: a write's changed-row count is asked for in SQL with `RETURNING` (see [Upstream answers](#upstream-answers-2026-12-09)).

The caveats are maturity and bundle size. Reylo is two months old, at version 0.10, and almost every commit is from its author. The owner accepts that, on the strength of the project's funding and the option to contribute. Reylo also added about 19 KB gzipped to the jobs Worker in the spike, all of its runtime included; part of that was drivers a D1 project never uses, which 0.11.0 lets a project drop ([#744](https://github.com/reylosql/reylo/issues/744)). Dropping them saved little: see [Bundle size on 0.11.0](#bundle-size-on-0110-2026-12-09).

Recommendation: adopt Reylo in codegen mode, through a decision record that supersedes [0011](../decisions/0011-drizzle-d1.md) (drafted as [0028](../decisions/0028-reylo-d1.md)), and migrate before the short-links epic.

## Current state

- **Packages:** `drizzle-orm` 0.45.4 and `drizzle-kit` 0.31.11, TypeScript 7.0.2, oxlint with `oxlint-tsgolint` 7.0.2007 (type-aware rules, warnings as errors), Vitest 5, Wrangler 4.163.
- **Schema:** `src/shared/db/schema/accounts.ts` (3 tables, about 60 lines) and the shared column helpers in `columns.ts`: a UUIDv7 `id` made in code, `created_at` and `updated_at` set by `$defaultFn` and `$onUpdateFn`, and `belongsTo` for cascading foreign keys ([0011](../decisions/0011-drizzle-d1.md)).
- **Migrations:** one, `migrations/0000_accounts.sql`, with drizzle-kit's `meta/` journal. There are three ways to apply it ([0011](../decisions/0011-drizzle-d1.md)):
    - `migrate()` from `drizzle-orm/d1/migrator` on the local D1 (`scripts/db-migrate.mts`)
    - `migrate()` on each test suite's D1 (`startLocalD1`)
    - `drizzle-kit migrate` with the `d1-http` driver in the deploy job
- **Queries:** `d1-account-repository.ts`, `d1-session-repository.ts` and `d1-email-challenge-repository.ts` (about 240 lines). They lean on:
    - upserts with `onConflictDoUpdate` and `excludedColumnsExcept`
    - `isUniqueViolation`
    - a `countGuess` done with `UPDATE … RETURNING`
    - `result.meta.changes` for the deleted-row counts the jobs log
- **Tests that would catch a regression:** the three repository contract tests (fake vs D1), `stored-secrets`, `accounts.integration`, `columns.integration`, the local-D1 helper's own test, and the jobs Worker test.
- **Docs that name Drizzle:**
    - 0011, plus mentions in 0012, 0013, 0020 and 0024
    - ARCHITECTURE, DEPLOYMENT, FOOTGUNS and PRE_PR_REVIEW
    - the accounts plans and the foundations plans already done
- **No users and no production data yet**, apart from whatever rows sign-in testing has left in the remote D1.

## Findings

### What Reylo is

- **Engine:** it "infers type information from SQL queries, read from your live database" ([home](https://reylo.dev/)). Each query is a `.sql` file that you import and run against your own driver: `getUser.run(env.DB, { id: 1 })` on D1 ([D1](https://reylo.dev/docs/d1)).
- **Schema:** plain SQL, kept in `reylo/schema.sql`. Reylo Migrate diffs it into timestamped SQL migrations and refuses drops and ambiguous renames unless you pass a flag ([migrate](https://reylo.dev/docs/migrate)).
- **Types:** precise. Nullability is inferred, so is cardinality (a lookup on a unique key gives one row or `null`), and `INSERT/UPDATE … RETURNING` and upserts are typed ([inference](https://reylo.dev/docs/inference)). A misspelled column is a compile error at its line in the `.sql` file.
- **Two ways to get the types** ([TypeScript](https://reylo.dev/docs/typescript)):
    - **Content mappers:** `import q from "./q.sql"`, with no codegen. This needs TypeScript 7.1 (beta today), `tsc --runExternalCode`, a bundler plugin (`reylo/vite`, `reylo/next`, `reylo/esbuild`…) and a TypeScript 7 language server in the editor.
    - **Codegen:** `reylo generate typescript 'src/**/*.sql' --out …` writes plain TypeScript and "needs no TypeScript 7.1 or plugin".
- **Package:** `reylo` on npm, MIT, 0.10.0 (2026-12-02) when the spike ran, 0.11.0 (2026-12-08) since, maintained by Colin McDonnell (`colinhacks`, the author of Zod). The repository ([reylosql/reylo](https://github.com/reylosql/reylo)) was created 2026-10-21 and has about 1,900 stars.
    - **Who commits:** 1,376 of roughly 1,420 commits are his, and a bot answers many issues.
    - **Release pace:** a minor release roughly every week (0.7 on 2026-11-03, 0.8 on 11-21, 0.9 on 11-25, 0.10 on 12-02), with 26 issues open.

### D1 support

- **Supported:** D1 is supported through its binding, and the example Worker builds with Vite and Cloudflare's Vite plugin and tests with Cloudflare's Vitest plugin ([D1](https://reylo.dev/docs/d1), [example](https://github.com/reylosql/reylo/tree/main/examples/cloudflare-workers)).
- **Where types come from:** a local SQLite file named in `.reylo.yaml` (`direct_url`), never the remote D1. Wrangler's local D1 file in `.wrangler/state` can be that file.
- **Caveats the docs state:**
    - D1 has no transaction a query can join.
    - D1's `batch()` takes D1's own prepared statements, so Reylo queries can't be batched. Fixed in 0.11.0: see [Upstream answers](#upstream-answers-2026-12-09).
    - Integers past 2^53 throw.
    - Functions D1 blocks are type errors.
- **Migrations go through Wrangler:** the documented D1 path is `migrations_dir: "reylo/migrations"` in `wrangler.jsonc` and `wrangler d1 migrations apply DB --remote`. An existing database records `init.sql` as applied with a hand-run `INSERT INTO d1_migrations`.
    - "Migrations from code" arrived in 0.8.2 ([#407](https://github.com/reylosql/reylo/issues/407)), but the D1 page doesn't use it, and whether it works on a D1 binding is unverified.
    - An early D1 bug ([#594](https://github.com/reylosql/reylo/issues/594), fixed in 0.10) put Miniflare's and Wrangler's own tables into `init.sql`.
- **No documented row count:** the pages read don't document a deleted- or changed-row count for plain writes. `DELETE … RETURNING id` and counting the rows would replace `meta.changes`. The maintainer confirmed this is by design and suggests `RETURNING 1 AS deleted`.

### Fit with this project

- **Content mappers vs the lint gate (likely blocker, unverified):**
    - `bun run qa` runs oxlint's type-aware rules through tsgolint, which doesn't run TypeScript's content mappers. A `.sql` import would likely type as `any`/error there, and `no-unsafe-*` would fail the gate.
    - The project is also on TypeScript 7.0.2, and content mappers need 7.1.
    - Codegen mode sidesteps both.
- **Bundlers:** content mappers need the plugin in every build that imports a `.sql` file:
    - OpenNext (Next.js with `reylo/next`)
    - the jobs Worker, bundled by Wrangler's esbuild, which takes no plugins
    - Vitest

    Codegen needs none of them: the generated file is ordinary TypeScript.

- **A live database for the type check:** with either mode, types come from a migrated local SQLite file. So CI's QA job has to migrate one first, and with codegen it also has to check that the generated file is up to date. Today `tsc` needs no database.
- **Migrations vs 0011:**
    - 0011 forbids `wrangler d1 migrations` only because it keeps a history Drizzle doesn't read. Without Drizzle, that reason goes, so this needs a new record that supersedes 0011, not an exception.
    - Tests and `db:migrate` would apply the SQL files themselves (read the folder in order, `exec` each file), which is a few lines.
    - The deploy job's `drizzle-kit migrate` becomes `wrangler d1 migrations apply DB --remote`, with the same token.
- **Conventions move from TypeScript to SQL and code:**
    - UUIDv7 ids and `created_at`/`updated_at` are already set in code. They would become parameters of each insert or upsert, written once per query instead of once per table.
    - Upserts become explicit `ON CONFLICT (id) DO UPDATE SET …`, which replaces `excludedColumnsExcept`.
    - `belongsTo` becomes `REFERENCES … ON DELETE CASCADE` in `schema.sql`.
    - Review can't enforce the conventions any more through shared helpers; a test over `schema.sql` could.
- **What we'd gain:**
    - Queries are SQL the reader already knows.
    - Return types are tighter than Drizzle's (cardinality, `RETURNING` rows).
    - `schema.sql` is the schema, readable as is.
    - Migrations are plain SQL with no `meta/` snapshot.
- **What we'd lose:**
    - a mature, widely used library
    - ~~`db.batch()` for atomic multi-statement writes~~: Reylo 0.11.0 has its own `batch()`
    - a type check that needs no database
    - one schema source for TypeScript types and migrations, which we'd still have through Reylo, but only via a live database

## Known issues and risks

| Risk                                                                                                                                  | Severity | Mitigation                                                                                                                          |
| ------------------------------------------------------------------------------------------------------------------------------------- | -------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Two months old, 0.x, one main maintainer, weekly minor releases: breaking changes and abandonment risk on a production database layer | High     | Pin an exact version. Keep queries in plain SQL, which outlives the tool. The ports and contract tests keep a switch back cheap.    |
| Content mappers need TypeScript 7.1 (beta) and likely break tsgolint's type-aware rules                                               | High     | Use codegen mode only, and treat content mappers as a later upgrade once TypeScript 7.1 is stable and tsgolint supports it.         |
| The type check needs a migrated local database in CI and locally                                                                      | Medium   | Migrate a throwaway SQLite file before `typecheck`/codegen in `qa`, and fail CI when the generated types are stale.                 |
| D1 migrations through `wrangler d1 migrations`: a different history table, a one-off handover on the remote D1                        | Medium   | Supersede 0011 with a record. Record `init.sql` as applied on the remote D1 once, or recreate the D1, since it holds no real users. |
| No changed-row count for a write without `RETURNING` (by design; the D1 batch gap is fixed in 0.11.0)                                 | Low      | Use `DELETE … RETURNING 1 AS deleted` and count the rows. Use Reylo's `batch()` for an atomic write.                                |
| Docs and examples target Vite; OpenNext and Wrangler-built Workers aren't covered                                                     | Medium   | Codegen avoids bundler plugins. Confirm with `bun run preview` and the jobs Worker test in the spike.                               |

## Integration path (high level)

1. **Spike, about one day, in a worktree.** Install `reylo` pinned. Write `schema.sql` from today's migration, and port `D1SessionRepository` to codegen-typed `.sql` queries. Run its contract test, `bun run qa`, `bun run preview` and the jobs Worker test, and try content-mapper mode once to see what tsgolint does.
2. **Decision record** superseding 0011, if the spike holds: Reylo in codegen mode, `schema.sql`, Wrangler-applied migrations, and where the conventions live.
3. **Schema and migrations:** `reylo/schema.sql` and `init.sql` from `0000_accounts.sql`. Drop `drizzle.config.ts`, `migrations/meta` and the Drizzle helpers. Rewrite `startLocalD1` and `db:migrate` to apply SQL files. Switch the deploy job to `wrangler d1 migrations apply`, and hand over the remote D1.
4. **Repositories:** port the three D1 repositories to `.sql` queries, with the contract tests unchanged as the proof.
5. **Docs:** ARCHITECTURE, DEPLOYMENT, FOOTGUNS, PRE_PR_REVIEW, AGENTS and 0020/0024, which mention Drizzle.

Estimated at one plan of two or three phases after the spike. The cost grows with each table: the short-links, bio-pages and stats epics add most of them.

## Open questions

- ~~What Reylo's maintainers answer on #742 to #744~~: answered, see [Upstream answers](#upstream-answers-2026-12-09).
- ~~Whether to recreate the remote D1, or hand its history over to Wrangler's `d1_migrations`~~: handed over, [0028](../decisions/0028-reylo-d1.md).

## Spike results (2026-12-04)

The spike ran on the branch `spike/reylo`, in a worktree, with `reylo` 0.10.0 and the project's toolchain unchanged (TypeScript 7.0.2, Vitest 5, Wrangler 4.163). Nothing from it is on `main`.

- **Schema and migrations.** We copied today's Drizzle migration into `reylo/schema.sql`. `reylo migrate new accounts` then wrote the same tables and indexes as one plain SQL migration named after its timestamp, and `reylo migrate dev` built the dev database Reylo types against (`.reylo/dev.sqlite`, named in `.reylo.yaml`) in about a second.
- **Wrangler applies them.** With `migrations_dir: "reylo/migrations"` on the D1 binding, `wrangler d1 migrations apply DB --local` applied the migration to a fresh local D1. That is the documented path, and it runs the same way with `--remote` in the deploy job.
- **Codegen.** `reylo generate typescript src/accounts/infrastructure/queries --out …/queries/index.ts` took about two seconds. It wrote one plain TypeScript module, which imports `reylo/module` and needs no content mapper, bundler plugin or TypeScript 7.1.
- **The types are right on tables without `STRICT`.** Parameters and rows came from the declared column types, and nothing was `unknown`.
    - A lookup by a unique column is `Row | null`.
    - `DELETE … RETURNING id` is `{ id: string }[]`.
    - A write without `RETURNING` is `void`.
    - `.try()` types each constraint error with its table and columns, such as `SQLITE_CONSTRAINT_UNIQUE` on `id_hash`, which can replace `isUniqueViolation`.
- **Two rules surfaced while writing the queries.**
    - Reylo refuses a parameter used twice (`:now` for both timestamps), so `created_at` and `updated_at` are separate parameters.
    - `reylo lint` (and a warning from the analysis) flagged that the expired-session delete scans the whole `sessions` table, since no index covers `expires_at`. That was a real finding for the daily job, whichever tool runs it, and [#97](https://github.com/artberri/kode/pull/97) adds the two indexes.
- **Contract tests.** `ReyloSessionRepository` ran the seven existing session contract tests on a local D1, beside the fake and the Drizzle repository, and passed all of them: save and read back, renew in place, refuse a duplicate hash with `conflict`, delete, and `deleteExpiredBy` with its count.
- **The jobs Worker.** With the sessions repository swapped for Reylo's, `workers/__tests__/jobs.integration.test.ts` passed on `workerd`, and `wrangler deploy --dry-run` bundled it with Wrangler's own esbuild and no plugin. The bundle grew from 207.7 to 278.6 KiB, about 19 KB more gzipped. The generated module lists every SQLite driver Reylo supports (Knex, Effect, libSQL, Turso, sql.js and others), so a D1-only Worker carries them all.
- **Type check and lint.** `bun run typecheck` passed. oxlint passed on the repository code. The generated module fails `no-unsafe-type-assertion`, because it casts each query to its full type, so it goes in `ignorePatterns`, as Paraglide's output does.
- **Atomic writes.** Each query exposes `sql` (the statement with `?` placeholders) and `params` (the parameter names in binding order). So `env.DB.batch(statements.map(([q, p]) => env.DB.prepare(q.sql).bind(...q.params.map((n) => p[n]))))` runs Reylo's statements in one D1 batch. A batch whose second statement broke a unique constraint wrote nothing.
- **Counts.** A write without `RETURNING` resolves to nothing on D1, so `meta.changes` isn't reachable. `DELETE … RETURNING id` gave the rows deleted, and `rows.length` is the count.
- **Not tried:**
    - **Content-mapper mode:** codegen was chosen.
    - **`migrate()` from code:** it is documented for Durable Objects' synchronous storage, not a D1 binding.
    - **`bun run preview`:** no page reads sessions yet.

What adopting Reylo would mean for the project's tooling:

- **CI:** run `reylo migrate dev` on a throwaway file, then `reylo generate typescript`, then fail when the generated module differs from the committed one.
- **Tests and `db:migrate`:** apply `reylo/migrations/*.sql` in name order with `exec`, a few lines.
- **The remote D1:** recreate it, since it holds no real users, or record the first migration as applied in `d1_migrations`.

Issues raised upstream on 2026-12-04 (their contributing guide asks for a maintainer's yes before a pull request):

- [#742](https://github.com/reylosql/reylo/issues/742): a typed D1 batch, such as a query that can give a D1 prepared statement.
- [#743](https://github.com/reylosql/reylo/issues/743): the changed-row count for a write on D1.
- [#744](https://github.com/reylosql/reylo/issues/744): a generated module for a D1-only project that carries only the D1 driver, as the bundler plugins already do since #551.

The spike's code stays in a local worktree for reference, on the unpushed branch `spike/reylo`.

## Upstream answers (2026-12-09)

The maintainer answered all three issues within a day of their filing; two fixes shipped in [0.11.0](https://github.com/reylosql/reylo/releases/tag/v0.11.0) on 2026-12-08.

- **[#742](https://github.com/reylosql/reylo/issues/742), a typed D1 batch: fixed.** A query gets `.bind(params)`, which checks and encodes the parameters without running anything, and `batch(env.DB, [...])` from `reylo` runs the bound queries in one D1 `batch()`, so they all land or none do. Results come back typed and decoded as `.run()` gives them. It takes `env.DB`, a `.withSession()` session, or Drizzle on D1. This replaces the spike's raw `prepare`/`bind` stopgap.
- **[#743](https://github.com/reylosql/reylo/issues/743), the changed-row count: declined.** `.run()` returns the rows a statement produces, so a write without `RETURNING` stays `undefined`. Ask for the count in SQL: `delete from sessions where expires_at <= :instant returning 1 as deleted` types as `{ deleted: 1 }[]`, and `rows.length` is the count with no ids sent back. SQLite allows no aggregate in `RETURNING` and no write inside a `WITH`, so one row per changed record is the floor.
- **[#744](https://github.com/reylosql/reylo/issues/744), drivers in the generated module: fixed.** `reylo generate typescript` now reads `package.json` as the bundler plugins do; a Worker that depends on Wrangler gets three SQLite drivers (`node:sqlite`, D1, Durable Objects) instead of twelve. `js: { drivers: [d1] }` in `.reylo.yaml` keeps only D1. This is listed as a breaking change in 0.11.0, which matters only to a project importing the module where its driver isn't in `package.json`.

The other breaking changes in 0.11.0 touch ClickHouse, Postgres, Aurora DSQL, libSQL and `reylo migrate deploy`, none of which this project would use. The spike ran on 0.10.0; the migration should start by bumping it to 0.11.0, rerunning its checks and measuring the jobs Worker bundle with `js.drivers: [d1]`.

## Bundle size on 0.11.0 (2026-12-09)

Measured with `wrangler deploy -c wrangler.jobs.jsonc --dry-run` in phase 2 of the migration, with sessions and the email request log on Reylo, `js.drivers: [d1]` set, and the accounts and email-challenge repositories still on Drizzle, and again in phase 3, with every repository on Reylo and Drizzle removed:

| Jobs Worker                                 | Total upload | Gzip      |
| ------------------------------------------- | ------------ | --------- |
| `main` before the port (Drizzle only)       | 216.19 KiB   | 43.12 KiB |
| Phase 2 (Reylo and Drizzle, D1 driver only) | 282.05 KiB   | 60.96 KiB |
| Phase 3 (Reylo only, D1 driver only)        | 115.13 KiB   | 27.32 KiB |

- Reylo adds about 66 KiB, 18 KiB gzipped. The spike, with every driver, added about 71 KiB, 19 KB gzipped, so dropping the other drivers saved only about 5 KiB: almost all of the growth is Reylo's own runtime.
- The generated module lists only `reylo.d1Driver`, but the other drivers' names still appear in the bundle a handful of times, likely in error messages.
- With Drizzle gone in phase 3, the Worker is about 101 KiB smaller than on Drizzle alone, 16 KiB gzipped: Drizzle weighed about 167 KiB, more than twice Reylo's runtime. Either way the Worker stays far below the 3 MB compressed size limit of the Workers Free plan.

- https://reylo.dev/, https://reylo.dev/docs/d1, https://reylo.dev/docs/migrate, https://reylo.dev/docs/sqlite, https://reylo.dev/docs/typescript, https://reylo.dev/docs/inference
- https://github.com/reylosql/reylo (repository, contributors, releases), https://github.com/reylosql/reylo/tree/main/examples/cloudflare-workers
- Release notes: [v0.11.0](https://github.com/reylosql/reylo/releases/tag/v0.11.0)
- Issues: [#742](https://github.com/reylosql/reylo/issues/742), [#743](https://github.com/reylosql/reylo/issues/743) and [#744](https://github.com/reylosql/reylo/issues/744) with their answers, [#407](https://github.com/reylosql/reylo/issues/407) migrations from code, [#594](https://github.com/reylosql/reylo/issues/594) D1 `init.sql`, [#741](https://github.com/reylosql/reylo/issues/741) editor support, [#141](https://github.com/reylosql/reylo/issues/141) several dev databases
- npm: `reylo` 0.10.0 and 0.11.0, MIT
- This repository: [0011](../decisions/0011-drizzle-d1.md), `src/shared/db/`, `src/accounts/infrastructure/d1-*.ts`, `scripts/db-migrate.mts`, `.github/workflows/ci.yml`
