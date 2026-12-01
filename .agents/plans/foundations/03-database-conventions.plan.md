<!-- Board: ./board.md -->

# Plan: Database conventions, test helper and stats shape

**Issue:** #7 (epic #1)

## Goal

Give every later table the same conventions and a real local D1 to test against, record the shape of the stats aggregates, and write the names agreed while planning into the docs, so #11, #17, #22, #26, #28 and #39 each add their own table on solid ground.

## Behaviour

- **B1.** A test can start a fresh local D1 with every migration applied, write a row and read it back through Drizzle. — _proved by:_ `src/shared/db/testing/local-d1.integration.test.ts` ("startLocalD1 starts a database with the migrations applied, where a row written reads back")
- **B2.** Each test suite gets its own empty database: rows written in one suite never appear in another, whatever the order. — _proved by:_ `src/shared/db/testing/local-d1.integration.test.ts` ("startLocalD1, twice at once gives each its own empty database")
- **B3.** Applying the migrations to a database that already has them applies nothing. — _proved by:_ `src/shared/db/testing/local-d1.integration.test.ts` ("startLocalD1 applies nothing when the migrations run again")
- **B4.** The shared column helpers give every table the same id and timestamp columns: an id is generated when none is given, `created_at` is set on insert, and stored timestamps read back as the same instant. — _proved by:_ `src/shared/db/schema/columns.integration.test.ts` ("the shared columns generate a UUIDv7 id and set both timestamps on insert", "… read a stored timestamp back as the same instant, to the millisecond" and "… move updated_at on every update, and leave created_at"), and `src/shared/db/uuidv7.test.ts`
- **B5.** A foreign key declared with the convention's cascade deletes the owner's rows with it, and D1 enforces it. — _proved by:_ `src/shared/db/schema/columns.integration.test.ts` ("the shared columns delete the rows an owner owns along with it" and "… refuse a row whose owner doesn't exist")
- **B6.** The stats shape, the `short_links` naming and the tables-arrive-with-their-code rule are written in the docs that later plans read. — _proved by:_ review (docs only).
- **B7.** The site's description says "esteka laburdurak", matching the glossary. — _proved by:_ review (no test reads the layout's description, and pinning a sentence of copy adds little).

## Context

### Sources

- [brief.md](brief.md): decisions 3, 4, 5 and 6.
- The Drizzle decision record from plan 02, phase 1: the conventions this plan builds.
- [docs/STATS_PRIVACY.md](../../../docs/STATS_PRIVACY.md): the fields one hit records, unique visitors per day, small numbers, retention.
- [decision 0007](../../../docs/decisions/0007-analytics-engine-stats.md): rows replaced, never incremented; totals kept 25 months.

### Key files

| Area                  | Files                                                                                                                                                                                                                                               |
| --------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Schema (from plan 02) | `src/shared/db/schema/index.ts`, `drizzle.config.ts`, `migrations/`                                                                                                                                                                                 |
| New                   | `src/shared/db/schema/columns.ts` (shared column helpers), `src/shared/db/testing/` (the local D1 helper, its fixture schema, its own drizzle-kit config and the fixture migrations)                                                                |
| Test setup            | [vitest.config.mts](../../../vitest.config.mts)                                                                                                                                                                                                     |
| Testing rules         | [AGENTS.md](../../../AGENTS.md) (Testing)                                                                                                                                                                                                           |
| Docs                  | [docs/ARCHITECTURE.md](../../../docs/ARCHITECTURE.md) (Data, Open decisions), [docs/STATS_PRIVACY.md](../../../docs/STATS_PRIVACY.md), [docs/GLOSSARY.md](../../../docs/GLOSSARY.md), [docs/decisions/README.md](../../../docs/decisions/README.md) |
| Copy                  | [messages/eu.json](../../../messages/eu.json) (`layout_description`)                                                                                                                                                                                |

### Terms

- **Short link** (planned): a short address on `kode.eus` (`/k/<code>`, or `/q/<code>` when reached through a QR code) that redirects to a destination its owner can change. A bio page button is a short link with a bio page. Never `link`, which is the Esteka content type. Basque: _Esteka laburdura_, or _Laburdura_; the product is the _Esteka laburtzailea_. Glossary: `docs/GLOSSARY.md`, `## Planned terms`. Phase 2.
- **Hit** (planned): one visit to a short link or bio page, recorded once; its kinds are `click` (`/k/`), `qr` (`/q/`) and `view` (a bio page). Basque: none for now (#40 names it when the dashboard shows it). Glossary: `docs/GLOSSARY.md`, `## Planned terms`. Phase 2.
- **Daily visitor** (planned): one person counted once per day on one short link or bio page, through the daily visitor hash; never summed over days. Basque: none for now. Glossary: `docs/GLOSSARY.md`, `## Planned terms`. Phase 2.

### Contracts

- **Test helper:** `src/shared/db/testing/` exports one function that starts a local D1 with `getPlatformProxy()` (no persistence), applies a migrations folder (`migrations/` by default) with `migrate()` from `drizzle-orm/d1/migrator`, and returns a Drizzle client and a dispose function. Slices' contract tests import it through `@/shared/db/testing`.
- **Column helpers:** id, `created_at` and `updated_at` columns, and the cascade convention, as the Drizzle record states them.
- **Test kinds** (`AGENTS.md`, Testing): a **unit** test proves pure code, with no I/O or infrastructure (`<name>.test.ts`); an **integration** test proves code against real infrastructure run locally, such as a local D1 or the file system (`<name>.integration.test.ts`); a **contract** test runs one suite against a port's fake and its real adapter, its real half being an integration test (`<name>.contract.test.ts`). Acceptance and component tests stay as they are. The Node Vitest project's `src/**/*.test.ts` already includes `.integration.test.ts`.
- **Decision record** (next free number, 0012 if plan 02's two land first): the stats aggregates' shape, as in the brief's decision 5.
- **Docs:** `ARCHITECTURE.md` Data lists each table with the issue that brings it, `short_links` with no `kind` column, and no `reserved_words` table; open decision 3 resolved.

## Open questions and risks

| #   | Question or risk                                                                                                                  | Source | Affects | Status                                                                                                                                                                                         |
| --- | --------------------------------------------------------------------------------------------------------------------------------- | ------ | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Startup time of `getPlatformProxy()` per suite: if slow, share one proxy per worker and give each suite its own database by name. | brief  | Phase 1 | Resolved: no. One `getPlatformProxy()` starts in about 300 ms and disposes in 10 ms (measured three times), so each suite starts its own; the three suites in `src/shared/db` run in about 2 s |
| 2   | Vitest runs files in parallel: confirm two suites' local D1s never share state (B2).                                              | brief  | Phase 1 | Resolved: `persist: false` keeps each proxy's D1 in memory, so two started at once never share rows (B2); with `persist: true` the same test fails                                             |
| 3   | Live view of the last 30 minutes needs buckets smaller than an hour.                                                              | brief  | #40     | Deferred: #40 adds them in its own migration                                                                                                                                                   |

## Phase 1: Add the column conventions and the local D1 test helper ✅

> Skills: none

**Description:** Builds the column helpers and the test helper, proved against a fixture schema that exists only in the tests, so no real table is created before the code that uses it.

**Outside-in TDD checklist:**

- [x] Integration test (B1, B2, B3), `src/shared/db/testing/local-d1.integration.test.ts`: the helper against a fixture schema and its generated migrations: write and read a row, two suites isolated, re-applying is a no-op
- [x] Integration test (B4, B5), `src/shared/db/schema/columns.integration.test.ts`: the column helpers and the cascade on the fixture schema's owner and child tables

**To-do:**

- [x] Resolve risks 1 and 2 and record the answers in the plan
- [x] `src/shared/db/schema/columns.ts` with the helpers the Drizzle record defines
- [x] `src/shared/db/testing/`: the helper, the fixture schema (an owner and a child table), its own drizzle-kit config, and its migrations generated with `drizzle-kit generate --config <fixture config>` into the fixture folder, never into `migrations/`
- [x] `AGENTS.md` Testing: define unit (pure), integration and contract tests as in **Contracts**, and change "unit tests … pure where possible" to unit tests being pure

**Verify:**

- [x] `bun run qa` passes with zero warnings.

## Phase 2: Record the stats shape and write the agreed names into the docs

> Skills: none

**Description:** Writes the stats decision record and the docs later plans read, and fixes the one piece of copy that disagrees with the agreed name. Docs and one message.

**To-do:**

- [x] Write the stats shape record: `stats_hourly` (target, hour, hit kind, `hits`, breakdowns as JSON maps of hit counts), `stats_daily` (target, day, hit kind, `visitors`); targets `short_link_id` or `bio_page_id`, exactly one set, deleted with their owner; rows replaced, never incremented; small numbers hidden on read; finer buckets for the live view left to #40; alternative (one narrow row per dimension and value). Add it to `docs/decisions/README.md` as `Proposed` and ask the user to accept it
- [x] `docs/ARCHITECTURE.md` Data: `short_links` (no `kind`; a button is a short link with `bio_page_id`, `position` set exactly then), stats as in the record, no `reserved_words` table, each table with its issue; open decision 3 resolved
- [x] `docs/STATS_PRIVACY.md`: point at the record where it describes aggregates
- [x] `docs/GLOSSARY.md`: add a `## Planned terms` section with **Short link**, **Hit** and **Daily visitor**
- [x] `messages/eu.json`: `layout_description` says "esteka laburdurak" instead of "esteka laburrak"

**Verify:**

- [ ] `bun run qa` passes; the user has accepted the record.

## Next step

Phase 2: every to-do is done; the stats shape record (0013) waits for the owner to accept it, which closes the phase. Run `/execute-plan .agents/plans/foundations`.
