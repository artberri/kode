<!-- Board: ./board.md -->

# Plan: Short-link core

**Issue:** #17 (epic #15)

## Goal

The short link itself: an aggregate with its rules, the use cases to create, edit, pause, resume, delete, read and list links, their storage in D1 and the redirect entries in KV that the redirect Worker (plan 05) will read, and the account's data, deleted and exported with it. This is the first slice after accounts, and it builds the first domain event ([0021](../../../docs/decisions/0021-in-process-domain-events.md)).

## Behaviour

- **B1.** Creating a link with only a destination gives an active link owned by the creator, with a random code, and writes its redirect entry: the destination, `active` and the link's id under the code. — _proved by:_ `src/short-links/application/__tests__/create-short-link.acceptance.test.ts` ("creates an active link with a random code from only a destination, and writes its redirect entry")
- **B2.** A destination is trimmed; typed without a scheme it gets `https://`; only `http` and `https` are accepted (`unsupported-scheme`); one without a host with a dot, one that doesn't parse, or one with a user name or password before its host (`https://bank.example@evil.example/`) is `invalid-destination`; one over 2,048 characters is `too-long`. It is stored as the URL parser normalises it: lowercase host, an accented domain in its ASCII (punycode) form. — _proved by:_ `src/short-links/domain/__tests__/destination.test.ts` ("parseDestination")
- **B3.** A destination on KODE's short-link paths (`kode.eus/k/…` or `kode.eus/q/…`, any case, with or without `www.`, over http or https) is refused as `loop`. — _proved by:_ `src/short-links/domain/__tests__/destination.test.ts` ("refuses %s, a KODE short link, as a loop")
- **B4.** A chosen code is used when it is valid and free; an invalid one answers its reason from plan 02; one held by any link, now or ever, deleted ones included, answers `code-taken`. — _proved by:_ `src/short-links/application/__tests__/create-short-link.acceptance.test.ts` ("uses a chosen code…", "refuses the chosen code %s as %s", "refuses a chosen code another link holds", "refuses a chosen code a deleted link held…")
- **B5.** When the submitted code is the one the form proposed and it was taken meanwhile, a new random code is drawn without an error. — _proved by:_ `src/short-links/application/__tests__/create-short-link.acceptance.test.ts` ("draws a new code without an error when the code the form proposed was taken meanwhile")
- **B6.** A random code that collides is drawn again, up to 5 times; then creating fails as an error. — _proved by:_ `src/short-links/application/__tests__/create-short-link.acceptance.test.ts` ("draws a random code again when it collides, up to 5 times", "fails as an error when the random code still collides…")
- **B7.** A title is optional, trimmed, at most 100 characters (`title-too-long`); empty means none. — _proved by:_ `src/short-links/application/__tests__/create-short-link.acceptance.test.ts` ("keeps a title, trimmed, and refuses one over 100 characters")
- **B8.** The campaign's source, medium and campaign are optional, trimmed, at most 100 characters each. The redirect entry's destination has them as `utm_source`, `utm_medium` and `utm_campaign`, replacing those parameters if the destination had them, and keeps every other parameter, their order and the fragment. — _proved by:_ `src/short-links/domain/__tests__/campaign.test.ts` ("parseCampaign", "destinationWithCampaign"); `src/short-links/application/__tests__/create-short-link.acceptance.test.ts` ("keeps the campaign apart and adds it to the redirect entry's destination")
- **B9.** The owner can change a link's destination, title and campaign; the code never changes; the redirect entry is rewritten with the new destination. — _proved by:_ `src/short-links/application/__tests__/edit-short-link.acceptance.test.ts` ("changes the destination, title and campaign, keeps the code, and rewrites the redirect entry", "refuses %o, naming %s, and changes nothing")
- **B10.** The owner can pause a link and resume it; its redirect entry's status follows. Pausing a paused link or resuming an active one changes nothing and succeeds. — _proved by:_ `src/short-links/application/__tests__/pause-short-link.acceptance.test.ts` and `resume-short-link.acceptance.test.ts` beside it ("pauses the owner's active link…", "resumes the owner's paused link…", "changes nothing and succeeds when the link is %s already"); `edit-short-link.acceptance.test.ts` ("keeps a paused link paused, and its redirect entry too")
- **B11.** The owner can delete a link: its redirect entry is removed first, then the link; its code stays taken for good. If removing the entry fails, nothing is deleted and the use case fails. — _proved by:_ `src/short-links/application/__tests__/delete-short-link.acceptance.test.ts` ("deletes the owner's link and its redirect entry", "keeps its code taken for good", "fails and deletes nothing when the redirect entry can't be removed")
- **B12.** Any use case on a link the caller doesn't own answers `not-found`, exactly as for a code that doesn't exist. — _proved by:_ `src/short-links/application/__tests__/edit-short-link.acceptance.test.ts` ("answers not-found for %s, and changes nothing"), and the same test in `pause-short-link.acceptance.test.ts` and `resume-short-link.acceptance.test.ts`; `delete-short-link.acceptance.test.ts` ("answers not-found for %s, and deletes nothing"); `get-short-link.acceptance.test.ts` ("answers not-found for %s")
- **B13.** The list shows only the caller's links, newest first, 50 at a time with a cursor to the next page, and the total. A search keeps links whose title, destination or code contains the text, ignoring case. — _proved by:_ `src/short-links/application/__tests__/list-short-links.acceptance.test.ts` ("lists only the caller's links, newest first…", "answers 50 links at a time, with a cursor to the next page and the total", "keeps the links whose title, destination or code holds the search, ignoring case, and counts them")
- **B14.** When an account is deleted, its links lose their redirect entries and are deleted, at most 500 per run so a run stays under the Workers limit of 1,000 KV operations; the nightly reconciliation (B15) deletes the rest. Their codes stay taken; doing it twice is harmless. — _proved by:_ `src/short-links/application/__tests__/delete-account-short-links.acceptance.test.ts` ("deletes every link of the account and its redirect entry…", "keeps the deleted links' codes taken for good", "does nothing the second time, and succeeds", "fails when a redirect entry can't be removed…", "deletes at most 500 links a run, and says some are left")
- **B15.** Each night, links whose owner no longer exists are deleted the same way, at most 500 per run in all, across accounts, so the run stays under the KV limit however many owners are gone. — _proved by:_ `workers/__tests__/short-link-reconciliation.test.ts` ("deletes the links and redirect entries of accounts that are gone, and keeps the rest", "deletes at most its budget of links in all, across accounts…"); `workers/__tests__/jobs.integration.test.ts` ("deletes the short links and redirect entries of accounts that are gone, and keeps the rest")
- **B16.** The data export has a `shortLinks` part: for each link its code, destination, title, campaign, status, and when it was created and last changed. — _proved by:_ `src/short-links/application/__tests__/export-short-link-data.acceptance.test.ts` ("holds each of the account's links, newest first, with its campaign, status and dates", "holds no other account's links"); the route's assembled JSON by hand, in Verify
- **B17.** Each command logs one line with its outcome; no line holds a destination, a title, a campaign or a code. — _proved by:_ `src/short-links/application/__tests__/create-short-link.acceptance.test.ts` ("logs its outcome, and neither the destination, the title, the campaign nor the code"; creating only, so far); `src/short-links/application/__tests__/edit-short-link.acceptance.test.ts` ("logs its outcome, and neither the destination, the title, the campaign nor the code"); `src/short-links/application/__tests__/delete-account-short-links.acceptance.test.ts` ("logs its outcome and count, and no code or destination")
- **B18.** The D1 repository and the KV directory behave like their in-memory fakes. — _proved by:_ `src/short-links/infrastructure/__tests__/short-link-repository.contract.test.ts` and `redirect-directory.contract.test.ts` beside it (each case on the fake and the real adapter)
- **B19.** D1 is written first, then the redirect entry. When writing the entry fails, D1 goes back to how it was and the use case fails, so the person can retry: a new link's row is deleted (its code stays taken), and an edit, pause or resume restores the previous row. The dashboard never shows a destination or status the redirect doesn't serve. — _proved by:_ `src/short-links/application/__tests__/create-short-link.acceptance.test.ts` ("fails when the redirect entry can't be written, deleting the new link and keeping its code taken"); `src/short-links/application/__tests__/edit-short-link.acceptance.test.ts` ("fails when the redirect entry can't be written, and restores the link as it was"), and the same test in `pause-short-link.acceptance.test.ts` and `resume-short-link.acceptance.test.ts`
- **B20.** A failed `account.deleted` handler doesn't undo or fail the account's deletion: the publisher logs its error and goes on, and the reconciliation (B15) deletes what it left. — _proved by:_ `src/shared/events/infrastructure/__tests__/in-process-event-publisher.test.ts` ("logs a handler that fails, runs the next one, and doesn't throw")

## Context

### Sources

- [brief.md](brief.md), Decisions taken while planning (Codes, UTM fields, Destinations, Data across slices, Dashboard list).
- [ARCHITECTURE.md](../../../docs/ARCHITECTURE.md) (Redirect path, Data), [0006](../../../docs/decisions/0006-redirect-worker.md), [0020](../../../docs/decisions/0020-immutable-aggregates-and-repositories.md), [0021](../../../docs/decisions/0021-in-process-domain-events.md), [0022](../../../docs/decisions/0022-command-query-classes-and-diod.md), [0024](../../../docs/decisions/0024-jobs-worker.md), [0028](../../../docs/decisions/0028-reylo-d1.md), [0017](../../../docs/decisions/0017-logging.md).

### Key files

| Area               | Files                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Patterns to follow | [src/accounts/domain/account.ts](../../../src/accounts/domain/account.ts), [src/accounts/application/delete-account.ts](../../../src/accounts/application/delete-account.ts), [src/accounts/application/export-account-data.ts](../../../src/accounts/application/export-account-data.ts), [src/accounts/infrastructure/register-accounts.ts](../../../src/accounts/infrastructure/register-accounts.ts), [src/accounts/infrastructure/d1-account-repository.ts](../../../src/accounts/infrastructure/d1-account-repository.ts), `src/accounts/infrastructure/queries/`, `src/accounts/infrastructure/__testing__/` |
| Building blocks    | [src/shared/building-blocks/](../../../src/shared/building-blocks/index.ts) (`Command`, `Query`, `Repository`, `SaveResult`, `Clock`), `src/shared/db/__testing__/` (`startLocalD1`), [src/shared/db/uuidv7.ts](../../../src/shared/db/uuidv7.ts)                                                                                                                                                                                                                                                                                                                                                                   |
| Schema             | [reylo/schema.sql](../../../reylo/schema.sql), `reylo/migrations/` (`bun run db:generate <name>`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| Composition        | [src/app/dashboard/container.ts](../../../src/app/dashboard/container.ts), [workers/jobs.ts](../../../workers/jobs.ts), [wrangler.jsonc](../../../wrangler.jsonc) (`LINKS` KV binding, already there)                                                                                                                                                                                                                                                                                                                                                                                                               |
| Export             | [src/app/dashboard/(signed-in)/ezarpenak/esportatu/route.ts](<../../../src/app/dashboard/(signed-in)/ezarpenak/esportatu/route.ts>), `data-export.ts` (`ExportPart`)                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| Privacy            | [src/app/pribatutasuna/privacy.eu.mdx](../../../src/app/pribatutasuna/privacy.eu.mdx)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |

### Terms

- **Short link** (planned → defined): a short address on `kode.eus` that redirects to a destination its owner can change; its states are `ShortLinkStatus`: `active` (_Aktibo_) and `paused` (_Etenda_), later `blocked` (_Blokeatuta_, plan 09). Code: `ShortLink` (`src/short-links/domain/short-link.ts`), kept through `ShortLinkRepository`. Basque: _Laburdura_. Glossary: `docs/GLOSSARY.md`. Phase 1.
- **Destination** (new): the address a short link leads to, `http` or `https`. Code: `Destination`, `parseDestination` (`src/short-links/domain/destination.ts`). Never `url` or `link`. Basque: _Helburua_. Phase 1.
- **Campaign** (new): the optional `utm_source`, `utm_medium` and `utm_campaign` a short link adds to its destination. Code: `Campaign` (`src/short-links/domain/campaign.ts`). Basque: _Kanpaina_; its fields _Iturria_, _Bidea_, _Kanpaina_. Phase 1.
- **Redirect entry** (new): what the redirect Worker reads for a code: the destination with its campaign, the status and the link's id. Code: `RedirectEntry`, written through `RedirectDirectory`. Basque: none. Phase 1.
- **Domain event** (new, shared): a past-tense fact one slice publishes and another handles. Code: `DomainEvent`, `EventPublisher` (`src/shared/events/`); first type `account.deleted`. Basque: none. Phase 4.

### Contracts

- **Use cases** (`src/short-links/application/`, one per file, acceptance test beside each): commands `CreateShortLink`, `EditShortLink`, `PauseShortLink`, `ResumeShortLink`, `DeleteShortLink`, `DeleteAccountShortLinks`; queries `GetShortLink`, `ListShortLinks`, `ListShortLinkOwners`, `ExportShortLinkData`. Each takes the caller's `accountId` in its input (routes read it from `signedInSession()`); each returns its own result type with a `status`.
- **`CreateShortLinkInput`:** `accountId`, `destination`, optional `code` and `proposedCode`, `title`, `source`, `medium`, `campaign`. Result: `created` with `code`, or `invalid` with the field and reason (`invalid-destination`, `unsupported-scheme`, `too-long`, `loop`, `too-short`, `invalid-characters`, `bad-hyphen`, `reserved`, `code-taken`, `title-too-long`, `campaign-too-long`).
- **Ports:** `ShortLinkRepository extends Repository<ShortLink>` (`save` answers `conflict` when the code is taken; `findByCode`, `isCodeTaken`, `listByAccount(accountId, { search, after, limit })`, `findAllByAccount`, `ownerIds`, `delete`, `deleteMany(ids)`, one D1 query for a batch); `RedirectDirectory` (`put(code, entry)`, `remove(code)`); `RandomSource` (`uint32()`).
- **KV entry:** key = the code; value `{"v":1,"destination":"…","status":"active"|"paused","shortLinkId":"…"}`. A deleted link has no entry.
- **D1** (no foreign key to any other slice's table): `short_link_codes` (`id`, `code` unique, `created_at`, `updated_at`; never deleted, no owner); `short_links` (`id`, `account_id` indexed, no foreign key; `code` unique, references `short_link_codes(code)`; `destination`, `title`, `utm_source`, `utm_medium`, `utm_campaign`, `status`, `created_at`, `updated_at`; index on `(account_id, id)`, which lists a page newest first without sorting, since a UUIDv7 sorts by when it was made). Creating a link inserts its code and the link in one batch.
- **Accounts:** `DeleteAccount` takes an `EventPublisher` and publishes `{ type: "account.deleted", accountId, occurredAt }` after deleting; a query `ListExistingAccounts` (ids in, the ids that exist out) for the reconciliation.
- **Publisher:** `InProcessEventPublisher` awaits each handler in order; a handler that throws is logged and the next one runs; `publish` itself never throws for a handler's failure ([0021](../../../docs/decisions/0021-in-process-domain-events.md): "A handler that fails leaves the change saved and its error logged").
- **Batches:** `DeleteAccountShortLinks` takes `{ accountId, limit: 500 }` and answers how many it deleted and whether any are left.
- **Jobs:** `workers/jobs.ts` adds a nightly reconciliation that composes `ListShortLinkOwners`, `ListExistingAccounts` and `DeleteAccountShortLinks`.
- **Export:** a `shortLinks` part in the export route.
- **Decision records:** the short-link codes and redirect entries record (`docs/decisions/<next number>-short-link-codes.md`: the code registry, chosen codes, never reused, the KV entry's shape) in phase 3; the cross-slice data record (`docs/decisions/<next number>-data-across-slices.md`: foreign keys inside a slice only, deleting on `account.deleted`, the nightly reconciliation) in phase 4. Both Proposed until the user accepts them.

### Dependencies

- Plan 02: `ShortLinkCode`.

## Open questions and risks

| #   | Question or risk                                                                                                                                                                                                                                                | Source   | Affects    | Status                                                                                                                                                                                               |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | KV is eventually consistent: an edited, paused or deleted link can answer as before for up to about a minute in some locations.                                                                                                                                 | 0006     | Phases 1–2 | Resolved: accepted, as 0006 records                                                                                                                                                                  |
| 2   | SQLite rebuilds a table to change most columns; with foreign keys on, dropping a referenced table can cascade. Check how Reylo's migrations rebuild `short_link_codes` and `short_links`, and add a FOOTGUNS.md entry if they need `PRAGMA defer_foreign_keys`. | Planning | Phase 3    | Resolved: Reylo rebuilds `short_links` with `short_link_codes` and drops it first, so the cascade deletes nothing; checked on a local D1 with rows, no `defer_foreign_keys` or FOOTGUNS entry needed |
| 3   | No aggregate instance survives a deletion to carry `pendingEvents`, so `DeleteAccount` publishes `account.deleted` itself, after the delete.                                                                                                                    | 0021     | Phase 4    | Resolved: the cross-slice data record says so                                                                                                                                                        |
| 4   | Phase 4 touches more than 15 files: the shared events module, accounts, short-links, the container, the jobs Worker, the export and three docs. They change together because the event, its publisher and its first handler only make sense as one.             | Planning | Phase 4    | Resolved: accepted                                                                                                                                                                                   |
| 5   | `short_links` has no `bio_page_id` or `position`, though ARCHITECTURE.md and #17 list them: short links know nothing about bio pages, which are another slice and may hold more than links.                                                                     | Audit    | Phase 3    | Resolved: left out; E4 decides how bio pages refer to links                                                                                                                                          |
| 6   | A Worker run can make at most 1,000 KV operations, and an account can have 1,000 links.                                                                                                                                                                         | Audit    | Phase 4    | Resolved: 500 per run (B14), the reconciliation finishes within a day                                                                                                                                |
| 7   | The KV write and the D1 write can't be one transaction.                                                                                                                                                                                                         | Audit    | Phases 1–2 | Resolved: D1 first, then KV, undoing D1 when KV fails (B19); delete goes KV first (B11)                                                                                                              |

## Phase 1: Create a short link ✅

**Description:** The aggregate and its value objects, `CreateShortLink` with its ports and in-memory fakes, and the short-link codes record. Nothing is stored for real yet.

**Outside-in TDD checklist:**

- [x] Acceptance test (B1, B4, B5, B6, B7, B17, B19): `CreateShortLink` through its input, with a directory fake that can fail, with `InMemoryShortLinkRepository`, `InMemoryRedirectDirectory`, a scripted `RandomSource`, `FixedClock` and a recording logger
- [x] Unit test (B2, B3): `parseDestination`, a table of inputs
- [x] Unit test (B8): `destinationWithCampaign`, a table of destinations (with and without query, existing `utm_*`, fragment)
- [x] Unit test: `ShortLink.create` and `restore`, whole-instance comparison

**To-do:**

- [x] `src/short-links/domain/`: `short-link.ts`, `destination.ts`, `campaign.ts`
- [x] `src/short-links/application/`: `short-link-repository.ts`, `redirect-directory.ts`, `random-source.ts`, `create-short-link.ts`
- [x] `src/short-links/infrastructure/__testing__/`: the fakes and a `use-cases.ts` helper, as accounts has
- [x] Write this phase's **Terms** to their glossary (Short link, Destination, Campaign, Redirect entry)

**Verify:**

- [x] The project's checks pass for what this phase touched (see `execute-plan`).

## Phase 2: Edit, pause, delete and list short links ✅

**Description:** The rest of the link's life, still on the fakes.

**Outside-in TDD checklist:**

- [x] Acceptance test (B9, B12, B17, B19): `EditShortLink`, with a directory fake that can fail
- [x] Acceptance test (B10, B12, B19): `PauseShortLink` and `ResumeShortLink`, with a directory fake that can fail
- [x] Acceptance test (B11, B12): `DeleteShortLink`, with a directory fake that can fail
- [x] Acceptance test (B12, B13): `GetShortLink` and `ListShortLinks` (pages, cursor, search)

**To-do:**

- [x] The use cases, one file each
- [x] `ShortLink` methods `edit`, `pause`, `resume`, each returning a new instance

**Verify:**

- [x] The project's checks pass for what this phase touched (see `execute-plan`).

## Phase 3: Keep short links in D1 and KV ✅

**Description:** The real adapters, behind contract tests, and the slice's registration in the dashboard's container.

**Outside-in TDD checklist:**

- [x] Contract test (B18): `short-link-repository.contract.test.ts`, against the fake and `D1ShortLinkRepository` on `startLocalD1()` (save, conflict on a taken code, a deleted link's code still taken, list, search, cursor)
- [x] Contract test (B18): `redirect-directory.contract.test.ts`, against the fake and `KvRedirectDirectory` on a local KV (Miniflare)
- [x] Integration test: `register-short-links.integration.test.ts`, every use case resolves from the container

**To-do:**

- [x] Add the tables to `reylo/schema.sql` and generate the migration (`bun run db:generate short_links`: a migration's name takes only `a-z`, `0-9` and `_`); check risk 2
- [x] Queries in `src/short-links/infrastructure/queries/short-links/` and `…/short-link-codes/`
- [x] `D1ShortLinkRepository`, `KvRedirectDirectory` (binding `LINKS`), `CryptoRandomSource`
- [x] `registerShortLinks(builder, env)` in `src/short-links/infrastructure/register-short-links.ts`, called from [src/app/dashboard/container.ts](../../../src/app/dashboard/container.ts)
- [x] Write the short-link codes record (Proposed) and list it in the README: [0030](../../../docs/decisions/0030-short-link-codes.md)

**Verify:**

- [x] The project's checks pass for what this phase touched (see `execute-plan`).
- [x] `bun run db:migrate` applies the new migration to a fresh local D1.

## Phase 4: Delete and export a person's short links with their account

**Description:** The first domain event: deleting an account deletes its links through `account.deleted`, a nightly reconciliation catches a failed handler, and the export gains the links. See risk 4 for the size.

**Outside-in TDD checklist:**

- [x] Acceptance test (B14, B17): `DeleteAccountShortLinks`, twice in a row, with a directory that fails once, and with 501 links (500 deleted, one left)
- [x] Acceptance test: `DeleteAccount` publishes `account.deleted` after deleting, through `RecordingEventPublisher`; nothing is published when it refuses
- [x] Unit test (B20): `InProcessEventPublisher` awaits each handler in order, logs a failing one and runs the next, and doesn't throw
- [x] Acceptance test: `ListExistingAccounts`
- [x] Unit test (B15): the reconciliation's budget across accounts, in `workers/__tests__/short-link-reconciliation.test.ts`, on the slices' fakes
- [x] Integration test (B15): extend `workers/__tests__/jobs.integration.test.ts`: on a local D1 and KV, a link whose account is gone is deleted, others stay
- [x] Acceptance test (B16): `ExportShortLinkData`; the export route's assembled JSON has `shortLinks` (lint keeps tests in `src/app/` from importing a slice, so the route is checked by hand in Verify)

**To-do:**

- [x] `src/shared/events/` as a layered shared module ([0019](../../../docs/decisions/0019-layered-shared-modules.md)): `domain/` (`DomainEvent`, `AccountDeleted`), `application/` (`EventPublisher`), `infrastructure/` (`InProcessEventPublisher`, `__testing__/RecordingEventPublisher`)
- [x] `DeleteAccount` takes `EventPublisher`; update its registration, its test helper and its acceptance test
- [x] Wire `account.deleted` → `DeleteAccountShortLinks` in [src/app/dashboard/container.ts](../../../src/app/dashboard/container.ts); `ListExistingAccounts` in accounts; the reconciliation in [workers/jobs.ts](../../../workers/jobs.ts), with `LINKS` added to [wrangler.jobs.jsonc](../../../wrangler.jobs.jsonc) and `bun run cf-typegen` (no `.open-next/` on disk)
- [x] The `shortLinks` export part in the export route
- [x] Write the cross-slice data record (Proposed): [0031](../../../docs/decisions/0031-data-across-slices.md); update [AGENTS.md](../../../AGENTS.md) ("Account data leaves with its owner"), [ARCHITECTURE.md](../../../docs/ARCHITECTURE.md) (Data: no foreign keys across slices; Where the code is today) and the header comment of [reylo/schema.sql](../../../reylo/schema.sql) ("an owned row cascades with its owner": only inside a slice)
- [x] Update the privacy policy (it already listed the links and their export; it now says what's left after 500 links, or a failed deletion, goes in the following nights): KODE keeps the links a person creates (destination, title, campaign) until they delete them or their account, and exports them
- [x] Write this phase's **Terms** to their glossary (Domain event)

**Verify:**

- [ ] The project's checks pass for what this phase touched (see `execute-plan`).
- [ ] On `bun run dev` with `bun run dev:jobs`: create a link through a test script or the container, download the data export and see it under `shortLinks`, delete the account, and see the KV entry and the row gone.

## Next step

Phase 4: the Verify items: `bun run qa`, then the check on `bun run dev` with `bun run dev:jobs`. Record 0031 waits for the owner's acceptance. Run `/execute-plan .agents/plans/short-links`. Run `/execute-plan .agents/plans/short-links`.
