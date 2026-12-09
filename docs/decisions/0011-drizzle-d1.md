# 0011: Drizzle for the D1 schema, migrations and queries

**Status:** Superseded by [0028](0028-reylo-d1.md)

## Context

The MVP stores accounts, short links, bio pages, QR designs, abuse reports and stats totals in one D1 database, `kode`, created in the EU jurisdiction ([0007](0007-analytics-engine-stats.md)). Tables arrive with the code that uses them, one epic at a time, so the schema changes for months while `main` deploys on every merge ([0010](0010-deploy-through-pull-requests.md)). The same migrations must reach three databases: the local D1 that `bun run dev` and `bun run preview` read in `.wrangler/state`, a fresh D1 per test suite, and the remote D1 in the deploy job. Queries run inside each slice's adapters on `workerd`, where TypeScript strict mode is the only check between a column rename and a runtime error. This is open decision 3 in [ARCHITECTURE.md](../ARCHITECTURE.md).

## Decision

- **Drizzle.** The schema is TypeScript in `src/shared/db/schema/`, the only database code slices share. drizzle-kit generates the SQL migrations from it into `migrations/`, and they are committed and never edited once merged. Queries use `drizzle-orm/d1` inside each slice's `infrastructure/` adapters, behind the slice's ports; `domain/` and `application/` never import Drizzle.
- **Conventions,** built once as shared column helpers and used by every table:
    - Table and column names are `snake_case` in the database, tables plural (`short_links`); TypeScript names are `camelCase`.
    - Every table's primary key is `id`, a UUIDv7 as text, generated in code when the insert gives none. It sorts by creation time, so it can order and paginate a list.
    - Every table has `created_at`, set on insert, and `updated_at`, set on insert and on every update. Both are Unix milliseconds in an `INTEGER` column (Drizzle's `timestamp_ms` mode), read as `Date`.
    - A row that belongs to another (a short link to its account, a button to its bio page) has a foreign key to its owner with `ON DELETE CASCADE`, so deleting the owner deletes what it owns. D1 enforces foreign keys.
- **Three apply paths, one migrations folder:**
    - Local: `bun run db:migrate` applies them with `migrate()` from `drizzle-orm/d1/migrator` to the D1 that `getPlatformProxy()` opens in `.wrangler/state`; `dev` and `preview` run it first.
    - Tests: the same `migrate()`, on a fresh, unpersisted D1 from `getPlatformProxy()` per suite.
    - Remote: the deploy job runs `drizzle-kit migrate` with the `d1-http` driver, after `tofu apply` and before the Worker deploy.
- **Never Wrangler's `d1 migrations` commands** on this database: they keep their own record of applied migrations, which Drizzle doesn't read, so mixing the two applies a migration twice or skips one.
- **Every migration works with the code already running.** The deploy job migrates before the new Worker is live, so a migration only adds (a table, a nullable or defaulted column, an index). Renaming or dropping takes two pull requests: the first stops the code using the old name, the second migrates it away.

## Alternatives considered

- **Plain SQL migrations with Wrangler's `d1 migrations`.** No dependency and Cloudflare's own tool, but the schema exists only as SQL, so queries get no types unless they are written by hand alongside, and Wrangler's commands apply to a local database only through Wrangler, not inside a Vitest suite.
- **Kysely with a D1 dialect.** A typed query builder that stays close to SQL, but its types come from an interface kept in step with the migrations by hand or by a generator, it has no migration generator of its own, and its D1 dialect is a community package.

## Consequences

- Column renames and type mistakes fail `bun run typecheck` instead of a request in production.
- Two packages, `drizzle-orm` and `drizzle-kit`, pinned together: their migrations folder layout must agree.
- The schema is shared code: every slice's tables live in `src/shared/db/schema/`, one file per slice, and a slice reads only its own tables.
- A migration that removes something needs two deploys, and review has to catch one that doesn't.
- The remote path needs an API token with D1 Edit in the deploy job, the one OpenTofu already uses ([0012](0012-opentofu-infrastructure.md)).
- This holds while Drizzle supports D1 through `d1-http` and `drizzle-orm/d1`; if either is dropped, revisit this record.
