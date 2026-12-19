<!-- Board: ./board.md -->

# Plan: Rate limits per account

**Issue:** #21 (epic #15)

**Autopilot:** on

## Goal

Stop one account from flooding KODE with links: at most 50 new links in any 24 hours and 1,000 links in all, counted in D1.

## Behaviour

- **B1.** An account that created 50 links in the last 24 hours can't create another; the 51st is refused as `daily-limit` and nothing is stored. A link created 24 hours ago no longer counts. — _proved by:_ create-short-link-limits.acceptance.test.ts: "refuses the link after the daily limit…", "stops counting a link 24 hours after it was created"
- **B2.** An account with 1,000 links can't create another (`total-limit`); deleting one frees a place. — _proved by:_ create-short-link-limits.acceptance.test.ts: "refuses the link of an account that holds the most links, and a deleted one frees a place"
- **B3.** Deleted links still count towards the daily limit, so deleting and re-creating doesn't get around it. — _proved by:_ create-short-link-limits.acceptance.test.ts: "counts deleted links towards the daily limit"
- **B7.** Each night the jobs Worker deletes the creation records older than 24 hours, and deleting an account deletes its records. — _proved by:_ delete-old-short-link-creations.acceptance.test.ts, delete-account-short-links.acceptance.test.ts: "deletes the account's creation records…", jobs.integration.test.ts: "deletes the creation records over 24 hours old on its daily cron…"
- **B4.** Editing, pausing, resuming and deleting are never limited. — _proved by:_ create-short-link-limits.acceptance.test.ts: "never limits editing, pausing, resuming or deleting"
- **B5.** The list page and the full form show each refusal in Basque, keeping what was typed; the daily one says to try again tomorrow, the total one says to delete links. — _proved by:_ link-list-handlers.acceptance.test.ts, link-page-handlers-limits.acceptance.test.ts, paste-link-form.test.tsx, short-link-form.test.tsx: the limit messages
- **B6.** The log line's reason is `daily-limit` or `total-limit`, with no address or account detail beyond the id the logger adds. — _proved by:_ create-short-link-limits.acceptance.test.ts: "refuses the link after the daily limit…" (the `short_links.check_rate_limit` line)

## Context

### Sources

- [brief.md](brief.md), Decisions taken while planning (Rate limits).
- [MVP.md](../../../docs/MVP.md) (Abuse).

### Key files

| Area     | Files                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Use case | `src/short-links/application/create-short-link.ts` and its acceptance test                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| Storage  | `src/short-links/infrastructure/d1-short-link-repository.ts`, `src/short-links/infrastructure/queries/`                                                                                                                                                                                                                                                                                                                                                                                                                            |
| Pattern  | [src/accounts/application/email-request-log.ts](../../../src/accounts/application/email-request-log.ts), [email-request-limiter.ts](../../../src/accounts/application/email-request-limiter.ts), [src/accounts/infrastructure/d1-email-request-log.ts](../../../src/accounts/infrastructure/d1-email-request-log.ts), [delete-old-email-requests.ts](../../../src/accounts/application/delete-old-email-requests.ts) and the `email_requests` table in [reylo/schema.sql](../../../reylo/schema.sql): a count in D1, cleared daily |
| Jobs     | [workers/jobs.ts](../../../workers/jobs.ts), [workers/**tests**/jobs.integration.test.ts](../../../workers/__tests__/jobs.integration.test.ts)                                                                                                                                                                                                                                                                                                                                                                                     |
| UI       | `src/short-links/infrastructure/ui/` (the paste field and the form, plan 06), [messages/eu.json](../../../messages/eu.json)                                                                                                                                                                                                                                                                                                                                                                                                        |

### Contracts

- **`short_link_creations`** (`id`, `account_id` indexed, no foreign key, as the cross-slice data record says; `created_at`, `updated_at`; index on `(account_id, created_at)`): one row per link created, written in the same batch as the link, so the daily count includes deleted links. `short_link_codes` keeps no owner.
- **Port** `ShortLinkCreationLog` (`record`, `countSince(accountId, since)`, `deleteOlderThan(before)`, `deleteByAccount(accountId)`), with a fake and a D1 adapter; `countByAccount(accountId)` on `ShortLinkRepository` for the total.
- **Use case** `DeleteOldShortLinkCreations` (command `short-links.delete_old_short_link_creations`) in the jobs Worker's daily run; `DeleteAccountShortLinks` (plan 03) also deletes the account's creation records.
- **`CreateShortLink`** answers `{ status: "limited", reason: "daily-limit" | "total-limit" }`; the limits are constants in `src/short-links/domain/limits.ts`.

### Dependencies

- Plan 03 (the use case and the registry), plan 06 (the UI), plan 07 (the last change to create before this one).

## Open questions and risks

| #   | Question or risk                                          | Source   | Affects | Status                                                                                                            |
| --- | --------------------------------------------------------- | -------- | ------- | ----------------------------------------------------------------------------------------------------------------- |
| 1   | Where to count deleted links.                             | Audit    | Phase 1 | Resolved: a `short_link_creations` log, as `email_requests` does for sign-in, so the code registry keeps no owner |
| 2   | Two requests at the same instant can both pass the count. | Planning | Phase 1 | Resolved: accepted; the limits are soft guards, one link over doesn't matter                                      |
| 3   | The values (50 and 1,000).                                | Planning | Phase 1 | Resolved: agreed while planning, constants easy to change                                                         |

## Phase 1: Limit new links per account ✅

**Description:** The two counts, the refusal in the use case and its message in the UI.

**Outside-in TDD checklist:**

- [x] Acceptance test (B1, B2, B3, B4, B6): `CreateShortLink` with a `FixedClock` moved across the 24-hour window
- [x] Contract test: `ShortLinkCreationLog` and `countByAccount`, fake and D1
- [x] Acceptance test (B7): `DeleteOldShortLinkCreations`; `DeleteAccountShortLinks` deletes the account's records
- [x] Integration test (B7): extend `workers/__tests__/jobs.integration.test.ts` with the daily clean-up
- [x] Acceptance test (B5): the create handlers map `limited` to their message
- [x] Component test (B5): the paste field and the form show it

**To-do:**

- [x] `short_link_creations`: schema, migration, queries, `ShortLinkCreationLog` and its D1 adapter; the create batch writes a row
- [x] The check in `CreateShortLink`, `DeleteOldShortLinkCreations` in [workers/jobs.ts](../../../workers/jobs.ts), the clean-up in `DeleteAccountShortLinks`, the messages
- [x] Privacy policy: KODE keeps when each link was created for 24 hours, to apply the limit

**Verify:**

- [x] The project's checks pass for what this phase touched (see `execute-plan`).

## Next step

Plan 08 is done. Next on the board: plan 09, `09-recheck.plan.md`. Run `/execute-plan .agents/plans/short-links`.
