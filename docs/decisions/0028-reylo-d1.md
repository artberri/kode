# 0028: Reylo for the D1 queries, plain SQL for the schema and migrations

**Status:** Accepted. Supersedes [0011](0011-drizzle-d1.md).

## Context

[0011](0011-drizzle-d1.md) chose Drizzle for the D1 schema, migrations and queries. So far one migration, three repositories and a few shared helpers use it, all behind ports with contract tests, and the database holds no real users. The short-links, bio-pages and stats epics will add most of the tables, so changing the tool costs least before they start.

Reylo types plain `.sql` query files against a local SQLite database, and its CLI writes SQL migrations from a `schema.sql`. The [research](../research/reylo-instead-of-drizzle.md) found it a good fit in codegen mode. A spike on 2026-12-04 ported `D1SessionRepository` and passed every check the project runs: the contract tests on D1, the type check, the type-aware lint, and the jobs Worker test on `workerd`. Its content-mapper mode needs TypeScript 7.1 and bundler plugins that Wrangler's esbuild can't load, and tsgolint likely can't see what it produces. The spike found two gaps on D1 and a bundle that carried every SQLite driver. Reylo 0.11.0 (2026-12-08) added a typed, atomic D1 `batch()` and `js.drivers`. The maintainer declined a changed-row count and suggested asking SQL for it with `RETURNING` ([#742](https://github.com/reylosql/reylo/issues/742), [#743](https://github.com/reylosql/reylo/issues/743), [#744](https://github.com/reylosql/reylo/issues/744)).

Reylo is two months old, at version 0.11, ships a minor version about once a week, and almost all of its commits come from one person, Colin McDonnell. The owner accepts that risk because the project is funded and they can contribute upstream.

## Decision

- **Reylo in codegen mode, pinned to an exact version.** Each query is one `.sql` file in the slice's `infrastructure/queries/`, used only by that slice's adapters. `reylo generate typescript` turns the files into plain TypeScript. Like Paraglide's output, that TypeScript is gitignored and every script that needs it generates it first. oxlint ignores it, because it casts each query to its full type. No content mappers or bundler plugins. `.reylo.yaml` sets `js.drivers: [d1]`. `domain/` and `application/` never import Reylo.
- **The schema is `reylo/schema.sql`,** the only database code the slices share, and a slice reads only its own tables. Reylo Migrate turns each schema change into a timestamped SQL migration in `reylo/migrations/`. Migrations are committed and never edited once merged. Types come from a dev SQLite file that `reylo migrate dev` builds from the migrations. It isn't committed, and it is never the remote D1.
- **Wrangler applies the migrations.** `migrations_dir` on the `DB` binding points at `reylo/migrations/`, and `wrangler d1 migrations apply DB` runs `--local` for `dev`, `preview` and `dev:jobs` and `--remote` in the deploy job. The deploy job runs it after `tofu apply` and before the Worker deploy, with the token 0011 used. A test suite's fresh D1 gets every migration in name order, each file split into statements and run in one `batch()` (`applyMigrations`), since nothing outlives the suite; D1's `exec()` takes each line as a statement and fails on a multi-line one. Nothing else touches the migrations, and drizzle-kit's history goes.
- **The remote D1 is handed over, not recreated.** One `INSERT INTO d1_migrations` records the first migration as applied, so the database, its id in `wrangler.jsonc` and its place in OpenTofu stay the same.
- **0011's conventions stay; only where they live changes:**
    - Names are `snake_case` in the database and tables are plural. Query files and the names the generated module gives them are `snake_case` too.
    - `id` is a UUIDv7 as text, and `created_at` and `updated_at` are Unix milliseconds in `INTEGER` columns. The adapter makes all three in code (the time from `Clock`) and passes them as parameters on every insert and update. Reylo refuses a parameter used twice, so the two timestamps are separate parameters.
    - An owned row references its owner with `ON DELETE CASCADE` in `schema.sql`.
    - An upsert is an explicit `ON CONFLICT (id) DO UPDATE SET …`. A unique violation is read from `.try()`'s typed constraint error.
    - A test over `schema.sql` checks that every table has `id`, `created_at` and `updated_at`, and that every foreign key cascades. That test replaces the shared column helpers.
- **Atomic writes use Reylo's `batch()`** with bound queries. **Changed-row counts come from `RETURNING 1 AS <name>`** and the number of rows returned.
- **0011's rule on migrations stays:** a migration only adds (a table, a nullable or defaulted column, an index), and a rename or a drop takes two pull requests.
- **CI's QA job builds the dev database and generates the module** before linting, type checking and testing.

## Alternatives considered

- **Keep Drizzle.** It is mature and widely used, and the type check needs no database. But the schema and the queries are TypeScript that only stands for SQL, and return types are looser: a lookup on a unique key isn't typed as a single row. And the cheapest time to change is now.
- **Reylo's content mappers** (`import q from "./q.sql"`). This needs no generated file, but it needs TypeScript 7.1, still in beta, and a plugin in every build (OpenNext, Wrangler's esbuild, Vitest). tsgolint likely can't type the imports. Revisit once TypeScript 7.1 is stable and tsgolint supports it.
- **Commit the generated module and fail CI when it is stale.** Reviewers would see the generated types in the diff, but every query change would come with a generated diff to keep in step. That differs from how Paraglide's output is handled.
- **Recreate the remote D1.** It would have no old history at all, but it would get a new database id in `wrangler.jsonc` and `infra/`, and the D1 would be replaced on the next `tofu apply`.

## Consequences

- Queries and schema are SQL a reader already knows. Nullability and cardinality are inferred, so a lookup on a unique key is `Row | null` and `RETURNING` rows are typed. A misspelled column fails `bun run typecheck` at its line in the `.sql` file.
- The type check now needs a migrated dev database, locally and in CI, which adds a few seconds to `typecheck`, `lint`, `test` and `qa`.
- `drizzle-orm`, `drizzle-kit`, `drizzle.config.ts`, `migrations/meta/` and the column helpers go. `reylo` comes in, pinned, and every upgrade gets read against its release notes.
- The conventions are now checked by a test over `schema.sql` and by review, where before shared helpers enforced them.
- Wrangler is now the only tool that applies migrations to a real D1, so 0011's ban on `wrangler d1 migrations` no longer applies.
- [ARCHITECTURE.md](../ARCHITECTURE.md), [DEPLOYMENT.md](../DEPLOYMENT.md), [FOOTGUNS.md](../FOOTGUNS.md), [PRE_PR_REVIEW.md](../PRE_PR_REVIEW.md) and the records that mention Drizzle (0012, 0013, 0020 and 0024) are updated in the same change.
- This holds while Reylo is maintained and keeps supporting D1 in codegen mode. The queries are plain SQL and the adapters sit behind ports with contract tests, so moving to another tool costs one rewrite of the adapters. Revisit if Reylo stalls or drops D1.
